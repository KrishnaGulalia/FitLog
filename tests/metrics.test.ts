import { test } from "node:test";
import assert from "node:assert/strict";
import { weight, group, offset, daily } from "../lib/metrics";
import { schemas, tables, type Data, uuid, validate } from "../lib/model";
import foods from "../lib/foods.json";
const data = Object.fromEntries(tables.map((t) => [t, []])) as unknown as Data;
test("calendar boundaries and weighted daily means", () => {
  assert.equal(offset("2024-03-01", -1), "2024-02-29");
  const records = [1, 3, 7, 8, 10].map((n, i) => ({
    day: "2026-01-" + String(n).padStart(2, "0"),
    time: "12:00",
    id: uuid(),
    kg: 100 - i,
  }));
  const d = {
    ...data,
    profiles: [{ start_kg: 100, target_kg: 80 }],
    weight_entries: records,
  } as Data;
  assert.equal(weight(d, "2026-01-10").mean, 97);
  assert.equal(weight(d, "2026-01-10").rate, 2.5);
  assert.equal(weight(d, "2026-01-01").rate, null);
  assert.equal(
    group(
      [
        { day: "2026-01-01", value: 20 },
        { day: "2026-01-02", value: 30 },
      ],
      "Weekly",
    )[0].value,
    25,
  );
});
test("servings and missing fibre", () => {
  const items = foods.map((f) =>
    schemas.food_items.parse({ ...f, id: uuid() }),
  );
  const item = items.at(-1)!;
  const food_logs = [
    schemas.food_logs.parse({
      ...item,
      day: "2026-01-01",
      meal: "Lunch",
      quantity: 0.25,
      food_id: item.id,
    }),
  ];
  assert.equal(
    daily({ ...data, food_logs }, "2026-01-01").protein,
    item.protein / 4,
  );
  assert.equal(item.fibre, null);
});
test("reject invalid sync input", () => {
  for (const table of ["auth.users", "progress_photos", "water_logs"])
    assert.throws(() =>
      validate({
        id: uuid(),
        changes: [{ table, row: { id: uuid(), ml: -1, day: "2026-02-29" } }],
      }),
    );
});
test("sums runs by Monday week and preserves dates", () => {
  assert.deepEqual(
    group(
      [
        { day: "2026-01-05", value: 4 },
        { day: "2026-01-04", value: 3.2 },
        { day: "2026-01-08", value: 2.1 },
      ],
      "Weekly",
      true,
    ),
    [
      { day: "2025-12-29", value: 3.2 },
      { day: "2026-01-05", value: 6.1 },
    ],
  );
});
