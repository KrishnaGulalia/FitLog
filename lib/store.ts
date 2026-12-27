import { useEffect, useState } from "react";
import { uuid, type Change, type Data } from "./model";
export async function request(path: string, method = "GET", data?: unknown) {
  const r = await fetch("/api/" + path, {
    method,
    headers: { "x-fitlog": "1" },
    body: data ? JSON.stringify(data) : undefined,
    cache: "no-store",
  });
  const x = await r.json();
  if (!r.ok) throw Error(x.error);
  return x;
}
export function useStore() {
  const [d, set] = useState<Data>(),
    [message, warn] = useState(""),
    [loading, wait] = useState(true);
  async function refresh() {
    try {
      set((await request("data")).data);
      warn("");
    } catch (e) {
      warn(e instanceof Error ? e.message : "Connect to sign in.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  async function save(...changes: Change[]) {
    await request("data", "POST", { id: uuid(), changes });
    await refresh();
  }
  async function logout() {
    await request("session", "DELETE");
    location.reload();
  }
  return { d, loading, message, refresh, save, logout, status: "Connected" };
}
