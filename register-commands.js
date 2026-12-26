const token = process.env.DISCORD_BOT_TOKEN;
const appId = process.env.DISCORD_APPLICATION_ID;
const guildId = process.env.DISCORD_GUILD_ID; // Optional: instant registration in one server.

if (!token || !appId) {
  console.error("Set DISCORD_BOT_TOKEN and DISCORD_APPLICATION_ID first.");
  process.exit(1);
}

const command = [{
  name: "get",
  description: "استخراج نص سكربت Lua من رابط مدعوم وحفظه كملف",
  options: [{
    type: 3,
    name: "script_url",
    description: "رابط GitHub Raw أو Gist Raw أو Pastebin Raw",
    required: true
  }]
}];

const endpoint = guildId
  ? `https://discord.com/api/v10/applications/${appId}/guilds/${guildId}/commands`
  : `https://discord.com/api/v10/applications/${appId}/commands`;

const response = await fetch(endpoint, {
  method: "PUT",
  headers: {
    Authorization: `Bot ${token}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify(command)
});

const result = await response.json();
if (!response.ok) {
  console.error("Command registration failed:", result);
  process.exit(1);
}
console.log("Slash command /get registered:", result);
