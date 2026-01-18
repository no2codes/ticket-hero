import {
  EmbedBuilder,
  TextChannel,
} from "discord.js";
import { HELPER_ROLE_ID, STAFF_ROLE_ID } from "../config.ts";
import ticketMessages from "../config/ticketMessages.json" with { type: "json" };

/**
 * Posts the ticket rules embed into the given channel,
 * replacing placeholders like @Helper with a real role mention.
 */
export async function postTicketInfoEmbed(channel: TextChannel) {
 let description = ticketMessages.ticketInfoMessage;

  // Replace placeholders with mentions
  description = description
    .replace(/@Helper/g, `<@&${HELPER_ROLE_ID}>`)
    .replace(/@Staff/g, `<@&${STAFF_ROLE_ID}>`);

  const embed = new EmbedBuilder()
    .setTitle("⚠️ PLEASE READ FIRST")
    .setDescription(description)
    .setColor(0xffcc00);

  // const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
  //   new ButtonBuilder()
  //     .setCustomId("ticket_close")
  //     .setLabel("Close")
  //     .setStyle(ButtonStyle.Danger)
  // );

  const msg = await channel.send({ embeds: [embed] });
  await msg.pin();
}
