import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const corsHeaders={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return new Response("Method not allowed",{status:405,headers:corsHeaders});
 try{
  const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),token=Deno.env.get("TELEGRAM_BOT_TOKEN"),secret=Deno.env.get("TELEGRAM_WEBHOOK_SECRET");
  if(!url||!anon||!service||!token||!secret)throw new Error("Webhook secrets are not configured.");
  const auth=req.headers.get("Authorization");if(!auth)return new Response(JSON.stringify({error:"Unauthorized"}),{status:401,headers:{...corsHeaders,"Content-Type":"application/json"}});
  const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:userData,error:userError}=await userClient.auth.getUser();if(userError||!userData.user)return new Response(JSON.stringify({error:"Unauthorized"}),{status:401,headers:{...corsHeaders,"Content-Type":"application/json"}});
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:profile}=await admin.from("profiles").select("role").eq("id",userData.user.id).maybeSingle();
  if(profile?.role!=="admin")return new Response(JSON.stringify({error:"Forbidden"}),{status:403,headers:{...corsHeaders,"Content-Type":"application/json"}});
  const {action}=await req.json();
  if(!["info","set"].includes(action))throw new Error("Invalid action.");
  const endpoint=`https://api.telegram.org/bot${token}/${action==="info"?"getWebhookInfo":"setWebhook"}`;
  const payload=action==="set"?{url:`${url}/functions/v1/telegram-bot-webhook`,secret_token:secret,allowed_updates:["message","callback_query"],drop_pending_updates:false}:undefined;
  const response=await fetch(endpoint,{method:action==="set"?"POST":"GET",...(payload?{headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}:{})});
  const result=await response.json();if(!response.ok||!result.ok)throw new Error("Telegram webhook operation failed.");
  return new Response(JSON.stringify({ok:true,action,result:result.result}),{headers:{...corsHeaders,"Content-Type":"application/json"}});
 }catch(error){return new Response(JSON.stringify({error:error instanceof Error?error.message:"Unexpected error"}),{status:400,headers:{...corsHeaders,"Content-Type":"application/json"}});}
});
