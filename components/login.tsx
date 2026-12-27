"use client";
import { useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Button } from "./ui/button";
export function Brand() {
  return (
    <div className="brand">
      <svg viewBox="0 0 42 38" width="39" fill="currentColor" aria-hidden>
        <path d="M2 35 14 3h28l-3 8H20l-9 24zm14 0 7-19h14l-3 8h-6l-4 11z" />
      </svg>
      FITLOG
    </div>
  );
}
export function Login({
  message = "",
  onLogin,
}: {
  message?: string;
  onLogin: () => void;
}) {
  const [show, toggle] = useState(false),
    [busy, set] = useState(false),
    [error, warn] = useState("");
  return (
    <main className="login">
      <section className="scene">
        <Brand />
        <div className="motto">
          <div className="kicker">Training journal</div>Every rep.
          <br />
          <em>Every mile.</em>
        </div>
      </section>
      <section className="access">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            set(true);
            warn("");
            try {
              const r = await fetch("/api/session", {
                method: "POST",
                headers: { "x-fitlog": "1" },
                body: JSON.stringify(
                  Object.fromEntries(new FormData(e.currentTarget)),
                ),
              });
              if (r.ok) onLogin();
              else warn((await r.json()).error);
            } catch {
              warn("Connect to the internet to sign in.");
            } finally {
              set(false);
            }
          }}
        >
          <div className="kicker">
            <span className="dot" />
            Private access
          </div>
          <h1>Welcome back</h1>
          <p>Sign in to your fitness dashboard.</p>
          <label>
            Email address
            <div className="field">
              <Mail />
              <input
                required
                placeholder="you@example.com"
                type="email"
                name="email"
                autoComplete="username"
              />
            </div>
          </label>
          <label>
            Password
            <div className="field">
              <LockKeyhole />
              <input
                required
                placeholder="Enter your password"
                type={show ? "text" : "password"}
                name="password"
                autoComplete="current-password"
              />
              <button
                type="button"
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => toggle(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {(error || message) && <p role="alert">{error || message}</p>}
          <Button className="primary w-full" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
            <ArrowRight />
          </Button>
          <small>
            <ShieldCheck />
            Only the authorised account can sign in.
          </small>
        </form>
      </section>
    </main>
  );
}
