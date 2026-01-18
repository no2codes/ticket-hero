import {
  ChatInputCommandInteraction,
  SlashCommandBuilder,
  EmbedBuilder,
  MessageFlags,
} from "discord.js";
import db from "../../lib/db.ts";
import { TICKET_LOGS } from "../../config.ts";

const EDITABLE_FIELDS = [
  "ign",
  "help_for",
  "map_location",
  "map_number",
  "experience_level",
  "server",
] as const;

type EditableField = (typeof EDITABLE_FIELDS)[number];

export const data = new SlashCommandBuilder()
  .setName("ticket-edit")
  .setDescription("Edit a field in an existing ticket (staff only).")
  .addIntegerOption((opt) =>
    opt
      .setName("ticket_id")
      .setDescription("The ID of the ticket to edit.")
      .setRequired(true)
  )
  .addStringOption((opt) =>
    opt
      .setName("field")
      .setDescription("Which field to edit?")
      .setRequired(true)
      .addChoices(
        ...EDITABLE_FIELDS.map((field) => ({
          name: field,
          value: field,
        }))
      )
  )
  .addStringOption((opt) =>
    opt
      .setName("new_value")
      .setDescription("The new value to set.")
      .setRequired(true)
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const ticketId = interaction.options.getInteger("ticket_id", true);
  const field = interaction.options.getString("field", true) as EditableField;
  const newValue = interaction.options.getString("new_value", true);

  // 1. Fetch the ticket
  const [ticket] = await db`
    SELECT * FROM tickets WHERE id = ${ticketId}
  `;

  if (!ticket) {
    return interaction.editReply({
      content: `No ticket found with ID \`${ticketId}\`.`,
    });
  }

  // 2. Get old value
  const oldValue = ticket[field];
  const updatedValue =
    field === "map_number" ? parseInt(newValue, 10) || 0 : newValue;

  // 3. Update ticket
  await db`
    UPDATE tickets
    SET ${db(field)} = ${updatedValue}
    WHERE id = ${ticketId}
  `;

  await interaction.editReply({
    content: `Ticket #${ticketId} updated: \`${field}\` changed from \`${
      oldValue ?? "null"
    }\` to \`${newValue}\`.`,
  });

  // 4. Log it
  const logEmbed = new EmbedBuilder()
    .setTitle("🎫 Ticket Field Edited")
    .setColor(0xffcc00)
    .addFields(
      { name: "Ticket ID", value: ticketId.toString(), inline: true },
      { name: "Field", value: field, inline: true },
      {
        name: "Old Value",
        value: oldValue?.toString() || "null",
        inline: true,
      },
      { name: "New Value", value: newValue, inline: true },
      { name: "Edited By", value: `<@${interaction.user.id}>`, inline: true }
    )
    .setTimestamp(new Date());

  const logChannel = await interaction.guild?.channels
    .fetch(TICKET_LOGS)
    .catch(() => null);

  if (logChannel?.isTextBased()) {
    await logChannel.send({ embeds: [logEmbed] });
  }
}
