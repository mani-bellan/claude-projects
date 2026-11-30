"use client";

import { useActionState } from "react";
import { adminResetPassword } from "../actions";

export function ResetForm({ students }: { students: { id: string; name: string }[] }) {
  const [message, action, pending] = useActionState(adminResetPassword, null);
  return (
    <form action={action} className="mt-3 flex flex-wrap items-end gap-2 text-sm">
      <label className="flex flex-col text-xs text-slate-500">
        Student
        <select name="studentId" className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900">
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col text-xs text-slate-500">
        Which password
        <select name="which" className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900">
          <option value="kid">Student</option>
          <option value="parent">Parent</option>
        </select>
      </label>
      <label className="flex flex-col text-xs text-slate-500">
        New password
        <input name="password" type="text" required minLength={6} autoComplete="off" className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm text-slate-900" />
      </label>
      <button disabled={pending} className="rounded-lg bg-navy px-3 py-1.5 font-medium text-white hover:bg-navy-light disabled:opacity-60">
        Reset
      </button>
      {message && <p className="w-full text-sm text-slate-700">{message}</p>}
    </form>
  );
}
