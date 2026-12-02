"use client";

import Link from "next/link";
import { ScalesIcon } from "@/components/scales-icon";
import { useActionState, useState } from "react";
import { login } from "../actions";

const input = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-navy focus:ring-2 focus:ring-navy/20";

export default function LoginPage() {
  const [error, action, pending] = useActionState(login, null);
  const [role, setRole] = useState<"kid" | "parent">("kid");
  return (
    <div className="court-backdrop">
      <div className="mx-auto w-full max-w-sm">
      <ScalesIcon className="mx-auto mb-2 h-10 w-10 text-gold" />
      <h1 className="text-center text-2xl font-semibold text-white">CLAT 2028 Study Planner</h1>
      <p className="mt-1 text-center text-sm text-white/70">Study daily, track progress, grow with friends</p>
      <form action={action} className="mt-5 space-y-4 rounded-xl bg-white p-6 shadow-2xl">
        <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1 text-sm">
          {(["kid", "parent"] as const).map((r) => (
            <label key={r} className={`cursor-pointer rounded-md py-2 text-center font-medium ${role === r ? "bg-white text-navy shadow-sm" : "text-slate-500"}`}>
              <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
              {r === "kid" ? "Student" : "Parent"}
            </label>
          ))}
        </div>
        <label className="block text-sm">
          <span className="text-slate-600">{role === "kid" ? "Username" : "Your child's username"}</span>
          <input name="username" required autoCapitalize="none" autoComplete="username" className={input} />
        </label>
        <label className="block text-sm">
          <span className="text-slate-600">{role === "kid" ? "Password" : "Parent password"}</span>
          <input name="password" type="password" required autoComplete="current-password" className={input} />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={pending} className="w-full rounded-lg bg-navy py-2.5 font-medium text-white hover:bg-navy-light disabled:opacity-60">
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="mx-auto mt-4 w-fit rounded-full bg-navy/80 px-4 py-1.5 text-center text-sm text-white/90 backdrop-blur-sm">
        New here? <Link href="/signup" className="font-medium text-gold hover:underline">Sign up with an invite code</Link>
      </p>
      </div>
    </div>
  );
}
