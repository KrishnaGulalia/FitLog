import { Preferences } from "./preferences";
import { useLog, Card, Form, Field, val, opt } from "./common";
import { put } from "@/lib/model";
export function Settings() {
  const { p, save, open, logout } = useLog();
  const names = {
    name: "Name",
    diet: "Diet",
    equipment: "Equipment",
    capacity: "Running capacity",
    preference: "Training time",
    injuries: "Injuries",
    objective: "Primary objective",
    secondary: "Secondary objective",
  };
  const targets = {
    age: "Age",
    height: "Height (cm)",
    start_kg: "Start (kg)",
    target_kg: "Goal (kg)",
    protein: "Protein min (g)",
    protein_max: "Protein max (g)",
    water: "Water (ml)",
    calories: "Calories (kcal)",
    carbs: "Carbs (g)",
    fat: "Fat (g)",
    fibre: "Fibre (g)",
    steps: "Steps",
    sleep: "Sleep (h)",
    waist: "Waist (cm)",
  };
  return (
    <div className="grid2">
      <Card
        title="Profile"
        action={
          <button
            className="link"
            onClick={() =>
              open(
                "Edit profile",
                <Form
                  onSave={(f) =>
                    save(
                      put("profiles", {
                        ...p,
                        ...Object.fromEntries(
                          [...Object.keys(names), "theme"].map((k) => [
                            k,
                            val(f, k),
                          ]),
                        ),
                      }),
                    )
                  }
                >
                  {Object.entries(names).map(([k, label]) => (
                    <Field
                      key={k}
                      label={label}
                      k={k}
                      type={
                        ["injuries", "objective", "secondary"].includes(k)
                          ? "textarea"
                          : "text"
                      }
                      optional={["injuries", "objective", "secondary"].includes(
                        k,
                      )}
                      v={p[k as keyof typeof names]}
                    />
                  ))}
                  <Field
                    k="theme"
                    label="Theme"
                    options={["dark", "light", "system"]}
                    v={p.theme}
                  />
                </Form>,
              )
            }
          >
            Edit profile
          </button>
        }
      >
        {Object.entries(names).map(([k, label]) => (
          <div className="line" key={k}>
            <p>{label}</p>
            <span className="ml-auto text-right max-w-3/5">
              {p[k as keyof typeof names] || "—"}
            </span>
          </div>
        ))}
        <button className="secondary mt-5" onClick={logout}>
          Sign out
        </button>
      </Card>
      <Card title="Measurements & targets">
        <Form
          submit="Save targets"
          onSave={(f) =>
            save(
              put("profiles", {
                ...p,
                ...Object.fromEntries(
                  Object.keys(targets).map((k) => [k, opt(f, k)]),
                ),
              }),
            )
          }
        >
          <div className="pair">
            {Object.entries(targets).map(([k, label], i) => (
              <Field
                k={k}
                key={k}
                label={label}
                optional={i >= 7}
                v={p[k as keyof typeof targets]}
              />
            ))}
          </div>
        </Form>
      </Card>
      <Preferences />
    </div>
  );
}
