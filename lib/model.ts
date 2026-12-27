import { z } from "zod";
export const meals = [
  "Breakfast",
  "Lunch",
  "Evening snack",
  "Pre-workout",
  "Post-workout",
  "Dinner",
] as const;
export const runs = [
  "Easy run",
  "Interval run",
  "Long run",
  "Recovery run",
  "Tempo run",
] as const;
export const reminders = [
  "Evening workout",
  "Food logging",
  "Water intake",
  "Weight measurement",
  "Weekly progress review",
] as const;
const id = z.uuid(),
  day = z.iso.date(),
  name = z.string().trim().min(1).max(160),
  notes = z.string().max(2000);
const amount = z.number().positive().max(100000),
  count = z.int().nonnegative().max(1000000),
  positive = count.positive();
const measures = amount.max(600).nullable(),
  rpe = z.number().min(1).max(10).nullable();
const nutrients = {
  calories: z.number().min(0).max(50000),
  protein: z.number().min(0).max(5000),
  carbs: z.number().min(0).max(5000),
  fat: z.number().min(0).max(5000),
  fibre: z.number().min(0).max(5000).nullable(),
};
const food = { name, serving: name, ...nutrients, source: name };
export const schemas = {
  profiles: z
    .object({
      id,
      name,
      age: positive.max(130),
      height: amount.max(300),
      start_kg: amount.max(600),
      target_kg: amount.max(600),
      diet: name,
      equipment: name,
      capacity: name,
      preference: name,
      injuries: notes,
      objective: notes,
      secondary: notes,
      calories: positive.nullable(),
      protein: positive,
      protein_max: positive,
      water: positive,
      steps: positive.nullable(),
      sleep: amount.max(24).nullable(),
      carbs: positive.nullable(),
      fat: positive.nullable(),
      fibre: positive.nullable(),
      waist: measures,
      theme: z.enum(["dark", "light", "system"]),
    })
    .refine(
      (v) => v.protein <= v.protein_max && v.target_kg < v.start_kg,
      "Check your protein range and weight-loss target.",
    ),
  weight_entries: z.object({
    id,
    day,
    time: z.iso.time({ precision: -1 }),
    kg: amount.max(600),
  }),
  body_measurements: z
    .object({
      id,
      day,
      waist: measures,
      chest: measures,
      arm: measures,
      hip: measures,
    })
    .refine(
      (v) => v.waist || v.chest || v.arm || v.hip,
      "Enter at least one measurement.",
    ),
  food_items: z.object({ id, ...food }),
  food_logs: z.object({
    id,
    day,
    food_id: id,
    meal: z.enum(meals),
    quantity: amount,
    ...food,
  }),
  saved_meals: z.object({ id, name, favourite: z.boolean() }),
  saved_meal_items: z.object({
    id,
    meal_id: id,
    food_id: id,
    quantity: amount,
  }),
  workout_plans: z.object({
    id,
    weekday: count.max(6),
    name,
    kind: z.enum(["Strength", "Run", "Recovery"]),
  }),
  exercises: z.object({ id, name, instructions: notes }),
  plan_exercises: z.object({
    id,
    plan_id: id,
    exercise_id: id,
    position: count,
  }),
  workout_sessions: z.object({
    id,
    day,
    plan_id: id,
    name,
    completed: z.boolean(),
    minutes: amount.max(1440),
    rpe,
    notes,
  }),
  exercise_sets: z.object({
    id,
    session_id: id,
    exercise_id: id,
    position: count,
    reps: positive,
    kg: z.number().min(0).max(2000),
    unit: z.enum(["reps", "sec", "min"]),
  }),
  running_sessions: z.object({
    id,
    day,
    km: amount.max(1000),
    seconds: positive.max(86400),
    kind: z.enum(runs),
    notes,
    rpe,
  }),
  water_logs: z.object({ id, day, ml: positive }),
  daily_habits: z
    .object({
      id,
      day,
      steps: count.nullable(),
      sleep: z.number().min(0).max(24).nullable(),
    })
    .refine(
      (v) => v.steps !== null || v.sleep !== null,
      "Enter steps or sleep.",
    ),
  fitness_goals: z.object({
    id,
    name,
    kind: z.enum([
      "weight",
      "protein",
      "run",
      "strength",
      "training",
      "waist",
      "abs",
      "custom",
    ]),
    progress: count.max(100),
    target: amount.nullable(),
  }),
  progress_photos: z.object({ id, day, notes }),
  notification_preferences: z.object({
    id,
    kind: z.enum(reminders),
    enabled: z.boolean(),
    time: z.iso.time({ precision: -1 }),
    zone: name.refine((x) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: x });
        return true;
      } catch {
        return false;
      }
    }),
  }),
};
export type Table = keyof typeof schemas;
export type Row<K extends Table> = z.infer<(typeof schemas)[K]>;
export type Data = { [K in Table]: Row<K>[] };
export const tables = Object.keys(schemas) as Table[];
export type Change = {
  [K in Table]: { table: K; row: Row<K> } | { table: K; remove: string };
}[Table];
export type Batch = { id: string; changes: Change[] };
export function put<K extends Table>(table: K, row: Row<K>): Change {
  return { table, row: schemas[table].parse(row) } as Change;
}
export function remove(table: Table, id: string): Change {
  return { table, remove: z.uuid().parse(id) } as Change;
}
export function validate(input: unknown): Batch {
  const v = z
    .object({
      id,
      changes: z
        .array(
          z.object({
            table: z.enum(tables),
            remove: id.optional(),
            row: z.unknown().optional(),
          }),
        )
        .min(1)
        .max(500),
    })
    .parse(input);
  return {
    id: v.id,
    changes: v.changes.map((c) => {
      if (
        c.table === "progress_photos" ||
        (c.remove &&
          ["profiles", "workout_plans", "exercises", "food_items"].includes(
            c.table,
          ))
      )
        throw Error("Restricted operation");
      return c.remove
        ? remove(c.table, c.remove)
        : put<Table>(c.table, c.row as Row<Table>);
    }),
  };
}
export const uuid = () => crypto.randomUUID();
export type Database = {
  public: {
    Tables: {
      push_devices: {
        Row: import("./push").PushDevice & { id: string };
        Insert: import("./push").PushDevice;
        Update: Partial<import("./push").PushDevice>;
        Relationships: [];
      };
    } & {
      [K in Table]: {
        Row: Row<K> &
          (K extends "notification_preferences"
            ? { last_sent: string | null }
            : object) & {
            user_id: string;
            created_at: string;
            updated_at: string;
          };
        Insert: Row<K> & { user_id: string };
        Update: Partial<Row<K>> &
          (K extends "notification_preferences"
            ? { last_sent?: string | null }
            : object);
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      apply_changes: {
        Args: { batch_id: string; changes: Change[] };
        Returns: boolean;
      };
      fitlog_owner: { Args: Record<never, never>; Returns: boolean };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
