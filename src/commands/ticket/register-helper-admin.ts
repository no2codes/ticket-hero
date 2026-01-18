import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  MessageFlags,
} from "discord.js";
import db from "../../lib/db.ts";

export const data = new SlashCommandBuilder()
  .setName("register-helper-admin")
  .setDescription("Admin: Register an IGN for a helper.")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addUserOption((opt) =>
    opt
      .setName("user")
      .setDescription("The helper to register")
      .setRequired(true)
  )
  .addStringOption((opt) =>
    opt
      .setName("ign")
      .setDescription("The in-game name to register")
      .setRequired(true)
  )
  .addBooleanOption((opt) =>
    opt
      .setName("preferred")
      .setDescription("Set this as the preferred IGN?")
      .setRequired(false)
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const targetUser = interaction.options.getUser("user", true);
  const ign = interaction.options.getString("ign", true);
  let preferred = interaction.options.getBoolean("preferred") ?? false;

  // Check if IGN is already registered by anyone
  const [existing] = await db`
    SELECT * FROM helper_igns
    WHERE ign = ${ign}
    LIMIT 1
  `;

  if (existing) {
    return interaction.editReply({
      content: `The in-game name \`${ign}\` is already registered by another helper.`,
    });
  }

  // Check if the helper already has a preferred IGN
  const [hasPreferred] = await db`
    SELECT 1 FROM helper_igns
    WHERE helper_id = ${targetUser.id}
      AND preferred = true
    LIMIT 1
  `;

  // If none exists, make this one preferred by default
  if (!hasPreferred && !preferred) {
    preferred = true;
  }

  // If preferred, unset existing preferred IGNs for that helper
  if (preferred) {
    await db`
      UPDATE helper_igns
      SET preferred = false
      WHERE helper_id = ${targetUser.id}
    `;
  }

  // Insert new IGN
  await db`
    INSERT INTO helper_igns (helper_id, ign, preferred)
    VALUES (${targetUser.id}, ${ign}, ${preferred})
  `;

  await interaction.editReply({
    content: `Registered \`${ign}\` for <@${targetUser.id}> as ${
      preferred ? "**preferred**" : "alternate"
    } IGN.`,
  });
}
