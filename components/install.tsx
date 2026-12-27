"use client";
import { useEffect, useState } from "react";
type Prompt = Event & { prompt: () => Promise<void> };
export function Install() {
  const [install, offer] = useState<Prompt>(),
    [worker, update] = useState<ServiceWorker>();
  useEffect(() => {
    if (
      !("serviceWorker" in navigator) ||
      process.env.NODE_ENV !== "production"
    )
      return;
    let alive = true;
    const capture = (e: Event) => {
      e.preventDefault();
      offer(e as Prompt);
    };
    const reload = () => window.location.reload();
    window.addEventListener("beforeinstallprompt", capture);
    navigator.serviceWorker
      .register("/sw.js?v=" + process.env.NEXT_PUBLIC_BUILD, {
        updateViaCache: "none",
      })
      .then((r) => {
        if (r.waiting && alive) update(r.waiting);
        r.addEventListener("updatefound", () => {
          const next = r.installing;
          next?.addEventListener("statechange", () => {
            if (
              next.state === "installed" &&
              navigator.serviceWorker.controller &&
              alive
            )
              update(next);
          });
        });
      })
      .catch(() => console.warn("Offline shell unavailable"));
    return () => {
      alive = false;
      window.removeEventListener("beforeinstallprompt", capture);
      navigator.serviceWorker.removeEventListener("controllerchange", reload);
    };
  }, []);
  if (worker)
    return (
      <button
        className="notice"
        onClick={() => {
          navigator.serviceWorker.addEventListener(
            "controllerchange",
            () => location.reload(),
            { once: true },
          );
          worker.postMessage("activate");
        }}
      >
        Update FITLOG
      </button>
    );
  return install ? (
    <button
      className="notice"
      onClick={() => {
        void install.prompt();
        offer(undefined);
      }}
    >
      Install FITLOG
    </button>
  ) : null;
}
