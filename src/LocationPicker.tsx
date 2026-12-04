import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

type Point={latitude:number;longitude:number};
export default function LocationPicker({initial,onCancel,onConfirm}:{initial:Point|null;onCancel:()=>void;onConfirm:(point:Point)=>void}){
 const mapElement=useRef<HTMLDivElement|null>(null);
 const mapRef=useRef<L.Map|null>(null);
 const markerRef=useRef<L.CircleMarker|null>(null);
 const [point,setPoint]=useState<Point|null>(initial);
 useEffect(()=>{
  if(!mapElement.current)return;
  const start=initial?[initial.latitude,initial.longitude] as [number,number]:[41.2,64.5] as [number,number];
  const map=L.map(mapElement.current,{zoomControl:true,scrollWheelZoom:true}).setView(start,initial?16:5);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; OpenStreetMap contributors',maxZoom:19}).addTo(map);
  const addMarker=(lat:number,lng:number)=>{
   if(markerRef.current)markerRef.current.remove();
   markerRef.current=L.circleMarker([lat,lng],{radius:9,color:'#ffffff',weight:3,fillColor:'#17613b',fillOpacity:1}).addTo(map);
   setPoint({latitude:lat,longitude:lng});
  };
  if(initial)addMarker(initial.latitude,initial.longitude);
  map.on('click',(event:L.LeafletMouseEvent)=>addMarker(event.latlng.lat,event.latlng.lng));
  mapRef.current=map;
  requestAnimationFrame(()=>map.invalidateSize());
  return()=>{map.remove();mapRef.current=null;markerRef.current=null;};
 },[]);
 const coordinates=point?point.latitude.toFixed(5)+', '+point.longitude.toFixed(5):'Joy tanlanmagan';
 return <div className="map-picker-overlay">
  <section className="map-picker-sheet">
   <div className="map-picker-head"><strong>Xaritadan manzilni belgilang</strong><button type="button" onClick={onCancel}>✕</button></div>
   <p>Xaritada kerakli joyni bosing. Belgilangan nuqta saqlanadi.</p>
   <div ref={mapElement} className="location-map"/>
   <div className="map-picker-actions"><span>{coordinates}</span><button type="button" className="primary-button" disabled={!point} onClick={()=>point&&onConfirm(point)}>Shu joyni tanlash</button></div>
  </section>
 </div>;
}
