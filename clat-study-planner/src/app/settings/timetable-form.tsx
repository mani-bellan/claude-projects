"use client";

import { useState } from "react";
import { DAY_TYPES, type DayType, type WeeklyPattern } from "@/lib/schedule";
import { saveTimetable } from "../actions";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ORDER = [1, 2, 3, 4, 5, 6, 0];

export function TimetableForm({ pattern, currentWeekIsA }: { pattern: WeeklyPattern; currentWeekIsA: boolean }) {
  const [alternate, setAlternate] = useState(pattern.weekA.some((t, i) => t !== pattern.weekB[i]));
  const select = (name: string, value: DayType) => (
    <select name={name} defaultValue={value} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm">
      {(Object.keys(DAY_TYPES) as DayType[]).map((t) => (
        <option key={t} value={t}>
          {DAY_TYPES[t]}
        </option>
      ))}
    </select>
  );
  return (
    <form action={saveTimetable} className="mt-3 space-y-4">
      <p className="text-sm text-slate-600">Choose what each day looks like. Study days follow the full plan and get longer over the year.</p>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="alternate" checked={alternate} onChange={(e) => setAlternate(e.target.checked)} />
        My classes alternate between two kinds of week (e.g. a long class every other Sunday)
      </label>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[320px] text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="w-16 py-1">Day</th>
              <th className="py-1">{alternate ? "Week A" : "Every week"}</th>
              {alternate && <th className="py-1 pl-2">Week B</th>}
            </tr>
          </thead>
          <tbody>
            {ORDER.map((d) => (
              <tr key={d}>
                <td className="py-1 font-medium">{DAYS[d]}</td>
                <td className="py-1">{select(`a${d}`, pattern.weekA[d])}</td>
                {alternate && <td className="py-1 pl-2">{select(`b${d}`, pattern.weekB[d])}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {alternate && (
        <label className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
          This week is
          <select name="currentWeek" defaultValue={currentWeekIsA ? "a" : "b"} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5">
            <option value="a">Week A</option>
            <option value="b">Week B</option>
          </select>
        </label>
      )}
      <button className="rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white hover:bg-navy-light">Save timetable</button>
      <p className="text-xs text-slate-500">Changes apply from tomorrow, so today and past days stay as they were.</p>
    </form>
  );
}
