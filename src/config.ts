export const BOT_TOKEN = Deno.env.get("DISCORD_TOKEN") ?? "";
if (!BOT_TOKEN) throw new Error("Missing DISCORD_TOKEN environment variable");

export const HELPER_ROLE_ID = Deno.env.get("HELPER_ROLE_ID") ?? "";
export const TOP5_HELPER_ROLE_ID = Deno.env.get("TOP5_HELPER_ROLE_ID") ?? "";
export const TICKET_CATEGORY_ID = Deno.env.get("TICKET_CATEGORY_ID") ?? "";
export const TICKET_LOGS = Deno.env.get("TICKET_LOGS") ?? "";
export const STAFF_ROLE_ID = Deno.env.get("STAFF_ROLE_ID") ?? "";
export const SERVER_ID = Deno.env.get("SERVER_ID") ?? "";
export const HELPER_APPLY_FORM_LOG =
  Deno.env.get("HELPER_APPLY_FORM_LOG") ?? "";
