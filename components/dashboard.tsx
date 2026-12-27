import { OverviewTrends } from "./insights";
import {
  ArrowUpRight,
  Flame,
  Beef,
  Droplets,
  Footprints,
  Scale,
  Utensils,
  Dumbbell,
  Activity,
  CalendarDays,
  ChevronRight,
} from "lucide-react";
import { Card, useLog, Stat, Chart } from "./common";
import {
  daily,
  week,
  num,
  sum,
  percent,
  local,
  group,
  sizes,
} from "@/lib/metrics";
import { LogFood } from "./food";
import { Weigh, WeightCard } from "./body";
import { Drink, Steps, Run } from "./activity";
import { Workout } from "./training";
export function Quick() {
  const { open } = useLog();
  const actions = [
    ["Weight", Scale, <Weigh key="w" />],
    ["Food", Utensils, <LogFood key="f" />],
    ["Water", Droplets, <Drink key="d" />],
    ["Workout", Dumbbell, <Workout key="t" />],
    ["Run", Activity, <Run key="r" />],
    ["Steps", Footprints, <Steps key="s" />],
  ] as const;
  return (
    <div className="quick">
      {actions.map(([title, Icon, form]) => (
        <button
          key={title}
          onClick={() => open("Log " + title.toLowerCase(), form)}
        >
          <Icon />
          {title}
        </button>
      ))}
    </div>
  );
}
export function Dashboard() {
  const { d, p, day, go, open } = useLog(),
    a = daily(d, day),
    days = week(d, day);
  const indicators = [
    [
      "Calories",
      Flame,
      a.calories,
      p.calories,
      "kcal",
      "var(--orange)",
      "Nutrition",
    ],
    ["Protein", Beef, a.protein, p.protein, "g", "var(--purple)", "Nutrition"],
    ["Water", Droplets, a.water, p.water, "ml", "var(--blue)", "Water"],
    [
      "Steps",
      Footprints,
      a.steps ?? 0,
      p.steps,
      "steps",
      "var(--lime)",
      "Habits",
    ],
  ] as const;
  return (
    <div className="stack">
      <div className="metrics">
        {indicators.map(([label, Icon, n, t, u, c, page]) => (
          <button key={label} className="metric" onClick={() => go(page)}>
            <div
              className="ring"
              style={{
                background:
                  "conic-gradient(" +
                  c +
                  " " +
                  percent(n, t) +
                  "%,var(--border) 0)",
                color: c,
              }}
            >
              <i>
                <Icon />
              </i>
            </div>
            <div>
              <p>{label}</p>
              <strong>
                {label === "Steps" && a.steps == null ? "—" : num(n, 0)}
              </strong>
              <small>
                {t ? " / " + num(t) : ""} {u}
              </small>
            </div>
            <ArrowUpRight />
          </button>
        ))}
      </div>
      <div className="mainGrid">
        <WeightCard compact />
        <div className="stack">
          <section
            className={
              "training " + (a.plan?.kind === "Strength" ? "lift" : "run")
            }
          >
            <div className="kicker">
              <Dumbbell />
              {day === local() ? "Today’s training" : "Training plan"}
            </div>
            <h2>{a.plan?.name ?? "No session planned"}</h2>
            <div className="flex gap-2 items-center">
              <CalendarDays />
              {p.preference} · {a.done ? "Completed" : "Scheduled"}
            </div>
            <button
              className="primary mt-3"
              onClick={() =>
                a.plan?.kind === "Run"
                  ? open("Log run", <Run />)
                  : open("Log workout", <Workout />)
              }
            >
              {a.plan?.kind === "Run" ? "Log run" : "Log workout"}
              <ChevronRight />
            </button>
          </section>
          <Card title="Training week">
            <div className="week">
              {days.map((x) => (
                <div key={x.day} className={x.day === day ? "current" : ""}>
                  {"MTWTFSS"[days.indexOf(x)]}
                  <span className={x.done ? "done" : ""}>
                    {x.plan?.kind === "Run" ? <Activity /> : <Dumbbell />}
                  </span>
                </div>
              ))}
            </div>
            <div className="between mt-4">
              <Stat
                value={
                  days.filter((x) => x.day <= day && x.done).length +
                  "/" +
                  days.length
                }
                label="Sessions"
              />
              <Stat
                label="Weekly run"
                value={num(
                  sum(
                    days.filter((x) => x.day <= day),
                    (x) => x.km,
                  ),
                  2,
                )}
                unit="km"
              />
              <Stat label="Daily run" value={num(a.km, 2)} unit="km" />
            </div>
          </Card>
        </div>
      </div>
      <Card title="Quick log">
        <Quick />
      </Card>
      <Card
        title="Progress"
        action={
          <button className="link" onClick={() => go("Body")}>
            Measurements <ChevronRight />
          </button>
        }
      >
        <div className="grid2">
          <OverviewTrends />
          <div>
            <p>Waist · cm</p>
            <Chart points={sizes(d, "waist").filter((x) => x.day <= day)} />
          </div>
          <div>
            <p>Weekly average calories · logged days</p>
            <Chart
              points={group(
                [
                  ...new Set(
                    d.food_logs.filter((x) => x.day <= day).map((x) => x.day),
                  ),
                ].map((s) => ({
                  day: s,
                  value: daily(d, s).calories,
                })),
                "Weekly",
              )}
              color="var(--orange)"
              unit="kcal"
            />
          </div>
        </div>
      </Card>
    </div>
  );
}
