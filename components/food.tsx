import { useState } from "react";
import { Star, Plus, Minus } from "lucide-react";
import { meals, put, remove, uuid, type Row } from "@/lib/model";
import { daily, num, macros, latest, sum } from "@/lib/metrics";
import {
  Card,
  Bar,
  Form,
  Day,
  Field,
  RowLine,
  useLog,
  opt,
  val,
  Add,
} from "./common";
type Item = Row<"food_items">;
type Part = { food_id: string; quantity: number };
type Recipe = Row<"saved_meals">;
function FoodEditor({ item }: { item?: Item }) {
  const { save } = useLog();
  return (
    <Form
      submit="Save food"
      onSave={(f) =>
        save(
          put("food_items", {
            id: item?.id ?? uuid(),
            name: val(f, "name"),
            serving: val(f, "serving"),
            source: val(f, "source"),
            calories: +val(f, "calories"),
            protein: +val(f, "protein"),
            carbs: +val(f, "carbs"),
            fat: +val(f, "fat"),
            fibre: opt(f, "fibre"),
          }),
        )
      }
    >
      <Field k="name" label="Food name" type="text" v={item?.name} />
      <Field k="serving" type="text" label="Serving size" v={item?.serving} />
      <div className="pair">
        {macros.map((k) => (
          <Field
            key={k}
            k={k}
            v={item?.[k]}
            label={k + (k === "calories" ? " (kcal)" : " (g)")}
            optional={k === "fibre"}
          />
        ))}
      </div>
      <Field
        k="source"
        type="text"
        label="Source"
        v={item?.source ?? "Personal estimate"}
      />
      <p>
        Amounts per serving. Leave unknown fibre blank. Corrections apply to
        future logs.
      </p>
    </Form>
  );
}
export function LogFood({
  entry,
  recipe,
  build = false,
  initial,
  meal,
}: {
  entry?: Row<"food_logs">;
  recipe?: Recipe;
  build?: boolean;
  initial?: Item;
  meal?: string;
}) {
  const { save, d } = useLog();
  const [parts, set] = useState<Part[]>(() =>
    entry
      ? [entry]
      : recipe
        ? d.saved_meal_items.filter((i) => i.meal_id === recipe.id)
        : initial
          ? [{ food_id: initial.id, quantity: 1 }]
          : [],
  );
  const [q, search] = useState("");
  const lookup = (i: Part) =>
    entry ?? d.food_items.find((x) => x.id === i.food_id)!;
  const ids = [...new Set(latest(d.food_logs).map((x) => x.food_id))].slice(
    0,
    5,
  );
  const foods = d.food_items
    .filter((x) => x.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Form
      submit={
        build
          ? "Save meal"
          : "Log " +
            num(
              sum(parts, (i) => lookup(i).calories * i.quantity),
              0,
            ) +
            " kcal"
      }
      onSave={async (f) => {
        if (!parts.length || parts.some((i) => !i.quantity))
          throw Error("Choose food and enter servings.");
        if (build) {
          const id = recipe?.id ?? uuid();
          await save(
            put("saved_meals", {
              id,
              name: val(f, "name"),
              favourite: f.has("star"),
            }),
            ...d.saved_meal_items
              .filter((i) => i.meal_id === id)
              .map((i) => remove("saved_meal_items", i.id)),
            ...parts.map((i) =>
              put("saved_meal_items", {
                id: uuid(),
                meal_id: id,
                food_id: i.food_id,
                quantity: i.quantity,
              }),
            ),
          );
        } else
          await save(
            ...parts.map((i) =>
              put("food_logs", {
                ...lookup(i),
                id: entry?.id ?? uuid(),
                day: val(f, "day"),
                food_id: i.food_id,
                quantity: i.quantity,
                meal: val(f, "meal") as (typeof meals)[number],
              }),
            ),
          );
      }}
    >
      {build ? (
        <>
          <Field k="name" type="text" label="Meal name" v={recipe?.name} />
          <label className="flex! items-center">
            <input
              name="star"
              type="checkbox"
              defaultChecked={recipe?.favourite ?? true}
            />
            Favourite
          </label>
        </>
      ) : (
        <div className="pair">
          <Day v={entry?.day} />
          <Field
            k="meal"
            label="Meal"
            options={meals}
            v={entry?.meal ?? meal}
          />
        </div>
      )}
      {parts.map((i, n) => (
        <div className="line" key={i.food_id}>
          <div className="grow">
            {lookup(i).name}
            <p>
              {lookup(i).serving} · {num(lookup(i).calories)} kcal
            </p>
          </div>
          <label style={{ width: 88 }}>
            Servings
            <input
              type="number"
              min=".001"
              step="any"
              required
              value={i.quantity || ""}
              onChange={(e) =>
                set(
                  parts.map((p, j) =>
                    j === n ? { ...p, quantity: +e.target.value } : p,
                  ),
                )
              }
            />
          </label>
          {!entry && (
            <button
              type="button"
              aria-label="Remove"
              onClick={() => set(parts.filter((x) => x !== i))}
            >
              <Minus />
            </button>
          )}
        </div>
      ))}
      {!entry && (
        <>
          <input
            type="search"
            placeholder="Search foods"
            aria-label="Search foods"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <div className="choices">
            {foods
              .filter((x) => !parts.some((p) => p.food_id === x.id))
              .sort((a, b) => +ids.includes(b.id) - +ids.includes(a.id))
              .map((x) => (
                <button
                  type="button"
                  className="line w-full text-left"
                  key={x.id}
                  onClick={() => {
                    set([...parts, { food_id: x.id, quantity: 1 }]);
                    search("");
                  }}
                >
                  <div className="grow">
                    {x.name}
                    {ids.includes(x.id) && <small> · Recent</small>}
                    <p>
                      {x.serving} · {num(x.calories)} kcal · {num(x.protein)} g
                      protein
                    </p>
                  </div>
                  <Plus />
                </button>
              ))}
            {!foods.length && <p>Add a custom food in Nutrition.</p>}
          </div>
        </>
      )}
      <small>Estimated values per serving. Check your package label.</small>
    </Form>
  );
}
export function Nutrition() {
  const { d, p, day, open } = useLog(),
    a = daily(d, day);
  const [q, search] = useState("");
  return (
    <div className="grid2">
      <Card
        title="Daily nutrition"
        action={<Add onClick={() => open("Log food", <LogFood />)}>Food</Add>}
      >
        <div className="stack">
          {macros.map((k, i) => (
            <div key={k}>
              <div className="between mb-2 capitalize">
                <strong>{k}</strong>
                <span>
                  {num(a[k])}{" "}
                  <small>
                    / {p[k] ?? "—"} {i ? "g" : "kcal"}
                  </small>
                </span>
              </div>
              <Bar
                n={a[k]}
                t={p[k]}
                color={
                  [
                    "var(--lime)",
                    "var(--purple)",
                    "var(--orange)",
                    "var(--blue)",
                  ][i]
                }
              />
            </div>
          ))}
        </div>
        <p className="mt-4">
          Estimates based on serving size. Set your targets in Settings.
          {a.foods.some((f) => f.fibre === null) &&
            " Fibre total is incomplete."}
        </p>
        {meals.map((m) => (
          <div key={m} className="mt-5">
            <div className="between">
              <h3>{m}</h3>
              <button
                className="icon"
                aria-label={"Add " + m}
                onClick={() => open("Log food", <LogFood meal={m} />)}
              >
                <Plus />
              </button>
            </div>
            {a.foods
              .filter((x) => x.meal === m)
              .map((x) => (
                <RowLine
                  key={x.id}
                  edit={() => open("Edit servings", <LogFood entry={x} />)}
                  del={["food_logs", x.id]}
                >
                  {x.name} × {x.quantity}
                  <p>
                    {num(x.quantity * x.calories)} kcal ·{" "}
                    {num(x.quantity * x.protein)} g protein
                  </p>
                </RowLine>
              ))}
          </div>
        ))}
      </Card>
      <div className="stack">
        <Card
          title="Saved meals"
          action={
            <Add onClick={() => open("Create meal", <LogFood build />)}>
              Meal
            </Add>
          }
        >
          {!d.saved_meals.length && (
            <p>Save your usual combinations for quick logging.</p>
          )}
          {[...d.saved_meals]
            .sort((a, b) => +b.favourite - +a.favourite)
            .map((m) => (
              <RowLine
                key={m.id}
                edit={() => open("Edit meal", <LogFood build recipe={m} />)}
                del={[
                  ...d.saved_meal_items
                    .filter((i) => i.meal_id === m.id)
                    .map((i) => remove("saved_meal_items", i.id)),
                  remove("saved_meals", m.id),
                ]}
              >
                <button
                  className="flex items-center gap-2"
                  onClick={() => open("Log meal", <LogFood recipe={m} />)}
                >
                  {m.favourite && <Star color="var(--lime)" />}
                  {m.name}
                  <Plus />
                </button>
              </RowLine>
            ))}
        </Card>
        <Card
          title="Food library"
          action={
            <Add onClick={() => open("Custom food", <FoodEditor />)}>
              Custom
            </Add>
          }
        >
          <input
            type="search"
            placeholder="Search your library"
            aria-label="Search your library"
            onChange={(e) => search(e.target.value)}
          />
          <div className="library">
            {d.food_items
              .filter((x) => x.name.toLowerCase().includes(q.toLowerCase()))
              .map((x) => (
                <RowLine
                  key={x.id}
                  edit={() =>
                    open("Correct estimates", <FoodEditor item={x} />)
                  }
                >
                  <button
                    className="text-left"
                    onClick={() => open("Quick add", <LogFood initial={x} />)}
                  >
                    {x.name} · {num(x.calories)} kcal
                    <p>
                      {x.serving} · {x.source}
                    </p>
                  </button>
                </RowLine>
              ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
