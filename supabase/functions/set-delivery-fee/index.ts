import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const money=(n:number)=>new Intl.NumberFormat("uz-UZ").format(n)+" so‘m";

Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return new Response("Method not allowed",{status:405,headers:corsHeaders});
 try{
  const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),token=Deno.env.get("TELEGRAM_BOT_TOKEN");
  if(!url||!anon||!service||!token)throw new Error("Server secrets are not configured.");
  const auth=req.headers.get("Authorization");if(!auth)return new Response(JSON.stringify({error:"Unauthorized"}),{status:401,headers:{...corsHeaders,"Content-Type":"application/json"}});
  const client=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:userData,error:userError}=await client.auth.getUser();if(userError||!userData.user)return new Response(JSON.stringify({error:"Unauthorized"}),{status:401,headers:{...corsHeaders,"Content-Type":"application/json"}});
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:profile}=await admin.from("profiles").select("role").eq("id",userData.user.id).maybeSingle();
  if(profile?.role!=="admin")return new Response(JSON.stringify({error:"Forbidden"}),{status:403,headers:{...corsHeaders,"Content-Type":"application/json"}});
  const {order_id,delivery_fee}=await req.json();
  if(typeof order_id!=="string"||!Number.isFinite(Number(delivery_fee))||Number(delivery_fee)<0)throw new Error("Invalid order or delivery fee.");
  const {data:order,error:orderError}=await admin.from("orders").select("id,order_number,customer_id,subtotal,total").eq("id",order_id).single();
  if(orderError||!order)throw orderError||new Error("Order not found.");
  const subtotal=Number(order.subtotal??order.total);
  const {data:setting}=await admin.from("shop_settings").select("numeric_value").eq("setting_key","free_delivery_minimum").maybeSingle();
  const threshold=Number(setting?.numeric_value??200000);
  const fee=subtotal>=threshold?0:Number(delivery_fee);
  const total=subtotal+fee;
  const {error:updateError}=await admin.from("orders").update({delivery_fee:fee,total}).eq("id",order_id);
  if(updateError)throw updateError;
  const {data:customer}=await admin.from("profiles").select("telegram_id").eq("id",order.customer_id).maybeSingle();
  if(customer?.telegram_id){
   const contact=Deno.env.get("TOZA_SHOP_CONTACT_URL")||"";
   const channel=Deno.env.get("TOZA_SHOP_CHANNEL_URL")||"";
   const rows=[];if(contact)rows.push([{text:"☎️ Biz bilan bog‘lanish",url:contact}]);if(channel)rows.push([{text:"📣 TOZA SHOP kanali",url:channel}]);
   const label=order.order_number||order.id.slice(0,8);
   const response=await fetch(`https://api.telegram.org/bot${token}/sendMessage`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
    chat_id:customer.telegram_id,
    text:`🚚 <b>TOZA SHOP — Buyurtma #${label}</b>\nYetkazib berish: <b>${money(fee)}</b>\nYakuniy summa: <b>${money(total)}</b>`,
    parse_mode:"HTML",
    ...(rows.length?{reply_markup:{inline_keyboard:rows}}:{})
   })});
   const result=await response.json();if(!response.ok||!result.ok)throw new Error("Delivery fee saved, but Telegram message could not be sent.");
  }
  return new Response(JSON.stringify({ok:true,delivery_fee:fee,total}),{headers:{...corsHeaders,"Content-Type":"application/json"}});
 }catch(error){return new Response(JSON.stringify({error:error instanceof Error?error.message:"Unexpected error"}),{status:400,headers:{...corsHeaders,"Content-Type":"application/json"}});}
});
