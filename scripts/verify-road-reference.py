"""Optional independent audit of the real graph. Requires networkx==3.5 and Node."""
import gzip
import json
import math
import subprocess
from collections import defaultdict
from pathlib import Path

import networkx as nx

ROOT = Path(__file__).resolve().parents[1]
data = json.loads(gzip.decompress((ROOT/'src/gis/roads/safaga.json.gz').read_bytes()))
nodes = [(x/1e7, y/1e7) for x,y in data['nodes']]
edges = data['segments']
bans = {tuple(v) for v in data['forbidden']}
outgoing, incoming = defaultdict(list), defaultdict(list)
graph = nx.DiGraph()
for i,(a,b,mm,forward,reverse) in enumerate(edges):
    for j,(u,v,kph) in enumerate([(a,b,forward),(b,a,reverse)]):
        if kph:
            arc = 2*i+j
            graph.add_node(arc, meters=mm/1000, seconds=mm*.0036/kph, end=v)
            outgoing[u].append(arc)
            incoming[v].append(arc)
for node,arrivals in incoming.items():
    for prev in arrivals:
        for arc in outgoing[node]:
            if (prev,arc) not in bans:
                graph.add_edge(prev,arc,**graph.nodes[arc])


def nearest(xy):
    x,y = xy
    phi = math.radians(y)
    scale = math.cos(phi)*(1-.0066943799901413165*math.sin(phi)**2)/(1-.0066943799901413165)
    def project(i):
        a,b = [nodes[k] for k in edges[i][:2]]
        dx,dy = (b[0]-a[0])*scale,b[1]-a[1]
        t = max(0,min(1,((x-a[0])*scale*dx+(y-a[1])*dy)/(dx*dx+dy*dy)))
        foot = (a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]))
        return math.hypot((x-foot[0])*scale,y-foot[1]),i,t,foot
    return min(map(project,range(len(edges))))[1:]


def attach(arc, start, end, fraction):
    graph.add_edge(start,end,**{key: graph.nodes[arc][key]*fraction for key in ('meters','seconds')})


def reference(origin, dest):
    i,t,p = nearest(origin)
    j,f,q = nearest(dest)
    # This audit uses two different road interiors, independent of the app's virtual-node splitting.
    assert i != j and 0 < t < 1 and 0 < f < 1
    for arc,remaining in [(2*i,1-t),(2*i+1,t)]:
        if arc in graph:
            attach(arc,'origin',arc,remaining)
    for arc,u,fraction in [(2*j,edges[j][0],f),(2*j+1,edges[j][1],1-f)]:
        if arc in graph:
            for prev in incoming[u]:
                if (prev,arc) not in bans:
                    attach(arc,prev,'target',fraction)
    expected = []
    for weight in ['meters','seconds']:
        _, path = nx.bidirectional_dijkstra(graph,'origin','target',weight=weight)
        costs = [nx.path_weight(graph,path,key) for key in ['meters','seconds']]
        coords = [p, *[nodes[graph.nodes[k]['end']] for k in path[1:-1]], q]
        expected.append((costs,coords))
    graph.remove_nodes_from(['origin','target'])
    return expected


js = """
import {RoadNetwork} from './src/gis/roads/network.ts';
import {readFileSync} from 'node:fs'; import {gunzipSync} from 'node:zlib';
const engine=new RoadNetwork(JSON.parse(gunzipSync(readFileSync('src/gis/roads/safaga.json.gz'))));
const [a,b]=JSON.parse(readFileSync(0,'utf8')).map(([lng,lat])=>({lng,lat}));
console.log(JSON.stringify(['shortest-distance','fastest-time'].map(objective=>engine.measure({
  id:1,origin:a,originUid:null,purpose:'selected',objective,destinations:[{uid:'target',point:b}]}))));
"""
places = {p['properties']['uid']:p['geometry']['coordinates'] for p in json.loads((ROOT/'src/data/locations.geojson').read_text())['features']}
for a,b in [('activity-004','hotel-003'),('hotel-003','activity-004')]:
    points = [places[a],places[b]]
    actual = json.loads(subprocess.check_output(['node','--experimental-strip-types','--input-type=module','-e',js],
                        input=json.dumps(points).encode(),cwd=ROOT))
    for response,(costs,coords) in zip(actual,reference(*points)):
        m = response['outcomes'][0]['metrics']
        assert all(abs(v-m[k])<.001 for k,v in zip(['meters','seconds'],costs))
        path = response['path']['coordinates']
        assert len(path)==len(coords) and all(math.dist(p,q)<1e-8 for p,q in zip(path,coords))
        print(a,b,response['objective'],*(round(v,3) for v in costs),len(coords),'vertices')
