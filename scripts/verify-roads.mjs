import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { RoadNetwork } from '../src/gis/roads/network.ts';
import { distanceMeters } from '../src/gis/geography.ts';
import { acceptMetrics } from '../src/gis/routing.ts';
import { initial, orderedResults, transition } from '../src/gis/exploration.ts';
import { applyCoordinateCorrection } from '../src/data/corrections.ts';
import { normalizePlaces } from '../src/gis/catalog.ts';

const xy = [[33.94,26.77],[33.941,26.77],[33.942,26.77],[33.94,26.772],[33.942,26.772],[33.95,26.78],[33.951,26.78]];
const point = ([lng,lat]) => ({ lng,lat });
const synthetic = {version:1,snapshot:'synthetic-test-only',nodes:xy.map(q=>q.map(v=>Math.round(v*1e7))),
  segments:[[0,1,10,10],[1,2,10,10],[0,3,60,0],[3,4,60,0],[4,2,60,0],[5,6,20,0]].map(([a,b,f,r])=>
    [a,b,Math.round(distanceMeters(point(xy[a]),point(xy[b]))*1000),f,r]),forbidden:[]};
const engine = new RoadNetwork(synthetic);
const objectives = ['shortest-distance','fastest-time'];
const endpoint = (id,uid=String(id)) => ({uid,point:point(xy[id])});
const request = (objective, origin, destinations, purpose='direct') => ({
  id:1,objective,origin,originUid:null,destinations,purpose,
});
function run(objective, a, targets, graph=engine) {
  const r=request(objective,point(xy[a]),targets.map(t=>endpoint(t)));
  const result=graph.measure(r);
  assert.ok(acceptMetrics(r,result));
  return result;
}
const close = (a,b,epsilon=.001) => assert.ok(Math.abs(a-b)<epsilon, `${a} versus ${b}`);

for (const objective of objectives) {
  test('synthetic graph exact objective cost and geometry · '+objective, () => {
    const r=run(objective,0,[2]);
    const fastest=objective==='fastest-time';
    assert.deepEqual(r.path.coordinates,(fastest?[0,3,4,2]:[0,1,2]).map(i=>xy[i]));
    const indices=fastest?[2,3,4]:[0,1];
    const meters=indices.reduce((sum,i)=>sum+synthetic.segments[i][2]/1000,0);
    close(r.outcomes[0].metrics.meters,meters);
    close(r.outcomes[0].metrics.seconds,meters*3.6/(fastest?60:10));
    assert.equal(run(objective,0,[3,1]).path.uid, fastest?'3':'1');
  });
}

test('incoming-edge states obey a prohibited turn at a junction', () => {
  const restricted = new RoadNetwork({...synthetic, forbidden:[[0,2]]});
  assert.deepEqual(run('shortest-distance',0,[2],restricted).path.coordinates,[0,3,4,2].map(i=>xy[i]));
});
test('one-way partial segment, legal mid-edge start, disconnected component and snap limit', () => {
  const origin={lat:26.78,lng:33.95025},dest={lat:26.78,lng:33.95075};
  const r=request(objectives[0],origin,[{uid:'ahead',point:dest},{uid:'behind',point:point(xy[5])},endpoint(0),
    {uid:'too-far',point:{lat:26.7805,lng:33.9503}}]);
  const result=engine.measure(r);
  close(result.outcomes[0].metrics.meters,synthetic.segments[5][2]/2000);
  assert.deepEqual(result.outcomes.slice(1).map(o=>o.metrics),[null,null,null]);
  assert.equal(result.path.uid,'ahead');
  close(result.path.coordinates[0][0],origin.lng);
  close(result.path.coordinates.at(-1)[0],dest.lng);
  const disconnected=run(objectives[1],6,[5]);
  assert.equal(disconnected.path,undefined);
});
test('snap offsets stop at the road and coincident endpoints yield a zero-length route', () => {
  const r=request(objectives[0],{lat:26.7802,lng:33.9503},[{uid:'target',point:{lat:26.78015,lng:33.9503}}]);
  const result=engine.measure(r);
  assert.ok(acceptMetrics(r,result));
  assert.equal(result.outcomes[0].metrics.meters,0);
  assert.deepEqual(result.path.coordinates[0],result.path.coordinates[1]);
  assert.equal(result.path.coordinates[0][1],26.78);
  assert.ok(result.path.originOffset>20 && result.path.destinationOffset>15);
});
test('batch cache rebinds request IDs and separates origin, objective, targets and exclusions', () => {
  const r=request(objectives[0],point(xy[0]),[endpoint(2)]);
  const a=engine.measure(r), b=engine.measure({...r,id:9});
  assert.equal(b.requestId,9);assert.deepEqual(a.outcomes,b.outcomes);
  assert.notDeepEqual(engine.measure({...r,objective:objectives[1]}).path.coordinates,a.path.coordinates);
  assert.equal(engine.measure({...r,origin:point(xy[2])}).outcomes[0].metrics.meters,0);
  assert.equal(engine.measure({...r,originRoadExcluded:true}).path,undefined);
  assert.equal(engine.measure({...r,destinations:[{...endpoint(2),roadExcluded:true}]}).path,undefined);
  assert.equal(engine.measure({...r,purpose:'ranking'}).path,undefined);
});
test('malformed, missing or mismatched geometry invalidates the entire direct batch', () => {
  const r=request(objectives[0],point(xy[0]),[endpoint(1),endpoint(3)]);
  const result=engine.measure(r);
  for (const path of [undefined,{...result.path,uid:'3'},{...result.path,coordinates:[[33,27]]},
    {...result.path,coordinates:[[33,27],[33.941,26.77]]},{...result.path,destinationOffset:400}])
    assert.equal(acceptMetrics(r,{...result,path}),null);
  assert.equal(acceptMetrics(r,{...result,outcomes:result.outcomes.slice(0,1)}),null);
});

const real = new RoadNetwork(JSON.parse(gunzipSync(readFileSync(new URL('../src/gis/roads/safaga.json.gz',import.meta.url)))));
const catalog=normalizePlaces(JSON.parse(readFileSync(new URL('../src/data/locations.geojson',import.meta.url))).features);
const act=(s,a)=>transition(catalog,s,a);
function begin(uid,category) {
  return act(act(initial,{type:'place-origin',uid}),{type:'category',category});
}
function measure(s) {
  const r=s.view.route.request;
  return act(s,{type:'response',id:r.id,payload:real.measure(r)});
}
for (const [i,objective] of objectives.entries()) {
  test('real OSM explicit DUNE to Amarina agrees with independent NetworkX costs · '+objective, () => {
    let s=act(begin('activity-004','hotel'),{type:'radius',meters:5000});
    s=act(s,{type:'select',uid:'hotel-003'});
    s=measure(act(s,{type:'road',purpose:'selected',objective}));
    assert.equal(s.view.destination.uid,'hotel-003');
    const m=s.view.route.metrics.byUid.get('hotel-003');
    close(m.meters,[5081.059,5409.143][i]);close(m.seconds,[622.026,520.448][i]);
    assert.equal(s.view.route.metrics.path.coordinates.length,[101,93][i]);
  });
  test('real full candidate set, rankings and objective-dependent nearest hotel · '+objective, () => {
    let s=act(begin('activity-035','hotel'),{type:'radius',meters:5000});
    const by=i?'driving-duration':'driving-distance';
    const ranked=measure(act(s,{type:'rank',ranking:{by}}));
    s=measure(act(s,{type:'road',purpose:'direct',objective}));
    assert.equal(s.view.route.metrics.byUid.size,s.view.rows.length);
    assert.equal(s.view.destination.uid,['hotel-017','hotel-020'][i]);
    assert.equal(orderedResults(ranked.view)[0].place.uid,s.view.destination.uid);
  });
}
for (const [initialUid,kind] of [['hotel-003','activity'],['activity-004','hotel']]) {
  for (const mode of ['radius','nearest-road']) {
    for (const objective of objectives) {
      test(`real repeated journey from ${initialUid} · ${mode} · ${objective}`, () => {
        let s=act(begin(initialUid,kind),{type:'radius',meters:5000});
        s=act(s,{type:'select',uid:kind==='hotel'?'hotel-003':'activity-004'});
        s=measure(act(s,{type:'road',purpose:'selected',objective}));
        assert.ok(s.view.route.metrics.path);
        const leg=s.view;
        for(let i=0;i<2;i++){
          const origin=s.view.destination.uid;
          s=act(s,{type:'cross',mode});
          if(mode==='radius')s=act(s,{type:'radius',meters:4400.5});
          s=act(s,{type:'road',purpose:'direct',objective:i===0?objective:objectives.find(o=>o!==objective)});
          assert.equal(s.view.route.request.originUid,origin);
          assert.equal(s.view.route.request.destinations.length,s.view.rows.length);
          s=measure(s);
          assert.equal(s.view.route.metrics.path.uid,s.view.destination.uid);
        }
        while(s.history.length && s.view!==leg)s=act(s,{type:'back'});
        assert.deepEqual(s.view.route.metrics.path,leg.route.metrics.path);
      });
    }
  }
}
test('selected routes can use a connected nearby road and preserve the original pin gap', () => {
  for (const uid of ['hotel-005', 'hotel-010']) {
    let view = act(begin('hotel-003', 'all'), { type: 'radius', meters: 5000 });
    view = act(view, { type: 'select', uid });
    const query = view.view.route.request;
    assert.equal(real.measure({ ...query, purpose: 'direct' }).path, undefined);
    const result = real.measure(query);
    assert.ok(acceptMetrics(query, result));
    assert.equal(result.path.uid, uid);
    assert.ok(result.outcomes[0].metrics.meters > 0);
    assert.ok(result.path.destinationOffset > (uid === 'hotel-005' ? 40 : 30));
  }
});

test('corrected resort locations route to separate onshore destinations', () => {
  const origin = catalog.find(place => place.uid === 'hotel-003').point;
  const hotels = ['hotel-007', 'hotel-014', 'hotel-038'].map(uid => {
    const place = catalog.find(candidate => candidate.uid === uid).source;
    return { uid, point: point(applyCoordinateCorrection(place).geometry.coordinates) };
  });
  const endpoints = hotels.map(hotel => {
    const query = request(objectives[0], origin, [hotel], 'selected');
    const result = real.measure(query);
    assert.ok(acceptMetrics(query, result));
    assert.equal(result.path.uid, hotel.uid);
    return result.path.coordinates.at(-1).join(',');
  });
  assert.equal(new Set(endpoints).size, hotels.length);
});

test('real island origin/destinations remain disconnected without mainland road substitutions',()=>{
  const s=begin('hotel-003','all');
  const cross=act(s,{type:'radius',meters:5000});
  const remote=catalog.filter(p=>p.group==='nature'||p.uid==='activity-008');
  const r=request(objectives[0],cross.view.origin.point,remote.map(p=>({uid:p.uid,point:p.point,roadExcluded:true})));
  assert.ok(real.measure(r).outcomes.every(o=>o.metrics===null));
  const island=begin('activity-047','hotel');
  const widened=act(island,{type:'radius',meters:5000});
  if(widened.view.rows.length)assert.ok(measure(act(widened,{type:'road',purpose:'direct',objective:objectives[0]})).problem==='unreachable');
});

test('abort terminates the worker and a retry can only receive the replacement response',async () => {
  const { RoadClient }=await import('../src/gis/roads/client.ts');
  const workers=[];
  const previous=globalThis.Worker;
  globalThis.Worker=class {
    constructor(){workers.push(this);}
    terminate(){this.terminated=true;}
    postMessage(r){this.sent=r;}
  };
  try{
    const client=new RoadClient(), controller=new AbortController();
    const r=request(objectives[0],point(xy[0]),[endpoint(2)]);
    const pending=client.measure(r,controller.signal);
    controller.abort();
    await assert.rejects(pending,{name:'AbortError'});
    assert.equal(workers[0].terminated,true);
    assert.equal(workers[0].onmessage,null);
    const fresh={...r,id:9};
    const retry=client.measure(fresh,new AbortController().signal);
    workers[1].onmessage({data:{result:engine.measure(fresh)}});
    assert.equal((await retry).requestId,9);
    client.close();
  } finally {if(previous)globalThis.Worker=previous;else delete globalThis.Worker;}
});

for (const kind of ['hotel','activity']) {
  for (const mode of ['radius','nearest-road']) {
    test(`controlled road graph selects different cross-category winners · ${kind} · ${mode}`,()=>{
      const other=kind==='hotel'?'activity':'hotel';
      const sample=[[0,kind],[1,other],[3,other]].map(([n,k])=>({
        ...catalog[0],uid:'sample-'+n,kind:k,group:k==='hotel'?'hotel':'water',point:point(xy[n]),
      }));
      const move=(s,a)=>transition(sample,s,a);
      let s=move(initial,{type:'point',method:'manual',...point(xy[0])});
      s=move(s,{type:'category',category:kind});
      s=move(s,{type:'select',uid:'sample-0'});
      s=move(s,{type:'cross',mode});
      if(mode==='radius')s=move(s,{type:'radius',meters:333.3});
      for (const [i,objective] of objectives.entries()) {
        const pending=move(s,{type:'road',purpose:'direct',objective});
        const r=pending.view.route.request;
        const complete=move(pending,{type:'response',id:r.id,payload:engine.measure(r)});
        assert.equal(complete.view.destination.uid,i?'sample-3':'sample-1');
        assert.equal(complete.view.route.metrics.path.uid,complete.view.destination.uid);
      }
    });
  }
}
