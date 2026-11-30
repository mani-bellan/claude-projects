// The study timetable is generated from rules, not stored: every page calls
// buildSchedule() and reads the day it needs. Only progress, notes, off days and
// the long-class Sunday setting live in the database.

export const PLAN_START = "2026-11-28";
export const PLAN_END = "2027-11-30";

export type SectionId = "english" | "gk" | "legal" | "logical" | "quant" | "mock" | "mockprep" | "review";

// CLAT UG pattern (Consortium of NLUs, unchanged for CLAT 2027): 120 questions, 2 hours.
export const SECTIONS: Record<SectionId, { name: string; color: string; weight?: string }> = {
  english: { name: "English Language", color: "#2563eb", weight: "22–26 Qs · ~20%" },
  gk: { name: "Current Affairs & GK", color: "#d97706", weight: "28–32 Qs · ~25%" },
  legal: { name: "Legal Reasoning", color: "#7c3aed", weight: "28–32 Qs · ~25%" },
  logical: { name: "Logical Reasoning", color: "#059669", weight: "22–26 Qs · ~20%" },
  quant: { name: "Quantitative Techniques", color: "#db2777", weight: "10–14 Qs · ~10%" },
  mock: { name: "Full mock test", color: "#0f172a" },
  mockprep: { name: "Mock Preparation", color: "#0891b2" },
  review: { name: "Revision & analysis", color: "#64748b" },
};

export interface Phase {
  id: "foundation" | "practice" | "testing" | "mocks";
  name: string;
  from: string;
  to: string;
  focus: string;
}

export const PHASES: Phase[] = [
  { id: "foundation", name: "Foundation", from: "2026-11-28", to: "2027-03-31", focus: "Learn the concepts, read every day, untimed practice." },
  { id: "practice", name: "Practice", from: "2027-04-01", to: "2027-07-31", focus: "Topic-wise timed practice and sectional tests." },
  { id: "testing", name: "Test", from: "2027-08-01", to: "2027-09-30", focus: "One full mock a week (Wednesday) plus analysis; fix weak areas." },
  { id: "mocks", name: "Mock", from: "2027-10-01", to: "2027-11-30", focus: "Two full mocks a week (Monday and Thursday), revision, speed and accuracy." },
];

// Weekday study time: 1.5 h for the first two weeks (28 Nov – 11 Dec), then +15 min
// every 4 weeks, reaching 4 h on 21 Aug 2027 and holding there until 30 Nov.
const RAMP_START = "2026-12-12";
const RAMP_STEP_DAYS = 28;
const BASE_MINUTES = 90;
const MAX_MINUTES = 240;
const LIGHT_MINUTES = 60;
const MOCKPREP_MINUTES = 120;

export interface Block {
  index: number;
  section: SectionId;
  minutes: number;
  task: string;
}

export type DayKind = "study" | "light" | "rest" | "off";

export interface DayPlan {
  date: string;
  kind: DayKind;
  label: string;
  phase: Phase;
  totalMinutes: number;
  blocks: Block[];
}

// What a student plans for each day of the week. Weeks alternate A, B, A, B… so a day
// can differ between them (e.g. a 4-hour class every other Sunday).
export type DayType = "study" | "light" | "mockprep" | "rest";
export const DAY_TYPES: Record<DayType, string> = {
  study: "Study day (full plan)",
  light: "Light day (1 h)",
  mockprep: "Mock Preparation (2 h)",
  rest: "Rest day",
};
export type WeekPattern = DayType[]; // index 0 = Sunday … 6 = Saturday

export interface WeeklyPattern {
  weekA: WeekPattern;
  weekB: WeekPattern;
  weekAStart: string; // a Monday; the week starting here is week A
}

// A timetable change applies from its `from` date onward, so editing it never
// rewrites days that have already passed.
export interface TimetableEntry extends WeeklyPattern {
  from: string;
}

export interface PlanSettings {
  timetable: TimetableEntry[]; // sorted by `from`; the first starts at PLAN_START
  offDays: Map<string, string>;
}

// The original plan: weekdays study, Saturday Mock Preparation, Sundays alternating
// between rest (week A, e.g. 6 Dec 2026) and a light day.
export const DEFAULT_PATTERN: WeeklyPattern = {
  weekA: ["rest", "study", "study", "study", "study", "study", "mockprep"],
  weekB: ["light", "study", "study", "study", "study", "study", "mockprep"],
  weekAStart: "2026-11-30",
};

export function patternFor(timetable: TimetableEntry[], date: string): WeeklyPattern {
  let current: WeeklyPattern = timetable[0] ?? DEFAULT_PATTERN;
  for (const t of timetable) if (t.from <= date) current = t;
  return current;
}

export function mondayOf(date: string) {
  return addDays(date, -((weekday(date) + 6) % 7));
}

export function isWeekA(date: string, weekAStart: string) {
  return Math.abs(daysBetween(weekAStart, mondayOf(date)) / 7) % 2 === 0;
}

const TASKS: Record<Exclude<SectionId, "mock" | "mockprep" | "review">, [string, string, string]> = {
  english: [
    "Read one newspaper editorial and summarise it in 3 lines. Solve 2 reading-comprehension passages. Note 10 new words.",
    "Solve 3 timed reading-comprehension passages (about 7 min each). Review every mistake. Revise vocabulary.",
    "Timed English sectional test. Analyse every wrong or skipped question.",
  ],
  gk: [
    "Read the newspaper (national, international, economy, legal news). Write 10 key facts in the current-affairs notebook.",
    "Read the news, then take a current-affairs quiz. Revise this month's compilation.",
    "Read the news. Revise current-affairs notes from the last 12 months and take a quiz.",
  ],
  legal: [
    "Learn one legal topic (Constitution, contracts, torts or criminal law). Solve 2 legal-reasoning passages.",
    "Solve 4 timed legal-reasoning passages. Read one legal news story and note the principle involved.",
    "Timed legal-reasoning sectional test. Revise the legal-principles notebook.",
  ],
  logical: [
    "Learn one argument skill (assumption, conclusion, strengthen/weaken, inference). Solve 2 critical-reasoning passages.",
    "Solve 4 timed critical-reasoning passages and one analytical puzzle set.",
    "Timed logical-reasoning sectional test. Analyse errors and note patterns.",
  ],
  quant: [
    "Revise one Class 10 maths topic (percentages, ratios, averages, profit & loss). Solve 15 practice questions.",
    "Solve 2 timed data-interpretation sets. Revise formulas.",
    "Timed data-interpretation caselets and speed drills.",
  ],
};

// Weighted rotation of the non-GK sections, roughly matching exam weight
// (Legal 5 : English 4 : Logical 4 : Quant 2). GK gets its own block every day.
const ROTATION: SectionId[] = ["legal", "english", "logical", "legal", "quant", "english", "logical", "legal", "english", "logical", "legal", "quant", "english", "logical", "legal"];

const DAY_MS = 86_400_000;
const toTime = (d: string) => Date.parse(d + "T00:00:00Z");
export const addDays = (d: string, n: number) => new Date(toTime(d) + n * DAY_MS).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((toTime(b) - toTime(a)) / DAY_MS);
// 0 = Sunday … 6 = Saturday
export const weekday = (d: string) => new Date(toTime(d)).getUTCDay();
const round5 = (n: number) => Math.round(n / 5) * 5;

export function phaseFor(date: string): Phase {
  return PHASES.find((p) => date >= p.from && date <= p.to) ?? (date < PLAN_START ? PHASES[0] : PHASES[PHASES.length - 1]);
}

export function weekdayMinutes(date: string): number {
  if (date < RAMP_START) return BASE_MINUTES;
  const steps = 1 + Math.floor(daysBetween(RAMP_START, date) / RAMP_STEP_DAYS);
  return Math.min(MAX_MINUTES, BASE_MINUTES + 15 * steps);
}

function tier(phase: Phase) {
  return phase.id === "foundation" ? 0 : phase.id === "practice" ? 1 : 2;
}

function isMockDay(date: string, phase: Phase) {
  const wd = weekday(date);
  if (phase.id === "testing") return wd === 3;
  if (phase.id === "mocks") return wd === 1 || wd === 4;
  return false;
}

function block(index: number, section: SectionId, minutes: number, phase: Phase, task?: string): Block {
  return { index, section, minutes, task: task ?? TASKS[section as keyof typeof TASKS][tier(phase)] };
}

export function buildSchedule(settings: PlanSettings): DayPlan[] {
  const days: DayPlan[] = [];
  let pointer = 0;
  for (let date = PLAN_START; date <= PLAN_END; date = addDays(date, 1)) {
    const phase = phaseFor(date);
    const wd = weekday(date);
    const off = settings.offDays.get(date);

    if (off !== undefined) {
      days.push({ date, kind: "off", label: off || "Day off", phase, totalMinutes: 0, blocks: [] });
      continue;
    }
    const pattern = patternFor(settings.timetable, date);
    const type = (isWeekA(date, pattern.weekAStart) ? pattern.weekA : pattern.weekB)[wd];
    if (type === "rest") {
      days.push({ date, kind: "rest", label: "Rest day", phase, totalMinutes: 0, blocks: [] });
      continue;
    }
    if (type === "mockprep") {
      days.push({
        date,
        kind: "light",
        label: "Mock preparation day",
        phase,
        totalMinutes: MOCKPREP_MINUTES,
        blocks: [block(0, "mockprep", MOCKPREP_MINUTES, phase, "Practise a timed section or a past-paper set of your choice, then go through every mistake.")],
      });
      continue;
    }
    if (type === "light") {
      days.push({
        date,
        kind: "light",
        label: "Light day",
        phase,
        totalMinutes: LIGHT_MINUTES,
        blocks: [
          block(0, "gk", 30, phase, "Weekly current-affairs recap: revise this week's notebook and take a short quiz."),
          block(1, "review", 30, phase, "Revise this week's notes and go through the error log."),
        ],
      });
      continue;
    }

    const total = weekdayMinutes(date);
    if (isMockDay(date, phase)) {
      const gk = Math.max(20, round5(total * 0.15));
      days.push({
        date,
        kind: "study",
        label: "Mock test day",
        phase,
        totalMinutes: total,
        blocks: [
          block(0, "gk", gk, phase),
          block(1, "mock", 120, phase, "Full-length CLAT mock: 120 questions in 2 hours, under exam conditions."),
          block(2, "review", total - gk - 120, phase, "Analyse the mock: every wrong and skipped question. Update the error log."),
        ],
      });
      continue;
    }

    const gk = Math.max(20, round5(total * 0.25));
    const count = total >= 135 ? 3 : 2;
    const rest = total - gk;
    const each = Math.floor(rest / count / 5) * 5;
    const chosen: SectionId[] = [];
    while (chosen.length < count) {
      const s = ROTATION[pointer % ROTATION.length];
      pointer++;
      if (!chosen.includes(s)) chosen.push(s);
    }
    days.push({
      date,
      kind: "study",
      label: "Study day",
      phase,
      totalMinutes: total,
      blocks: [
        block(0, "gk", gk, phase),
        ...chosen.map((s, i) => block(i + 1, s, i === count - 1 ? rest - each * (count - 1) : each, phase)),
      ],
    });
  }
  return days;
}

export function formatMinutes(m: number) {
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  if (!h) return `${r} min`;
  return r ? `${h} h ${r} min` : `${h} h`;
}

export function formatDate(d: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short", year: "numeric" }) {
  return new Date(toTime(d)).toLocaleDateString("en-IN", { ...opts, timeZone: "UTC" });
}

export function todayIST() {
  return process.env.PLANNER_TODAY ?? new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}
