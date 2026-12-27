import { useState } from "react";
import { Scale } from "lucide-react";
import { put, uuid, type Row } from "@/lib/model";
import {
  num,
  weight,
  group,
  pretty,
  dims,
  sizes,
  latest,
  offset,
} from "@/lib/metrics";
import {
  useLog,
  Card,
  Add,
  Stat,
  Chart,
  Bar,
  Tabs,
  Form,
  Field,
  Day,
  val,
  opt,
  RowLine,
} from "./common";
export function Weigh({ entry: e }: { entry?: Row<"weight_entries"> }) {
  const { save } = useLog();
  return (
    <Form
      onSave={(f) =>
        save(
          put("weight_entries", {
            id: e?.id ?? uuid(),
            day: val(f, "day"),
            time: val(f, "time"),
            kg: +val(f, "kg"),
          }),
        )
      }
    >
      <Day v={e?.day} />
      <Field
        k="time"
        label="Time"
        type="time"
        v={e?.time ?? new Date().toTimeString().slice(0, 5)}
      />
      <Field k="kg" label="Weight (kg)" v={e?.kg} />
    </Form>
  );
}
function Measure({ entry: e }: { entry?: Row<"body_measurements"> }) {
  const { save } = useLog();
  return (
    <Form
      onSave={(f) =>
        save(
          put("body_measurements", {
            id: e?.id ?? uuid(),
            day: val(f, "day"),
            waist: opt(f, "waist"),
            arm: opt(f, "arm"),
            chest: opt(f, "chest"),
            hip: opt(f, "hip"),
          }),
        )
      }
    >
      <Day v={e?.day} />
      <div className="pair">
        {dims.map((k) => (
          <Field k={k} key={k} label={k + " (cm)"} v={e?.[k]} optional />
        ))}
      </div>
    </Form>
  );
}
export function WeightCard({ compact = false }: { compact?: boolean }) {
  const { d, p, day, open } = useLog(),
    w = weight(d, day);
  const [mode, set] = useState("Daily"),
    [span, range] = useState("30D");
  const points = compact
    ? w.points.filter(
        (x) => span === "All" || x.day >= offset(day, 1 - parseInt(span)),
      )
    : group(w.points, mode);
  return (
    <Card
      title={
        <>
          <Scale />
          Weight trend
        </>
      }
      action={
        compact ? (
          <Tabs items={["7D", "30D", "All"]} value={span} onChange={range} />
        ) : (
          <Add onClick={() => open("Log weight", <Weigh />)}>Weight</Add>
        )
      }
    >
      <div className="between">
        <div className="figure">
          {num(w.kg, 2)} <small>kg</small>
        </div>
        <span className="tag">{w.pct}% of goal</span>
      </div>
      {!compact && (
        <Tabs
          items={["Daily", "Weekly", "Monthly"]}
          value={mode}
          onChange={set}
        />
      )}
      <Chart points={points} unit="kg" />
      <Bar n={w.pct} t={100} />
      <div className="stats mt-4">
        <Stat label="Start" value={num(p.start_kg)} unit="kg" />
        <Stat
          label={w.lost < 0 ? "Gained" : "Lost"}
          value={num(Math.abs(w.lost))}
          unit="kg"
        />
        <Stat label="To go" value={num(w.left)} unit="kg" />
        <Stat label="Goal" value={num(p.target_kg)} unit="kg" />
      </div>
      {!w.points.length && (
        <p className="mt-3">
          Using your starting weight until you log a measurement.
        </p>
      )}
    </Card>
  );
}
export function Body() {
  const { open, d, day } = useLog(),
    w = weight(d, day);
  const [dim, select] = useState<(typeof dims)[number]>("waist");
  return (
    <div className="grid2">
      <WeightCard />
      <Card
        title="Measurements"
        action={
          <Add onClick={() => open("Log measurements", <Measure />)}>
            Measure
          </Add>
        }
      >
        <Tabs items={dims} value={dim} onChange={select} />
        <Chart
          points={sizes(d, dim).filter((x) => x.day <= day)}
          unit="cm"
          color="var(--blue)"
        />
        {latest(d.body_measurements).map((x) => (
          <RowLine
            key={x.id}
            edit={() => open("Edit measurements", <Measure entry={x} />)}
            del={["body_measurements", x.id]}
          >
            {pretty(x.day)} ·{" "}
            {dims
              .filter((k) => x[k])
              .map((k) => k + " " + x[k] + " cm")
              .join(" · ")}
          </RowLine>
        ))}
      </Card>
      <Card wide title="Weigh-ins">
        <div className="stats">
          <Stat
            label="7-day mean"
            value={w.mean === null ? "—" : num(w.mean, 2)}
            unit="kg"
          />
          <Stat
            label="Weekly loss"
            value={w.rate === null ? "—" : num(w.rate, 2)}
            unit="kg"
          />
        </div>
        <p className="my-4">
          Weekly loss compares two consecutive seven-day averages, with at least
          two logged days each. Daily changes include fluid fluctuations.
        </p>
        {latest(d.weight_entries).map((x) => (
          <RowLine
            key={x.id}
            edit={() => open("Edit weight", <Weigh entry={x} />)}
            del={["weight_entries", x.id]}
          >
            {pretty(x.day, true)} · {x.time}{" "}
            <strong className="ml-2">{num(x.kg, 2)} kg</strong>
          </RowLine>
        ))}
      </Card>
    </div>
  );
}
