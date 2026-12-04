import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from './lib/supabase';
import { ArrowLeft, Plus, Pencil, Trash2, ImagePlus, Save, X, FolderPlus } from 'lucide-react';

type Category={id:string;name_uz:string;parent_id:string|null;code?:string|null};
type ProductRow={id:string;name_uz:string;name_ru:string;name_en:string;category_id:string|null;size:string;retail_price:number;old_price:number|null;image_url:string|null;is_active:boolean;product_wholesale_prices?:{wholesale_price:number}[]};
const blank={name:'',category_id:'',size:'',retail_price:'',old_price:'',wholesale_price:'',is_active:true};
export default function AdminPanel({onBack}:{onBack:()=>void}){
 const [categories,setCategories]=useState<Category[]>([]);
 const [products,setProducts]=useState<ProductRow[]>([]);
 const [form,setForm]=useState(blank);
 const [editing,setEditing]=useState<string|null>(null);
 const [image,setImage]=useState<File|null>(null);
 const [categoryName,setCategoryName]=useState('');
 const [categoryParent,setCategoryParent]=useState('');
 const [editingCategory,setEditingCategory]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');
 const load=async()=>{
  if(!supabase)return;
  const [c,p]=await Promise.all([
   supabase.from('categories').select('id,name_uz,parent_id,code').order('name_uz'),
   supabase.from('products').select('id,name_uz,name_ru,name_en,category_id,size,retail_price,old_price,image_url,is_active,product_wholesale_prices(wholesale_price)').order('name_ru')
  ]);
  if(c.error)setError(c.error.message);else setCategories(c.data||[]);
  if(p.error)setError(p.error.message);else setProducts(p.data||[]);
 };
 useEffect(()=>{void load();},[]);
 const set=<K extends keyof typeof blank,>(key:K,value:(typeof blank)[K])=>setForm(v=>({...v,[key]:value}));
 const edit=(p:ProductRow)=>{
  setEditing(p.id);
  setForm({name:p.name_ru||p.name_uz||'',category_id:p.category_id||'',size:p.size||'',retail_price:String(p.retail_price),old_price:p.old_price==null?'':String(p.old_price),wholesale_price:p.product_wholesale_prices?.[0]?.wholesale_price==null?'':String(p.product_wholesale_prices[0].wholesale_price),is_active:p.is_active});
  setImage(null);setMessage('');setError('');
 };
 const reset=()=>{setEditing(null);setForm(blank);setImage(null);};
 const save=async(e:FormEvent)=>{
  e.preventDefault();if(!supabase)return;
  setBusy(true);setError('');setMessage('');
  try{
   let imageUrl:string|null=null;
   if(image){
    const ext=image.name.split('.').pop()?.toLowerCase()||'jpg';
    const path=crypto.randomUUID()+'.'+ext;
    const {error:uploadError}=await supabase.storage.from('product-images').upload(path,image,{upsert:false,contentType:image.type});
    if(uploadError)throw uploadError;
    imageUrl=supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
   }
   const russianName=form.name.trim();
   const payload={name_uz:russianName,name_ru:russianName,name_en:russianName,description:'',category_id:form.category_id||null,size:form.size.trim(),retail_price:Number(form.retail_price),old_price:form.old_price===''?null:Number(form.old_price),...(imageUrl?{image_url:imageUrl}:{}),stock_quantity:0,is_active:form.is_active};
   let productId=editing;
   if(editing){const {error}=await supabase.from('products').update(payload).eq('id',editing);if(error)throw error;}
   else{const {data,error}=await supabase.from('products').insert(payload).select('id').single();if(error)throw error;productId=data.id;}
   if(form.wholesale_price.trim()!==''){
    const {error}=await supabase.from('product_wholesale_prices').upsert({product_id:productId,wholesale_price:Number(form.wholesale_price)});
    if(error)throw error;
   }else{
    const {error}=await supabase.from('product_wholesale_prices').delete().eq('product_id',productId);
    if(error)throw error;
   }
   setMessage(editing?'Mahsulot yangilandi.':'Mahsulot qo‘shildi.');reset();await load();
  }catch(e){setError(e instanceof Error?e.message:'Saqlashda xatolik yuz berdi.');}
  finally{setBusy(false);}
 };
 const saveCategory=async(e:FormEvent)=>{
  e.preventDefault();if(!supabase||!categoryName.trim())return;
  setBusy(true);setError('');
  const payload={name_uz:categoryName.trim(),name_ru:categoryName.trim(),name_en:categoryName.trim(),parent_id:categoryParent||null};
  const result=editingCategory
   ?await supabase.from('categories').update(payload).eq('id',editingCategory)
   :await supabase.from('categories').insert({...payload,sort_order:categories.length});
  if(result.error)setError(result.error.message);
  else{setMessage(editingCategory?'Kategoriya yangilandi.':'Kategoriya qo‘shildi.');setCategoryName('');setCategoryParent('');setEditingCategory(null);await load();}
  setBusy(false);
 };
 const removeCategory=async(id:string)=>{
  if(!supabase||!confirm('Kategoriyani o‘chirishni tasdiqlaysizmi? Mahsulotlar kategoriyasiz qolishi mumkin.'))return;
  setBusy(true);const {error}=await supabase.from('categories').delete().eq('id',id);
  if(error)setError(error.message);else{setMessage('Kategoriya o‘chirildi.');await load();}setBusy(false);
 };
 const remove=async(id:string)=>{
  if(!supabase||!confirm('Ushbu mahsulotni o‘chirishni tasdiqlaysizmi?'))return;
  setBusy(true);const {error}=await supabase.from('products').delete().eq('id',id);
  if(error)setError(error.message);else{setMessage('Mahsulot o‘chirildi.');await load();}setBusy(false);
 };
 const roots=categories.filter(c=>!c.parent_id);
 const children=(id:string)=>categories.filter(c=>c.parent_id===id);
 const categoryLabel=(id:string|null)=>categories.find(c=>c.id===id)?.name_uz||'Kategoriya tanlanmagan';
 return <section className="admin-page">
  <div className="admin-head"><button className="icon-button" onClick={onBack}><ArrowLeft size={18}/></button><div><span className="eyebrow">TOZA SHOP UZ</span><h2>Admin panel</h2></div></div>
  {message&&<p className="auth-message">{message}</p>}{error&&<p className="auth-error">{error}</p>}
  <div className="admin-stats"><div><strong>{products.length}</strong><small>Mahsulotlar</small></div><div><strong>{categories.length}</strong><small>Kategoriyalar</small></div></div>
  <div className="admin-card">
   <div className="admin-card-title"><h3>Kategoriyalar</h3><FolderPlus size={17}/></div>
   <form className="admin-form" onSubmit={saveCategory}>
    <label>Kategoriya nomi<input required value={categoryName} onChange={e=>setCategoryName(e.target.value)} placeholder="Masalan: Biskvitlar"/></label>
    <label>Qaysi katta kategoriya ichida?<select value={categoryParent} onChange={e=>setCategoryParent(e.target.value)}><option value="">Asosiy kategoriya (FOOD / NONFOOD)</option>{roots.map(c=><option key={c.id} value={c.id}>{c.name_uz}</option>)}</select></label>
    <div className="row" style={{display:'flex',gap:8}}><button className="primary-button" disabled={busy}><Plus size={15}/>{editingCategory?'Saqlash':'Kategoriya qo‘shish'}</button>{editingCategory&&<button type="button" className="icon-button" onClick={()=>{setEditingCategory(null);setCategoryName('');setCategoryParent('');}}><X size={16}/></button>}</div>
   </form>
   <div className="admin-products" style={{marginTop:14}}>
    {roots.map(root=><div key={root.id} className="admin-category-tree"><div className="admin-product"><div className="admin-product-info"><strong>{root.name_uz}</strong><small>Asosiy kategoriya</small></div><button className="icon-button" onClick={()=>{setEditingCategory(root.id);setCategoryName(root.name_uz);setCategoryParent('');}}><Pencil size={15}/></button><button className="icon-button danger-button" onClick={()=>void removeCategory(root.id)}><Trash2 size={15}/></button></div>
     {children(root.id).map(child=><div className="admin-product" key={child.id} style={{paddingLeft:18}}><div className="admin-product-info"><strong>↳ {child.name_uz}</strong><small>Kichik kategoriya</small></div><button className="icon-button" onClick={()=>{setEditingCategory(child.id);setCategoryName(child.name_uz);setCategoryParent(child.parent_id||'');}}><Pencil size={15}/></button><button className="icon-button danger-button" onClick={()=>void removeCategory(child.id)}><Trash2 size={15}/></button></div>)}
    </div>)}
   </div>
  </div>
  <div className="admin-card">
   <div className="admin-card-title"><h3>{editing?'Mahsulotni tahrirlash':'Yangi mahsulot'}</h3>{editing&&<button className="icon-button" onClick={reset}><X size={17}/></button>}</div>
   <form className="admin-form" onSubmit={save}>
    <label>Название товара (на русском языке)<input required value={form.name} onChange={e=>set('name',e.target.value)} placeholder="Например: Средство для мытья посуды"/></label>
    <div className="admin-two"><label>Kategoriya<select value={form.category_id} onChange={e=>set('category_id',e.target.value)}><option value="">Tanlanmagan</option>{roots.map(root=><optgroup key={root.id} label={root.name_uz}><option value={root.id}>{root.name_uz}</option>{children(root.id).map(child=><option key={child.id} value={child.id}>{child.name_uz}</option>)}</optgroup>)}</select></label><label>Hajmi / og‘irligi<input value={form.size} onChange={e=>set('size',e.target.value)} placeholder="500 мл / 1 кг"/></label></div>
    <div className="admin-two"><label>Chakana narx (so‘m)<input required type="number" min="0" step="1" value={form.retail_price} onChange={e=>set('retail_price',e.target.value)}/></label><label>Ulgurji narx (so‘m)<input type="number" min="0" step="1" value={form.wholesale_price} onChange={e=>set('wholesale_price',e.target.value)}/></label></div>
    <label>Eski narx (chegirma bo‘lsa)<input type="number" min="0" step="1" value={form.old_price} onChange={e=>set('old_price',e.target.value)}/></label>
    <label className="admin-upload"><ImagePlus size={18}/><span>{image?image.name:'Mahsulotning bitta rasmini tanlang'}</span><input type="file" accept="image/*" onChange={e=>setImage(e.target.files?.[0]||null)}/></label>
    <label className="admin-active"><input type="checkbox" checked={form.is_active} onChange={e=>set('is_active',e.target.checked)}/> Saytda ko‘rsatish</label>
    <button className="primary-button" disabled={busy}><Save size={16}/>{busy?'Saqlanmoqda…':editing?'O‘zgarishlarni saqlash':'Mahsulotni qo‘shish'}</button>
   </form>
  </div>
  <div className="admin-card"><h3>Mahsulotlar ro‘yxati (A–Я)</h3>{products.length===0?<p className="admin-muted">Hozircha mahsulot yo‘q.</p>:<div className="admin-products">{products.map(p=><div className="admin-product" key={p.id}>{p.image_url?<img src={p.image_url} alt=""/>:<div className="admin-no-image">🧴</div>}<div className="admin-product-info"><strong>{p.name_ru||p.name_uz}</strong><small>{categoryLabel(p.category_id)} · {Number(p.retail_price).toLocaleString('uz-UZ')} so‘m</small><small>{p.is_active?'Saytda ko‘rinadi':'Yashirilgan'}</small></div><button className="icon-button" onClick={()=>edit(p)} aria-label="Tahrirlash"><Pencil size={16}/></button><button className="icon-button danger-button" onClick={()=>void remove(p.id)} aria-label="O‘chirish"><Trash2 size={16}/></button></div>)}</div>}</div>
 </section>;
}
