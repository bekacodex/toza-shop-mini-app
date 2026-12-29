import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const allowedStatuses=["new","confirmed","preparing","delivering","completed","cancelled"];
const labels:Record<string,string>={new:"Yangi",confirmed:"Qabul qilindi",preparing:"Tayyorlanmoqda",delivering:"Yetkazilmoqda",completed:"Yakunlandi",cancelled:"Bekor qilindi"};
const escapeHtml=(v:unknown)=>String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]??c));
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return new Response("Method not allowed",{status:405,headers:cors});
 try{
  const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),token=Deno.env.get("TELEGRAM_BOT_TOKEN"),group=Deno.env.get("TELEGRAM_CHAT_ID");
  if(!url||!anon||!service||!token||!group)throw new Error("Server secrets are not configured.");
  const auth=req.headers.get("Authorization");if(!auth)return new Response(JSON.stringify({error:"Unauthorized"}),{status:401,headers:{...cors,"Content-Type":"application/json"}});
  const client=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:userData,error:userError}=await client.auth.getUser();if(userError||!userData.user)return new Response(JSON.stringify({error:"Unauthorized"}),{status:401,headers:{...cors,"Content-Type":"application/json"}});
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:profile}=await admin.from("profiles").select("role").eq("id",userData.user.id).maybeSingle();
  if(profile?.role!=="admin")return new Response(JSON.stringify({error:"Forbidden"}),{status:403,headers:{...cors,"Content-Type":"application/json"}});
  const body=await req.json(),orderId=body.order_id,status=body.status;if(typeof orderId!=="string"||!allowedStatuses.includes(status))throw new Error("Invalid order or status.");
  const {data:order,error:orderError}=await admin.from("orders").update({status}).eq("id",orderId).select("id,order_number,customer_id,status").single();
  if(orderError||!order)throw new Error("Order status could not be updated.");
  const [{data:customer},{data:items}]=await Promise.all([admin.from("profiles").select("telegram_id").eq("id",order.customer_id).maybeSingle(),admin.from("order_items").select("product_name,quantity,line_total").eq("order_id",orderId)]);
  const api=async(method:string,payload:Record<string,unknown>)=>{const response=await fetch("https://api.telegram.org/bot"+token+"/"+method,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const result=await response.json();if(!response.ok||!result.ok)throw new Error("Telegram "+method+" failed.");return result;};
  const label=order.order_number||order.id.slice(0,8),lines=(items||[]).map(i=>"• "+escapeHtml(i.product_name)+" × "+Number(i.quantity)+" — "+Number(i.line_total).toLocaleString("uz-UZ")+" so‘m").join("\n");
  await api("sendMessage",{chat_id:group,text:"🔔 <b>TOZA SHOP — BUYURTMA STATUSI YANGILANDI</b>\n🧾 Buyurtma: <b>#"+label+"</b>\n📌 Yangi holat: <b>"+labels[status]+"</b>\n\n"+(lines||"Mahsulotlar ro‘yxati mavjud emas."),parse_mode:"HTML"});
  let customerNotified=false;if(customer?.telegram_id){try{await api("sendMessage",{chat_id:customer.telegram_id,text:"🛍 <b>TOZA SHOP — Buyurtma #"+label+"</b>\nBuyurtmangiz holati: <b>"+labels[status]+"</b>",parse_mode:"HTML"});customerNotified=true;}catch(error){console.warn("Customer Telegram DM could not be delivered",error);}}
  return new Response(JSON.stringify({ok:true,group_notified:true,customer_notified:customerNotified}),{headers:{...cors,"Content-Type":"application/json"}});
 }catch(error){return new Response(JSON.stringify({error:error instanceof Error?error.message:"Unexpected error"}),{status:400,headers:{...cors,"Content-Type":"application/json"}});}
});
