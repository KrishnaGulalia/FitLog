import { owner, route, json } from "@/lib/server";
import { subscription } from "@/lib/push";
export const GET = route(async () => {
  await owner();
  const e = process.env;
  return json({
    key:
      e.SUPABASE_SECRET_KEY &&
      e.CRON_SECRET &&
      e.VAPID_CONTACT &&
      e.VAPID_PRIVATE_KEY
        ? e.VAPID_PUBLIC_KEY
        : null,
  });
});
export const POST = route(async (req) => {
  const { db, user } = await owner();
  const sub = subscription.parse(await req.json());
  const { error } = await db
    .from("push_devices")
    .upsert(
      { user_id: user.id, endpoint: sub.endpoint, ...sub.keys },
      { onConflict: "user_id,endpoint" },
    );
  if (error) throw error;
  return json({ ok: true });
});
export const DELETE = route(async (req) => {
  const { db, user } = await owner();
  const sub = subscription.parse(await req.json());
  const { error } = await db
    .from("push_devices")
    .delete()
    .eq("user_id", user.id)
    .eq("endpoint", sub.endpoint);
  if (error) throw error;
  return json({ ok: true });
});
