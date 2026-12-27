import { z } from "zod";
export const endpoint = z
  .url()
  .max(2048)
  .refine((s) => {
    const u = new URL(s);
    return (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(
        u.hostname,
      )
    );
  });
export const subscription = z.object({
  endpoint,
  keys: z.object({
    auth: z.base64url().max(128),
    p256dh: z.base64url().max(256),
  }),
});
export type PushDevice = {
  user_id: string;
  endpoint: string;
  auth: string;
  p256dh: string;
};
export function due(now: Date, zone: string, time: string, weekly: boolean) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hourCycle: "h23",
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      weekday: "short",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  if (weekly && parts.weekday !== "Sun") return;
  const [h, m] = time.split(":").map(Number);
  const delta = (+parts.hour - h) * 60 + (+parts.minute - m);
  if (delta >= 0 && delta < 5)
    return [parts.year, parts.month, parts.day].join("-");
}
