import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type TgUser = { id: number; first_name?: string; last_name?: string; username?: string };
type TgMessage = { message_id: number; chat: { id: number; type: string }; from?: TgUser; text?: string; contact?: { phone_number: string; user_id?: number; first_name?: string; last_name?: string } };
type TgUpdate = { message?: TgMessage; callback_query?: { id: string; from: TgUser; data?: string; message?: { message_id: number; chat: { id: number } } } };

const escapeHtml = (value: unknown) => String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c] ?? c));

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  try {
    const expectedSecret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET");
    const suppliedSecret = req.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (!expectedSecret || suppliedSecret !== expectedSecret) return new Response("Unauthorized", { status: 401 });

    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const webAppUrl = Deno.env.get("TOZA_SHOP_WEBAPP_URL");
    const adminTelegramId = Deno.env.get("TELEGRAM_ADMIN_ID");
    const contactUrl = Deno.env.get("TOZA_SHOP_CONTACT_URL") || "";
    const channelUrl = Deno.env.get("TOZA_SHOP_CHANNEL_URL") || "";
    if (!botToken || !supabaseUrl || !serviceRoleKey || !webAppUrl) throw new Error("Telegram bot secrets are not configured.");

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const api = async (method: string, body: Record<string, unknown>) => {
      const response = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(`Telegram API ${method} failed.`);
      return result;
    };
    const links = () => {
      const row = [];
      if (contactUrl) row.push({ text: "☎️ Biz bilan bog‘lanish", url: contactUrl });
      if (channelUrl) row.push({ text: "📣 TOZA SHOP kanali", url: channelUrl });
      return row.length ? [row] : [];
    };
    const openAppMarkup = () => ({
      inline_keyboard: [
        [{ text: "🛍 TOZA SHOP ilovasini ochish", web_app: { url: webAppUrl } }],
        ...links(),
      ],
    });
    const sendWelcome = async (chatId: number, user: TgUser, registered: boolean) => {
      const welcomeSticker = Deno.env.get("TOZA_WELCOME_STICKER_ID");
      if (welcomeSticker) await api("sendSticker", { chat_id: chatId, sticker: welcomeSticker });
      await api("setChatMenuButton", {
        chat_id: chatId,
        menu_button: { type: "web_app", text: "TOZA SHOP", web_app: { url: webAppUrl } },
      });
      const name = [user.first_name, user.last_name].filter(Boolean).join(" ") || "mijoz";
      if (registered) {
        await api("sendMessage", {
          chat_id: chatId,
          text: `Assalomu alaykum, <b>${escapeHtml(name)}</b>! 💚\nTOZA SHOP'ga qaytganingizdan xursandmiz. Onlayn do‘konimizni ochishingiz mumkin.`,
          parse_mode: "HTML",
          reply_markup: openAppMarkup(),
        });
      } else {
        await api("sendMessage", {
          chat_id: chatId,
          text: "🛍 <b>TOZA SHOP'ga xush kelibsiz!</b> 💚\nBiz onlayn do‘konmiz. Bizda FOOD — oziq-ovqat va NONFOOD — maishiy kimyo mahsulotlari mavjud.\n\nRo‘yxatdan o‘tish uchun telefon raqamingizni yuboring.",
          parse_mode: "HTML",
          reply_markup: {
            keyboard: [[{ text: "📱 Ro‘yxatdan o‘tish", request_contact: true }]],
            resize_keyboard: true,
            one_time_keyboard: true,
          },
        });
      }
    };

    const update = await req.json() as TgUpdate;

    if (update.callback_query) {
      const callback = update.callback_query;
      const parts = (callback.data || "").split("|");
      if (parts.length === 3 && parts[0] === "status") {
        if (!adminTelegramId || String(callback.from.id) !== adminTelegramId) {
          await api("answerCallbackQuery", { callback_query_id: callback.id, text: "Bu amal faqat administrator uchun.", show_alert: true });
          return new Response(JSON.stringify({ ok: true }));
        }
        const orderId = parts[1];
        const nextStatus = parts[2];
        const allowed = ["new", "confirmed", "preparing", "delivering", "completed", "cancelled"];
        if (!allowed.includes(nextStatus)) throw new Error("Invalid order status.");
        const { data: order, error: orderError } = await admin.from("orders")
          .update({ status: nextStatus })
          .eq("id", orderId)
          .select("id,order_number,customer_id,status")
          .single();
        if (orderError || !order) throw orderError || new Error("Order not found.");

        const statusLabels: Record<string, string> = {
          new: "Yangi", confirmed: "Qabul qilindi", preparing: "Tayyorlanmoqda",
          delivering: "Yetkazib berishga chiqdi", completed: "Yetkazildi", cancelled: "Bekor qilindi",
        };
        const { data: customer } = await admin.from("profiles").select("telegram_id").eq("id", order.customer_id).maybeSingle();
        if (customer?.telegram_id) {
          await api("sendMessage", {
            chat_id: customer.telegram_id,
            text: `🛍 <b>TOZA SHOP — Buyurtma #${order.order_number || order.id.slice(0, 8)}</b>\nYangi status: <b>${statusLabels[nextStatus]}</b>`,
            parse_mode: "HTML",
            ...(links().length ? { reply_markup: { inline_keyboard: links() } } : {}),
          });
        }
        if (callback.message) {
          const button = (status: string, label: string) => ({
            text: (status === nextStatus ? "✓ " : "") + label,
            callback_data: `status|${order.id}|${status}`,
          });
          await api("editMessageReplyMarkup", {
            chat_id: callback.message.chat.id,
            message_id: callback.message.message_id,
            reply_markup: {
              inline_keyboard: [
                [button("confirmed", "🟡 Qabul qilindi"), button("preparing", "📦 Tayyorlanmoqda")],
                [button("delivering", "🚚 Yo‘lga chiqdi"), button("completed", "✅ Yetkazildi")],
                [button("cancelled", "❌ Bekor qilindi")],
              ],
            },
          });
        }
        await api("answerCallbackQuery", { callback_query_id: callback.id, text: `Status: ${statusLabels[nextStatus]}` });
      }
      return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
    }

    const message = update.message;
    if (!message?.from || message.chat.type !== "private") return new Response(JSON.stringify({ ok: true }));
    const telegramUser = message.from;

    if ((message.text || "").startsWith("/start")) {
      const { data: profile } = await admin.from("profiles").select("id,phone").eq("telegram_id", telegramUser.id).maybeSingle();
      await sendWelcome(message.chat.id, telegramUser, Boolean(profile?.phone));
      return new Response(JSON.stringify({ ok: true }));
    }

    if (message.contact) {
      if (message.contact.user_id !== telegramUser.id) {
        await api("sendMessage", { chat_id: message.chat.id, text: "Iltimos, faqat o‘zingizning Telegram profilingizdagi telefon raqamini yuboring." });
        return new Response(JSON.stringify({ ok: true }));
      }
      const fullName = [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(" ");
      const email = `tg_${telegramUser.id}@telegram.tozashop.local`;
      const { data: existingProfile } = await admin.from("profiles").select("id,role").eq("telegram_id", telegramUser.id).maybeSingle();
      let userId = existingProfile?.id as string | undefined;

      if (!userId) {
        const { data: created, error: createError } = await admin.auth.admin.createUser({
          email,
          password: `${crypto.randomUUID()}-${crypto.randomUUID()}`,
          email_confirm: true,
          user_metadata: { full_name: fullName, phone: message.contact.phone_number, telegram_id: telegramUser.id },
        });
        if (createError) {
          const { data: users, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
          if (listError) throw createError;
          const found = users.users.find((u) => u.email === email);
          if (!found) throw createError;
          userId = found.id;
        } else {
          userId = created.user.id;
        }
      }

      const profilePayload = {
        id: userId,
        telegram_id: telegramUser.id,
        telegram_username: telegramUser.username || null,
        full_name: fullName,
        phone: message.contact.phone_number,
        role: existingProfile?.role || "customer",
      };
      const { error: profileError } = await admin.from("profiles").upsert(profilePayload, { onConflict: "id" });
      if (profileError) throw profileError;

      await api("sendMessage", {
        chat_id: message.chat.id,
        text: `✅ <b>Ro‘yxatdan o‘tish muvaffaqiyatli yakunlandi!</b>\n\n👤 Ismingiz: ${escapeHtml(fullName)}\n📞 Telefon: ${escapeHtml(message.contact.phone_number)}\n🆔 Mijoz ID: <code>${telegramUser.id}</code>\n\nTOZA SHOP ilovasidan foydalanishingiz mumkin. 💚`,
        parse_mode: "HTML",
        reply_markup: { remove_keyboard: true },
      });
      await api("sendMessage", {
        chat_id: message.chat.id,
        text: "Buyurtma berish uchun ilovani oching:",
        reply_markup: openAppMarkup(),
      });
      return new Response(JSON.stringify({ ok: true }));
    }

    await sendWelcome(message.chat.id, telegramUser, false);
    return new Response(JSON.stringify({ ok: true }));
  } catch (error) {
    console.error("TOZA SHOP WEBHOOK ERROR:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }
});
