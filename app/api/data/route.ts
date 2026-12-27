import { z } from "zod";
import { json, owner, route } from "@/lib/server";
import { tables, schemas, validate } from "@/lib/model";

export const GET = route(async (req) => {
  const { db, user } = await owner();
  const profile = await db.from("profiles").select("id").maybeSingle();
  if (profile.error) throw profile.error;
  if (!profile.data)
    return json({ error: "Run the private setup SQL before signing in." }, 409);
  const search = new URL(req.url).searchParams;
  const chosen = search.has("table")
    ? [z.enum(tables).parse(search.get("table"))]
    : tables;
  const offset = z.coerce
    .number()
    .int()
    .min(0)
    .max(100000000)
    .parse(search.get("offset") ?? 0);
  const limit = 125;
  const more: string[] = [];
  const data = await Promise.all(
    chosen.map(async (t) => {
      const result = await db
        .from(t)
        .select("*")
        .order("created_at")
        .order("id")
        .range(offset, offset + limit - 1);
      if (result.error) throw result.error;
      if (result.data.length === limit) more.push(t);
      return [t, result.data.map((row) => schemas[t].parse(row))];
    }),
  );
  return json({ account: user.id, data: Object.fromEntries(data), more });
});
export const POST = route(async (req) => {
  const { db } = await owner();
  let batch;
  try {
    batch = validate(await req.json());
  } catch {
    return json({ error: "Check your entry." }, 400);
  }
  const { error } = await db.rpc("apply_changes", {
    batch_id: batch.id,
    changes: batch.changes,
  });
  if (error)
    return json(
      { error: "Unable to sync. Check for conflicting records." },
      error.code.startsWith("23") ? 409 : 503,
    );
  return json({ ok: true });
});
