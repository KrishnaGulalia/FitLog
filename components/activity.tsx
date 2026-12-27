import { useState } from "react";
import { Check, Minus } from "lucide-react";
import { uuid, put, runs, type Row, type Data } from "@/lib/model";
import {
  daily,
  week,
  latest,
  sum,
  group,
  num,
  pretty,
  percent,
  monday,
} from "@/lib/metrics";
import {
  Card,
  Field,
  Form,
  Day,
  Add,
  Stat,
  Bar,
  Chart,
  Tabs,
  RowLine,
  useLog,
  opt,
  val,
} from "./common";
export function Drink({ entry: e }: { entry?: Row<"water_logs"> }) {
  const { save } = useLog(),
    [amount, set] = useState(e?.ml ?? 250);
  return (
    <Form
      onSave={(f) =>
        save(
          put("water_logs", {
            id: e?.id ?? uuid(),
            day: val(f, "day"),
            ml: amount,
          }),
        )
      }
    >
      <Day v={e?.day} />
      <Tabs
        items={["250 ml", "500 ml", "750 ml"]}
        value={amount + " ml"}
        onChange={(s) => set(parseInt(s))}
      />
      <label>
        Amount (ml)
        <input
          required
          min={1}
          type="number"
          value={amount || ""}
          onChange={(e) => set(+e.target.value)}
        />
      </label>
    </Form>
  );
}
export function Water() {
  const { p, d, day, save, open, go } = useLog(),
    { water } = daily(d, day);
  const history = group(
    d.water_logs.map((w) => ({ day: w.day, value: w.ml })),
    "Daily",
    true,
  );
  const [error, warn] = useState("");
  return (
    <div className="grid2">
      <Card
        title="Hydration"
        action={<Add onClick={() => open("Log water", <Drink />)}>Custom</Add>}
      >
        <div className="figure">
          {num(water)} <small>/ {num(p.water)} ml</small>
        </div>
        <Bar n={water} t={p.water} color="var(--blue)" />
        <div className="quick my-5">
          {[250, 500, 750].map((ml) => (
            <button
              key={ml}
              onClick={async () => {
                try {
                  await save(put("water_logs", { day, id: uuid(), ml }));
                  warn("");
                } catch {
                  warn("Could not log water.");
                }
              }}
            >
              + {ml} ml
            </button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="link" onClick={() => go("Settings")}>
          Edit water target
        </button>
        {d.water_logs
          .filter((w) => w.day === day)
          .map((w) => (
            <RowLine
              key={w.id}
              del={["water_logs", w.id]}
              edit={() => open("Edit water", <Drink entry={w} />)}
            >
              {w.ml} ml
            </RowLine>
          ))}
      </Card>
      <Card title="Daily water">
        <Chart points={history} unit="ml" color="var(--blue)" />
        {latest(history).map((w) => (
          <RowLine key={w.day}>
            {pretty(w.day, true)} · {num(w.value)} ml
          </RowLine>
        ))}
      </Card>
    </div>
  );
}
export function Steps() {
  const { d, day, save } = useLog(),
    e = d.daily_habits.find((x) => x.day === day);
  return (
    <Form
      onSave={(f) =>
        save(
          put("daily_habits", {
            id: e?.id ?? uuid(),
            day,
            steps: opt(f, "steps"),
            sleep: opt(f, "sleep"),
          }),
        )
      }
    >
      <p>{pretty(day, true)} · Daily totals</p>
      <Field k="steps" label="Steps" v={e?.steps} step={1} optional />
      <Field k="sleep" label="Sleep (hours)" v={e?.sleep} max={24} optional />
    </Form>
  );
}
export function consistency(d: Data, day: string) {
  const p = d.profiles[0];
  const rows = week(d, day).map((x) => ({
    day: x.day,
    steps: p.steps ? (x.steps ?? 0) >= p.steps : x.steps != null,
    sleep: p.sleep ? (x.sleep ?? 0) >= p.sleep : x.sleep != null,
    water: x.water >= p.water,
    protein: x.protein >= p.protein,
    calories: p.calories
      ? x.foods.length > 0 && x.calories <= p.calories
      : null,
    workout: x.plan?.kind === "Run" ? null : x.trained,
    run: x.plan?.kind === "Run" ? x.km > 0 : x.km > 0 ? true : null,
  }));
  const checks = rows
    .filter((r) => r.day <= day)
    .flatMap((r) => Object.values(r))
    .filter((x) => typeof x === "boolean");
  return { rows, score: percent(checks.filter(Boolean).length, checks.length) };
}
export function Habits() {
  const { day, open, d, setDay } = useLog(),
    { rows, score } = consistency(d, day),
    a = daily(d, day);
  return (
    <div className="stack">
      <Card
        title="Daily habits"
        action={
          <Add onClick={() => open("Steps & sleep", <Steps />)}>
            Steps & sleep
          </Add>
        }
      >
        <div className="stats">
          <Stat label="Steps" value={a.steps ?? "—"} />
          <Stat label="Sleep" value={a.sleep ?? "—"} unit="h" />
          <Stat label="Water" value={a.water} unit="ml" />
          <Stat label="Workout" value={a.trained ? "Done" : "—"} />
          <Stat label="Run" value={num(a.km, 2)} unit="km" />
        </div>
      </Card>
      <Card
        title="Weekly consistency"
        action={<span className="tag">{score}%</span>}
      >
        <Bar n={score} t={100} />
        <div className="matrix my-6">
          <small>Habit</small>
          {rows.map((r, i) => (
            <button
              key={r.day}
              className={r.day === day ? "link" : ""}
              onClick={() => setDay(r.day)}
              disabled={r.day > new Date().toLocaleDateString("sv-SE")}
            >
              {"MTWTFSS"[i]}
            </button>
          ))}
        </div>
        {(
          [
            "steps",
            "sleep",
            "water",
            "protein",
            "calories",
            "workout",
            "run",
          ] as const
        ).map((k) => (
          <div className="matrix mb-4" key={k}>
            <span className="capitalize">{k}</span>
            {rows.map((r) => (
              <span key={r.day} title={pretty(r.day)}>
                {r.day > day || r[k] === null ? (
                  "·"
                ) : r[k] ? (
                  <Check aria-label="Met" color="var(--lime)" />
                ) : (
                  <Minus aria-label="Missed" />
                )}
              </span>
            ))}
          </div>
        ))}
        <p>
          Through {pretty(day)}. Steps and sleep count when logged unless a goal
          is set. Calories count when food is logged within your limit. Protein
          counts from your minimum. Dots indicate unscored days or habits.
        </p>
      </Card>
    </div>
  );
}
export function clock(seconds: number) {
  const s = Math.round(seconds);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
export function Run({ entry: e }: { entry?: Row<"running_sessions"> }) {
  const { save } = useLog(),
    [km, set] = useState(e?.km ?? 0),
    [minutes, m] = useState(Math.floor((e?.seconds ?? 0) / 60)),
    [seconds, s] = useState((e?.seconds ?? 0) % 60),
    total = minutes * 60 + seconds;
  return (
    <Form
      onSave={(f) =>
        save(
          put("running_sessions", {
            day: val(f, "day"),
            id: e?.id ?? uuid(),
            km,
            seconds: total,
            kind: val(f, "kind") as (typeof runs)[number],
            notes: val(f, "notes"),
            rpe: opt(f, "rpe"),
          }),
        )
      }
    >
      <div className="pair">
        <Day v={e?.day} />
        <Field k="kind" label="Run type" options={runs} v={e?.kind} />
      </div>
      <Field k="km" label="Distance (km)" v={e?.km} change={(v) => set(+v)} />
      <div className="pair">
        <Field
          k="minutes"
          label="Minutes"
          step={1}
          v={minutes}
          change={(v) => m(+v)}
        />
        <Field
          k="seconds"
          label="Seconds"
          step={1}
          max={59}
          v={seconds}
          change={(v) => s(+v)}
        />
      </div>
      <p>Average pace · {km && total ? clock(total / km) : "—"} min/km</p>
      <Field
        k="rpe"
        label="Effort (RPE 1–10)"
        min={1}
        max={10}
        v={e?.rpe}
        optional
      />
      <Field k="notes" label="Notes" type="textarea" optional v={e?.notes} />
    </Form>
  );
}
export function Running() {
  const { d, open, day } = useLog(),
    rows = latest(d.running_sessions.filter((x) => x.day <= day)),
    km = sum(rows, (x) => x.km),
    weekly = rows.filter((x) => x.day >= monday(day)),
    best = (n: number) =>
      Math.min(...rows.filter((r) => r.km === n).map((r) => r.seconds));
  return (
    <div className="stack">
      <Card
        title="Running"
        action={<Add onClick={() => open("Log run", <Run />)}>Run</Add>}
      >
        <div className="stats">
          <Stat
            label="This week"
            value={num(
              sum(weekly, (r) => r.km),
              2,
            )}
            unit="km"
          />
          <Stat
            label="This month"
            value={num(
              sum(
                rows.filter((r) => r.day.slice(0, 7) === day.slice(0, 7)),
                (r) => r.km,
              ),
              2,
            )}
            unit="km"
          />
          <Stat label="Runs this week" value={weekly.length} />
          <Stat
            label="Avg. pace"
            value={km ? clock(sum(rows, (r) => r.seconds) / km) : "—"}
            unit="min/km"
          />
          {[1, 5].map((n) => (
            <Stat
              key={n}
              label={"Best " + n + " km"}
              value={isFinite(best(n)) ? clock(best(n)) : "—"}
              unit={n === 1 ? "min/km" : "m:ss"}
            />
          ))}
        </div>
        <Chart
          points={group(
            rows.map((r) => ({ day: r.day, value: r.km })),
            "Weekly",
            true,
          )}
          unit="km/week"
        />
        <p>
          Weekly distance through {pretty(day)}. Records use exact distances
          only.
        </p>
      </Card>
      <Card title="Running history">
        {!rows.length && <p>Log a run to see it here.</p>}
        {rows.map((x) => (
          <RowLine
            key={x.id}
            del={["running_sessions", x.id]}
            edit={() => open("Edit run", <Run entry={x} />)}
          >
            <div className="between">
              <strong>
                {pretty(x.day)} · {x.kind}
              </strong>
              <span>
                {x.km} km · {clock(x.seconds)} · {clock(x.seconds / x.km)}{" "}
                min/km
              </span>
            </div>
            <p>
              {x.rpe ? "RPE " + x.rpe + " " : ""}
              {x.notes}
            </p>
          </RowLine>
        ))}
      </Card>
    </div>
  );
}
