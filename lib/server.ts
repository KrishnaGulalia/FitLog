import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { z } from "zod";
import type { Database } from "./model";
export class Failure extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private,no-store" },
  });
export async function client() {
  const {
    SUPABASE_URL: url,
    SUPABASE_PUBLISHABLE_KEY: key,
    FITLOG_OWNER_ID: id,
  } = process.env;
  if (!url || !key || !z.uuid().safeParse(id).success)
    throw new Failure(
      503,
      "Add the Supabase key and owner ID to finish setup.",
    );
  const jar = await cookies();
  return createServerClient<Database>(url, key, {
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: !!process.env.VERCEL,
    },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) =>
        list.forEach(({ name, value, options }) =>
          jar.set(name, value, options),
        ),
    },
  });
}
export async function owner() {
  const db = await client();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error && error.status && error.status >= 500)
    throw new Failure(503, "Authentication unavailable");
  if (!user || user.id !== process.env.FITLOG_OWNER_ID)
    throw new Failure(401, "Sign in to continue.");
  const result = await db.rpc("fitlog_owner", {});
  if (result.error)
    throw new Failure(503, "Check the database migration and owner setup.");
  if (!result.data) throw new Failure(403, "Access denied.");
  return { db, user };
}
export function route(fn: (request: Request) => Promise<Response>) {
  return async (request: Request) => {
    try {
      if (
        request.method !== "GET" &&
        (request.headers.get("x-fitlog") !== "1" ||
          request.headers.get("sec-fetch-site") === "cross-site")
      )
        return json({ error: "Denied" }, 403);
      return await fn(request);
    } catch (e) {
      if (e instanceof Failure) return json({ error: e.message }, e.status);
      if (e instanceof z.ZodError || e instanceof SyntaxError)
        return json({ error: "Check the submitted values." }, 400);
      return json({ error: "Could not complete the request. Try again." }, 503);
    }
  };
}
