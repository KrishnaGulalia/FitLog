"use client";
import { useReminders } from "@/components/preferences";
import { useState, useEffect, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import {
  Droplets,
  Dumbbell,
  Activity,
  ListChecks,
  LineChart,
  Target,
  Images,
  LayoutDashboard,
  Scale,
  Utensils,
  Settings2,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  X,
  Plus,
  Menu,
} from "lucide-react";
import { Brand, Login } from "@/components/login";
import { Context, type Screen } from "@/components/common";
import { Dashboard, Quick } from "@/components/dashboard";
import { Body } from "@/components/body";
import { Nutrition } from "@/components/food";
import { Settings } from "@/components/settings";
import { local, offset, pretty } from "@/lib/metrics";
import { useStore } from "@/lib/store";
import { Water, Running, Habits } from "@/components/activity";
import { Training } from "@/components/training";
import { Analytics, Goals, Progress } from "@/components/insights";
const pages = [
  ["Dashboard", LayoutDashboard, Dashboard],
  ["Body", Scale, Body],
  ["Nutrition", Utensils, Nutrition],
  ["Water", Droplets, Water],
  ["Workouts", Dumbbell, Training],
  ["Running", Activity, Running],
  ["Habits", ListChecks, Habits],
  ["Analytics", LineChart, Analytics],
  ["Progress", Images, Progress],
  ["Goals", Target, Goals],
  ["Settings", Settings2, Settings],
] as const;
export default function Page() {
  const { d, message, loading, status, ...store } = useStore();
  const [day, setDay] = useState(local),
    [screen, show] = useState<Screen>("Dashboard"),
    [modal, set] = useState<{ title: string; content: ReactNode }>();
  const close = () => set(undefined);
  function open(title: string, content: ReactNode) {
    set({ title, content });
  }
  function go(page: Screen) {
    show(page);
    close();
    window.history.pushState(null, "", "#" + page);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const hash = () =>
      show(
        pages.find(([k]) => k === location.hash.slice(1))?.[0] ?? "Dashboard",
      );
    hash();
    window.addEventListener("popstate", hash);
    return () => window.removeEventListener("popstate", hash);
  }, []);
  useEffect(() => {
    let today = local();
    const roll = () => {
      const now = local();
      if (now !== today) {
        const previous = today;
        setDay((d) => (d === previous ? now : d));
        today = now;
      }
    };
    const timer = setInterval(roll, 15000);
    document.addEventListener("visibilitychange", roll);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", roll);
    };
  }, []);
  useReminders(d?.notification_preferences);
  const p = d?.profiles[0];
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: light)");
    const update = () => {
      document.documentElement.dataset.theme =
        p?.theme === "system"
          ? media.matches
            ? "light"
            : "dark"
          : (p?.theme ?? "dark");
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [p?.theme]);
  if (loading)
    return (
      <div className="splash">
        <Brand />
      </div>
    );
  if (!d || !p)
    return (
      <Login
        onLogin={store.refresh}
        message={message === "Sign in to continue." ? "" : message}
      />
    );
  const Current = pages.find(([k]) => k === screen)?.[2] ?? Dashboard;
  const nav = pages.map(([title, Icon]) => (
    <button
      key={title}
      onClick={() => go(title)}
      aria-current={screen === title ? "page" : undefined}
    >
      <Icon />
      {title}
    </button>
  ));
  const quick = () => open("Quick log", <Quick />);
  return (
    <Context.Provider value={{ ...store, day, setDay, p, d, go, open, close }}>
      <aside>
        <Brand />
        <nav>{nav}</nav>
        <div className="account">
          <small className="flex gap-2 items-center">
            <i className="dot" />
            {status}
          </small>
          <button onClick={() => go("Settings")}>
            <span>{p.name[0]}</span>
            {p.name}
            <ChevronRight />
          </button>
        </div>
      </aside>
      <main className="workspace">
        <div className="mobileTop">
          <Brand />
          <small>{status}</small>
        </div>
        <header>
          <div>
            <h1>{screen}</h1>
            <p>
              {screen === "Dashboard"
                ? "Welcome back, " + p.name.split(" ")[0] + "."
                : pretty(day, true)}
            </p>
          </div>
          <div className="date">
            <button
              aria-label="Previous day"
              onClick={() => setDay(offset(day, -1))}
            >
              <ChevronLeft />
            </button>
            <label>
              <CalendarDays />
              {day === local() ? "Today, " : ""}
              {pretty(day)}
              <input
                aria-label="Selected date"
                type="date"
                max={local()}
                value={day}
                onChange={(e) => {
                  if (e.target.value && e.target.value <= local())
                    setDay(e.target.value);
                }}
              />
            </label>
            <button
              disabled={day >= local()}
              aria-label="Next day"
              onClick={() => setDay(offset(day, 1))}
            >
              <ChevronRight />
            </button>
          </div>
          <button className="primary" onClick={quick}>
            <Plus />
            Quick log
          </button>
        </header>
        {message && (
          <div className="between mb-4">
            <p role="alert">{message}</p>
            <button className="link" onClick={store.refresh}>
              Retry
            </button>
          </div>
        )}
        {status.startsWith("Sync paused") && (
          <button className="secondary mb-4" onClick={store.refresh}>
            Retry sync
          </button>
        )}
        <Current key={screen === "Settings" ? p.id : screen} />
      </main>
      <footer>
        {nav.slice(0, 2)}
        <button className="primary" aria-label="Quick log" onClick={quick}>
          <Plus />
        </button>
        {nav[2]}
        <button onClick={() => open("Menu", <nav>{nav}</nav>)}>
          <Menu />
          More
        </button>
      </footer>
      <Dialog.Root open={!!modal} onOpenChange={(v) => !v && close()}>
        <Dialog.Portal>
          <Dialog.Overlay className="shade" />
          <Dialog.Content
            aria-describedby={undefined}
            className="modal"
            key={modal?.title}
          >
            <div className="between heading">
              <Dialog.Title>{modal?.title}</Dialog.Title>
              <Dialog.Close className="icon" aria-label="Close">
                <X />
              </Dialog.Close>
            </div>
            {modal?.content}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Context.Provider>
  );
}
