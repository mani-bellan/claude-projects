"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signup } from "../actions";

const input = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-navy focus:ring-2 focus:ring-navy/20";

export default function SignupPage() {
  const [error, action, pending] = useActionState(signup, null);
  return (
    <div className="mx-auto mt-10 max-w-sm">
      <h1 className="text-center text-2xl font-semibold text-navy">Join the CLAT 2028 Planner</h1>
      <p className="mt-1 text-center text-sm text-slate-500">You need an invite code from a friend who already uses it.</p>
      <form action={action} className="mt-8 space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm text-sm">
        <label className="block">
          <span className="text-slate-600">Invite code</span>
          <input name="invite" required autoCapitalize="characters" className={`${input} font-mono uppercase tracking-widest`} />
        </label>
        <label className="block">
          <span className="text-slate-600">Display name (shown to friends)</span>
          <input name="displayName" required maxLength={30} className={input} />
        </label>
        <label className="block">
          <span className="text-slate-600">Username (for signing in)</span>
          <input name="username" required minLength={3} maxLength={20} pattern="[a-zA-Z0-9_]+" autoCapitalize="none" autoComplete="username" className={input} />
          <span className="text-xs text-slate-500">3–20 letters, numbers or _</span>
        </label>
        <label className="block">
          <span className="text-slate-600">Password</span>
          <input name="password" type="password" required minLength={6} autoComplete="new-password" className={input} />
        </label>
        <label className="block">
          <span className="text-slate-600">Parent password (optional)</span>
          <input name="parentPassword" type="password" minLength={6} autoComplete="new-password" className={input} />
          <span className="text-xs text-slate-500">Lets a parent sign in with your username to view your progress.</span>
        </label>
        {error && <p className="text-red-600">{error}</p>}
        <button disabled={pending} className="w-full rounded-lg bg-navy py-2.5 font-medium text-white hover:bg-navy-light disabled:opacity-60">
          {pending ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-600">
        Already have an account? <Link href="/login" className="font-medium text-navy hover:underline">Sign in</Link>
      </p>
    </div>
  );
}
