import sharp from "sharp";
import { z } from "zod";
import { owner, route, json } from "@/lib/server";
import { schemas, uuid } from "@/lib/model";
async function photo(req: Request) {
  const { db, user } = await owner();
  const id = z.uuid().parse(new URL(req.url).searchParams.get("id"));
  const bucket = db.storage.from("progress"),
    path = user.id + "/" + id + ".webp";
  const { data } = await db
    .from("progress_photos")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (!data) return json({ error: "Photo not found." }, 404);
  if (req.method === "DELETE") {
    const removed = await bucket.remove([path]);
    if (removed.error) throw removed.error;
    const { error } = await db.from("progress_photos").delete().eq("id", id);
    if (error) throw error;
    return json({ ok: true });
  }
  const { data: file, error } = await bucket.download(path);
  if (error || !file) return json({ error: "Photo unavailable." }, 404);
  return new Response(file, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "image/webp",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
export const GET = route(photo),
  DELETE = route(photo);
export const POST = route(async (req) => {
  const { db, user } = await owner();
  if (Number(req.headers.get("content-length")) > 4300000)
    return json({ error: "Choose a smaller image." }, 413);
  const f = await req.formData(),
    image = f.get("photo");
  if (!(image instanceof File) || image.size > 4000000)
    return json({ error: "Choose an image under 4 MB." }, 400);
  const row = schemas.progress_photos.parse({
    id: uuid(),
    day: f.get("day"),
    notes: f.get("notes"),
  });
  const bucket = db.storage.from("progress"),
    path = user.id + "/" + row.id + ".webp";
  let bytes;
  try {
    const source = sharp(await image.arrayBuffer(), {
      limitInputPixels: 50000000,
    });
    if (!["jpeg", "png", "webp"].includes((await source.metadata()).format))
      throw Error();
    bytes = await source
      .rotate()
      .resize(1800, 1800, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    return json({ error: "Choose a valid JPEG, PNG or WebP file." }, 400);
  }
  const upload = await bucket.upload(path, bytes, {
    contentType: "image/webp",
    cacheControl: "0",
  });
  if (upload.error) throw upload.error;
  const { error } = await db
    .from("progress_photos")
    .insert({ ...row, user_id: user.id });
  if (error) {
    await bucket.remove([path]);
    throw error;
  }
  return json({ ok: true });
});
