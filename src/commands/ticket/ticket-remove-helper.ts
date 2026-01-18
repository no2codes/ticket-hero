import {
  ChatInputCommandInteraction,
  SlashCommandBuilder,
  EmbedBuilder,
  User,
  MessageFlags,
} from "discord.js";
import db from "../../lib/db.ts";
import { TICKET_LOGS } from "../../config.ts";

export const data = new SlashCommandBuilder()
  .setName("ticket-remove-helper")
  .setDescription("Remove a helper from a ticket (staff only).")
  .addIntegerOption((opt) =>
    opt
      .setName("ticket_id")
      .setDescription("The ID of the ticket.")
      .setRequired(true)
  )
  .addUserOption((opt) =>
    opt
      .setName("helper")
      .setDescription("The Discord user to remove from the ticket.")
      .setRequired(true)
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const ticketId = interaction.options.getInteger("ticket_id", true);
  const helper = interaction.options.getUser("helper", true) as User;

  // Step 1: Check if ticket exists
  const [ticket] = await db`
    SELECT * FROM tickets WHERE id = ${ticketId}
  `;

  if (!ticket) {
    return interaction.editReply({
      content: `Ticket with ID \`${ticketId}\` does not exist.`,
    });
  }

  // Step 2: Check if helper is listed on ticket and get their IGN
  const [existing] = await db`
    SELECT th.*, hi.ign
    FROM ticket_helpers th
    LEFT JOIN helper_igns hi ON hi.helper_id = th.helper_id AND hi.preferred = true
    WHERE th.ticket_id = ${ticketId} AND th.helper_id = ${helper.id}
  `;

  if (!existing) {
    const fallback = `<@${helper.id}>`;
    return interaction.editReply({
      content: `${fallback} is not listed as a helper for ticket #${ticketId}.`,
    });
  }

  const helperDisplay = existing.ign ?? `<@${helper.id}>`;

  // Step 3: Remove helper from ticket
  await db`
    DELETE FROM ticket_helpers
    WHERE ticket_id = ${ticketId} AND helper_id = ${helper.id}
  `;

  await interaction.editReply({
    content: `Removed <@${helper.id}> from ticket #${ticketId}.`,
  });

  // Step 4: Log the removal
  const logChannel = await interaction.guild?.channels
    .fetch(TICKET_LOGS)
    .catch(() => null);

  if (logChannel?.isTextBased()) {
    const embed = new EmbedBuilder()
      .setTitle("🗑️ Ticket Helper Removed")
      .setColor(0xff0000)
      .addFields(
        { name: "Ticket ID", value: ticketId.toString(), inline: true },
        { name: "Removed Helper", value: helperDisplay, inline: true },
        { name: "By Staff", value: `<@${interaction.user.id}>`, inline: true }
      )
      .setTimestamp(new Date());

    await logChannel.send({ embeds: [embed] });
  }
}
