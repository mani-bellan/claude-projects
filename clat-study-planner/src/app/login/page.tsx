"use client";

import { useActionState, useState } from "react";
import { login } from "../actions";

export default function LoginPage() {
  const [error, action, pending] = useActionState(login, null);
  const [role, setRole] = useState<"kid" | "parent">("kid");
  return (
    <div className="mx-auto mt-10 max-w-sm">
      <h1 className="text-center text-2xl font-semibold text-navy">CLAT 2028 Study Planner</h1>
      <p className="mt-1 text-center text-sm text-slate-500">28 Nov 2026 – 30 Nov 2027</p>
      <form action={action} className="mt-8 space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1 text-sm">
          {(["kid", "parent"] as const).map((r) => (
            <label key={r} className={`cursor-pointer rounded-md py-2 text-center font-medium ${role === r ? "bg-white text-navy shadow-sm" : "text-slate-500"}`}>
              <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
              {r === "kid" ? "Student" : "Parent"}
            </label>
          ))}
        </div>
        <label className="block text-sm">
          <span className="text-slate-600">Password</span>
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-navy focus:ring-2 focus:ring-navy/20"
          />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={pending} className="w-full rounded-lg bg-navy py-2.5 font-medium text-white hover:bg-navy-light disabled:opacity-60">
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
