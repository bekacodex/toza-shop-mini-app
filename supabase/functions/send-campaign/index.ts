import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const escapeHtml=(value:unknown)=>String(value??"").replace(/[&<>"]/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]??c));

Deno.serve(async(req)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
  if(req.method!=="POST")return new Response("Method not allowed",{status:405,headers:corsHeaders});
  try{
    const supabaseUrl=Deno.env.get("SUPABASE_URL");
    const anonKey=Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const botToken=Deno.env.get("TELEGRAM_BOT_TOKEN");
    const contactUrl=Deno.env.get("TOZA_SHOP_CONTACT_URL")||"";
    const channelUrl=Deno.env.get("TOZA_SHOP_CHANNEL_URL")||"";
    if(!supabaseUrl||!anonKey||!serviceRoleKey||!botToken)throw new Error("Server secrets are not configured.");
    const authHeader=req.headers.get("Authorization");
    if(!authHeader)return new Response(JSON.stringify({error:"Unauthorized"}),{status:401,headers:{...corsHeaders,"Content-Type":"application/json"}});
    const userClient=createClient(supabaseUrl,anonKey,{global:{headers:{Authorization:authHeader}},auth:{persistSession:false,autoRefreshToken:false}});
    const {data:userData,error:userError}=await userClient.auth.getUser();
    if(userError||!userData.user)return new Response(JSON.stringify({error:"Unauthorized"}),{status:401,headers:{...corsHeaders,"Content-Type":"application/json"}});
    const admin=createClient(supabaseUrl,serviceRoleKey,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:actor}=await admin.from("profiles").select("role").eq("id",userData.user.id).maybeSingle();
    if(actor?.role!=="admin")return new Response(JSON.stringify({error:"Forbidden"}),{status:403,headers:{...corsHeaders,"Content-Type":"application/json"}});
    const {kind,message,photo_url,product_url}=await req.json();
    if(!["new_products","promotions"].includes(kind))throw new Error("Invalid campaign type.");
    if(typeof message!=="string"||!message.trim()||message.length>3500)throw new Error("Message must contain 1–3500 characters.");
    if(photo_url&&(!/^https:\/\//i.test(photo_url)))throw new Error("Photo URL must use HTTPS.");
    if(product_url&&(!/^https:\/\//i.test(product_url)))throw new Error("Product URL must use HTTPS.");

    const prefColumn=kind==="new_products"?"new_products":"promotions";
    const {data:prefs,error:prefsError}=await admin.from("customer_notification_preferences").select("customer_id").eq(prefColumn,true);
    if(prefsError)throw prefsError;
    const ids=(prefs||[]).map(x=>x.customer_id);
    if(!ids.length)return new Response(JSON.stringify({sent:0,failed:0,message:"No opted-in customers."}),{headers:{...corsHeaders,"Content-Type":"application/json"}});
    const {data:customers,error:customersError}=await admin.from("profiles").select("telegram_id").in("id",ids).not("telegram_id","is",null);
    if(customersError)throw customersError;
    let sent=0,failed=0;
    const buttons:Record<string,string>[]=[];
    if(product_url)buttons.push({text:"🛍 Mahsulotni ko‘rish",url:product_url});
    if(contactUrl)buttons.push({text:"☎️ Biz bilan bog‘lanish",url:contactUrl});
    if(channelUrl)buttons.push({text:"📣 TOZA SHOP kanali",url:channelUrl});
    const replyMarkup=buttons.length?{inline_keyboard:buttons.map(button=>[button])}:undefined;
    for(const customer of customers||[]){
      const chatId=customer.telegram_id;
      if(!chatId)continue;
      const method=photo_url?"sendPhoto":"sendMessage";
      const payload=photo_url
        ?{chat_id:chatId,photo:photo_url,caption:escapeHtml(message.trim()),parse_mode:"HTML",reply_markup:replyMarkup}
        :{chat_id:chatId,text:escapeHtml(message.trim()),parse_mode:"HTML",reply_markup:replyMarkup};
      try{
        const response=await fetch(`https://api.telegram.org/bot${botToken}/${method}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
        const result=await response.json();
        if(response.ok&&result.ok)sent++;else failed++;
      }catch{failed++;}
    }
    return new Response(JSON.stringify({sent,failed,total:(customers||[]).length}),{headers:{...corsHeaders,"Content-Type":"application/json"}});
  }catch(error){
    return new Response(JSON.stringify({error:error instanceof Error?error.message:"Unexpected error"}),{status:400,headers:{...corsHeaders,"Content-Type":"application/json"}});
  }
});
