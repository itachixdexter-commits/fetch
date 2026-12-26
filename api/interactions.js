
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
  for await (const chunk of req) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

function validateUrl(value) {
  let url;

  try {
    url = new URL(value);
  } catch {
    throw new Error("الرابط غير صالح.");
  }

  if (url.protocol !== "https:") {
    throw new Error("يُسمح بروابط HTTPS فقط.");
  }

  if (url.username || url.password) {
    throw new Error("بيانات الدخول في الرابط غير مسموحة.");
  }

  if (!ALLOWED_HOSTS.has(url.hostname.toLowerCase())) {
    throw new Error("الموقع غير مدعوم.");
  }

  if (url.port && url.port !== "443") {
    throw new Error("المنفذ غير مسموح.");
  }

  if (
    url.hostname === "pastebin.com" &&
    !url.pathname.startsWith("/raw/")
  ) {
    throw new Error("استخدم رابط Pastebin Raw.");
  }

  return url;
}

async function fetchText(startUrl) {
  let url = validateUrl(startUrl);

  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(12000),
      headers: {
        "User-Agent": "ZikoScriptBot/1.0",
        Accept: "text/plain,*/*;q=0.5"
      }
    });

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");

      if (!location) {
        throw new Error("تعذّر اتباع إعادة التوجيه.");
      }

      url = validateUrl(new URL(location, url).toString());
      continue;
    }

    if (!response.ok) {
      throw new Error(`فشل جلب الرابط: HTTP ${response.status}`);
    }

    const type = (
      response.headers.get("content-type") || ""
    ).toLowerCase();

    if (type.includes("text/html")) {
      throw new Error("الرابط يعرض صفحة ويب وليس نصاً خاماً.");
    }

    const declared = Number(
      response.headers.get("content-length") || 0
    );

    if (declared > MAX_BYTES) {
      throw new Error("حجم الملف أكبر من 1 MB.");
    }

    const bytes = Buffer.from(await response.arrayBuffer());

    if (bytes.length > MAX_BYTES) {
      throw new Error("حجم الملف أكبر من 1 MB.");
    }

    const content = bytes.toString("utf8");

    if (!content.trim() || content.includes("\u0000")) {
      throw new Error("المحتوى ليس ملفاً نصياً صالحاً.");
    }

    return content;
  }

  throw new Error("عدد عمليات إعادة التوجيه كبير جداً.");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return send(res, 405, { error: "Method not allowed" });
  }

  const raw = await readRawBody(req);

  const signature = req.headers["x-signature-ed25519"];
  const timestamp = req.headers["x-signature-timestamp"];
  const publicKey = process.env.DISCORD_PUBLIC_KEY;

  if (!signature || !timestamp || !publicKey) {
    console.error("Missing signature headers or public key.");
    return send(res, 401, { error: "Missing verification data" });
  }

  let valid = false;

  try {
    valid = verifyKey(raw, signature, timestamp, publicKey);
  } catch (error) {
    console.error("Signature verification error:", error);
  }

  console.log("Signature check:", Boolean(valid));

  if (!valid) {
    return send(res, 401, {
      error: "Invalid request signature"
    });
  }

  let interaction;

  try {
    interaction = JSON.parse(raw.toString("utf8"));
  } catch {
    return send(res, 400, { error: "Invalid JSON" });
  }

  console.log("Request type:", interaction.type);

  // Discord endpoint verification
  if (interaction.type === 1) {
    return send(res, 200, { type: 1 });
  }

  if (interaction.type !== 2 || interaction.data?.name !== "get") {
    return send(res, 200, {
      type: 4,
      data: {
        content: "أمر غير معروف.",
        flags: 64
      }
    });
  }

  const sourceUrl = interaction.data.options?.find(
    option => option.name === "script_url"
  )?.value;

  if (!sourceUrl) {
    return send(res, 200, {
      type: 4,
      data: {
        content: "أرسل رابط السكربت.",
        flags: 64
      }
    });
  }

  // Acknowledge Discord immediately
  send(res, 200, {
    type: 5,
    data: { flags: 64 }
  });

  try {
    const content = await fetchText(sourceUrl);

    const output =
      "-- تم استخراج السكربت بواسطة بوت المطور زيكو !!\n\n" +
      content;

    const form = new FormData();

    form.append(
      "payload_json",
      JSON.stringify({
        content: "تم استخراج الملف بنجاح 🆙️",
        attachments: [{
          id: 0,
          filename: "Ziko_Script.lua",
          description: "Lua source text"
        }]
      })
    );

    form.append(
      "files[0]",
      new Blob([output], {
        type: "text/plain; charset=utf-8"
      }),
      "Ziko_Script.lua"
    );

    const response = await fetch(
      `https://discord.com/api/v10/webhooks/${interaction.application_id}/${interaction.token}`,
      {
        method: "POST",
        body: form
      }
    );

    if (!response.ok) {
      console.error("Discord upload error:", await response.text());
    }

  } catch (error) {
    console.error("Extraction error:", error);

    const message = error instanceof Error
      ? error.message
      : "حدث خطأ غير معروف.";

    await fetch(
      `https://discord.com/api/v10/webhooks/${interaction.application_id}/${interaction.token}/messages/@original`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          content: `تعذّر استخراج الملف: ${message}`
        })
      }
    );
  }
}
