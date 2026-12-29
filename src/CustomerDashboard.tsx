import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import LocationPicker from './LocationPicker';
import { MapPin, LocateFixed, Plus, Trash2, Pencil, Heart, Bell, Package, Save, X } from 'lucide-react';

type Address={id:string;title:string;address_text:string;latitude:number|null;longitude:number|null;is_default:boolean};
type Order={id:string;order_number:number;status:string;total:number;delivery_fee:number;created_at:string;delivery_address:string;order_items:{product_name:string;quantity:number;unit_price:number;line_total:number}[];order_status_history:{old_status:string|null;new_status:string;changed_at:string}[]};
type Point={latitude:number;longitude:number};
const statusLabel:Record<string,string>={new:'Yangi',confirmed:'Qabul qilindi',preparing:'Tayyorlanmoqda',delivering:'Yetkazib berishga chiqdi',completed:'Yetkazildi',cancelled:'Bekor qilindi'};
const money=(n:number)=>new Intl.NumberFormat('uz-UZ').format(n)+' so‘m';

export default function CustomerDashboard({userId}:{userId:string}){
 const [addresses,setAddresses]=useState<Address[]>([]);
 const [orders,setOrders]=useState<Order[]>([]);
 const [newProducts,setNewProducts]=useState(false);
 const [promotions,setPromotions]=useState(false);
 const [title,setTitle]=useState('Uy');
 const [addressText,setAddressText]=useState('');
 const [point,setPoint]=useState<Point|null>(null);
 const [editing,setEditing]=useState<string|null>(null);
 const [isDefault,setIsDefault]=useState(false);
 const [showMap,setShowMap]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');

 const load=async()=>{
  if(!supabase)return;
  const [a,o,p]=await Promise.all([
   supabase.from('customer_addresses').select('*').eq('customer_id',userId).order('created_at',{ascending:false}),
   supabase.from('orders').select('id,order_number,status,total,delivery_fee,created_at,delivery_address').eq('customer_id',userId).order('created_at',{ascending:false}).limit(100),
   supabase.from('customer_notification_preferences').select('new_products,promotions').eq('customer_id',userId).maybeSingle()
  ]);
  if(a.error)setError(a.error.message);else setAddresses(a.data||[]);
  if(o.error)setError(o.error.message);
  else {
   const rows=o.data||[]; const ids=rows.map(x=>x.id);
   if(ids.length){
    const [items,history]=await Promise.all([
     supabase.from('order_items').select('order_id,product_name,quantity,unit_price,line_total').in('order_id',ids),
     supabase.from('order_status_history').select('order_id,old_status,new_status,changed_at').in('order_id',ids).order('changed_at',{ascending:true})
    ]);
    if(items.error)setError(items.error.message); if(history.error)setError(history.error.message);
    setOrders(rows.map(order=>({...order,order_items:(items.data||[]).filter(x=>x.order_id===order.id),order_status_history:(history.data||[]).filter(x=>x.order_id===order.id)})) as Order[]);
   } else setOrders([]);
  }
  if(p.data){setNewProducts(p.data.new_products);setPromotions(p.data.promotions);}
 };
 useEffect(()=>{
  void load(); if(!supabase)return;
  const channel=supabase.channel('customer-orders-'+userId).on('postgres_changes',{event:'*',schema:'public',table:'orders',filter:'customer_id=eq.'+userId},()=>{void load();}).subscribe();
  return()=>{void supabase.removeChannel(channel);};
 },[userId]);
 const resetAddress=()=>{setEditing(null);setTitle('Uy');setAddressText('');setPoint(null);setIsDefault(false);};
 const saveAddress=async()=>{
  if(!supabase||(!addressText.trim()&&!point))return;
  setBusy(true);setError('');setMessage('');
  try{
   if(isDefault){const {error}=await supabase.from('customer_addresses').update({is_default:false}).eq('customer_id',userId);if(error)throw error;}
   const payload={customer_id:userId,title:title.trim()||'Manzil',address_text:addressText.trim()||(point?'Xaritada belgilangan joy':''),latitude:point?.latitude??null,longitude:point?.longitude??null,is_default:isDefault};
   const result=editing
    ?await supabase.from('customer_addresses').update(payload).eq('id',editing).eq('customer_id',userId)
    :await supabase.from('customer_addresses').insert(payload);
   if(result.error)throw result.error;
   setMessage('Manzil saqlandi.');resetAddress();await load();
  }catch(e){setError(e instanceof Error?e.message:'Manzilni saqlashda xatolik.');}
  finally{setBusy(false);}
 };
 const editAddress=(a:Address)=>{setEditing(a.id);setTitle(a.title);setAddressText(a.address_text);setPoint(a.latitude!=null&&a.longitude!=null?{latitude:a.latitude,longitude:a.longitude}:null);setIsDefault(a.is_default);};
 const deleteAddress=async(id:string)=>{if(!supabase||!confirm('Manzilni o‘chirishni tasdiqlaysizmi?'))return;const {error}=await supabase.from('customer_addresses').delete().eq('id',id).eq('customer_id',userId);if(error)setError(error.message);else{setMessage('Manzil o‘chirildi.');await load();}};
 const useCurrentLocation=()=>{
  if(!navigator.geolocation){setError('Qurilmangiz geolokatsiyani qo‘llab-quvvatlamaydi.');return;}
  setBusy(true);setError('');
  navigator.geolocation.getCurrentPosition(pos=>{setPoint({latitude:pos.coords.latitude,longitude:pos.coords.longitude});setBusy(false);},()=>{setError('Joylashuvni olishga ruxsat berilmadi yoki GPS aniqlanmadi.');setBusy(false);},{enableHighAccuracy:true,timeout:15000});
 };
 const savePreferences=async(nextNew:boolean,nextPromo:boolean)=>{
  if(!supabase)return;
  setNewProducts(nextNew);setPromotions(nextPromo);
  const {error}=await supabase.from('customer_notification_preferences').upsert({customer_id:userId,new_products:nextNew,promotions:nextPromo,updated_at:new Date().toISOString()},{onConflict:'customer_id'});
  if(error)setError(error.message);else setMessage('Bildirishnoma sozlamalari saqlandi.');
 };
 return <div className="customer-dashboard">
  {message&&<p className="auth-message">{message}</p>}{error&&<p className="auth-error">{error}</p>}
  <section className="customer-card">
   <div className="customer-section-title"><h3><MapPin size={17}/> Manzillarim</h3><span>{addresses.length}</span></div>
   <div className="address-editor">
    <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Manzil nomi (Uy, Ish)"/>
    <textarea value={addressText} onChange={e=>setAddressText(e.target.value)} placeholder="Manzilingizni yozing" rows={2}/>
    <div className="address-tools"><button type="button" onClick={useCurrentLocation} disabled={busy}><LocateFixed size={15}/> Turgan joyim</button><button type="button" onClick={()=>setShowMap(true)}><MapPin size={15}/> Xaritadan belgilash</button></div>
    {point&&<small className="location-coords">{point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</small>}
    <label className="default-address"><input type="checkbox" checked={isDefault} onChange={e=>setIsDefault(e.target.checked)}/> Asosiy manzil qilish</label>
    <div className="address-tools"><button type="button" className="primary-button" onClick={saveAddress} disabled={busy||(!addressText.trim()&&!point)}><Save size={15}/>{busy?'Saqlanmoqda…':'Manzilni saqlash'}</button>{editing&&<button type="button" onClick={resetAddress}><X size={15}/> Bekor qilish</button>}</div>
   </div>
   <div className="saved-addresses">{addresses.map(a=><div className="saved-address" key={a.id}><div><strong>{a.title}{a.is_default?' · Asosiy':''}</strong><p>{a.address_text}</p>{a.latitude!=null&&a.longitude!=null&&<a href={'https://maps.google.com/?q='+a.latitude+','+a.longitude} target="_blank" rel="noreferrer">Xaritada ochish</a>}</div><button className="icon-button" onClick={()=>editAddress(a)}><Pencil size={15}/></button><button className="icon-button danger-button" onClick={()=>void deleteAddress(a.id)}><Trash2 size={15}/></button></div>)}</div>
  </section>
  <section className="customer-card">
   <div className="customer-section-title"><h3><Bell size={17}/> Bildirishnomalar</h3></div>
   <label className="notification-setting"><span>Yangi mahsulotlar</span><input type="checkbox" checked={newProducts} onChange={e=>void savePreferences(e.target.checked,promotions)}/></label>
   <label className="notification-setting"><span>Chegirmalar va aksiyalar</span><input type="checkbox" checked={promotions} onChange={e=>void savePreferences(newProducts,e.target.checked)}/></label>
   <small>Buyurtma statuslari haqidagi muhim xabarlar doim yuboriladi.</small>
  </section>
  <section className="customer-card">
   <div className="customer-section-title"><h3><Package size={17}/> Buyurtmalar tarixi</h3><span>{orders.length}</span></div>
   {orders.length===0?<p className="customer-muted">Hozircha buyurtmalar yo‘q.</p>:orders.map(order=><article className="customer-order" key={order.id}>
    <div className="customer-order-head"><strong>Buyurtma #{order.order_number||order.id.slice(0,8)}</strong><span className={'order-status status-'+order.status}>{statusLabel[order.status]||order.status}</span></div>
    <small>{new Date(order.created_at).toLocaleString('uz-UZ')}</small>
    <div className="customer-order-items">{(order.order_items||[]).map((item,i)=><div key={i}><span>{item.product_name} × {item.quantity}</span><b>{money(Number(item.line_total))}</b></div>)}</div>
    <div className="customer-order-total"><span>Jami</span><strong>{money(Number(order.total))}</strong></div>
    {order.order_status_history?.length>0&&<details><summary>Statuslar tarixi</summary>{order.order_status_history.map((h,i)=><small key={i}>{new Date(h.changed_at).toLocaleString('uz-UZ')} — {statusLabel[h.new_status]||h.new_status}</small>)}</details>}
   </article>)}
  </section>
  {showMap&&<LocationPicker initial={point} onCancel={()=>setShowMap(false)} onConfirm={p=>{setPoint(p);setShowMap(false);}}/>}
 </div>;
}
