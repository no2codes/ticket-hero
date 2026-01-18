import { GatewayIntentBits } from "discord.js";
import { ExtendedClient } from "./types/extended-client.ts";
import { loadCommands } from "./handlers/commandHandler.ts";
import { BOT_TOKEN } from "./config.ts";

// Create an extended client instance
export const client = new ExtendedClient({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
});

client.once("ready", async () => {
  console.log(`✅ Logged in as ${client.user?.tag}`);

  // Load commands and events
  await loadCommands(client);
});

await client.login(BOT_TOKEN);
