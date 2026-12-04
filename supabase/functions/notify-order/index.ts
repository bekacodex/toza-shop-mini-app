import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"]/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;",
  })[char] ?? char);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
    const groupId = Deno.env.get("TELEGRAM_CHAT_ID");
    if (!supabaseUrl || !anonKey || !serviceRoleKey || !botToken || !groupId) {
      throw new Error("Server secrets are not configured.");
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

    const { order_id } = await req.json();
    if (typeof order_id !== "string") throw new Error("Invalid order_id.");

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: order, error: orderError } = await admin
      .from("orders")
      .select("id,order_number,customer_id,customer_name,customer_phone,delivery_address,delivery_latitude,delivery_longitude,delivery_fee,subtotal,notes,total,payment_method,status,created_at,telegram_notified_at")
      .eq("id", order_id)
      .single();
    if (orderError || !order) throw new Error("Order not found.");
    if (order.customer_id !== userData.user.id) {
      const { data: profile } = await admin.from("profiles").select("role").eq("id", userData.user.id).maybeSingle();
      if (profile?.role !== "admin") return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (order.telegram_notified_at) {
      return new Response(JSON.stringify({ ok: true, already_notified: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: customerProfile } = await admin.from("profiles").select("telegram_id").eq("id", order.customer_id).maybeSingle();

    const { data: items, error: itemsError } = await admin
      .from("order_items")
      .select("product_name,quantity,unit_price,line_total")
      .eq("order_id", order_id);
    if (itemsError) throw itemsError;

    const itemLines = (items ?? []).map((item) =>
      `• ${escapeHtml(item.product_name)} × ${item.quantity} | ${Number(item.unit_price).toLocaleString("uz-UZ")} so‘m | ${Number(item.line_total).toLocaleString("uz-UZ")} so‘m`
    ).join("\n");
    const totalQuantity = (items ?? []).reduce((sum, item) => sum + Number(item.quantity), 0);
    const orderLabel = order.order_number || order.id.slice(0, 8);
    const mapLink = order.delivery_latitude != null && order.delivery_longitude != null
      ? `https://maps.google.com/?q=${order.delivery_latitude},${order.delivery_longitude}`
      : "";
    const message = [
      "🛍 <b>YANGI BUYURTMA — TOZA SHOP</b>",
      `🧾 Buyurtma: <b>#${orderLabel}</b>`,
      `🆔 Mijoz ID: <code>${escapeHtml(customerProfile?.telegram_id ?? order.customer_id)}</code>`,
      `👤 Mijoz: ${escapeHtml(order.customer_name)}`,
      `📞 Telefon: ${escapeHtml(order.customer_phone)}`,
      `📍 Manzil: ${escapeHtml(order.delivery_address)}`,
      mapLink ? `🗺 <a href="${mapLink}">Xaritada ochish</a>` : "",
      "",
      "<b>Mahsulotlar:</b>",
      itemLines || "—",
      "",
      `📦 Jami mahsulot soni: <b>${totalQuantity}</b>`,
      `🧾 Mahsulotlar summasi: <b>${Number(order.subtotal ?? order.total).toLocaleString("uz-UZ")} so‘m</b>`,
      `🚚 Yetkazib berish: <b>${Number(order.delivery_fee || 0).toLocaleString("uz-UZ")} so‘m</b>`,
      `💰 <b>JAMI: ${Number(order.total).toLocaleString("uz-UZ")} so‘m</b>`,
      "💵 To‘lov: Naqd pul",
      order.notes ? `📝 Izoh: ${escapeHtml(order.notes)}` : "",
    ].filter(Boolean).join("\n");

    const statusButtons = [
      [{ text: "🟡 Qabul qilindi", callback_data: `status|${order.id}|confirmed` }, { text: "📦 Tayyorlanmoqda", callback_data: `status|${order.id}|preparing` }],
      [{ text: "🚚 Yo‘lga chiqdi", callback_data: `status|${order.id}|delivering` }, { text: "✅ Yetkazildi", callback_data: `status|${order.id}|completed` }],
      [{ text: "❌ Bekor qilindi", callback_data: `status|${order.id}|cancelled` }],
    ];
    const telegramResponse = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: groupId, text: message, parse_mode: "HTML", reply_markup: { inline_keyboard: statusButtons } }),
    });
    const telegramResult = await telegramResponse.json();
    if (!telegramResponse.ok || !telegramResult.ok) {
      throw new Error("Telegram notification failed.");
    }

    await admin.from("orders").update({ telegram_notified_at: new Date().toISOString() }).eq("id", order_id);
    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unexpected error" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
