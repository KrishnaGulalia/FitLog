import { json, owner, route } from "@/lib/server";
import { tables, schemas, validate } from "@/lib/model";

export const GET = route(async () => {
  const { db, user } = await owner();
  const profile = await db.from("profiles").select("id").maybeSingle();
  if (profile.error) throw profile.error;
  if (!profile.data)
    return json({ error: "Run the private setup SQL before signing in." }, 409);
  const data = await Promise.all(
    tables.map(async (t) => {
      const rows = [];
      for (let offset = 0; ; offset += 500) {
        const result = await db
          .from(t)
          .select("*")
          .order("created_at")
          .order("id")
          .range(offset, offset + 499);
        if (result.error) throw result.error;
        for (const row of result.data) rows.push(schemas[t].parse(row));
        if (result.data.length < 500) break;
      }
      return [t, rows];
    }),
  );
  return json({ account: user.id, data: Object.fromEntries(data) });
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
