import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

function db() {
  return createClient<Database>(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const key = z.object({ key: z.string().trim().min(4).max(64) });

export const createSpot = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        note: z.string().max(140).optional(),
        mode: z.enum(["1h", "6h", "24h", "once"]),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { data: rows, error } = await db().rpc("create_spot", {
      _lat: data.lat,
      _lng: data.lng,
      _note: data.note ?? "",
      _mode: data.mode,
    });
    const row = rows?.[0];
    if (error || !row) {
      console.error(error);
      throw new Error("Could not create spot");
    }
    return { token: row.token, code: row.code, expiresAt: row.expires_at, oneTime: row.one_time };
  });

export const peekSpot = createServerFn({ method: "GET" })
  .inputValidator((d) => key.parse(d))
  .handler(async ({ data }) => {
    const { data: rows } = await db().rpc("peek_spot", { _key: data.key });
    const row = rows?.[0];
    return row ? { token: row.token, expiresAt: row.expires_at, oneTime: row.one_time } : null;
  });

export const openSpot = createServerFn({ method: "POST" })
  .inputValidator((d) => key.parse(d))
  .handler(async ({ data }) => {
    const { data: rows } = await db().rpc("open_spot", { _key: data.key });
    const row = rows?.[0];
    return row
      ? { lat: row.lat, lng: row.lng, note: row.note, expiresAt: row.expires_at, oneTime: row.one_time }
      : null;
  });
