import { chromium } from "@playwright/test";

import assert from "node:assert/strict";
const creds = {
  email: process.env.TEST_EMAIL,
  password: process.env.TEST_PASSWORD,
};
assert.ok(
  creds.email && creds.password && process.env.FITLOG_DISPOSABLE_TEST === "yes",
  "Use only with a disposable local test account. See README.",
);
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.setDefaultTimeout(8000);
p.on("pageerror", (e) => console.log("page error", e.message));
p.on("response", (r) => {
  if (r.status() >= 400) console.log(r.url(), r.status());
});

const text = (s) =>
  p.getByText(s, { exact: true }).filter({ visible: true }).first();
const field = (name, x) => p.locator('[name="' + name + '"]').fill(String(x));
const start = async (name) => {
  await p.locator("footer .primary").click();
  await p.locator("[role=dialog]").getByText(name, { exact: true }).click();
};
const save = async () => {
  await p.locator("[role=dialog] form button.primary").click();
  await p.locator("[role=dialog]").waitFor({ state: "hidden" });
};
const get = async () =>
  (await (await p.request.get("http://127.0.0.1:3637/api/data")).json()).data;
try {
  await p.goto("http://127.0.0.1:3637");
  await field("email", creds.email);
  await field("password", creds.password);
  await text("Sign in").click();
  await p.locator("header").waitFor();
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  const before = await get();
  await p.context().setOffline(true);
  await p.reload({ waitUntil: "domcontentloaded" });
  await text("Offline").waitFor();
  await start("Water");
  await save();
  await start("Weight");
  await field("kg", "82.23");
  await save();
  await start("Run");
  await field("km", 3);
  await field("minutes", 18);
  await save();
  await start("Food");
  await p.locator(".choices .line").first().click();
  await save();
  await start("Workout");
  await p.locator(".exercise button").first().click();
  await p.locator("[aria-label=Count]").fill("12");
  await field("minutes", 45);
  await save();
  await p.reload({ waitUntil: "domcontentloaded" });
  await text("Offline · 5 pending").waitFor();
  await p.context().setOffline(false);
  await text("Synced").waitFor({ timeout: 30000 });
  await p.reload();
  await text("Synced").waitFor();
  const after = await get();
  for (const t of [
    "weight_entries",
    "running_sessions",
    "workout_sessions",
    "exercise_sets",
    "food_logs",
    "water_logs",
  ])
    assert.equal(after[t].length, before[t].length + 1, t);
  console.log(
    "Offline cold start + five offline actions + second reload + exact-once sync passed.",
  );
  await text("More").click();
  await p.locator("nav:visible").getByText("Settings").click();
  await text("Sign out").click();
  await p.locator("[name=email]").waitFor();
  await p.context().setOffline(true);
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.locator("[name=email]").waitFor();
  console.log("Signed-out offline access denied");
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await b.close();
}
