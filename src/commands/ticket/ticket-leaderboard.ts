import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import db from "../../lib/db.ts";
import { HELP_FOR_POINTS } from "../../constants/helpFor.ts";

export const data = new SlashCommandBuilder()
  .setName("ticket-leaderboard")
  .setDescription("View the leaderboard for helpers this month.");

export async function execute(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: false });

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  // Get valid (non-invalidated) tickets closed this month + their helpers
  const rows = await db`
    SELECT 
      th.helper_id,
      t.help_for
    FROM tickets t
    INNER JOIN ticket_helpers th ON th.ticket_id = t.id
    WHERE t.closed_at >= ${startOfMonth}
      AND t.closed_at < ${endOfMonth}
      AND t.id NOT IN (SELECT ticket_id FROM ticket_invalidations)
  `;

  if (!rows.length) {
    return interaction.editReply("No tickets were closed this month.");
  }

  // Tally points per helper
  const helperPoints = new Map<string, number>();
  for (const row of rows) {
    const id = String(row.helper_id);
    const helpFor = row.help_for;
    const points = HELP_FOR_POINTS[helpFor] ?? 1;
    helperPoints.set(id, (helperPoints.get(id) ?? 0) + points);
  }

  // Sort and get top N
  const sorted = [...helperPoints.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15); // Show top 15

  // Get IGNs or usernames
  const helperIds = sorted.map(([id]) => id);
  const igns = await db`
    SELECT helper_id, ign
    FROM helper_igns
    WHERE helper_id = ANY(${helperIds})
      AND preferred = true
  `;

  const ignMap = new Map<string, string>();
  for (const row of igns) {
    ignMap.set(String(row.helper_id), row.ign);
  }

  const leaderboardLines = await Promise.all(
    sorted.map(async ([id, pts], i) => {
      const ign = ignMap.get(id);
      if (ign) return `**#${i + 1}.** ${ign} — ${pts} pts`;

      // fallback to discord username
      const member = await interaction.guild?.members
        .fetch(id)
        .catch(() => null);
      const name = member?.user.username || `User ${id}`;
      return `**#${i + 1}.** ${name} — ${pts} pts`;
    })
  );

  const embed = new EmbedBuilder()
    .setTitle("🎯 Monthly Helper Leaderboard")
    .setDescription(leaderboardLines.join("\n"))
    .setFooter({
      text: `Points based on closed tickets • ${now.toLocaleDateString()}`,
    })
    .setColor(0x00bfff);

  await interaction.editReply({ embeds: [embed] });
}
