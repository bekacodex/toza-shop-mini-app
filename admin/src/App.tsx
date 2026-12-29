import { useCallback, useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import type { FormEvent, ReactNode } from 'react';
import { createClient, type User } from '@supabase/supabase-js';
import BusinessModules from './BusinessModules';
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, Boxes, ChartNoAxesCombined, Megaphone,
  ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Command, CreditCard,
  FolderTree, LayoutDashboard, LogOut, Menu, Package, RefreshCw, Search,
  Settings, ShieldCheck, ShoppingBag, Sparkles, Truck, Users, X, Plus, Pencil, Trash2, Save, Download, Upload,
} from 'lucide-react';

const APP_VERSION = '0.2.5';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

type Page = 'overview' | 'orders' | 'products' | 'categories' | 'customers' | 'finance' | 'campaigns' | 'inventory' | 'crm' | 'staff' | 'reports' | 'settings';
type Order = { id: string; order_number: number | null; customer_name: string; customer_phone: string; total: number; status: string; created_at: string; delivery_address?: string };
type Product = { id: string; name_ru: string; name_uz: string; retail_price: number; is_active: boolean; image_url: string | null; size: string; category_id?: string | null; old_price?: number | null };
type Category = { id: string; name_uz: string; code: string | null; parent_id: string | null };
type Customer = { id: string; telegram_id: number | null; telegram_username: string | null; full_name: string; phone: string | null; created_at: string; role: string };
const money = (n: number) => new Intl.NumberFormat('uz-UZ').format(Number(n || 0)) + ' so‘m';
const date = (s: string) => new Intl.DateTimeFormat('uz-UZ', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(s));
const statusLabel: Record<string, string> = { new: 'Yangi', confirmed: 'Qabul qilindi', preparing: 'Tayyorlanmoqda', delivering: 'Yetkazilmoqda', completed: 'Yakunlandi', cancelled: 'Bekor qilindi' };
const nav: { id: Page; label: string; icon: typeof LayoutDashboard; group: string }[] = [
  { id: 'overview', label: 'Umumiy ko‘rinish', icon: LayoutDashboard, group: 'ISH JARAYONI' },
  { id: 'orders', label: 'Buyurtmalar', icon: ShoppingBag, group: 'ISH JARAYONI' },
  { id: 'products', label: 'Mahsulotlar', icon: Package, group: 'KATALOG' },
  { id: 'categories', label: 'Kategoriyalar', icon: FolderTree, group: 'KATALOG' },
  { id: 'customers', label: 'Mijozlar', icon: Users, group: 'BOSHQARUV' },
  { id: 'crm', label: 'CRM / Mijozlar', icon: Users, group: 'BIZNES BOSHQARUVI' },
  { id: 'finance', label: 'Moliya', icon: CreditCard, group: 'BIZNES BOSHQARUVI' },
  { id: 'campaigns', label: 'Aksiyalar va bannerlar', icon: Megaphone, group: 'BIZNES BOSHQARUVI' },
  { id: 'inventory', label: 'Ombor', icon: Boxes, group: 'BIZNES BOSHQARUVI' },
  { id: 'staff', label: 'Xodimlar', icon: Users, group: 'BIZNES BOSHQARUVI' },
  { id: 'reports', label: 'Hisobotlar', icon: ChartNoAxesCombined, group: 'BIZNES BOSHQARUVI' },
  { id: 'settings', label: 'Sozlamalar', icon: Settings, group: 'BOSHQARUV' },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [page, setPage] = useState<Page>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const [dataError, setDataError] = useState('');
  const [search, setSearch] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [ordersView, setOrdersView] = useState<'new' | 'history' | 'all'>('new');
  const [accountOpen, setAccountOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [profileName, setProfileName] = useState('Administrator');
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [importMessage, setImportMessage] = useState('');
  const [editingProduct, setEditingProduct] = useState<string | null>(null);
  const [productDraft, setProductDraft] = useState({ name_uz: '', name_ru: '', size: '', retail_price: '', old_price: '', image_url: '', category_id: '', is_active: true });
  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [categoryDraft, setCategoryDraft] = useState({ name_uz: '', parent_id: '' });
  const [actionMessage, setActionMessage] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (localStorage.getItem('toza-admin-theme') as 'dark' | 'light') || 'dark');
  const [language, setLanguage] = useState<'uz' | 'ru'>(() => (localStorage.getItem('toza-admin-language') as 'uz' | 'ru') || 'uz');
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('toza-admin-theme', theme); }, [theme]);
  useEffect(() => { document.documentElement.lang = language; localStorage.setItem('toza-admin-language', language); }, [language]);
  useEffect(() => { const handler=(event:KeyboardEvent)=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();document.getElementById('admin-global-search')?.focus();}};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);}, []);

  useEffect(() => {
    if (!supabase) { setChecking(false); return; }
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      if (data.session?.user) await verifyAdmin(data.session.user);
      else setChecking(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) { setUser(null); setChecking(false); }
      else void verifyAdmin(session.user);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  const verifyAdmin = async (candidate: User) => {
    if (!supabase) return;
    setChecking(true);
    const { data, error } = await supabase.from('profiles').select('full_name,role').eq('id', candidate.id).maybeSingle();
    if (error || data?.role !== 'admin') {
      await supabase.auth.signOut();
      setLoginError(error?.message || 'Bu hisobda administrator huquqi mavjud emas.');
      setUser(null);
    } else {
      setProfileName(data.full_name || candidate.email || 'Administrator');
      setUser(candidate);
      setLoginError('');
    }
    setChecking(false);
  };

  const loadData = useCallback(async () => {
    if (!supabase || !user) return;
    setDataError('');
    const [o, p, c] = await Promise.all([
      supabase.from('orders').select('id,order_number,customer_name,customer_phone,total,status,created_at,delivery_address').order('created_at', { ascending: false }).range(0, 9999),
      supabase.from('products').select('id,name_ru,name_uz,retail_price,old_price,category_id,is_active,image_url,size,stock_quantity').order('name_ru').limit(500),
      supabase.from('categories').select('id,name_uz,code,parent_id').order('name_uz'),
    ]);
    const errors = [o.error, p.error, c.error].filter(Boolean);
    const allCustomers: Customer[] = [];
    for (let from = 0; ; from += 500) {
      const { data, error } = await supabase.from('profiles').select('id,telegram_id,telegram_username,full_name,phone,created_at,role').eq('role', 'customer').order('created_at', { ascending: false }).range(from, from + 499);
      if (error) { errors.push(error); break; }
      const batch = (data || []) as Customer[];
      allCustomers.push(...batch);
      if (batch.length < 500) break;
    }
    if (errors.length) setDataError(errors.map(e => e?.message).join(' · '));
    setOrders((o.data || []) as Order[]);
    setProducts((p.data || []) as Product[]);
    setCategories((c.data || []) as Category[]);
    setCustomers(allCustomers);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void loadData();
    if (!supabase || !user) return;
    const channel = supabase.channel('toza-admin-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => { void loadData(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => { void loadData(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, () => { void loadData(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => { void loadData(); })
      .subscribe();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void loadData(); }, 60000);
    return () => { window.clearInterval(timer); void supabase.removeChannel(channel); };
  }, [loadData, user]);

  const signIn = async (e: FormEvent) => {
    e.preventDefault(); setLoginError('');
    if (!supabase) { setLoginError('Supabase sozlamalari topilmadi. admin/.env.local faylini tekshiring.'); return; }
    setChecking(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail.trim(), password: loginPassword });
    if (error) { setLoginError(error.message); setChecking(false); return; }
    if (data.user) await verifyAdmin(data.user);
  };
  const signOut = async () => { await supabase?.auth.signOut(); setUser(null); setPage('overview'); };
  const updateOrderStatus = async (id: string, status: string) => {
    if (!supabase) return;
    setDataError('');
    const { data, error } = await supabase.functions.invoke('update-order-status', { body: { order_id: id, status } });
    if (error || data?.error) { setDataError(error?.message || data.error || 'Statusni yangilashda xatolik.'); return; }
    setActionMessage('Buyurtma statusi yangilandi va Telegram guruhiga yuborildi.'); await loadData();
  };

  // Excel bulk catalog import: validate each row before inserting any products.
  const downloadProductTemplate = () => {
    const rows = [['name_uz','name_ru','size','retail_price','old_price','image_url','category','is_active'],['Mahsulot nomi','Название товара','1 L',25000,30000,'https://example.com/image.jpg','NONFOOD',true]];
    const sheet = XLSX.utils.aoa_to_sheet(rows); sheet['!cols'] = [{wch:24},{wch:24},{wch:14},{wch:16},{wch:16},{wch:38},{wch:20},{wch:12}];
    const book = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(book, sheet, 'Products'); XLSX.writeFile(book, 'toza-shop-products-template.xlsx');
  };
  const importProductsExcel = async (file?: File) => {
    if (!file || !supabase) return; setImportBusy(true); setImportMessage(''); setDataError('');
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' }); const first = workbook.SheetNames[0];
      if (!first) throw new Error('Excel faylida varaq topilmadi.');
      const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[first], { defval: '' });
      const norm = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/[\\s_-]+/g, '');
      const get = (row: Record<string, unknown>, keys: string[]) => { const key = Object.keys(row).find(k => keys.includes(norm(k))); return key ? row[key] : ''; };
      const cats = new Map(categories.map(c => [norm(c.name_uz), c.id]));
      const payload = raw.map((row,index) => {
        const name = String(get(row,['nameuz','name','nomi','uzbekchanomi'])).trim(); const ru = String(get(row,['nameru','название','русскоеназвание'])).trim();
        const size = String(get(row,['size','hajmi','размер','объем','объём'])).trim(); const price = Number(String(get(row,['retailprice','price','narxi','цена','розничнаяцена'])).replace(/[\\s,]/g,''));
        if (!name || !size || !Number.isFinite(price) || price <= 0) throw new Error((index+2)+'-qatorda nom, hajm yoki narx noto‘g‘ri.');
        const oldRaw = get(row,['oldprice','eskinarx','стараяцена']); const old = oldRaw === '' ? null : Number(String(oldRaw).replace(/[\\s,]/g,''));
        const cat = norm(get(row,['category','kategoriya','категория']));
        return { name_uz:name,name_ru:ru||name,name_en:name,size,retail_price:price,old_price:old&&Number.isFinite(old)&&old>0?old:null,image_url:String(get(row,['imageurl','rasm','rasmurl'])).trim()||null,category_id:cats.get(cat)||null,is_active:!['false','0','no','нет'].includes(norm(get(row,['isactive','active','faol','активен']))),stock_quantity:0 };
      });
      if (!payload.length) throw new Error('Excel faylida import uchun mahsulot yo‘q.');
      const {error}=await supabase.from('products').insert(payload); if(error) throw error;
      setImportMessage(payload.length+' ta mahsulot yuklandi. Sayt katalogida faol holatda ko‘rinadi.'); await loadData();
    } catch(error) { setDataError(error instanceof Error?error.message:'Excel faylini o‘qishda xatolik.'); } finally { setImportBusy(false); }
  };

  const saveProduct = async (e: FormEvent) => {
    e.preventDefault(); if (!supabase) return;
    const payload = { name_uz: productDraft.name_uz.trim(), name_ru: productDraft.name_ru.trim() || productDraft.name_uz.trim(), name_en: productDraft.name_uz.trim(), size: productDraft.size.trim(), retail_price: Number(productDraft.retail_price), old_price: productDraft.old_price === '' ? null : Number(productDraft.old_price), image_url: productDraft.image_url.trim() || null, category_id: productDraft.category_id || null, is_active: productDraft.is_active, stock_quantity: 0 };
    const result = editingProduct ? await supabase.from('products').update(payload).eq('id', editingProduct) : await supabase.from('products').insert(payload);
    if (result.error) setDataError(result.error.message); else { setActionMessage('Mahsulot saqlandi.'); setProductFormOpen(false); setEditingProduct(null); setProductDraft({ name_uz: '', name_ru: '', size: '', retail_price: '', old_price: '', image_url: '', category_id: '', is_active: true }); await loadData(); }
  };
  const removeProduct = async (id: string) => { if (!supabase || !window.confirm('Mahsulotni o‘chirasizmi?')) return; const { error } = await supabase.from('products').delete().eq('id', id); if (error) setDataError(error.message); else { setActionMessage('Mahsulot o‘chirildi.'); await loadData(); } };
  const saveCategory = async (e: FormEvent) => {
    e.preventDefault(); if (!supabase) return;
    const payload = { name_uz: categoryDraft.name_uz.trim(), name_ru: categoryDraft.name_uz.trim(), name_en: categoryDraft.name_uz.trim(), parent_id: categoryDraft.parent_id || null };
    const result = editingCategory ? await supabase.from('categories').update(payload).eq('id', editingCategory) : await supabase.from('categories').insert({ ...payload, sort_order: categories.length });
    if (result.error) setDataError(result.error.message); else { setActionMessage('Kategoriya saqlandi.'); setCategoryFormOpen(false); setEditingCategory(null); setCategoryDraft({ name_uz: '', parent_id: '' }); await loadData(); }
  };
  const removeCategory = async (id: string) => { if (!supabase || !window.confirm('Kategoriyani o‘chirasizmi?')) return; const { error } = await supabase.from('categories').delete().eq('id', id); if (error) setDataError(error.message); else { setActionMessage('Kategoriya o‘chirildi.'); await loadData(); } };

  const todayOrders = orders.filter(o => new Date(o.created_at).toDateString() === new Date().toDateString());
  const todayRevenue = todayOrders.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + Number(o.total || 0), 0);
  const pendingOrders = orders.filter(o => ['new', 'confirmed', 'preparing'].includes(o.status)).length;
  const completedOrders = orders.filter(o => o.status === 'completed').length;
  const cancelledOrders = orders.filter(o => o.status === 'cancelled').length;
  const activeProducts = products.filter(p => p.is_active).length;
  const hiddenProducts = products.length - activeProducts;
  const averageOrder = orders.length ? orders.reduce((sum, o) => sum + Number(o.total || 0), 0) / orders.length : 0;
  const categoryUsage = categories.map(c => ({ ...c, count: products.filter(p => p.category_id === c.id).length })).sort((a, b) => b.count - a.count);
  const lowStockProducts = products.filter(p => Number((p as Product & { stock_quantity?: number }).stock_quantity ?? 0) <= 5);
  const filteredOrders = useMemo(() => orders.filter(o => [o.customer_name, o.customer_phone, String(o.order_number || '')].join(' ').toLowerCase().includes(search.toLowerCase())), [orders, search]);
  const newOrders = filteredOrders.filter(o => ['new','confirmed','preparing','delivering'].includes(o.status));
  const historicalOrders = filteredOrders.filter(o => ['completed','cancelled'].includes(o.status));
  const visibleOrders = ordersView === 'new' ? newOrders : ordersView === 'history' ? historicalOrders : filteredOrders;
  const notificationOrders = orders.filter(o => ['new','confirmed'].includes(o.status)).slice(0,5);
  const filteredProducts = useMemo(() => products.filter(p => [p.name_ru, p.name_uz].join(' ').toLowerCase().includes(search.toLowerCase())), [products, search]);
  const filteredCustomers = useMemo(() => customers.filter(c => [c.full_name, c.phone || '', String(c.telegram_id || ''), c.telegram_username || ''].join(' ').toLowerCase().includes(search.toLowerCase())), [customers, search]);
  const searchTerm = search.trim().toLowerCase();
  const globalSearchResults = useMemo(() => {
    if (!searchTerm) return [];
    const found: {id:string;title:string;detail:string;page:Page;icon:'order'|'product'|'customer'|'category'}[] = [];
    orders.filter(o=>[o.customer_name,o.customer_phone,String(o.order_number||''),o.id].join(' ').toLowerCase().includes(searchTerm)).slice(0,4).forEach(o=>found.push({id:o.id,title:`Buyurtma #${o.order_number||o.id.slice(0,8)}`,detail:`${o.customer_name} · ${money(Number(o.total))}`,page:'orders',icon:'order'}));
    products.filter(p=>[p.name_uz,p.name_ru].join(' ').toLowerCase().includes(searchTerm)).slice(0,4).forEach(p=>found.push({id:p.id,title:p.name_uz||p.name_ru,detail:`Mahsulot · ${money(Number(p.retail_price))}`,page:'products',icon:'product'}));
    customers.filter(c=>[c.full_name,c.phone||'',String(c.telegram_id||''),c.telegram_username||''].join(' ').toLowerCase().includes(searchTerm)).slice(0,4).forEach(c=>found.push({id:c.id,title:c.full_name||'Mijoz',detail:c.phone||c.telegram_username||'Mijoz profili',page:'customers',icon:'customer'}));
    categories.filter(c=>c.name_uz.toLowerCase().includes(searchTerm)).slice(0,3).forEach(c=>found.push({id:c.id,title:c.name_uz,detail:'Kategoriya',page:'categories',icon:'category'}));
    return found.slice(0,10);
  },[searchTerm,orders,products,customers,categories]);
  const chartDays = useMemo(()=>Array.from({length:7},(_,index)=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(6-index));const key=`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;const rows=orders.filter(o=>{const x=new Date(o.created_at);return x.getFullYear()===d.getFullYear()&&x.getMonth()===d.getMonth()&&x.getDate()===d.getDate()&&o.status!=='cancelled';});return {key,label:new Intl.DateTimeFormat('uz-UZ',{weekday:'short'}).format(d),total:rows.reduce((sum,o)=>sum+Number(o.total||0),0),count:rows.length};}),[orders]);
  const maxChartRevenue = Math.max(1,...chartDays.map(d=>d.total));
  const orderStatusSegments = [{key:'completed',label:'Yakunlangan',count:completedOrders,color:'#36c995'},{key:'pending',label:'Jarayonda',count:pendingOrders,color:'#f3b64e'},{key:'cancelled',label:'Bekor qilingan',count:cancelledOrders,color:'#f07883'}];
  const orderStatusTotal = Math.max(1,orderStatusSegments.reduce((sum,item)=>sum+item.count,0));
  const orderStatusGradient = `conic-gradient(${orderStatusSegments.map((item,index)=>{const before=orderStatusSegments.slice(0,index).reduce((sum,x)=>sum+x.count,0);const start=before/orderStatusTotal*100;const end=(before+item.count)/orderStatusTotal*100;return `${item.color} ${start}% ${end}%`;}).join(',')})`;

  if (checking) return <div className="screen-center"><div className="loader" /><span>TOZA SHOP Admin yuklanmoqda</span></div>;
  if (!user) return <main className="login-screen">
    <div className="login-visual"><div className="login-orb orb-a" /><div className="login-orb orb-b" /><div className="login-brand"><span className="brand-symbol"><Sparkles size={22} /></span><span>TOZA<span>SHOP</span></span></div><div className="login-copy"><span className="eyebrow light">ADMINISTRATOR PLATFORMASI</span><h1>Biznesingiz<br /><em>nazorat ostida.</em></h1><p>Buyurtmalar, mahsulotlar va mijozlar — barchasi yagona boshqaruv markazida.</p></div><div className="login-bottom">TOZA SHOP UZ <span>•</span> PREMIUM MANAGEMENT</div></div>
    <div className="login-panel"><div className="login-form-wrap"><div className="mobile-brand"><span className="brand-symbol"><Sparkles size={20} /></span> TOZA<span>SHOP</span></div><span className="eyebrow">XUSH KELIBSIZ</span><h2>Tizimga kirish</h2><p className="muted">Administrator hisobingiz orqali davom eting.</p><form onSubmit={signIn}><label>Email manzil<input type="email" autoComplete="username" placeholder="admin@example.com" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} required /></label><label>Parol<input type="password" autoComplete="current-password" placeholder="••••••••••" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} required /></label>{loginError && <div className="form-error">{loginError}</div>}<button className="primary-btn full" disabled={checking}>{checking ? 'Tekshirilmoqda…' : 'Xavfsiz kirish'} <ChevronRight size={17} /></button></form><div className="secure-note"><ShieldCheck size={15} /> Himoyalangan administrator kirishi</div></div><div className="login-footer">© 2026 TOZA SHOP. Barcha huquqlar himoyalangan.</div></div>
  </main>;

  const title = nav.find(n => n.id === page)?.label || 'Umumiy ko‘rinish';
  const groupedNav = ['ISH JARAYONI', 'KATALOG', 'BOSHQARUV', 'BIZNES BOSHQARUVI'];
  const statCards = [
    { label: 'Bugungi savdo', value: money(todayRevenue), note: 'Bugun qabul qilingan buyurtmalar', icon: CreditCard, tone: 'green' },
    { label: 'Buyurtmalar', value: String(todayOrders.length), note: 'Bugun kelib tushgan', icon: ShoppingBag, tone: 'blue' },
    { label: 'Kutilayotgan', value: String(pendingOrders), note: 'Jarayonda bo‘lgan buyurtmalar', icon: Activity, tone: 'amber' },
    { label: 'Faol mahsulotlar', value: String(activeProducts), note: `${hiddenProducts} ta yashirilgan`, icon: Boxes, tone: 'violet' },
  ];

  const tableOrders = (rows: Order[]) => <div className="table-wrap"><table><thead><tr><th>BUYURTMA</th><th>MIJOZ</th><th>SANA</th><th>SUMMA</th><th>HOLATI</th></tr></thead><tbody>{rows.map(o => <tr key={o.id}><td><strong>#{o.order_number || o.id.slice(0, 8)}</strong></td><td><div className="cell-main">{o.customer_name}</div><div className="cell-sub">{o.customer_phone}</div></td><td>{date(o.created_at)}</td><td className="amount">{money(Number(o.total))}</td><td><select value={o.status} onChange={e => void updateOrderStatus(o.id, e.target.value)}>{Object.entries(statusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></td></tr>)}</tbody></table>{rows.length === 0 && <div className="empty-state">Hozircha buyurtmalar mavjud emas.</div>}</div>;

  const content = () => {
    if (['finance','campaigns','inventory','crm','staff','reports'].includes(page)) return <BusinessModules page={page} language={language} />;
    if (page === 'overview') return <>
      <section className="welcome-card"><div><span className="eyebrow light">TOZA SHOP • BOSHqaruv markazi</span><h2>Xayrli kun, {profileName.split(' ')[0]} <span>✦</span></h2><p>Bugungi biznes holatingizni bir qarashda kuzating.</p></div><div className="welcome-art"><div className="art-ring ring-one" /><div className="art-ring ring-two" /><Sparkles size={54} strokeWidth={1.1} /></div></section>
      <section className="stats-grid">{statCards.map(s => <article className="stat-card" key={s.label}><div className="stat-top"><span>{s.label}</span><span className={'stat-icon ' + s.tone}><s.icon size={18} /></span></div><strong>{s.value}</strong><small>{s.note}</small></article>)}</section>
      <section className="dashboard-charts">
        <article className="panel chart-panel revenue-chart"><div className="panel-heading"><div><h3>Haftalik savdo dinamikasi</h3><p>Oxirgi 7 kun · bekor qilingan buyurtmalar hisoblanmagan</p></div><span className="chart-period">7 KUN</span></div><div className="chart-total"><strong>{money(chartDays.reduce((sum,d)=>sum+d.total,0))}</strong><span>7 kunlik tushum</span></div><div className="bar-chart" role="img" aria-label="Oxirgi yetti kunlik savdo grafigi">{chartDays.map(day=><div className="bar-column" key={day.key}><div className="bar-track"><span className="bar-fill" style={{height:`${day.total/maxChartRevenue*100}%`}} title={money(day.total)} /></div><strong>{day.count}</strong><small>{day.label}</small></div>)}</div></article>
        <article className="panel chart-panel status-chart"><div className="panel-heading"><div><h3>Buyurtmalar holati</h3><p>Yuklangan buyurtmalar kesimida</p></div><Activity size={18}/></div><div className="status-chart-layout"><div className="donut-chart" style={{background:orderStatusGradient}}><div><strong>{orders.length}</strong><small>buyurtma</small></div></div><div className="chart-legend">{orderStatusSegments.map(item=><div key={item.key}><i style={{background:item.color}}/><span>{item.label}</span><strong>{item.count}</strong></div>)}</div></div></article>
      </section>
      <section className="dashboard-insights">
        <article className="panel"><div className="panel-heading"><div><h3>Buyurtmalar tahlili</h3><p>Oxirgi yuklangan 100 ta buyurtma</p></div><Activity size={18}/></div>
          <div className="dashboard-metric"><span>Yakunlangan</span><strong>{completedOrders}</strong></div>
          <div className="dashboard-metric"><span>Bekor qilingan</span><strong>{cancelledOrders}</strong></div>
          <div className="dashboard-metric"><span>O‘rtacha buyurtma</span><strong>{money(averageOrder)}</strong></div>
        </article>
        <article className="panel"><div className="panel-heading"><div><h3>Katalog nazorati</h3><p>Mahsulotlar va kategoriyalar</p></div><Boxes size={18}/></div>
          <div className="dashboard-metric"><span>Faol mahsulotlar</span><strong>{activeProducts}</strong></div>
          <div className="dashboard-metric"><span>Yashirilgan mahsulotlar</span><strong>{hiddenProducts}</strong></div>
          <div className="dashboard-metric"><span>Kategoriyalar</span><strong>{categories.length}</strong></div>
          <div className="dashboard-metric"><span>Kam qolgan mahsulotlar (1–5 dona)</span><strong>{lowStockProducts.length}</strong></div>
        </article>
        <article className="panel"><div className="panel-heading"><div><h3>Kategoriyalar reytingi</h3><p>Mahsulotlar soni bo‘yicha</p></div><FolderTree size={18}/></div>
          {categoryUsage.slice(0,5).map(c => <div className="dashboard-metric" key={c.id}><span>{c.name_uz}</span><strong>{c.count} ta</strong></div>)}
          {categoryUsage.length === 0 && <div className="empty-state">Hozircha kategoriyalar mavjud emas.</div>}
        </article>
      </section>
      <section className="content-grid"><article className="panel recent-panel"><div className="panel-heading"><div><h3>So‘nggi buyurtmalar</h3><p>Do‘konga kelib tushgan oxirgi buyurtmalar</p></div><button className="quiet-btn" onClick={() => setPage('orders')}>Barchasi <ChevronRight size={15} /></button></div>{tableOrders(orders.slice(0, 6))}</article><article className="panel quick-panel"><div className="panel-heading"><div><h3>Tezkor ma’lumot</h3><p>Do‘kon faoliyati</p></div><ChartNoAxesCombined size={19} /></div><div className="quick-row"><span className="quick-icon green"><Package size={17} /></span><div><strong>{products.filter(p => p.is_active).length} ta faol</strong><small>Mahsulotlar</small></div><span className="quick-value">{products.length}</span></div><div className="quick-row"><span className="quick-icon blue"><FolderTree size={17} /></span><div><strong>{categories.length} ta bo‘lim</strong><small>Kategoriyalar</small></div><span className="quick-value">{categories.filter(c => !c.parent_id).length} asosiy</span></div><div className="quick-row"><span className="quick-icon violet"><Users size={17} /></span><div><strong>{customers.length} ta mijoz</strong><small>Ro‘yxatdan o‘tgan</small></div><span className="quick-value"><ArrowUpRight size={15} /></span></div><div className="quick-tip"><Sparkles size={16} /><span>Ma’lumotlar Supabase bilan avtomatik sinxronlanadi.</span></div></article></section>
    </>;
    if (page === 'orders') return <section className="panel page-panel"><div className="panel-heading"><div><h3>Buyurtmalar boshqaruvi</h3><p>Yangi buyurtmalar va yakunlangan tarix alohida ko‘rsatiladi.</p></div><span className="count-pill">{filteredOrders.length} ta</span></div><div className="order-tabs"><button className={ordersView==='new'?'active':''} onClick={()=>setOrdersView('new')}>Yangi / jarayonda <b>{newOrders.length}</b></button><button className={ordersView==='history'?'active':''} onClick={()=>setOrdersView('history')}>Tarix <b>{historicalOrders.length}</b></button><button className={ordersView==='all'?'active':''} onClick={()=>setOrdersView('all')}>Barchasi <b>{filteredOrders.length}</b></button></div>{tableOrders(visibleOrders)}</section>;
    if (page === 'products') return <section className="panel page-panel">
      <div className="panel-heading"><div><h3>Mahsulotlar katalogi</h3><p>Mahsulot qo‘shish, tahrirlash va o‘chirish</p></div><div className="product-import-actions"><button type="button" className="quiet-btn" onClick={downloadProductTemplate}><Download size={15}/> Excel shablon</button><label className="quiet-btn import-file-btn"><Upload size={15}/>{importBusy?"Yuklanmoqda…":"Excel yuklash"}<input type="file" accept=".xlsx,.xls,.csv" disabled={importBusy} onChange={e=>{void importProductsExcel(e.target.files?.[0]);e.currentTarget.value="";}}/></label><button className="primary-btn" onClick={() => { setEditingProduct(null); setProductDraft({ name_uz: '', name_ru: '', size: '', retail_price: '', old_price: '', image_url: '', category_id: '', is_active: true }); setProductFormOpen(true); }}><Plus size={15}/> Mahsulot qo‘shish</button></div></div>
      {productFormOpen && <form className="admin-edit-form" onSubmit={saveProduct}><h3>{editingProduct ? 'Mahsulotni tahrirlash' : 'Yangi mahsulot'}</h3>
        <label>O‘zbekcha nom<input required value={productDraft.name_uz} onChange={e => setProductDraft(v => ({ ...v, name_uz: e.target.value }))}/></label>
        <label>Ruscha nom<input value={productDraft.name_ru} onChange={e => setProductDraft(v => ({ ...v, name_ru: e.target.value }))}/></label>
        <div className="admin-edit-grid"><label>Hajmi<input value={productDraft.size} onChange={e => setProductDraft(v => ({ ...v, size: e.target.value }))}/></label><label>Narxi (so‘m)<input required type="number" min="0" value={productDraft.retail_price} onChange={e => setProductDraft(v => ({ ...v, retail_price: e.target.value }))}/></label><label>Eski narx<input type="number" min="0" value={productDraft.old_price} onChange={e => setProductDraft(v => ({ ...v, old_price: e.target.value }))}/></label><label>Rasm URL<input type="url" value={productDraft.image_url} onChange={e => setProductDraft(v => ({ ...v, image_url: e.target.value }))}/></label></div>
        <label>Kategoriya<select value={productDraft.category_id} onChange={e => setProductDraft(v => ({ ...v, category_id: e.target.value }))}><option value="">Tanlanmagan</option>{categories.map(cat => <option key={cat.id} value={cat.id}>{cat.name_uz}</option>)}</select></label>
        <label className="admin-check"><input type="checkbox" checked={productDraft.is_active} onChange={e => setProductDraft(v => ({ ...v, is_active: e.target.checked }))}/> Saytda faol</label>
        <div className="page-actions"><button className="primary-btn" disabled={loading}><Save size={15}/> Saqlash</button><button type="button" className="quiet-btn" onClick={() => setProductFormOpen(false)}>Bekor qilish</button></div>
      </form>}
      {actionMessage && <div className="settings-note">{actionMessage}</div>}{importMessage && <div className="settings-note">{importMessage}</div>}
      <div className="table-wrap"><table><thead><tr><th>MAHSULOT</th><th>HAJMI</th><th>NARXI</th><th>HOLATI</th><th>AMAL</th></tr></thead><tbody>{filteredProducts.map(p => <tr key={p.id}><td><div className="product-cell">{p.image_url ? <img src={p.image_url} alt="" /> : <span className="product-placeholder"><Package size={17} /></span>}<div><strong>{p.name_ru || p.name_uz}</strong><small>{p.name_uz}</small></div></div></td><td>{p.size || '—'}</td><td className="amount">{money(Number(p.retail_price))}</td><td><span className={'status ' + (p.is_active ? 'status-completed' : 'status-cancelled')}>{p.is_active ? 'Faol' : 'Yashirilgan'}</span></td><td><button className="quiet-btn" onClick={() => { setEditingProduct(p.id); setProductDraft({ name_uz: p.name_uz || '', name_ru: p.name_ru || '', size: p.size || '', retail_price: String(p.retail_price), old_price: p.old_price == null ? '' : String(p.old_price), image_url: p.image_url || '', category_id: p.category_id || '', is_active: p.is_active }); setProductFormOpen(true); }}><Pencil size={14}/></button> <button className="quiet-btn" onClick={() => void removeProduct(p.id)}><Trash2 size={14}/></button></td></tr>)}</tbody></table>{filteredProducts.length === 0 && <div className="empty-state">Mahsulot topilmadi.</div>}</div></section>;
    if (page === 'categories') return <section className="panel page-panel">
      <div className="panel-heading"><div><h3>Kategoriyalar</h3><p>Asosiy va ichki kategoriyalar</p></div><button className="primary-btn" onClick={() => { setEditingCategory(null); setCategoryDraft({ name_uz: '', parent_id: '' }); setCategoryFormOpen(true); }}><Plus size={15}/> Kategoriya qo‘shish</button></div>
      {categoryFormOpen && <form className="admin-edit-form" onSubmit={saveCategory}><h3>{editingCategory ? 'Kategoriyani tahrirlash' : 'Yangi kategoriya'}</h3><label>Nomi<input required value={categoryDraft.name_uz} onChange={e => setCategoryDraft(v => ({ ...v, name_uz: e.target.value }))}/></label><label>Asosiy kategoriya<select value={categoryDraft.parent_id} onChange={e => setCategoryDraft(v => ({ ...v, parent_id: e.target.value }))}><option value="">Asosiy bo‘lim</option>{categories.filter(cat => !cat.parent_id && cat.id !== editingCategory).map(cat => <option key={cat.id} value={cat.id}>{cat.name_uz}</option>)}</select></label><div className="page-actions"><button className="primary-btn"><Save size={15}/> Saqlash</button><button type="button" className="quiet-btn" onClick={() => setCategoryFormOpen(false)}>Bekor qilish</button></div></form>}
      {actionMessage && <div className="settings-note">{actionMessage}</div>}
      <div className="category-list">{categories.filter(c => !c.parent_id).map(root => <div className="category-group" key={root.id}><div className="category-root"><FolderTree size={18}/><strong>{root.name_uz}</strong><span>{categories.filter(c => c.parent_id === root.id).length} ta ichki bo‘lim</span><button className="quiet-btn" onClick={() => { setEditingCategory(root.id); setCategoryDraft({ name_uz: root.name_uz, parent_id: '' }); setCategoryFormOpen(true); }}>Tahrirlash</button><button className="quiet-btn" onClick={() => void removeCategory(root.id)}>O‘chirish</button></div>{categories.filter(c => c.parent_id === root.id).map(child => <div className="category-child" key={child.id}><span>↳</span>{child.name_uz}<button className="quiet-btn" onClick={() => { setEditingCategory(child.id); setCategoryDraft({ name_uz: child.name_uz, parent_id: child.parent_id || '' }); setCategoryFormOpen(true); }}>Tahrirlash</button><button className="quiet-btn" onClick={() => void removeCategory(child.id)}>O‘chirish</button></div>)}</div>)}</div></section>;
    if (page === 'customers') return <section className="panel page-panel"><div className="panel-heading"><div><h3>Barcha ro‘yxatdan o‘tgan mijozlar</h3><p>Telegram orqali ro‘yxatdan o‘tgan barcha mijozlar</p></div><span className="count-pill">{filteredCustomers.length} / {customers.length} ta</span></div><div className="table-wrap"><table><thead><tr><th>MIJOZ</th><th>TELEGRAM ID</th><th>TELEGRAM</th><th>TELEFON</th><th>RO‘YXATDAN O‘TGAN</th></tr></thead><tbody>{filteredCustomers.map(c => <tr key={c.id}><td><div className="customer-cell"><span>{(c.full_name || 'M').slice(0, 1).toUpperCase()}</span><strong>{c.full_name || 'Ismsiz mijoz'}</strong></div></td><td className="amount">{c.telegram_id ?? '—'}</td><td>{c.telegram_username ? '@' + c.telegram_username : '—'}</td><td>{c.phone || '—'}</td><td>{c.created_at ? date(c.created_at) : '—'}</td></tr>)}</tbody></table>{filteredCustomers.length === 0 && <div className="empty-state">Mijoz topilmadi.</div>}</div></section>;
    return <section className="panel page-panel settings-panel"><div className="panel-heading"><div><h3>Tizim sozlamalari</h3><p>Administrator muhiti va ulanishlar</p></div><Settings size={20} /></div><div className="setting-row"><div><strong>Ma’lumotlar bazasi</strong><small>Supabase loyihasiga ulanish</small></div><span className="connection"><i /> Ulangan</span></div><div className="setting-row"><div><strong>Administrator</strong><small>{user.email}</small></div><span className="role-pill"><ShieldCheck size={14} /> Admin</span></div><div className="setting-row"><div><strong>Interfeys</strong><small>iOS Liquid Glass · 0.2.2</small></div><span className="count-pill">v{APP_VERSION}</span></div><div className="settings-note"><CircleHelp size={17} /><p>Bu mustaqil admin ilovasi mavjud Mini App bilan bir xil Supabase loyihasidan foydalanadi. Xavfsizlik RLS siyosatlari va administrator roli orqali ta’minlanadi.</p></div></section>;
  };

  return <div className="admin-shell">
    {mobileNav && <button className="mobile-scrim" aria-label="Menyuni yopish" onClick={() => setMobileNav(false)} />}
    <aside className={'sidebar ' + (mobileNav ? 'sidebar-open' : '')}><div className="sidebar-brand"><span className="brand-symbol"><Sparkles size={20} /></span><span>TOZA<span>SHOP</span><small>ADMIN</small></span><button className="sidebar-close" onClick={() => setMobileNav(false)}><X size={18} /></button></div><div className="workspace-switch"><span className="workspace-mark">T</span><div><strong>TOZA SHOP UZ</strong><small>Asosiy do‘kon</small></div><ChevronDown size={15} /></div><nav>{groupedNav.map(group => <div className="nav-group" key={group}><span className="nav-caption">{group}</span>{nav.filter(n => n.group === group).map(item => <button key={item.id} className={'nav-item ' + (page === item.id ? 'active' : '')} onClick={() => { setPage(item.id); setSearch(''); setMobileNav(false); }}><item.icon size={18} strokeWidth={1.8} /><span>{item.label}</span>{item.id === 'orders' && pendingOrders > 0 && <i>{pendingOrders}</i>}</button>)}</div>)}</nav><div className="sidebar-bottom"><button className="help-card" onClick={()=>{setPage("settings");setMobileNav(false);}}><span><CircleHelp size={17} /></span><strong>Yordam kerakmi?</strong><small>Admin tizimi bo‘yicha qo‘llanma</small></button><button className="user-card" onClick={signOut}><span className="avatar">{profileName.slice(0, 1).toUpperCase()}</span><span className="user-info"><strong>{profileName}</strong><small>Administrator</small></span><LogOut size={16} /></button></div></aside>
    <main className="main-area"><header className="topbar"><div className="topbar-left"><button className="mobile-menu" onClick={() => setMobileNav(true)}><Menu size={20} /></button><div className="breadcrumbs"><span>TOZA SHOP</span><ChevronRight size={14} /><strong>{title}</strong></div></div><div className="topbar-actions"><div className="theme-language"><button className={theme === "dark" ? "selected" : ""} onClick={() => setTheme("dark")} title="Dark mode">☾</button><button className={theme === "light" ? "selected" : ""} onClick={() => setTheme("light")} title="Light mode">☼</button><button className={language === "uz" ? "selected" : ""} onClick={() => setLanguage("uz")}>UZ</button><button className={language === "ru" ? "selected" : ""} onClick={() => setLanguage("ru")}>RU</button></div><label className="global-search"><Search size={16} /><input id="admin-global-search" placeholder="Buyurtma, mahsulot, mijoz..." value={search} onChange={e => setSearch(e.target.value)} onFocus={()=>setSearchFocused(true)} onBlur={()=>window.setTimeout(()=>setSearchFocused(false),160)} onKeyDown={e=>{if(e.key==="Escape"){setSearch("");setSearchFocused(false);(e.currentTarget as HTMLInputElement).blur();}if(e.key==="Enter"&&globalSearchResults[0]){setPage(globalSearchResults[0].page);setSearch("");setSearchFocused(false);}}}/>{search&&<button type="button" className="search-clear" aria-label="Qidiruvni tozalash" onMouseDown={e=>e.preventDefault()} onClick={()=>setSearch("")}><X size={13}/></button>}<kbd>⌘ K</kbd>{searchFocused&&searchTerm&&<div className="global-search-results">{globalSearchResults.length?globalSearchResults.map(result=><button type="button" key={result.icon+result.id} onMouseDown={e=>e.preventDefault()} onClick={()=>{setPage(result.page);setSearch("");setSearchFocused(false);}}><span className="search-result-icon">{result.icon==="order"?"#":result.icon==="product"?"▣":result.icon==="customer"?"◉":"▦"}</span><span><strong>{result.title}</strong><small>{result.detail}</small></span><ChevronRight size={14}/></button>):<p>Hech narsa topilmadi.</p>}</div>}</label><div className="header-popover-wrap"><button className="top-icon notification" title="Bildirishnomalar" onClick={()=>{setNotificationsOpen(v=>!v);setAccountOpen(false);}}><Bell size={17}/>{notificationOrders.length>0&&<i/>}</button>{notificationsOpen&&<div className="header-popover"><strong>Yangi bildirishnomalar</strong>{notificationOrders.length?notificationOrders.map(o=><button key={o.id} onClick={()=>{setPage("orders");setOrdersView("new");setNotificationsOpen(false);}}>#{o.order_number||o.id.slice(0,8)} · {o.customer_name}<small>{money(Number(o.total))} · {statusLabel[o.status]||o.status}</small></button>):<p>Yangi bildirishnoma yo‘q.</p>}<button className="popover-link" onClick={()=>{setPage("orders");setOrdersView("new");setNotificationsOpen(false);}}>Yangi buyurtmalarni ko‘rish</button></div>}</div><div className="header-popover-wrap"><button className="top-avatar avatar-trigger" onClick={()=>{setAccountOpen(v=>!v);setNotificationsOpen(false);}}>{profileName.slice(0,1).toUpperCase()}</button>{accountOpen&&<div className="header-popover account-popover"><strong>{profileName}</strong><small>{user.email}</small><button onClick={()=>{setPage("settings");setAccountOpen(false);}}>Hisob va sozlamalar</button><button className="popover-danger" onClick={()=>void signOut()}><LogOut size={14}/> Admin panelidan chiqish</button></div>}</div></div></header><div className="page-content"><div className="page-title-row"><div><span className="eyebrow">TOZA SHOP / ADMIN</span><h1>{title}</h1><p>{page === 'overview' ? 'Do‘koningizning bugungi holati va asosiy ko‘rsatkichlari.' : title + ' bo‘limini boshqarish va kuzatish.'}</p></div><div className="page-actions"><span className="live-indicator"><i /> Jonli ma’lumotlar</span></div></div>{dataError && <div className="data-error"><ShieldCheck size={16} /> {dataError}</div>}{content()}<footer className="app-footer"><span>© 2026 TOZA SHOP UZ</span><span>Premium Admin <b>•</b> v{APP_VERSION}</span></footer></div></main>
  </div>;
}
