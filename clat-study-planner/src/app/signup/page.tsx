"use client";

import Link from "next/link";
import { ScalesIcon } from "@/components/scales-icon";
import { useActionState } from "react";
import { signup } from "../actions";

const input = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-navy focus:ring-2 focus:ring-navy/20";

export default function SignupPage() {
  const [error, action, pending] = useActionState(signup, null);
  return (
    <div className="court-backdrop">
      <div className="mx-auto w-full max-w-sm">
      <ScalesIcon className="mx-auto mb-3 h-10 w-10 text-gold" />
      <h1 className="text-center text-2xl font-semibold text-white">Join the CLAT 2028 Planner</h1>
      <p className="mt-1 text-center text-sm text-white/70">You need an invite code from a friend who already uses it.</p>
      <form action={action} className="mt-6 space-y-4 rounded-xl bg-white p-6 shadow-2xl text-sm">
        <label className="block">
          <span className="text-slate-600">Invite code</span>
          <input name="invite" required autoCapitalize="none" autoCorrect="off" spellCheck={false} className={`${input} font-mono tracking-widest`} />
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
      <p className="mx-auto mt-4 w-fit rounded-full bg-navy/80 px-4 py-1.5 text-center text-sm text-white/90 backdrop-blur-sm">
        Already have an account? <Link href="/login" className="font-medium text-gold hover:underline">Sign in</Link>
      </p>
      </div>
    </div>
  );
}
