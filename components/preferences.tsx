import { useEffect, useState } from "react";
import { Card, Field, Form, useLog, val } from "./common";
import { request } from "@/lib/store";
import { put, type Row } from "@/lib/model";
import { due } from "@/lib/push";
type Pref = Row<"notification_preferences">;
export function useReminders(prefs?: Pref[]) {
  useEffect(() => {
    if (
      !prefs ||
      !("Notification" in window) ||
      Notification.permission !== "granted"
    )
      return;
    const check = async () => {
      if (!navigator.onLine || document.hidden) return;
      const worker = await navigator.serviceWorker?.getRegistration();
      if (await worker?.pushManager?.getSubscription()) return;
      for (const r of prefs) {
        if (!r.enabled) continue;
        const day = due(
          new Date(),
          r.zone,
          r.time,
          r.kind === "Weekly progress review",
        );
        if (!day || localStorage.getItem(r.id) === day) continue;
        localStorage.setItem(r.id, day);
        if (worker)
          await worker.showNotification("FITLOG", { body: r.kind, tag: r.id });
        else new Notification("FITLOG", { body: r.kind, tag: r.id });
      }
    };
    void check();
    const t = setInterval(check, 30000);
    return () => clearInterval(t);
  }, [prefs]);
}
async function permission() {
  if (!("Notification" in window) || !("serviceWorker" in navigator))
    throw Error("Notifications are unavailable here. Try the installed app.");
  if ((await Notification.requestPermission()) !== "granted")
    throw Error("Allow notifications in your device settings to continue.");
}
export function Preferences() {
  const { open, d, save, go } = useLog();
  const [push, set] = useState(false),
    [info, report] = useState("");
  useEffect(() => {
    void navigator.serviceWorker
      ?.getRegistration()
      .then(async (r) => set(!!(await r?.pushManager?.getSubscription())));
  }, []);
  async function toggle() {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (!reg?.pushManager)
        throw Error(
          "Use the installed production app on a device with Web Push support.",
        );
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await request("push", "DELETE", existing.toJSON());
        await existing.unsubscribe();
        set(false);
        report("Background delivery disabled.");
        return;
      }
      await permission();
      const { key } = await request("push");
      if (!key)
        throw Error(
          "Background push needs VAPID keys and a scheduler. Reminders still work while FITLOG is open.",
        );
      const sub = await reg.pushManager.subscribe({
        applicationServerKey: key,
        userVisibleOnly: true,
      });
      try {
        await request("push", "POST", sub.toJSON());
      } catch (e) {
        await sub.unsubscribe();
        throw e;
      }
      set(true);
      report("This device is enrolled for Web Push.");
    } catch (e) {
      report(
        e instanceof Error ? e.message : "Unable to update notifications.",
      );
    }
  }
  return (
    <>
      <Card title="Reminders">
        <p>
          Times use this device’s time zone when saved. Weekly reviews run on
          Sundays. Keep FITLOG open for local notifications or enable background
          delivery.
        </p>
        <Form
          submit="Save reminders"
          onSave={async (f) => {
            const prefs = d.notification_preferences.map((r) => ({
              ...r,
              enabled: f.has(r.id),
              time: val(f, r.kind),
              zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            }));
            if (prefs.some((r) => r.enabled)) await permission();
            await save(...prefs.map((r) => put("notification_preferences", r)));
          }}
        >
          {d.notification_preferences.map((r) => (
            <div className="between mt-4" key={r.id}>
              <label className="flex! items-center">
                <input type="checkbox" name={r.id} defaultChecked={r.enabled} />
                {r.kind}
              </label>
              <input
                aria-label={r.kind + " time"}
                type="time"
                required
                style={{ width: 128 }}
                name={r.kind}
                defaultValue={r.time}
              />
            </div>
          ))}
        </Form>
        <button className="secondary mt-4" onClick={toggle}>
          {push ? "Disable" : "Enable"} background delivery
        </button>
        <p role="status">{info}</p>
      </Card>
      <Card title="Account & data">
        <div className="stack">
          <button className="secondary" onClick={() => go("Workouts")}>
            Edit workout schedule
          </button>
          <button
            className="secondary"
            onClick={() =>
              open(
                "Change password",
                <Form
                  submit="Change password"
                  onSave={async (f) => {
                    if (f.get("new") !== f.get("repeat"))
                      throw Error("Passwords do not match.");
                    await request("session", "PATCH", {
                      current: f.get("current"),
                      password: f.get("new"),
                    });
                  }}
                >
                  <Field k="current" type="password" label="Current password" />
                  <Field
                    k="new"
                    type="password"
                    label="New password (12+ characters)"
                  />
                  <Field
                    k="repeat"
                    type="password"
                    label="Confirm new password"
                  />
                </Form>,
              )
            }
          >
            Change password
          </button>
          <button
            className="secondary"
            onClick={() => {
              const a = document.createElement("a");
              a.download = "fitlog.json";
              a.href = URL.createObjectURL(
                new Blob([JSON.stringify(d, null, 2)], {
                  type: "application/json",
                }),
              );
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            }}
          >
            Export records as JSON
          </button>
          <p>
            Includes private records and photo notes. Download image files
            separately from Progress.
          </p>
          <p>
            Offline records stay on this device until you sign out. Only use
            FITLOG on a device you trust.
          </p>
        </div>
      </Card>
    </>
  );
}
