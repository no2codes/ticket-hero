import db from "../db.ts";

export async function insertTicket({
  channelId,
  serverId,
  userId,
  ign,
  helpFor,
  mapLocation,
  mapNumber,
  experienceLevel,
  server,
}: {
  channelId: string;
  serverId: string;
  userId: string;
  ign: string;
  helpFor: string;
  mapLocation: string;
  mapNumber: number;
  experienceLevel?: string;
  server: string;
}): Promise<number> {
  const [ticket] = await db`
    INSERT INTO tickets (
      channel_id,
      server_id,
      user_id,
      ign,
      help_for,
      map_location,
      map_number,
      experience_level,
      server
    ) VALUES (
      ${channelId},
      ${serverId},
      ${userId},
      ${ign},
      ${helpFor},
      ${mapLocation},
      ${mapNumber},
      ${experienceLevel ?? null},
      ${server}
    )
    RETURNING id
  `;

  return ticket.id;
}
