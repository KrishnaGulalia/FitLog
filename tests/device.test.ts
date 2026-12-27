import test from "node:test";
import assert from "node:assert/strict";
import { apply } from "../lib/cache";
import { put, remove, uuid, tables, type Data } from "../lib/model";
import { due, endpoint } from "../lib/push";
test("replayed local changes replace by id and deletion is repeatable", () => {
  const data = Object.fromEntries(
    tables.map((k) => [k, []]),
  ) as unknown as Data;
  const water = { id: uuid(), day: "2026-01-01", ml: 300 };
  const batch = { id: uuid(), changes: [put("water_logs", water)] };
  const next = apply(apply(data, batch), batch);
  assert.equal(data.water_logs.length, 0);
  assert.deepEqual(next.water_logs, [water]);
  const del = { id: uuid(), changes: [remove("water_logs", water.id)] };
  assert.deepEqual(apply(apply(next, del), del).water_logs, []);
});
test("Sunday reviews use the chosen time zone and delivery window", () => {
  const now = new Date("2026-01-03T19:00:00Z");
  assert.equal(due(now, "Asia/Kolkata", "00:30", true), "2026-01-04");
  assert.equal(due(now, "UTC", "19:00", true), undefined);
  assert.equal(due(now, "Asia/Kolkata", "00:25", false), undefined);
});
test("push delivery accepts only known HTTPS hosts", () => {
  assert.equal(
    endpoint.safeParse("https://fcm.googleapis.com/fcm/send/test").success,
    true,
  );
  assert.equal(endpoint.safeParse("https://example.org/test").success, false);
  assert.equal(
    endpoint.safeParse("http://fcm.googleapis.com/test").success,
    false,
  );
});
