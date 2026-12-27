"use client";
import {
  createContext,
  useContext,
  useState,
  useId,
  type ReactNode as Node,
} from "react";
import { z } from "zod";
import {
  AreaChart,
  Area,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  ResponsiveContainer,
} from "recharts";
import { Pencil, Trash2, Plus } from "lucide-react";
import { Button } from "./ui/button";
import { remove, type Change, type Table, type Data } from "@/lib/model";
import {
  local,
  num,
  pretty,
  percent,
  type Point,
  type Profile,
} from "@/lib/metrics";
export type Screen =
  | "Dashboard"
  | "Body"
  | "Nutrition"
  | "Water"
  | "Workouts"
  | "Running"
  | "Habits"
  | "Analytics"
  | "Progress"
  | "Goals"
  | "Settings";
export type State = {
  d: Data;
  p: Profile;
  day: string;
  setDay: (s: string) => void;
  go: (s: Screen) => void;
  open: (title: string, content: Node) => void;
  close: () => void;
  save: (...changes: Change[]) => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};
export const Context = createContext<State | null>(null);
export function useLog() {
  return useContext(Context)!;
}
export function Card({
  title,
  action,
  children,
  wide = false,
}: {
  title?: Node;
  action?: Node;
  children: Node;
  wide?: boolean;
}) {
  return (
    <section className={"panel " + (wide ? "wide" : "")}>
      {title && (
        <div className="between heading">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Add({
  children,
  onClick,
}: {
  children: Node;
  onClick: () => void;
}) {
  return (
    <Button className="primary" onClick={onClick}>
      <Plus />
      {children}
    </Button>
  );
}
export function Tabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: readonly T[];
  value: T;
  onChange: (x: T) => void;
}) {
  return (
    <div className="tabs">
      {items.map((i) => (
        <button
          type="button"
          key={i}
          aria-pressed={value === i}
          onClick={() => onChange(i)}
        >
          {i}
        </button>
      ))}
    </div>
  );
}
export function Stat({
  label,
  value,
  unit,
}: {
  label: string;
  value: Node;
  unit?: string;
}) {
  return (
    <div className="stat">
      <p>{label}</p>
      <strong>
        {value} <small>{unit}</small>
      </strong>
    </div>
  );
}
export function Bar({
  n,
  t,
  color = "var(--lime)",
}: {
  n: number;
  t: number | null;
  color?: string;
}) {
  return (
    <div className="bar">
      <div style={{ background: color, width: percent(n, t) + "%" }} />
    </div>
  );
}
export function Chart({
  points,
  unit = "",
  color = "var(--lime)",
}: {
  points: Point[];
  unit?: string;
  color?: string;
}) {
  const id = useId();
  if (!points.length)
    return (
      <div className="emptyChart">
        <span>No entries in this period</span>
      </div>
    );
  return (
    <div className="chart" aria-label={"Trend in " + unit}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart
          data={points}
          margin={{ top: 16, left: -18, right: 16, bottom: 0 }}
        >
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity=".3" />
              <stop offset="100%" stopColor={color} stopOpacity=".01" />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="var(--border)"
            strokeDasharray="4 5"
          />
          <XAxis
            dataKey="day"
            tickFormatter={(x) => pretty(x)}
            minTickGap={22}
            tickMargin={9}
            tickLine={false}
            axisLine={false}
            stroke="var(--muted)"
            fontSize={11}
          />
          <YAxis
            domain={["auto", "auto"]}
            width={60}
            tickFormatter={(x) => num(x)}
            tickLine={false}
            axisLine={false}
            stroke="var(--muted)"
            fontSize={11}
          />
          <Tooltip
            labelFormatter={(s) => pretty(String(s), true)}
            formatter={(v) => [num(Number(v), 2), unit]}
            contentStyle={{
              background: "var(--card)",
              borderColor: "var(--border)",
              borderRadius: 10,
            }}
          />
          <Area
            isAnimationActive={false}
            type="linear"
            dataKey="value"
            strokeWidth={2.4}
            stroke={color}
            dot={points.length < 12 ? { r: 3, fill: color } : false}
            fill={"url(#" + id + ")"}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
export function RowLine({
  children,
  edit,
  del,
}: {
  children: Node;
  edit?: () => void;
  del?: [Table, string] | Change[];
}) {
  const { open, save } = useLog();
  return (
    <div className="line">
      <div className="grow min-w-0">{children}</div>
      {edit && (
        <button type="button" aria-label="Edit" onClick={edit}>
          <Pencil />
        </button>
      )}
      {del && (
        <button
          type="button"
          aria-label="Delete"
          onClick={() =>
            open(
              "Delete entry?",
              <Form
                submit="Delete permanently"
                onSave={() =>
                  save(
                    ...(typeof del[0] === "string"
                      ? [remove(del[0], del[1] as string)]
                      : (del as Change[])),
                  )
                }
              >
                <p>This action cannot be undone.</p>
              </Form>,
            )
          }
        >
          <Trash2 />
        </button>
      )}
    </div>
  );
}
export const val = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export const opt = (f: FormData, k: string) =>
  val(f, k) === "" ? null : Number(f.get(k));
export function Field({
  k,
  label,
  type = "number",
  v,
  optional = false,
  options,
  min,
  max,
  step = "any",
  change,
}: {
  k: string;
  label: string;
  type?: string;
  v?: number | string | null;
  optional?: boolean;
  options?: readonly string[];
  min?: number;
  max?: number;
  step?: number | string;
  change?: (v: string) => void;
}) {
  const props = { name: k, defaultValue: v ?? "", required: !optional };
  return (
    <label>
      {label}
      {options ? (
        <select {...props} onChange={(e) => change?.(e.target.value)}>
          {options.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea {...props} />
      ) : (
        <input
          {...props}
          type={type}
          min={min ?? (type === "number" ? 0 : undefined)}
          max={type === "date" ? local() : max}
          step={type === "number" ? step : undefined}
          onChange={(e) => change?.(e.target.value)}
        />
      )}
    </label>
  );
}
export function Day({ v }: { v?: string }) {
  const { day } = useLog();
  return <Field k="day" label="Date" v={v ?? day} type="date" />;
}
export function Form({
  children,
  onSave,
  submit = "Save entry",
}: {
  children: Node;
  onSave: (f: FormData) => Promise<void>;
  submit?: string;
}) {
  const [saved, confirmSave] = useState(false);
  const { close } = useLog(),
    [error, set] = useState(""),
    [busy, wait] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        set("");
        try {
          await onSave(new FormData(e.currentTarget));
          confirmSave(true);
          setTimeout(() => confirmSave(false), 2500);
          close();
        } catch (err) {
          set(
            err instanceof z.ZodError
              ? err.issues
                  .map((i) => [i.path.join(" "), i.message].join(" "))
                  .join(". ")
              : err instanceof Error
                ? err.message
                : "Could not save.",
          );
        } finally {
          wait(false);
        }
      }}
    >
      {children}
      {error && <p role="alert">{error}</p>}
      <Button className="primary" disabled={busy}>
        {busy ? "Saving…" : saved ? "Saved" : submit}
      </Button>
    </form>
  );
}
