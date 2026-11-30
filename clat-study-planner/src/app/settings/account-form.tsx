"use client";

import { useActionState } from "react";
import { updateAccount } from "../actions";

const input = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-navy focus:ring-2 focus:ring-navy/20";

export function AccountForm({ role, displayName, onLeaderboard, hasParent }: { role: "kid" | "parent"; displayName: string; onLeaderboard: boolean; hasParent: boolean }) {
  const [message, action, pending] = useActionState(updateAccount, null);
  return (
    <form action={action} className="mt-3 grid max-w-md gap-3 text-sm">
      {role === "kid" && (
        <>
          <label>
            <span className="text-slate-600">Display name (shown on the leaderboard)</span>
            <input name="displayName" defaultValue={displayName} maxLength={30} className={input} />
          </label>
          <label className="flex items-center gap-2 text-slate-700">
            <input type="checkbox" name="onLeaderboard" defaultChecked={onLeaderboard} />
            Show me on the friends leaderboard
          </label>
        </>
      )}
      <label>
        <span className="text-slate-600">New password (leave blank to keep)</span>
        <input name="newPassword" type="password" autoComplete="new-password" className={input} />
      </label>
      {role === "kid" && (
        <label>
          <span className="text-slate-600">{hasParent ? "New parent password (leave blank to keep)" : "Parent password (lets a parent sign in to view your progress)"}</span>
          <input name="parentPassword" type="password" autoComplete="new-password" className={input} />
        </label>
      )}
      <label>
        <span className="text-slate-600">Current password (to confirm changes)</span>
        <input name="currentPassword" type="password" required autoComplete="current-password" className={input} />
      </label>
      {message && <p className={message === "Saved." ? "text-emerald-700" : "text-red-600"}>{message}</p>}
      <button disabled={pending} className="w-fit rounded-lg bg-navy px-4 py-2 font-medium text-white hover:bg-navy-light disabled:opacity-60">
        {pending ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}
