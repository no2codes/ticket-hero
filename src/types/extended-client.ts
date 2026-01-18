import { Client, Collection } from "discord.js";
import type {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  AutocompleteInteraction,
} from "discord.js";

/**
 * The shape of a command module in our bot.
 */
export interface Command {
  data: SlashCommandBuilder;
  execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
  // Optional autocomplete handler
  autocomplete?: (interaction: AutocompleteInteraction) => Promise<void>;
}

/**
 * ExtendedClient adds a `commands` collection that stores
 * our loaded command modules at runtime.
 */
export class ExtendedClient extends Client {
  public commands: Collection<string, Command>;

  constructor(options: ConstructorParameters<typeof Client>[0]) {
    super(options);
    this.commands = new Collection();
  }
}
