import {
  ChatInputCommandInteraction,
  SlashCommandBuilder,
  ChannelType,
  EmbedBuilder,
} from "discord.js";
import db from "../../lib/db.ts";
import {
  TICKET_LOGS,
  HELPER_ROLE_ID,
  TOP5_HELPER_ROLE_ID,
} from "../../config.ts";

export const data = new SlashCommandBuilder()
  .setName("accept-ticket")
  .setDescription("Register yourself as a helper for this ticket.");

export async function execute(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const channel = interaction.channel;

  if (!channel || channel.type !== ChannelType.GuildText) {
    return interaction.reply({
      content: "This command can only be used inside a ticket channel.",
      ephemeral: true,
    });
  }

  const member = await interaction.guild?.members
    .fetch(interaction.user.id)
    .catch(() => null);
  if (!member) {
    return interaction.editReply({
      content: "Could not retrieve your member data.",
    });
  }

  const hasHelperRole =
    member.roles.cache.has(HELPER_ROLE_ID) ||
    member.roles.cache.has(TOP5_HELPER_ROLE_ID);

  if (!hasHelperRole) {
    return interaction.editReply({
      content:
        "You must have the Helper or Top 5 Helper role to accept tickets.",
    });
  }

  // 1. Check if channel has an open ticket
  const [ticket] = await db`
    SELECT * FROM tickets
    WHERE channel_id = ${interaction.channelId} AND is_open = true
  `;

  if (!ticket) {
    return interaction.editReply({
      content: "No open ticket found for this channel.",
    });
  }

  // 2. Prevent user from accepting their own ticket
  if (ticket.user_id === interaction.user.id) {
    return interaction.editReply({
      content: "You cannot accept your own ticket.",
    });
  }

  // 2.5. Ensure user has at least one IGN registered
  const [ignRecord] = await db`
  SELECT 1 FROM helper_igns
  WHERE helper_id = ${interaction.user.id}
  LIMIT 1
`;

  if (!ignRecord) {
    return interaction.editReply({
      content: "You must have at least one IGN registered to be a helper.",
    });
  }

  // 3. Check if user is already helping another open ticket
  const [existing] = await db`
    SELECT th.* FROM ticket_helpers th
    JOIN tickets t ON th.ticket_id = t.id
    WHERE th.helper_id = ${interaction.user.id} AND t.is_open = true
  `;

  if (existing) {
    return interaction.editReply({
      content: "You are already helping another open ticket.",
    });
  }

  // 4. Insert into ticket_helpers
  await db`
    INSERT INTO ticket_helpers (ticket_id, helper_id)
    VALUES (${ticket.id}, ${interaction.user.id})
  `;

  // 5. Notify publicly in the channel
  if ("send" in interaction.channel) {
    await interaction.channel.send({
      content: `<@${interaction.user.id}> has accepted this ticket.`,
    });
  }

  // 6. Post to log
  const logChannel = await interaction.guild?.channels
    .fetch(TICKET_LOGS)
    .catch(() => null);
  if (logChannel?.isTextBased()) {
    const logEmbed = new EmbedBuilder()
      .setTitle("Ticket Accepted")
      .setColor(0x00b0f4)
      .addFields(
        { name: "Ticket ID", value: `${ticket.id}`, inline: true },
        { name: "Helper", value: `<@${interaction.user.id}>`, inline: true },
        { name: "Receiving help", value: `<@${ticket.user_id}>`, inline: true },
        { name: "Help For", value: ticket.help_for, inline: true }
        //{ name: "Channel", value: `<#${interaction.channelId}>`, inline: true }
      )
      .setTimestamp();
    await logChannel.send({ embeds: [logEmbed] });
  }

  // 7. Ephemeral confirmation
  return interaction.editReply({
    content: "You have been registered as a helper for this ticket.",
  });
}
