import { openDB, type DBSchema } from "idb";
import type { Batch, Data } from "./model";
export type Snapshot = {
  account: string;
  data: Data;
  queue: Batch[];
  verified: number;
  locked?: boolean;
};
interface Vault extends DBSchema {
  state: {
    key: string;
    value: {
      key: CryptoKey;
      iv: Uint8Array<ArrayBuffer>;
      payload: ArrayBuffer;
    };
  };
}
function db() {
  return openDB<Vault>("fitlog-device", 1, {
    upgrade(d) {
      d.createObjectStore("state");
    },
  });
}
export async function load(): Promise<Snapshot | undefined> {
  const value = await (await db()).get("state", "owner");
  if (!value) return;
  const raw = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: value.iv },
    value.key,
    value.payload,
  );
  return JSON.parse(new TextDecoder().decode(raw));
}
export async function persist(s: Snapshot) {
  const conn = await db(),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const key =
    (await conn.get("state", "owner"))?.key ??
    (await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
      "encrypt",
      "decrypt",
    ]));
  const payload = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(s)),
  );
  await conn.put("state", { key, iv, payload }, "owner");
}
export async function clear() {
  await (await db()).clear("state");
}
export function apply(data: Data, batch: Batch) {
  const next = { ...data };
  for (const c of batch.changes) {
    const id = "remove" in c ? c.remove : c.row.id;
    const rows = next[c.table] as { id: string }[];
    const found = rows.findIndex((x) => x.id === id);
    const list = rows.slice();
    if ("remove" in c) {
      if (found >= 0) list.splice(found, 1);
    } else if (found < 0) list.push(c.row);
    else list[found] = c.row;
    Object.assign(next, { [c.table]: list });
  }
  return next;
}
