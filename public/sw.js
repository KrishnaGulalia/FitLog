const version =
  "fitlog-shell-" + new URL(self.location.href).searchParams.get("v");
const fixed = [
  "/run.webp",
  "/lift.webp",
  "/icon-192.png",
  "/icon-512.png",
  "/maskable.png",
  "/manifest.webmanifest",
];
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const c = await caches.open(version);
      const shell = await fetch("/", { cache: "reload", credentials: "omit" });
      if (!shell.ok) throw Error("Shell unavailable");
      const html = await shell.clone().text();
      const assets = [
        ...html.matchAll(/(?:href|src)="(\/_next\/static\/[^"]+)"/g),
      ].map((m) => m[1].replaceAll("&amp;", "&"));
      await c.addAll([...new Set([...fixed, ...assets])]);
      await c.put("/", shell);
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("fitlog-shell-") && key !== version)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("message", (event) => {
  if (event.data === "activate") self.skipWaiting();
});
self.addEventListener("fetch", (event) => {
  const r = event.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== self.location.origin ||
    u.pathname.startsWith("/api/")
  )
    return;
  if (r.mode === "navigate" && u.pathname === "/") {
    event.respondWith(
      fetch(r)
        .then((res) => {
          if (res.status >= 500) throw Error();
          return res;
        })
        .catch(
          async () =>
            (await (await caches.open(version)).match("/")) ||
            new Response("Open FITLOG online once before using offline mode."),
        ),
    );
  } else if (
    u.pathname.startsWith("/_next/static/") ||
    fixed.includes(u.pathname)
  ) {
    event.respondWith(
      (async () => {
        const c = await caches.open(version);
        const cached = await c.match(r);
        if (cached) return cached;
        const res = await fetch(r);
        if (res.ok) await c.put(r, res.clone());
        return res;
      })(),
    );
  }
});
self.addEventListener("push", (event) => {
  const data = event.data?.json();
  if (data?.title)
    event.waitUntil(
      self.registration.showNotification("FITLOG", {
        body: data.title,
        icon: "/icon-192.png",
        tag: data.title,
      }),
    );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const pages = await clients.matchAll({ type: "window" });
      return pages.length ? pages[0].focus() : clients.openWindow("/");
    })(),
  );
});
