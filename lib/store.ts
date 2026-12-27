import { useCallback, useEffect, useState, useRef } from "react";
import { uuid, validate, type Change, type Data } from "./model";
import { load, persist, apply, clear, type Snapshot } from "./cache";
class HttpError extends Error {
  constructor(
    public status: number,
    s: string,
  ) {
    super(s);
  }
}
export async function request(path: string, method = "GET", data?: unknown) {
  const r = await fetch("/api/" + path, {
    method,
    headers: { "x-fitlog": "1" },
    body: data ? JSON.stringify(data) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  const x = await r.json();
  if (!r.ok) throw new HttpError(r.status, x.error);
  return x;
}
let tail = Promise.resolve();
function serial(fn: () => Promise<void>) {
  if (navigator.locks) return navigator.locks.request("fitlog-cache", fn);
  const op = tail.then(fn, fn);
  tail = op.catch(() => {});
  return op;
}
const describe = (s: Snapshot) =>
  s.queue.length ? " · " + s.queue.length + " pending" : "";
export function useStore() {
  const [d, set] = useState<Data>(),
    [message, warn] = useState(""),
    [loading, wait] = useState(true),
    [status, mark] = useState("Connecting");
  const active = useRef<string | null>(null);
  const sync = useCallback(async (force: boolean) => {
    await serial(async () => {
      let s: Snapshot | undefined;
      try {
        s = await load();
        if (
          !force &&
          !s?.queue.length &&
          navigator.onLine &&
          active.current &&
          s?.verified &&
          Date.now() - s.verified < 60000
        )
          return;
        if (!navigator.onLine) throw Error("Offline");
        if (s?.queue.length) {
          // Authenticate before replay so an owner change can never redirect offline records.
          const { account } = await request("session");
          if (account !== s.account)
            throw new HttpError(
              403,
              "This device has pending entries for a different account.",
            );
          mark("Syncing" + describe(s));
          while (s.queue.length) {
            await request("data", "POST", s.queue[0]);
            s.queue.shift();
            await persist(s);
          }
        }
        const result = await request("data");
        for (const table of result.more) {
          const rows = result.data[table];
          for (;;) {
            const extra = await request(
              "data?table=" + table + "&offset=" + rows.length,
            );
            if (extra.account !== result.account)
              throw new HttpError(403, "Account changed.");
            rows.push(...extra.data[table]);
            if (!extra.more.length) break;
          }
        }
        const fresh: Snapshot = { ...result, queue: [], verified: Date.now() };
        await persist(fresh);
        active.current = fresh.account;
        set(fresh.data);
        warn("");
        mark("Synced");
      } catch (e) {
        if (e instanceof HttpError && [401, 403].includes(e.status)) {
          if (s) {
            s.locked = true;
            await persist(s);
          }
          active.current = null;
          set(undefined);
          warn(e.message);
          mark("Signed out");
        } else if (s && !s.locked && Date.now() - s.verified < 7 * 86400000) {
          active.current = s.account;
          set(s.data);
          mark((navigator.onLine ? "Sync paused" : "Offline") + describe(s));
          warn(e instanceof HttpError ? e.message : "");
        } else {
          active.current = null;
          set(undefined);
          warn(
            e instanceof HttpError
              ? e.message
              : "Connect and sign in to enable offline tracking.",
          );
        }
      } finally {
        wait(false);
      }
    });
  }, []);
  const refresh = useCallback(() => sync(true), [sync]);
  useEffect(() => {
    void refresh();
    const online = () => {
        void refresh();
      },
      offline = () => {
        void sync(false);
      };
    const timer = setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        active.current &&
        navigator.onLine
      )
        void sync(false);
    }, 30000);
    const changed = () => {
      if (document.visibilityState === "visible") void sync(true);
    };
    const channel =
      typeof BroadcastChannel === "function"
        ? new BroadcastChannel("fitlog")
        : null;
    if (channel)
      channel.onmessage = () => {
        void refresh();
      };
    document.addEventListener("visibilitychange", changed);
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    return () => {
      channel?.close();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", changed);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
    };
  }, [sync, refresh]);
  function broadcast() {
    if (typeof BroadcastChannel === "function") {
      const c = new BroadcastChannel("fitlog");
      c.postMessage("changed");
      c.close();
    }
  }
  async function save(...changes: Change[]) {
    const batch = validate({ id: uuid(), changes });
    await serial(async () => {
      const s = await load();
      if (!s || s.locked || s.account !== active.current)
        throw Error("Sign in again to save.");
      s.data = apply(s.data, batch);
      s.queue.push(batch);
      await persist(s);
      set(s.data);
      mark((navigator.onLine ? "Syncing" : "Offline") + describe(s));
    });
    broadcast();
    if (navigator.onLine) void sync(false);
  }
  async function logout() {
    try {
      await serial(async () => {
        if ((await load())?.queue.length)
          throw Error("Sync pending changes before signing out.");
        const sub = await (
          await navigator.serviceWorker?.getRegistration()
        )?.pushManager?.getSubscription();
        if (sub) {
          await request("push", "DELETE", sub.toJSON());
          await sub.unsubscribe();
        }
        await request("session", "DELETE");
        await clear();
        active.current = null;
        set(undefined);
        broadcast();
        window.location.reload();
      });
    } catch (e) {
      warn(e instanceof Error ? e.message : "Connect before signing out.");
    }
  }
  return { d, loading, message, refresh, save, logout, status };
}
