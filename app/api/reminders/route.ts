import { createClient } from "@supabase/supabase-js";
import { sendNotification } from "web-push";
import type { Database } from "@/lib/model";
import { route, json } from "@/lib/server";
import { due, subscription } from "@/lib/push";
export const GET = route(async (req) => {
  const {
    CRON_SECRET: token,
    FITLOG_OWNER_ID: id,
    SUPABASE_URL: url,
    SUPABASE_SECRET_KEY: key,
    VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
    VAPID_CONTACT: subject,
  } = process.env;
  if (!token || req.headers.get("authorization") !== "Bearer " + token)
    return json({ error: "Denied" }, 401);
  if (!id || !url || !key || !publicKey || !privateKey || !subject)
    return json({ error: "Push is not configured." }, 503);
  const db = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const prefs = await db
    .from("notification_preferences")
    .select("*")
    .eq("user_id", id)
    .eq("enabled", true);
  if (prefs.error) throw prefs.error;
  let sent = 0;
  for (const pref of prefs.data) {
    const date = due(
      new Date(),
      pref.zone,
      pref.time,
      pref.kind === "Weekly progress review",
    );
    if (!date || date === pref.last_sent) continue;
    const devices = await db.from("push_devices").select("*").eq("user_id", id);
    if (devices.error) throw devices.error;
    const claim = await db
      .from("notification_preferences")
      .update({ last_sent: date })
      .eq("id", pref.id)
      .eq("user_id", id)
      .eq("enabled", true)
      .or("last_sent.is.null,last_sent.neq." + date)
      .select("id");
    if (claim.error) throw claim.error;
    if (!claim.data.length) continue;
    for (const d of devices.data) {
      const sub = subscription.safeParse({
        endpoint: d.endpoint,
        keys: { auth: d.auth, p256dh: d.p256dh },
      });
      if (!sub.success) continue;
      try {
        await sendNotification(sub.data, JSON.stringify({ title: pref.kind }), {
          vapidDetails: { publicKey, privateKey, subject },
          TTL: 900,
          timeout: 6000,
        });
        sent++;
      } catch (e) {
        if (
          e &&
          typeof e === "object" &&
          "statusCode" in e &&
          [404, 410].includes(Number(e.statusCode))
        )
          await db
            .from("push_devices")
            .delete()
            .eq("id", d.id)
            .eq("user_id", id);
        else return json({ error: "Push delivery failed." }, 502);
      }
    }
  }
  return json({ sent });
});
