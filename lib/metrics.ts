import type { Data, Row } from "./model";
export function local(d = new Date()) {
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export const date = (s: string) => new Date(s + "T12:00:00");
export function offset(s: string, n: number) {
  const d = date(s);
  d.setDate(d.getDate() + n);
  return local(d);
}
export const weekday = (s: string) => (date(s).getDay() + 6) % 7;
export const monday = (s: string) => offset(s, -weekday(s));
export const pretty = (s: string, long = false) =>
  date(s).toLocaleDateString("en-GB", {
    day: "numeric",
    month: long ? "long" : "short",
    ...(long ? { weekday: "long", year: "numeric" } : {}),
  });
export const num = (n: number, d = 1) =>
  Number(n.toFixed(d)).toLocaleString("en-US", { maximumFractionDigits: d });
export const percent = (n: number, t: number | null) =>
  t ? Math.max(0, Math.min(100, Math.round((n / t) * 100))) : 0;
export const sum = <T>(arr: T[], f: (x: T) => number) =>
  arr.reduce((a, v) => a + f(v), 0);
export const avg = (arr: number[]) =>
  arr.length ? sum(arr, (x) => x) / arr.length : null;
export const byDay = <T extends { day: string; time?: string }>(rows: T[]) =>
  [...rows].sort((a, b) =>
    (a.day + (a.time || "")).localeCompare(b.day + (b.time || "")),
  );
export const latest = <T extends { day: string }>(rows: T[]) =>
  byDay(rows).reverse();
export const macros = ["calories", "protein", "carbs", "fat", "fibre"] as const;
export function daily(d: Data, day: string) {
  const on = (x: { day: string }) => x.day === day;
  const foods = d.food_logs.filter(on),
    water = sum(d.water_logs.filter(on), (x) => x.ml);
  const values = Object.fromEntries(
    macros.map((k) => [k, sum(foods, (f) => (f[k] ?? 0) * f.quantity)]),
  ) as Record<(typeof macros)[number], number>;
  const h = d.daily_habits.find(on),
    km = sum(d.running_sessions.filter(on), (r) => r.km),
    plan = d.workout_plans.find((p) => p.weekday === weekday(day));
  const trained = d.workout_sessions.some((s) => on(s) && s.completed);
  return {
    ...values,
    water,
    foods,
    steps: h?.steps,
    sleep: h?.sleep,
    km,
    plan,
    trained,
    done: trained || (plan?.kind === "Run" && km > 0),
  };
}
export type Point = { day: string; value: number };
export function group(points: Point[], mode: string, total = false) {
  const map = new Map<string, number[]>();
  for (const { day, value } of byDay(points)) {
    const key =
      mode === "Weekly"
        ? monday(day)
        : mode === "Monthly"
          ? day.slice(0, 7) + "-01"
          : day;
    const list = map.get(key) ?? [];
    list.push(value);
    map.set(key, list);
  }
  return [...map].map(([day, v]) => ({
    day,
    value: total ? sum(v, (x) => x) : avg(v)!,
  }));
}
export function weight(d: Data, day: string) {
  const p = d.profiles[0],
    rows = byDay(d.weight_entries.filter((w) => w.day <= day)),
    kg = rows.at(-1)?.kg ?? p.start_kg;
  const points = group(
    rows.map((w) => ({ day: w.day, value: w.kg })),
    "Daily",
  );
  const window = (end: string) =>
    points
      .filter((w) => w.day <= end && w.day >= offset(end, -6))
      .map((w) => w.value);
  const current = window(day),
    prior = window(offset(day, -7));
  const mean = avg(current),
    rate =
      current.length >= 2 && prior.length >= 2 ? avg(prior)! - mean! : null;
  return {
    kg,
    points,
    mean,
    rate,
    lost: p.start_kg - kg,
    left: Math.max(0, kg - p.target_kg),
    pct: percent(p.start_kg - kg, p.start_kg - p.target_kg),
  };
}
export function week(d: Data, day: string) {
  return Array.from({ length: 7 }, (_, i) => {
    const s = offset(monday(day), i);
    return { day: s, ...daily(d, s) };
  });
}
export const dims = ["waist", "chest", "arm", "hip"] as const;
export function sizes(d: Data, k: (typeof dims)[number]) {
  return byDay(d.body_measurements).flatMap((m) =>
    m[k] === null ? [] : [{ day: m.day, value: m[k] }],
  );
}
export type Profile = Row<"profiles">;
