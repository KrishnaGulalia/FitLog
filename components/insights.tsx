import { useState } from "react";
import Image from "next/image";
import { Check, LockKeyhole, Pencil, Trash2 } from "lucide-react";
import { type Data, put, remove, uuid, type Row } from "@/lib/model";
import {
  byDay,
  group,
  latest,
  pretty,
  offset,
  weight,
  sizes,
  daily,
  percent,
  week,
  num,
  dims,
} from "@/lib/metrics";
import {
  useLog,
  Form,
  Card,
  Field,
  Day,
  Add,
  Chart,
  Bar,
  Tabs,
  opt,
  val,
} from "./common";
import { request } from "@/lib/store";
function foodTotals(d: Data) {
  return (["calories", "protein"] as const).map((k) =>
    group(
      d.food_logs.map((x) => ({ day: x.day, value: x[k] * x.quantity })),
      "Daily",
      true,
    ),
  );
}
export function OverviewTrends() {
  const { d, p, day } = useLog();
  const protein = foodTotals(d)[1].filter((x) => x.day <= day);
  return (
    <>
      <div>
        <p>Weekly protein consistency · % of logged days</p>
        <Chart
          points={group(
            protein.map((x) => ({
              ...x,
              value: x.value >= p.protein ? 100 : 0,
            })),
            "Weekly",
          )}
          unit="%"
          color="var(--purple)"
        />
      </div>
      <div>
        <p>Running distance · km per week</p>
        <Chart
          points={group(
            d.running_sessions
              .filter((r) => r.day <= day)
              .map((r) => ({ day: r.day, value: r.km })),
            "Weekly",
            true,
          )}
          unit="km"
          color="var(--blue)"
        />
      </div>
    </>
  );
}
export function Analytics() {
  const { d, p, day } = useLog(),
    [range, set] = useState("30 days"),
    [exercise, choose] = useState(d.exercises[0]?.id);
  const within = (v: { day: string }) =>
    v.day <= day &&
    (range === "All time" || v.day >= offset(day, 1 - parseInt(range)));
  const [calories, protein] = foodTotals(d).map((a) => a.filter(within));
  const dates = d.workout_sessions.filter(within),
    runs = d.running_sessions.filter(within);
  const sessions = new Map(dates.map((s) => [s.id, s.day]));
  const loads = new Map<string, number>();
  for (const x of d.exercise_sets) {
    const s = sessions.get(x.session_id);
    if (s && x.exercise_id === exercise)
      loads.set(s, Math.max(x.kg, loads.get(s) ?? 0));
  }
  const attended = new Set([
    ...dates.filter((s) => s.completed).map((x) => x.day),
    ...runs.map((x) => x.day),
  ]);
  const start =
    range === "All time"
      ? [...attended].sort()[0]
      : offset(day, 1 - parseInt(range));
  const adherence = [];
  if (start)
    for (let s = start; s <= day; s = offset(s, 1))
      adherence.push({ day: s, value: attended.has(s) ? 100 : 0 });
  return (
    <div className="stack">
      <Tabs
        items={["7 days", "30 days", "90 days", "All time"]}
        value={range}
        onChange={set}
      />
      <div className="grid2">
        <Card title="Weight · kg">
          <Chart points={weight(d, day).points.filter(within)} unit="kg" />
        </Card>
        <Card title="Waist · cm">
          <Chart
            points={sizes(d, "waist").filter(within)}
            color="var(--blue)"
            unit="cm"
          />
        </Card>
        <Card title="Estimated intake · kcal">
          <Chart points={calories} color="var(--orange)" unit="kcal" />
        </Card>
        <Card
          title="Protein consistency"
          action={
            <span className="tag">
              {protein.filter((x) => x.value >= p.protein).length} /{" "}
              {protein.length} logged days
            </span>
          }
        >
          <Chart points={protein} color="var(--purple)" unit="g" />
          <p>Daily grams against your {p.protein} g minimum.</p>
        </Card>
        <Card title="Weekly running · km">
          <Chart
            points={group(
              runs.map((x) => ({ day: x.day, value: x.km })),
              "Weekly",
              true,
            )}
            unit="km"
          />
        </Card>
        <Card title="Training consistency">
          <Chart
            points={group(adherence, "Weekly")}
            color="var(--orange)"
            unit="%"
          />
          <p>
            Percentage of days with a completed workout or run, grouped by week.
          </p>
        </Card>
        <Card title="Strength · heaviest set">
          <select
            aria-label="Exercise"
            value={exercise}
            onChange={(e) => choose(e.target.value)}
          >
            {d.exercises.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          <Chart
            points={byDay([...loads].map(([day, value]) => ({ day, value })))}
            unit="kg"
            color="var(--purple)"
          />
        </Card>
        <Card title="Sleep · hours">
          <Chart
            points={byDay(d.daily_habits.filter(within)).flatMap((x) =>
              x.sleep === null ? [] : [{ day: x.day, value: x.sleep }],
            )}
            unit="hours"
            color="var(--blue)"
          />
        </Card>
      </div>
    </div>
  );
}
type Goal = Row<"fitness_goals">;
function GoalEditor({
  goal: g,
  automatic,
}: {
  goal?: Goal;
  automatic?: boolean;
}) {
  const { save } = useLog();
  return (
    <Form
      submit="Save goal"
      onSave={(f) =>
        save(
          put("fitness_goals", {
            id: g?.id ?? uuid(),
            name: val(f, "name"),
            kind: g?.kind ?? "custom",
            progress: opt(f, "progress") ?? g?.progress ?? 0,
            target: opt(f, "target") ?? g?.target ?? null,
          }),
        )
      }
    >
      <Field k="name" type="text" label="Goal" v={g?.name} />
      {g?.kind === "run" && (
        <Field k="target" label="Distance target (km)" v={g.target} />
      )}
      {!automatic ? (
        <Field
          k="progress"
          label="Personal assessment (%)"
          step={1}
          max={100}
          v={g?.progress ?? 0}
        />
      ) : (
        <p>Progress updates automatically from your logs and targets.</p>
      )}
    </Form>
  );
}
export function Goals() {
  const { d, p, day, save, open } = useLog(),
    w = weight(d, day),
    training = week(d, day),
    waist = sizes(d, "waist").filter((x) => x.day <= day);
  const initial = waist[0]?.value,
    current = waist.at(-1)?.value,
    protein = daily(d, day).protein;
  const automatic: Partial<Record<Goal["kind"], number>> = {
    weight: w.pct,
    protein: percent(protein, p.protein),
    training: percent(
      training.filter((x) => x.day <= day && x.done).length,
      training.length,
    ),
  };
  if (initial && current && p.waist && initial > p.waist)
    automatic.waist = percent(initial - current, initial - p.waist);
  return (
    <div className="stack">
      <div className="between">
        <h2>Milestones</h2>
        <Add onClick={() => open("New goal", <GoalEditor />)}>Goal</Add>
      </div>
      <div className="grid2">
        {d.fitness_goals.map((g) => {
          const progress = automatic[g.kind] ?? g.progress;
          const detail = {
            weight: p.target_kg + " kg",
            protein: p.protein + "–" + p.protein_max + " g daily",
            training: "Weekly training days",
            run:
              g.target +
              " km · best distance " +
              num(
                Math.max(
                  0,
                  ...d.running_sessions
                    .filter((x) => x.day <= day)
                    .map((x) => x.km),
                ),
                2,
              ) +
              " km · rate your comfort manually",
            waist: p.waist ? p.waist + " cm" : "Set a target in Settings",
            strength: "Personal assessment",
            abs: "Personal assessment",
            custom: "Personal assessment",
          };
          return (
            <Card
              key={g.id}
              title={g.name}
              action={
                <div className="flex">
                  <button
                    className="icon"
                    aria-label="Edit goal"
                    onClick={() =>
                      open(
                        "Edit goal",
                        <GoalEditor
                          goal={g}
                          automatic={automatic[g.kind] !== undefined}
                        />,
                      )
                    }
                  >
                    <Pencil />
                  </button>
                  {g.kind === "custom" && (
                    <button
                      className="icon"
                      aria-label="Delete goal"
                      onClick={() =>
                        open(
                          "Delete goal?",
                          <Form
                            submit="Delete goal"
                            onSave={() => save(remove("fitness_goals", g.id))}
                          >
                            {g.name}
                          </Form>,
                        )
                      }
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
              }
            >
              <div className="between mb-3">
                <p>{detail[g.kind]}</p>
                <span className="tag flex gap-1">
                  {progress === 100 && <Check />}
                  {progress}%
                </span>
              </div>
              <Bar n={progress} t={100} />
            </Card>
          );
        })}
      </div>
    </div>
  );
}
function Upload() {
  const { refresh } = useLog();
  return (
    <Form
      submit="Upload privately"
      onSave={async (f) => {
        const file = f.get("photo");
        if (!(file instanceof File)) throw Error("Select a photo.");
        const src = await createImageBitmap(file);
        const scale = Math.min(1, 1800 / Math.max(src.width, src.height)),
          canvas = document.createElement("canvas");
        canvas.width = Math.round(src.width * scale);
        canvas.height = Math.round(src.height * scale);
        canvas
          .getContext("2d")!
          .drawImage(src, 0, 0, canvas.width, canvas.height);
        src.close();
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.86),
        );
        if (!blob) throw Error("Could not read photo.");
        f.set("photo", blob, "photo.jpg");
        const r = await fetch("/api/photos", {
          method: "POST",
          body: f,
          headers: { "x-fitlog": "1" },
        });
        if (!r.ok) throw Error((await r.json()).error);
        await refresh();
      }}
    >
      <Day />
      <label>
        Progress photo
        <input
          name="photo"
          type="file"
          required
          accept="image/jpeg,image/webp,image/png"
        />
      </label>
      <Field k="notes" type="textarea" optional label="Notes" />
      <p>
        Uploads require a connection. FITLOG removes image metadata and stores a
        resized copy privately.
      </p>
    </Form>
  );
}
export function Progress() {
  const { day, d, p, open, refresh } = useLog(),
    w = weight(d, day);
  return (
    <div className="stack">
      <Card
        title="Transformation"
        action={<span className="tag">{w.pct}% of weight goal</span>}
      >
        <div className="compare">
          <p>Metric</p>
          <p>Start</p>
          <p>Current</p>
          <p>Goal</p>
        </div>
        <div className="compare">
          <strong>Weight</strong>
          <span>{p.start_kg} kg</span>
          <span>{w.kg} kg</span>
          <span>{p.target_kg} kg</span>
        </div>
        {dims.map((k) => {
          const a = sizes(d, k).filter((x) => x.day <= day);
          return (
            <div className="compare" key={k}>
              <strong className="capitalize">{k}</strong>
              <span>{a.length ? a[0].value + " cm" : "—"}</span>
              <span>{a.length ? a.at(-1)?.value + " cm" : "—"}</span>
              <span>{k === "waist" && p.waist ? p.waist + " cm" : "—"}</span>
            </div>
          );
        })}
      </Card>
      <Card
        title={
          <>
            <LockKeyhole />
            Progress photos
          </>
        }
        action={<Add onClick={() => open("Add photo", <Upload />)}>Photo</Add>}
      >
        {!d.progress_photos.length && (
          <p>Upload your first photo to compare changes over time.</p>
        )}
        <div className="gallery">
          {latest(d.progress_photos).map((x) => {
            const url = "/api/photos?id=" + x.id;
            return (
              <div key={x.id}>
                <a href={url} target="_blank" rel="noreferrer">
                  <Image
                    src={url}
                    unoptimized
                    width={400}
                    height={500}
                    alt={"Progress on " + x.day}
                  />
                </a>
                <div className="between">
                  {pretty(x.day)}
                  <button
                    className="icon"
                    aria-label="Delete photo"
                    onClick={() =>
                      open(
                        "Delete private photo?",
                        <Form
                          submit="Delete permanently"
                          onSave={async () => {
                            await request("photos?id=" + x.id, "DELETE");
                            await refresh();
                          }}
                        >
                          This will remove the image and its notes.
                        </Form>,
                      )
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
                <p>{x.notes}</p>
              </div>
            );
          })}
        </div>
      </Card>
      <Goals />
    </div>
  );
}
