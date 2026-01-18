import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  AutocompleteInteraction,
  PermissionFlagsBits,
  ChannelType,
  MessageFlags,
  EmbedBuilder,
} from "discord.js";
import { HELPER_ROLE_ID, TICKET_CATEGORY_ID } from "../../config.ts";
import { postTicketInfoEmbed } from "../../handlers/ticketHandler.ts";
import { insertTicket } from "../../lib/queries/tickets.ts";
import db from "../../lib/db.ts";
import { TICKET_LOGS } from "../../config.ts";
import { HELP_FOR_POINTS, HELP_FOR_OPTIONS } from "../../constants/helpFor.ts";

const SERVER_CHOICES = [
  "Alteon",
  "Artix",
  "Espada",
  "Galanoth",
  "Gravelyn",
  "Safiria",
  "Sepulchure",
  "Sir Ver",
  "Swordhaven",
  "Twig",
  "Twilly",
  "Yorumi",
  "Yokai",
];

/**
 * /ticket-open command
 * Opens a ticket for farming or boss/challenge help.
 */
export const data = new SlashCommandBuilder()
  .setName("ticket-open")
  .setDescription("Open a support ticket for farming or boss/challenge help.")
  .addStringOption((opt) =>
    opt.setName("ign").setDescription("Your in-game name").setRequired(true)
  )
  .addStringOption((opt) =>
    opt
      .setName("help_for")
      .setDescription("What do you need help with?")
      .setRequired(true)
      .setAutocomplete(true)
  )
  .addStringOption((opt) =>
    opt.setName("map_location").setDescription("Map name").setRequired(true)
  )
  .addIntegerOption((opt) =>
    opt
      .setName("map_number")
      .setDescription("Map instance number (must be between 1001–9999)")
      .setRequired(true)
  )
  .addStringOption((opt) =>
    opt
      .setName("server")
      .setDescription("Which server the help is needed in")
      .setRequired(true)
      .addChoices(...SERVER_CHOICES.map((name) => ({ name, value: name })))
  )
  .addStringOption((opt) =>
    opt
      .setName("experience_level")
      .setDescription("Your experience level (optional)")
      .addChoices(
        { name: "Beginner", value: "Beginner" },
        { name: "Novice", value: "Novice" },
        { name: "Intermediate", value: "Intermediate" },
        { name: "Master", value: "Master" }
      )
  );

/**
 * Handle the execution of /ticket-open
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const guild = interaction.guild;
  if (!guild) {
    await interaction.editReply({
      content: "This command can only be used in a server.",
    });
    return;
  }

  const userId = interaction.user.id;

  const [existing] = await db`
  SELECT 1 FROM tickets
  WHERE user_id = ${userId} AND is_open = true
  LIMIT 1
`;

  if (existing) {
    await interaction.editReply({
      content:
        "You already have an open ticket. Please close it before creating a new one.",
    });
    return;
  }

  const ign = interaction.options.getString("ign", true);
  const helpFor = interaction.options.getString("help_for", true);
  const map = interaction.options.getString("map_location", true);
  const mapNumber = interaction.options.getInteger("map_number", true);
  const experience = interaction.options.getString("experience_level");
  const server = interaction.options.getString("server", true);

  if (mapNumber < 1001 || mapNumber > 9999) {
    return interaction.editReply({
      content:
        "No public zones are allowed. The instance number must be between 1001 and 9999.",
    });
  }

  // Create a new ticket channel
  const channel = await guild.channels.create({
    name: `ticket-${interaction.user.username}`.toLowerCase(),
    type: ChannelType.GuildText,
    parent: TICKET_CATEGORY_ID,
    permissionOverwrites: [
      {
        id: guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel],
      },
      {
        id: userId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
        ],
      },
      {
        id: HELPER_ROLE_ID,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
        ],
      },
    ],
  });

  await postTicketInfoEmbed(channel);

  // Reply to user
  await interaction.editReply({
    content: `Your ticket has been created: ${channel}`,
  });

  const ticketId = await insertTicket({
    channelId: channel.id,
    serverId: interaction.guildId!,
    userId: interaction.user.id,
    ign: ign,
    helpFor: helpFor,
    mapLocation: map,
    mapNumber: mapNumber,
    experienceLevel: experience ?? undefined,
    server: server,
  });

  // Post details in the ticket channel and ping the helper role
  const points = HELP_FOR_POINTS[helpFor] ?? 1;
  await channel.send(
    `<@&${HELPER_ROLE_ID}>\n` +
      `**New Ticket from <@${userId}>**\n` +
      `IGN: ${ign}\n` +
      `Help: ${helpFor} (${points} point${points > 1 ? "s" : ""})\n` +
      `Map: ${map}-${mapNumber}\n` +
      `Server: ${server}\n` +
      `${experience ? `Experience: ${experience}` : ""}`
  );

  const logChannel = await interaction.guild?.channels
    .fetch(TICKET_LOGS)
    .catch(() => null);
  if (logChannel?.isTextBased()) {
    const logEmbed = new EmbedBuilder()
      .setTitle("Ticket Created")
      .setColor(0x00b0f4)
      .addFields(
        { name: "Ticket ID", value: `${ticketId}`, inline: true },
        { name: "Made by", value: `<@${userId}>`, inline: true },
        { name: "IGN", value: ign, inline: true },
        { name: "Help For", value: helpFor, inline: true },
        { name: "Points", value: points.toString(), inline: true },
        { name: "Map", value: map, inline: true },
        { name: "Server", value: server, inline: true }
      )
      .setTimestamp();
    await logChannel.send({ embeds: [logEmbed] });
  }
}

/**
 * Autocomplete handler for /ticket-open help_for
 */
export async function autocomplete(interaction: AutocompleteInteraction) {
  const focused = interaction.options.getFocused().toLowerCase();

  const filtered = HELP_FOR_OPTIONS.filter((option) =>
    option.toLowerCase().includes(focused)
  ).slice(0, 25); // Discord only allows 25 suggestions

  await interaction.respond(filtered.map((opt) => ({ name: opt, value: opt })));
}
