import { verifyKey } from "discord-interactions";

const ALLOWED_HOSTS = new Set([
  "raw.githubusercontent.com",
  "gist.githubusercontent.com",
  "pastebin.com"
]);
const MAX_BYTES = 1024 * 1024;

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

function validateUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error("الرابط غير صالح."); }
  if (url.protocol !== "https:") throw new Error("يُسمح بروابط HTTPS فقط.");
  if (url.username || url.password) throw new Error("الرابط يحتوي على بيانات دخول غير مسموحة.");
  if (!ALLOWED_HOSTS.has(url.hostname.toLowerCase())) {
    throw new Error("هذا الموقع غير مدعوم. استخدم GitHub Raw أو Gist Raw أو Pastebin.");
  }
  if (url.port && url.port !== "443") throw new Error("المنفذ غير مسموح.");
  if (url.hostname === "pastebin.com" && !url.pathname.startsWith("/raw/")) {
    throw new Error("استخدم رابط Pastebin بصيغة /raw/.");
  }
  return url;
}

async function fetchText(startUrl) {
  let url = validateUrl(startUrl);
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(12000),
      headers: { "User-Agent": "ZikoScriptBot/1.0", "Accept": "text/plain,*/*;q=0.5" }
    });

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) throw new Error("تعذّر اتباع إعادة التوجيه.");
      url = validateUrl(new URL(location, url).toString());
      continue;
    }
    if (!response.ok) throw new Error(`تعذّر جلب الرابط (HTTP ${response.status}).`);
    const type = (response.headers.get("content-type") || "").toLowerCase();
    if (type.includes("text/html")) throw new Error("الرابط يعرض صفحة ويب وليس نص السكربت الخام.");
    const declared = Number(response.headers.get("content-length") || 0);
    if (declared > MAX_BYTES) throw new Error("حجم الملف أكبر من الحد المسموح (1 MB).");

    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > MAX_BYTES) throw new Error("حجم الملف أكبر من الحد المسموح (1 MB).");
    const text = bytes.toString("utf8");
    if (!text.trim()) throw new Error("الملف فارغ.");
    if (text.includes("\u0000")) throw new Error("المحتوى لا يبدو ملفاً نصياً.");
    return text;
  }
  throw new Error("عدد عمليات إعادة التوجيه كبير جداً.");
}

async function discordRequest(path, token, options = {}) {
  const response = await fetch(`https://discord.com/api/v10${path}`, {
    ...options,
    headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`, ...(options.headers || {}) }
  });
  if (!response.ok) throw new Error(`Discord API error: ${response.status}`);
  return response;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });

  const raw = await readRawBody(req);
  const signature = req.headers["x-signature-ed25519"];
  const timestamp = req.headers["x-signature-timestamp"];
  const valid = signature && timestamp && verifyKey(
  raw,
  signature,
  timestamp,
  process.env.DISCORD_PUBLIC_KEY
);

console.log("Signature check:", Boolean(valid));
console.log("Request type:", interactionType(raw));

if (!valid) {
  console.log("Invalid Discord signature");
  return send(res, 401, { error: "Invalid request signature" });
}
  let interaction;
  try { interaction = JSON.parse(raw.toString("utf8")); }
  catch { return send(res, 400, { error: "Invalid JSON" }); }

  if (interaction.type === 1) return send(res, 200, { type: 1 });
  if (interaction.type !== 2 || interaction.data?.name !== "get") {
    return send(res, 200, { type: 4, data: { content: "أمر غير معروف.", flags: 64 } });
  }

  const sourceUrl = interaction.data.options?.find(x => x.name === "script_url")?.value;
  if (!sourceUrl) {
    return send(res, 200, { type: 4, data: { content: "أرسل رابط السكربت مع الأمر /get.", flags: 64 } });
  }

  // Acknowledge immediately; fetch and upload the file as a follow-up.
  send(res, 200, { type: 5, data: { flags: 64 } });

  try {
    const content = await fetchText(sourceUrl);
    const output = `-- تم استخراج السكربت بواسطة بوت المطور زيكو !!\n\n${content}`;
    const file = new Blob([output], { type: "text/plain; charset=utf-8" });
    const form = new FormData();
    form.append("payload_json", JSON.stringify({
      content: "تم استخراج الملف بنجاح 🆙️",
      attachments: [{ id: 0, filename: "Ziko_Script.lua", description: "Lua source text" }]
    }));
    form.append("files[0]", file, "Ziko_Script.lua");

    await fetch(
      `https://discord.com/api/v10/webhooks/${interaction.application_id}/${interaction.token}`,
      { method: "POST", body: form }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "حدث خطأ غير معروف.";
    await fetch(
      `https://discord.com/api/v10/webhooks/${interaction.application_id}/${interaction.token}/messages/@original`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: `تعذّر استخراج الملف: ${message}` })
      }
    );
  }
}
