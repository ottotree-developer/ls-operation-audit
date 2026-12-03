"use client";

import { useState, useTransition } from "react";
import { signIn } from "./actions";

export function LoginForm({ initialError }: { initialError?: string }) {
  const [error, setError] = useState(initialError ?? "");
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="card w-full max-w-sm space-y-4 p-6"
      action={(formData) => {
        setError("");
        startTransition(() => signIn(formData));
      }}
    >
      <div>
        <label className="block mb-1.5" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="username"
          className="w-full rounded-md border border-border px-3 py-2 text-base"
        />
      </div>
      <div>
        <label className="block mb-1.5" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="w-full rounded-md border border-border px-3 py-2 text-base"
        />
      </div>
      {error && <p className="text-sm text-fail">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="btn accent w-full py-3 disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
