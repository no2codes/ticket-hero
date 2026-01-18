import { REST, Routes } from "discord.js";
import { readdirSync } from "node:fs";
import { join, toFileUrl } from "https://deno.land/std@0.224.0/path/mod.ts";
import { BOT_TOKEN, SERVER_ID } from "../config.ts";
import type { ExtendedClient } from "../types/extended-client.ts";

/**
 * Loads all commands from src/commands and registers them with Discord.
 */
export async function loadCommands(client: ExtendedClient) {
  const commands = [];
  const commandsPath = join(Deno.cwd(), "src", "commands");

  for (const folder of readdirSync(commandsPath)) {
    const folderPath = join(commandsPath, folder);
    for (const file of readdirSync(folderPath)) {
      if (!file.endsWith(".ts")) continue;
      const fullPath = join(folderPath, file);
      const cmd = await import(toFileUrl(fullPath).href);

      client.commands.set(cmd.data.name, cmd);
      commands.push(cmd.data.toJSON());
    }
  }

  const rest = new REST({ version: "10" }).setToken(BOT_TOKEN);
  const GUILD_ID = SERVER_ID;

  await rest.put(
    Routes.applicationGuildCommands(client.application!.id, GUILD_ID),
    { body: commands }
  );

  client.on("interactionCreate", async (interaction) => {
    // Autocomplete branch comes first
    if (interaction.isAutocomplete()) {
      const command = client.commands.get(interaction.commandName);
      if (command?.autocomplete) {
        try {
          await command.autocomplete(interaction);
        } catch (err) {
          console.error("Autocomplete error:", err);
        }
      }
      return;
    }

    // Then handle normal slash commands
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);
    if (!command) return;

    await command.execute(interaction);
  });
}
