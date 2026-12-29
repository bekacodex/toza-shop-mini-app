# TOZA SHOP UZ — Telegram Mini App

TOZA SHOP UZ uchun premium, mobil qurilmalarga mos Telegram Mini App va administrator paneli.

## Admin Panel — v0.2.0
- Apple iOS Liquid Glass ruhidagi yangilangan interfeys.
- Shaffof oynasimon panellar, blur, yumshoq soyalar va yumaloq tugmalar.
- Dashboard va biznes modullari uchun yagona vizual uslub.
- Dark/Light rejimlari va mobil moslashuv saqlangan.
- Versiya raqami Admin Panel ichida ko‘rsatiladi.

## Asosiy imkoniyatlar
- O‘zbek, rus va ingliz tillari.
- Supabase orqali mahsulotlar va kategoriyalar.
- Buyurtmalar, mijozlar va katalog boshqaruvi.
- Moliya, aksiyalar, ombor, CRM, xodimlar va hisobotlar modullari.

## Ishga tushirish
```bash
npm install
npm run dev
npm run build
```

## Supabase
Frontend uchun `VITE_SUPABASE_URL` va `VITE_SUPABASE_PUBLISHABLE_KEY` sozlanadi. Secret yoki service_role kalitlarini frontendga joylamang.


## Admin va do‘kon yangilanishi — v0.2.1
- Admin panel fonidagi tayyor surat olib tashlandi, o‘rniga maxsus CSS gradient va qatlamli Liquid Glass dizayni qo‘shildi.
- Kunduzgi/tungi rejim kontrasti, yon menyu aylantirish, yordam va hisobdan chiqish ko‘rinishi yaxshilandi.
- Bildirishnomalar oynasi ishlaydigan qilindi; yangi/jarayondagi buyurtmalar tarixdagi yakunlangan va bekor qilingan buyurtmalardan ajratildi.
- Ma’lumotlar fon rejimida sokin sinxronlanadi: Realtime asosiy, sekin zaxira yangilash mavjud; oynaga qaytishda majburiy yangilash yo‘q.
- Ombor qoldig‘i ko‘rsatkichi uchun mahsulotdan stock_quantity olinadi.
- Do‘kon katalogiga narx va nom bo‘yicha saralash, sevimlilar filtri qo‘shildi.


## Улучшение интерфейса Admin — v0.2.2
- Переработана типографика: улучшены читаемость символов, иерархия заголовков и таблиц.
- Светлая тема заменена на нейтральную светлую стеклянную палитру; исправлены цвета текста, которые оставались от тёмной темы.
- На компьютере боковое меню сворачивается до значков и раскрывается при наведении или фокусе с клавиатуры; полоса прокрутки скрыта, прокрутка сохранена.
- Добавлен глобальный поиск с подсказками по заказам, товарам, клиентам и категориям, сочетание Ctrl/Cmd+K и выбор результата клавишей Enter.
- На панели добавлены график выручки за 7 дней и кольцевая диаграмма статусов заказов.
- Полностью удалён фон с фотографией.


## Навигация и визуальная доработка v0.2.3
- Исправлены одинаковый размер и выравнивание всех значков свёрнутого меню; интервалы между группами стали равномерными.
- При раскрытии меню рабочая область плавно сдвигается, а не перекрывается боковой панелью.
- Улучшен контраст выпадающих списков в светлой и тёмной темах, включая статусы заказов.
- Уменьшено чрезмерное размытие Liquid Glass, добавлены более аккуратные тени и границы.
- Добавлены мягкие анимированные световые слои фона и плавные hover/active эффекты с поддержкой reduced motion.


## Исправление размеров значков меню v0.2.4
- Запрещено сжатие логотипа, значка магазина, иконок навигации и нижних кнопок в компактной боковой панели.
- Заданы фиксированные размеры плиток и SVG-значков, центрирование и запрет flex-сжатия, чтобы значки не обрезались и не смещались.

## v0.2.5 — Excel, заказы и Telegram
- Добавлены скачивание Excel-шаблона и массовый импорт товаров.
- Увеличена выборка заказов в Admin свыше прежнего лимита 100 записей.
- История заказов клиента загружает товары и историю статусов отдельными запросами и обновляется через Realtime.
- Добавлена защищённая Edge Function `update-order-status` для уведомлений о статусах в Telegram-группе и клиентском чате.
