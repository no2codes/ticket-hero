import { REST, Routes } from "discord.js";
import { BOT_TOKEN } from "../config.ts";

/**
 * Deletes all global application commands for your bot.
 * This is useful during development when you switch to guild commands.
 */
export async function clearGlobalCommands(clientId: string) {
  const rest = new REST({ version: "10" }).setToken(BOT_TOKEN);

  try {
    console.log("Clearing all global commands...");
    await rest.put(
      Routes.applicationCommands(clientId),
      { body: [] } // empty body removes all global commands
    );
    console.log("All global commands deleted.");
  } catch (error) {
    console.error("Failed to clear global commands:", error);
  }
}
