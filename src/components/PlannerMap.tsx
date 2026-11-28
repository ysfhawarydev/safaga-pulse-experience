import { useEffect, useMemo, useRef } from 'react';
import { Map, NavigationControl, LngLatBounds, type GeoJSONSource } from 'maplibre-gl';
import "maplibre-gl/dist/maplibre-gl.css";
import type { Place } from '../types';

const basemap='https://tiles.openfreemap.org/styles/positron';
const point=(p:Place):[number,number]=>[p.geometry.coordinates[0],p.geometry.coordinates[1]];
const fc=(hotel:Place|null,activity:Place|null):GeoJSON.FeatureCollection=>({
 type:'FeatureCollection',features:[
  ...(hotel?[{type:'Feature' as const,properties:{kind:'hotel',name:hotel.properties.name},geometry:{type:'Point' as const,coordinates:point(hotel)}}]:[]),
  ...(activity?[{type:'Feature' as const,properties:{kind:'activity',name:activity.properties.name},geometry:{type:'Point' as const,coordinates:point(activity)}}]:[]),
 ]
});
const line=(hotel:Place|null,activity:Place|null):GeoJSON.FeatureCollection=>({type:'FeatureCollection',features:hotel&&activity?[{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[point(hotel),point(activity)]}}]:[]});

export function PlannerMap({hotel,activity}:{hotel:Place|null;activity:Place|null}){
 const host=useRef<HTMLDivElement|null>(null);
 const ref=useRef<Map|null>(null);
 const selections=useRef({hotel,activity});
 const mapData=useMemo(()=>fc(hotel,activity),[hotel,activity]);
 const pathData=useMemo(()=>line(hotel,activity),[hotel,activity]);
 selections.current={hotel,activity};
 useEffect(()=>{
  if(!host.current)return;
  const map=new Map({container:host.current,style:basemap,center:[33.945,26.79],zoom:9.8,attributionControl:{compact:true}});
  ref.current=map;
  map.addControl(new NavigationControl({showCompass:true}),'top-right');
  map.on('load',()=>{
   map.addSource('planner-points',{type:'geojson',data:fc(selections.current.hotel,selections.current.activity)});
   map.addSource('planner-line',{type:'geojson',data:line(selections.current.hotel,selections.current.activity)});
   map.addLayer({id:'planner-route-preview',type:'line',source:'planner-line',paint:{'line-color':'#178e81','line-width':3,'line-dasharray':[2,2],'line-opacity':.85}});
   map.addLayer({id:'planner-pins',type:'circle',source:'planner-points',paint:{'circle-color':['match',['get','kind'],'hotel','#b88958','#128c80'],'circle-radius':12,'circle-stroke-color':'#fff','circle-stroke-width':3}});
   map.addLayer({id:'planner-pin-labels',type:'symbol',source:'planner-points',layout:{'text-field':['get','name'],'text-size':12,'text-offset':[0,1.9],'text-anchor':'top','text-max-width':15},paint:{'text-color':'#234a4e','text-halo-color':'#fff','text-halo-width':2}});
   fit(map,selections.current.hotel,selections.current.activity);
  });
  return()=>{ref.current=null;map.remove();};
 },[]);
 useEffect(()=>{
  const map=ref.current;
  if(!map)return;
  (map.getSource('planner-points') as GeoJSONSource|undefined)?.setData(mapData);
  (map.getSource('planner-line') as GeoJSONSource|undefined)?.setData(pathData);
  fit(map,hotel,activity);
 },[mapData,pathData,hotel,activity]);
 return <div className="planner-map-shell"><div ref={host} className="planner-map-canvas" role="img" aria-label="Hotel and activity location preview"/><span className="planner-map-pill">STRAIGHT-LINE PREVIEW · SAFAGA</span></div>;
}

function fit(map:Map,hotel:Place|null,activity:Place|null){
 if(!hotel&&!activity)return;
 if(hotel&&activity){const bounds=new LngLatBounds(point(hotel),point(hotel));bounds.extend(point(activity));map.fitBounds(bounds,{padding:80,maxZoom:13,duration:700});}
 else {const p=hotel??activity!;map.flyTo({center:point(p),zoom:12.7,duration:650});}
}
