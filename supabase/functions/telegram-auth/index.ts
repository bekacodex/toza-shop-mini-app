import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function hmac(key: ArrayBuffer | Uint8Array, message: string) {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key instanceof Uint8Array ? key : new Uint8Array(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(message)));
}

function hex(bytes: Uint8Array) {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyInitData(initData: string, botToken: string) {
  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash");
  if (!receivedHash) return null;
  params.delete("hash");
  const entries = [...params.entries()].sort(([a], [b]) => a.localeCompare(b));
  const dataCheckString = entries.map(([key, value]) => `${key}=${value}`).join("\n");
  const secretKey = await hmac(new TextEncoder().encode("WebAppData"), botToken);
  const calculatedHash = hex(await hmac(secretKey, dataCheckString));
  if (calculatedHash.length !== receivedHash.length) return null;
  let diff = 0;
  for (let i = 0; i < calculatedHash.length; i++) diff |= calculatedHash.charCodeAt(i) ^ receivedHash.charCodeAt(i);
  if (diff !== 0) return null;

  const authDate = Number(params.get("auth_date") || 0);
  const now = Math.floor(Date.now() / 1000);
  if (!authDate || authDate > now + 60 || now - authDate > 86400) return null;

  try {
    const user = JSON.parse(params.get("user") || "null");
    if (!user || !Number.isSafeInteger(Number(user.id))) return null;
    return user as { id: number; first_name?: string; last_name?: string; username?: string };
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });

  try {
    const { initData } = await req.json();
    if (typeof initData !== "string" || !initData) throw new Error("Telegram initData is required.");

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
    if (!supabaseUrl || !anonKey || !serviceRoleKey || !botToken) throw new Error("Server secrets are not configured.");

    const telegramUser = await verifyInitData(initData, botToken);
    if (!telegramUser) {
      return new Response(JSON.stringify({ error: "Telegram session is invalid or expired." }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id,telegram_id,full_name,phone,role")
      .eq("telegram_id", telegramUser.id)
      .maybeSingle();

    if (profileError) throw profileError;
    // Grant administrator access only to this verified Telegram account.
    if (Number(telegramUser.id) === 8848979209 && profile?.role !== "admin") {
      const { error: promoteError } = await admin.from("profiles").update({ role: "admin" }).eq("telegram_id", telegramUser.id);
      if (promoteError) throw promoteError;
    }
    if (!profile || !profile.phone) {
      return new Response(JSON.stringify({ registered: false, error: "REGISTER_WITH_BOT" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const email = `tg_${telegramUser.id}@telegram.tozashop.local`;
    const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
    if (linkError || !linkData.properties?.hashed_token) throw linkError || new Error("Could not create Telegram session.");

    const publicClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: sessionData, error: sessionError } = await publicClient.auth.verifyOtp({
      token_hash: linkData.properties.hashed_token,
      type: "magiclink",
    });
    if (sessionError || !sessionData.session) throw sessionError || new Error("Could not establish Telegram session.");

    await admin.from("profiles").update({
      full_name: [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(" ") || profile.full_name,
      telegram_username: telegramUser.username || null,
    }).eq("id", profile.id);

    return new Response(JSON.stringify({
      registered: true,
      session: {
        access_token: sessionData.session.access_token,
        refresh_token: sessionData.session.refresh_token,
      },
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unexpected error" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
