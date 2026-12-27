import { client, json, owner, route } from "@/lib/server";
import { z } from "zod";
const credentials = z.object({
  email: z.email(),
  password: z.string().min(1).max(256),
});
export const POST = route(async (req) => {
  const db = await client();
  const result = await db.auth.signInWithPassword(
    credentials.parse(await req.json()),
  );
  if (
    !result.data.user ||
    result.data.user.id !== process.env.FITLOG_OWNER_ID
  ) {
    if (result.data.user) await db.auth.signOut({ scope: "local" });
    return json({ error: "Check your email and password." }, 401);
  }
  return json({ ok: true });
});
export const DELETE = route(async () => {
  const db = await client();
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error) throw error;
  return json({ ok: true });
});
export const PATCH = route(async (req) => {
  const { db, user } = await owner();
  const input = z
    .object({
      current: z.string().min(1),
      password: z.string().min(12).max(128),
    })
    .parse(await req.json());
  const check = await db.auth.signInWithPassword({
    email: user.email!,
    password: input.current,
  });
  if (check.error) return json({ error: "Check your current password." }, 401);
  const { error } = await db.auth.updateUser({ password: input.password });
  return error
    ? json({ error: "Choose a different password." }, 400)
    : json({ ok: true });
});

export const GET = route(async () => {
  const { user } = await owner();
  return json({ account: user.id });
});
