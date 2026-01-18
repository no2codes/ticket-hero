import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
} from "discord.js";
import db from "../../lib/db.ts";
import { STAFF_ROLE_ID, TICKET_LOGS } from "../../config.ts";
import { HELP_FOR_POINTS } from "../../constants/helpFor.ts";

export const data = new SlashCommandBuilder()
  .setName("ticket-close")
  .setDescription("Close this ticket channel (only ticket owner or staff).")
  .addStringOption((opt) =>
    opt
      .setName("invalidate")
      .setDescription("Reason for invalidating the ticket (For staff only")
      .setRequired(false)
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const channel = interaction.channel;
  const userId = interaction.user.id;

  if (!channel || channel.type !== ChannelType.GuildText) {
    return interaction.editReply({
      content: "This command can only be used inside a ticket channel.",
    });
  }

  const [ticket] = await db`
  SELECT 
    t.*,
    COALESCE(
      ARRAY(
        SELECT th.helper_id
        FROM ticket_helpers th
        WHERE th.ticket_id = t.id
      ), ARRAY[]::BIGINT[]
    ) AS helpers
  FROM tickets t
  WHERE t.channel_id = ${channel.id}
    AND t.is_open = true
  LIMIT 1
`;

  if (!ticket) {
    return interaction.editReply({
      content: "No open ticket was found for this channel.",
    });
  }

  const member = await interaction.guild?.members.fetch(userId);
  const isStaff = member?.roles.cache.has(STAFF_ROLE_ID);
  const isOwner = ticket.user_id === userId;
  const invalidateReason = interaction.options.getString("invalidate");
  const hasHelper = Array.isArray(ticket.helpers) && ticket.helpers.length > 0;

  // Allow invalidation if staff OR if ticket owner AND at least 1 helper exists
  const canInvalidate =
    (isStaff || (isOwner && hasHelper)) && Boolean(invalidateReason);

  if (isOwner && !hasHelper) {
    return interaction.editReply({
      content:
        "You cannot close this ticket until a helper has accepted it. Only staff can force-close unclaimed tickets.",
    });
  }

  if (!isOwner && !isStaff) {
    return interaction.editReply({
      content: "Only the ticket owner or staff can close this ticket.",
    });
  }

  // Close ticket
  await db`
    UPDATE tickets
    SET is_open = false,
        closed_at = NOW(),
        closed_by = ${userId}
    WHERE id = ${ticket.id}
  `;

  const wasInvalidated = canInvalidate;
  let invalidatorName: string | null = null;

  // Insert into invalidation table if valid and staff
  if (wasInvalidated) {
    await db`
    INSERT INTO ticket_invalidations (ticket_id, invalidated_by, reason)
    VALUES (${ticket.id}, ${userId}, ${invalidateReason})
  `;

    // Try to fetch preferred IGN for invalidator
    const [invIgn] = await db`
      SELECT ign FROM helper_igns
      WHERE helper_id = ${userId}
      AND preferred = true
      LIMIT 1
    `;

    invalidatorName = invIgn?.ign || interaction.user.username;
  }

  await interaction.editReply({
    content: "Ticket has been closed.",
  });

  // Fetch helper IGNs (preferred)
  let helperNames: string[] = [];

  if (ticket.helpers?.length) {
    const ignRows = await db`
      SELECT helper_id, ign
      FROM helper_igns
      WHERE helper_id = ANY(${ticket.helpers})
      AND preferred = true
    `;

    const ignMap = new Map<number, string>();
    for (const row of ignRows) {
      ignMap.set(Number(row.helper_id), row.ign);
    }

    helperNames = await Promise.all(
      ticket.helpers.map(async (id: string) => {
        const ign = ignMap.get(Number(id));
        if (ign) return ign;

        // fallback to Discord username
        const member = await interaction.guild?.members
          .fetch(id)
          .catch(() => null);
        return member?.user.username ?? `(Unknown ${id})`;
      })
    );
  }

  // Calculate time taken
  const closedAt = new Date();
  const createdAt = new Date(ticket.created_at);
  const diffMs = closedAt.getTime() - createdAt.getTime();
  const minutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(minutes / 60);
  const timeTakenStr =
    hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes % 60}m`;

  // Get IGN or username of ticket creator
  const creator = await interaction.guild?.members
    .fetch(ticket.user_id)
    .catch(() => null);
  const creatorName = creator?.user.username ?? `User ${ticket.user_id}`;

  // Get IGN of closer
  const [closerIGN] = await db`
    SELECT ign FROM helper_igns
    WHERE helper_id = ${userId}
    AND preferred = true
    LIMIT 1
  `;
  const closerDisplay = closerIGN?.ign || interaction.user.username;
  const points = HELP_FOR_POINTS[ticket.help_for] ?? 1;

  const fields: { name: string; value: string; inline?: boolean }[] = [];

  fields.push({
    name: "Ticket ID",
    value: String(ticket.id),
    inline: true,
  });

  fields.push({
    name: "Map",
    value: `${ticket.map_location || "Unknown"}-${ticket.map_number ?? "0"}`,
    inline: true,
  });

  fields.push({
    name: "Level",
    value: ticket.experience_level || "Unspecified",
    inline: true,
  });

  fields.push({
    name: "Helped With",
    value: ticket.help_for || "Unknown",
    inline: true,
  });

  fields.push({
    name: "Helpers",
    value: helperNames.length > 0 ? helperNames.join(", ") : "No helpers.",
    inline: true,
  });

  fields.push({
    name: "Points",
    value: points?.toString() ?? "0",
    inline: true,
  });

  if (wasInvalidated && invalidatorName && invalidateReason) {
    fields.push({
      name: "Invalidated",
      value: `${invalidateReason} (by ${invalidatorName})`,
      inline: false,
    });
  }

  const logEmbed = new EmbedBuilder()
    .setTitle("Ticket Closed")
    .setDescription(`Ticket for **${creatorName}** has been closed.`)
    .addFields(fields)
    .setFooter({
      text: `Closed by ${closerDisplay} • Took ${timeTakenStr} • ${closedAt.toLocaleString(
        "en-US",
        {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
          month: "short",
          day: "numeric",
        }
      )}`,
    })
    .setColor(wasInvalidated ? 0xff0000 : 0xffa500);

  const logChannel = await interaction.guild?.channels
    .fetch(TICKET_LOGS)
    .catch(() => null);
  if (logChannel?.isTextBased()) {
    await logChannel.send({ embeds: [logEmbed] });
  }

  // Announce in ticket channel
  await channel.send(`This ticket has been closed by <@${userId}>.`);

  // Delete the channel after 3 seconds
  setTimeout(() => {
    channel.delete().catch(() => {});
  }, 3000);
}
