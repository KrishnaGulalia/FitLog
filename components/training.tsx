import { useEffect, useState } from "react";
import { Plus, X, Timer } from "lucide-react";
import { uuid, put, remove, type Data, type Row } from "@/lib/model";
import { latest, pretty, weekday, week, local } from "@/lib/metrics";
import { Card, RowLine, Add, Form, Field, val, opt, useLog } from "./common";
import { clock, Run } from "./activity";
type Plan = Row<"workout_plans">;
type SetRow = Row<"exercise_sets">;
const planItems = (d: Data, id: string) =>
  d.plan_exercises
    .filter((e) => e.plan_id === id)
    .sort((a, b) => a.position - b.position);
function history(d: Data, id: string, before: string, skip?: string) {
  const sessions = latest(
    d.workout_sessions.filter((s) => s.day <= before && s.id !== skip),
  );
  return sessions.flatMap((s) =>
    d.exercise_sets
      .filter((x) => x.session_id === s.id && x.exercise_id === id)
      .sort((a, b) => a.position - b.position)
      .map((x) => ({ ...x, day: s.day })),
  );
}
const describe = (x: SetRow) =>
  x.reps + " " + x.unit + (x.kg ? " × " + x.kg + " kg" : "");
function Rest() {
  const [length, set] = useState(60),
    [until, start] = useState(0),
    [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!until) return;
    const timer = setInterval(() => {
      tick(Date.now());
      if (Date.now() >= until) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [until]);
  const remaining = Math.max(0, Math.ceil((until - now) / 1000));
  return (
    <div className="line timer">
      <Timer />
      <strong className="grow" aria-live="off">
        {until ? (remaining ? clock(remaining) : "Rest over") : "Rest (sec)"}
      </strong>
      {!until && (
        <input
          style={{ width: 78 }}
          aria-label="Rest seconds"
          type="number"
          min={1}
          max={3600}
          value={length || ""}
          onChange={(e) => set(+e.target.value)}
        />
      )}
      <button
        className="link"
        disabled={length <= 0 || length > 3600}
        type="button"
        onClick={() => {
          tick(Date.now());
          start(until ? 0 : Date.now() + length * 1000);
        }}
      >
        {until ? "Reset" : "Start"}
      </button>
    </div>
  );
}
function Picker({
  onAdd,
  used,
}: {
  onAdd: (id: string) => void;
  used: string[];
}) {
  const { d } = useLog();
  return (
    <select
      aria-label="Add exercise"
      value=""
      onChange={(e) => onAdd(e.target.value)}
    >
      <option value="" disabled>
        Add exercise…
      </option>
      {d.exercises
        .filter((x) => !used.includes(x.id))
        .map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
    </select>
  );
}
export function Workout({ entry: e }: { entry?: Row<"workout_sessions"> }) {
  const { save, d, day } = useLog();
  const [when, date] = useState(e?.day ?? day),
    [session_id] = useState(() => e?.id ?? uuid());
  const original = d.exercise_sets
    .filter((x) => x.session_id === session_id)
    .sort((a, b) => a.position - b.position);
  const [pid, choose] = useState(
    e?.plan_id ?? d.workout_plans.find((p) => p.weekday === weekday(day))?.id,
  );
  const plan = d.workout_plans.find((p) => p.id === pid);
  const [ids, select] = useState(() => [
    ...new Set([
      ...planItems(d, pid ?? "").map((x) => x.exercise_id),
      ...original.map((x) => x.exercise_id),
    ]),
  ]);
  const [sets, update] = useState(original);
  function patch(id: string, change: Partial<SetRow>) {
    update(sets.map((x) => (x.id === id ? { ...x, ...change } : x)));
  }
  if (!plan) return <p>Set up your weekly training plan first.</p>;
  return (
    <Form
      submit="Save workout"
      onSave={(f) =>
        save(
          put("workout_sessions", {
            id: session_id,
            day: when,
            name: plan.name,
            plan_id: plan.id,
            completed: f.has("completed"),
            minutes: +val(f, "minutes"),
            rpe: opt(f, "rpe"),
            notes: val(f, "notes"),
          }),
          ...original
            .filter((o) => !sets.some((x) => x.id === o.id))
            .map((x) => remove("exercise_sets", x.id)),
          ...sets.map((x, position) =>
            put("exercise_sets", { ...x, position }),
          ),
        )
      }
    >
      <Field k="day" type="date" label="Training date" v={when} change={date} />
      <label>
        Session
        <select
          value={pid}
          disabled={sets.length > 0}
          onChange={(event) => {
            choose(event.target.value);
            select(planItems(d, event.target.value).map((x) => x.exercise_id));
          }}
        >
          {d.workout_plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <Rest />
      {ids.map((exercise_id) => {
        const ex = d.exercises.find((x) => x.id === exercise_id)!,
          prior = history(d, exercise_id, when, session_id),
          prev = prior.filter((x) => x.session_id === prior[0]?.session_id);
        const lines = sets.filter((x) => x.exercise_id === exercise_id);
        return (
          <div key={exercise_id} className="exercise">
            <div className="between">
              <h3>{ex.name}</h3>
              <button
                className="link"
                type="button"
                onClick={() =>
                  update([
                    ...sets,
                    {
                      exercise_id,
                      id: uuid(),
                      session_id,
                      position: sets.length,
                      kg: 0,
                      reps: 0,
                      unit: "reps",
                    },
                  ])
                }
              >
                <Plus />
                Set
              </button>
            </div>
            <p>{ex.instructions}</p>
            <small>
              {prev.length
                ? "Last · " + prev.map(describe).join(", ")
                : "No previous sets"}
            </small>
            {lines.map((x, i) => (
              <div className="set" key={x.id}>
                <span>{i + 1}</span>
                <input
                  aria-label="Count"
                  required
                  type="number"
                  min="1"
                  placeholder="#"
                  value={x.reps || ""}
                  onChange={(e) => patch(x.id, { reps: +e.target.value })}
                />
                <select
                  aria-label="Unit"
                  value={x.unit}
                  onChange={(e) =>
                    patch(x.id, { unit: e.target.value as SetRow["unit"] })
                  }
                >
                  <option>reps</option>
                  <option>sec</option>
                  <option>min</option>
                </select>
                <input
                  aria-label="Kilograms"
                  required
                  type="number"
                  min="0"
                  step="any"
                  defaultValue={x.kg}
                  onChange={(e) => patch(x.id, { kg: +e.target.value })}
                />
                kg
                <button
                  type="button"
                  aria-label="Remove set"
                  onClick={() => update(sets.filter((i) => i.id !== x.id))}
                >
                  <X />
                </button>
              </div>
            ))}
          </div>
        );
      })}
      <Picker used={ids} onAdd={(id) => select([...ids, id])} />
      <div className="pair">
        <Field k="minutes" label="Duration (min)" v={e?.minutes} />
        <Field
          k="rpe"
          label="RPE (1–10)"
          min={1}
          max={10}
          optional
          v={e?.rpe}
        />
      </div>
      <Field k="notes" label="Notes" type="textarea" optional v={e?.notes} />
      <label className="flex! items-center">
        <input
          name="completed"
          type="checkbox"
          defaultChecked={e?.completed ?? true}
        />
        Workout complete
      </label>
    </Form>
  );
}
function PlanEditor({ plan }: { plan: Plan }) {
  const { d, save } = useLog(),
    original = planItems(d, plan.id);
  const [ids, set] = useState(original.map((x) => x.exercise_id));
  return (
    <Form
      submit="Save schedule"
      onSave={(f) =>
        save(
          put("workout_plans", {
            ...plan,
            name: val(f, "name"),
            kind: val(f, "kind") as Plan["kind"],
          }),
          ...original.map((x) => remove("plan_exercises", x.id)),
          ...ids.map((exercise_id, position) =>
            put("plan_exercises", {
              id: uuid(),
              plan_id: plan.id,
              exercise_id,
              position,
            }),
          ),
        )
      }
    >
      <Field k="name" label="Plan name" type="text" v={plan.name} />
      <Field
        k="kind"
        label="Type"
        options={["Strength", "Run", "Recovery"]}
        v={plan.kind}
      />
      {ids.map((id) => (
        <div className="between" key={id}>
          {d.exercises.find((e) => e.id === id)?.name}
          <button
            type="button"
            className="icon"
            aria-label="Remove exercise"
            onClick={() => set(ids.filter((i) => i !== id))}
          >
            <X />
          </button>
        </div>
      ))}
      <Picker used={ids} onAdd={(id) => set([...ids, id])} />
    </Form>
  );
}
function Exercise({ entry: e }: { entry?: Row<"exercises"> }) {
  const { save } = useLog();
  return (
    <Form
      onSave={(f) =>
        save(
          put("exercises", {
            id: e?.id ?? uuid(),
            name: val(f, "name"),
            instructions: val(f, "instructions"),
          }),
        )
      }
    >
      <Field k="name" type="text" label="Exercise" v={e?.name} />
      <Field
        k="instructions"
        type="textarea"
        label="Instructions"
        v={e?.instructions}
      />
    </Form>
  );
}
export function Training() {
  const { d, day, open, setDay } = useLog(),
    days = week(d, day);
  const plan = days[weekday(day)].plan,
    rows = latest(d.workout_sessions);
  const [id, set] = useState(d.exercises[0]?.id);
  const records = history(d, id, day);
  return (
    <div className="grid2">
      <Card
        title={plan?.name}
        action={
          <Add onClick={() => open("Log workout", <Workout />)}>Workout</Add>
        }
      >
        {plan?.kind === "Run" && (
          <button
            className="link mb-4"
            onClick={() => open("Log run", <Run />)}
          >
            Record running distance
          </button>
        )}
        {planItems(d, plan?.id ?? "").map((i) => {
          const ex = d.exercises.find((x) => x.id === i.exercise_id)!,
            last = history(d, ex.id, day)[0];
          return (
            <RowLine
              key={i.id}
              edit={() => open("Edit exercise", <Exercise entry={ex} />)}
            >
              <strong>{ex.name}</strong>
              <p>{ex.instructions}</p>
              {last && <small>Last set · {describe(last)}</small>}
            </RowLine>
          );
        })}
      </Card>
      <div className="stack">
        <Card
          title="Weekly split"
          action={
            <button
              className="link"
              onClick={() => open("New exercise", <Exercise />)}
            >
              + Exercise
            </button>
          }
        >
          {days.map(
            (x) =>
              x.plan && (
                <RowLine
                  key={x.day}
                  edit={() => open("Edit split", <PlanEditor plan={x.plan!} />)}
                >
                  <button
                    className="text-left"
                    disabled={x.day > local()}
                    onClick={() => setDay(x.day)}
                  >
                    <small>
                      {pretty(x.day)} ·{" "}
                      {
                        ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][
                          weekday(x.day)
                        ]
                      }
                    </small>
                    <br />
                    <strong
                      style={{ color: x.day === day ? "var(--lime)" : "" }}
                    >
                      {x.plan.name}
                      {x.done ? " ✓" : ""}
                    </strong>
                  </button>
                </RowLine>
              ),
          )}
        </Card>
        <Card title="Exercise history">
          <select
            aria-label="Exercise history"
            value={id}
            onChange={(e) => set(e.target.value)}
          >
            {d.exercises.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          {records.length ? (
            <>
              <h3 className="mt-4">
                Best load · {Math.max(...records.map((x) => x.kg))} kg
              </h3>
              {[...new Set(records.map((x) => x.unit))].map((unit) => (
                <small key={unit}>
                  Best {unit} ·{" "}
                  {Math.max(
                    ...records
                      .filter((x) => x.unit === unit)
                      .map((x) => x.reps),
                  )}{" "}
                </small>
              ))}
              {records.map((x) => (
                <RowLine key={x.id}>
                  {pretty(x.day)} · {describe(x)}
                </RowLine>
              ))}
            </>
          ) : (
            <p className="mt-4">Record sets to track personal bests.</p>
          )}
        </Card>
      </div>
      <Card wide title="Workout history">
        {!rows.length && <p>Your saved sessions will appear here.</p>}
        {rows.map((x) => (
          <RowLine
            key={x.id}
            edit={() => open("Edit workout", <Workout entry={x} />)}
            del={[
              ...d.exercise_sets
                .filter((i) => i.session_id === x.id)
                .map((i) => remove("exercise_sets", i.id)),
              remove("workout_sessions", x.id),
            ]}
          >
            <strong>
              {x.name} · {x.completed ? "Complete" : "Partial"}
            </strong>
            <p>
              {pretty(x.day, true)} · {x.minutes} min{" "}
              {x.rpe ? " · RPE " + x.rpe : ""} {x.notes}
            </p>
          </RowLine>
        ))}
      </Card>
    </div>
  );
}
