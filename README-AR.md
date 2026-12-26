# ZIKO SCRIPT BOT

بوت Discord بأمر `/get` يستقبل رابطاً مباشراً لنص Lua ويعيده كمرفق `Ziko_Script.lua`.

## المواقع المدعومة
- GitHub Raw: `https://raw.githubusercontent.com/USER/REPO/BRANCH/file.lua`
- Gist Raw: `https://gist.githubusercontent.com/...`
- Pastebin Raw: `https://pastebin.com/raw/PASTE_ID`

الأداة لا تشغّل السكربت ولا تفك تشفيره؛ إنها تجلب النص الخام فقط. الحد الأقصى 1 MB، وHTTPS فقط، وإعادة التوجيه إلى المواقع المسموحة فقط.

## الإعداد من الجوال

1. افتح GitHub وأنشئ مستودعاً جديداً باسم `ziko-script-bot`.
2. ارفع جميع ملفات هذا المشروع إلى المستودع مع الحفاظ على مجلد `api`.
3. افتح Vercel وسجّل الدخول بحساب GitHub، ثم اختر **Add New → Project** واستورد المستودع.
4. قبل النشر أو بعده، أضف Environment Variables في إعدادات المشروع:
   - `DISCORD_BOT_TOKEN`
   - `DISCORD_APPLICATION_ID`
   - `DISCORD_PUBLIC_KEY`
   - `DISCORD_GUILD_ID` (اختياري)
5. أعد النشر بعد إضافة المتغيرات.
6. في Discord Developer Portal افتح تطبيقك، ومن صفحة **General Information** انسخ **Application ID** و **Public Key**.
7. من صفحة **Bot** انسخ التوكن. لا تشاركه مع أي شخص ولا تضعه في ملفات GitHub.
8. من صفحة **Interactions Endpoint URL** ضع:
   `https://YOUR-PROJECT.vercel.app/api/interactions`
   واحفظ. Discord سيتحقق من الرابط.
9. لتسجيل `/get`، تحتاج تشغيل `npm run register` مرة واحدة من بيئة Node.js مع المتغيرات. يمكن تنفيذها عبر GitHub Codespaces من متصفح الجوال: افتح المستودع، اختر Code ثم Codespaces ثم Create codespace، وبعدها نفّذ:
   `npm install`
   ثم:
   `npm run register`
   واجعل المتغيرات متاحة في الطرفية دون لصق التوكن في ملفات المشروع.

## ملاحظات
- لا تضع أسرار البوت داخل GitHub.
- Vercel Functions ليست عملية Discord دائمة الاتصال؛ هذا المشروع يستخدم Discord Interactions عبر HTTPS.
- إذا غيّرت اسم نطاق Vercel، حدّث Interactions Endpoint URL في Discord.
