// Entrance exams for the 2027-28 admission cycle.
// LSAT-India removed: LSAC discontinued it after 2024; JGLS now admits only via LNAT-UK.
// Last updated: 2026-11-24

export interface Exam {
  code: string;
  fullName: string;
  conductedBy: string;
  schools: string;
  whenHeld: string;
  format?: string;
  website: string;
}

export const exams: Exam[] = [
  {
    code: "CLAT 2027",
    fullName: "Common Law Admission Test",
    conductedBy: "Consortium of National Law Universities",
    schools: "26 NLUs (UG and PG)",
    whenHeld: "Sun 6 Dec 2026, 2–4 PM (offline). Registration closed 7 Nov 2026; admit cards out since 21 Nov",
    format: "120 questions, 2 hours, 5 sections; -0.25 negative marking (unchanged for 2027)",
    website: "https://consortiumofnlus.ac.in/clat-2027",
  },
  {
    code: "AILET 2027",
    fullName: "All India Law Entrance Test",
    conductedBy: "NLU Delhi",
    schools: "NLU Delhi only (110 BA-LLB seats on AILET merit)",
    whenHeld: "Sun 13 Dec 2026, 2–4 PM (offline). Registration closed 13 Nov 2026; admit cards from 24 Nov",
    format: "150 questions, 2 hours; English, Current Affairs/GK, Logical Reasoning; -0.25 negative marking",
    website: "https://nationallawuniversitydelhi.in/",
  },
  {
    code: "LNAT-UK",
    fullName: "National Admissions Test for Law (UK)",
    conductedBy: "LNAT Consortium (University of Oxford) / Pearson VUE",
    schools: "Jindal Global Law School (only accepted test); also Oxford, Cambridge, LSE, UCL, KCL",
    whenHeld: "On demand, Sept–Feb for JGLS 2027 entry (early cycle closes 30 Nov 2026; final cycle 1 Dec 2026 – 28 Feb 2027)",
    format: "Section A: 42 MCQs, no negative marking (JGLS uses only this score); Section B essay",
    website: "https://lnat.ac.uk/",
  },
  {
    code: "SLAT 2027",
    fullName: "Symbiosis Law Admission Test",
    conductedBy: "Symbiosis International University",
    schools: "Symbiosis Law Schools (Pune, Noida, Hyderabad, Nagpur)",
    whenHeld: "Sat 19 Dec 2026 and Sat 26 Dec 2026 (best of two). Registration closes 4 Dec 2026; result 12 Jan 2027",
    format: "60 MCQs, 60 minutes, no negative marking",
    website: "https://www.slat-test.org/",
  },
  {
    code: "MH-CET Law 2027",
    fullName: "Maharashtra Common Entrance Test — Law",
    conductedBy: "Maharashtra State CET Cell",
    schools: "Maharashtra state law colleges (GLC Mumbai, ILS Pune, etc.)",
    whenHeld: "Tentative: 5-yr LLB 28–29 Mar 2027 (optional 2nd attempt 24 May 2027); 3-yr LLB 4–5 May 2027",
    format: "5-year LLB now allows two attempts; the better score counts",
    website: "https://cetcell.mahacet.org/",
  },
  {
    code: "DU LLB",
    fullName: "Delhi University LLB Entrance",
    conductedBy: "Delhi University (via CUET-PG)",
    schools: "Faculty of Law, DU (3-year LLB only)",
    whenHeld: "CUET-PG 2027 window: tentatively March 2027",
    website: "https://lawfaculty.du.ac.in/",
  },
  {
    code: "AP/TS LAWCET",
    fullName: "Andhra / Telangana Common Law Entrance Test",
    conductedBy: "Respective state councils",
    schools: "Andhra / Telangana state colleges",
    whenHeld: "May–June",
    website: "https://sche.ap.gov.in/",
  },
  {
    code: "CUET-UG / CUET-PG",
    fullName: "Common University Entrance Test",
    conductedBy: "National Testing Agency",
    schools: "Central universities (BHU, JMI, AMU, etc.)",
    whenHeld: "CUET-PG 2027: tentatively 2–31 Mar 2027 (17 days). CUET-UG 2027: not yet announced (usually May)",
    website: "https://cuet.nta.nic.in/",
  },
  {
    code: "AIBE",
    fullName: "All India Bar Examination",
    conductedBy: "Bar Council of India",
    schools: "Post-LLB; required to practice in courts",
    whenHeld: "Twice a year. AIBE XXII: Sun 29 Nov 2026 (result expected Jan 2027). AIBE XXI (7 Jun 2026): 65.92% passed",
    format: "Open book, 100 questions; qualifying marks 42 (General/OBC), 37 (SC/ST/PwD)",
    website: "https://www.allindiabarexamination.com/",
  },
];

export const admissionTimeline = [
  { phase: "Aug–Nov", milestone: "CLAT registration on the Consortium portal (CLAT 2027: 3 Aug – 7 Nov 2026)." },
  { phase: "Dec", milestone: "CLAT exam on the first or second Sunday (CLAT 2027: 6 Dec 2026)." },
  { phase: "Mid–late Dec", milestone: "Provisional answer key, objections, final result (CLAT 2026's result came 9 days after the exam)." },
  { phase: "Dec–Jan", milestone: "Counselling registration; NLU preference filling (Consortium: December 2026 / January 2027)." },
  { phase: "Jan–May", milestone: "Multiple allotment lists (CLAT 2026 ran five)." },
  { phase: "Jul–Aug", milestone: "Academic sessions begin." },
];

export const eligibility = [
  {
    program: "5-year integrated UG (BA-LLB, BBA-LLB, etc.)",
    rule: "Class 12 with min. 45% (40% for SC/ST). Varies by school. No upper age limit: BCI withdrew it in Nov 2026.",
  },
  {
    program: "3-year LLB",
    rule: "Bachelor's degree in any discipline with min. 45% aggregate. No upper age limit (BCI, Nov 2026).",
  },
  {
    program: "LLM",
    rule: "LLB / equivalent with min. 50% (varies).",
  },
  {
    program: "Practice as advocate",
    rule: "Pass AIBE after LLB and enrol with State Bar Council (mandatory under BCI rules).",
  },
];

export const examSources = [
  { label: "CLAT 2027 (official)", url: "https://consortiumofnlus.ac.in/clat-2027" },
  { label: "AILET 2027 notification", url: "https://nationallawuniversitydelhi.in/notification/AILET_2027.pdf" },
  { label: "AILET 2027 extension", url: "https://nationallawuniversitydelhi.in/notification/AILET_2027_Extension.pdf" },
  { label: "JGLS admissions via LNAT-UK", url: "https://jgu.edu.in/jgls/admissions/ba-llbhons" },
  { label: "SLAT 2027 bulletin", url: "https://www.slat-test.org/docs/SLAT%202027%20bulletin.pdf" },
  { label: "MAHA CET 2027 dates", url: "https://cetcell.mahacet.org/wp-content/uploads/2026/11/DATES-OF-COMMENCEMENT-OF-MAHA-CET-2027-16-NOV-2026.pdf" },
  { label: "NTA CUET-PG 2027 calendar", url: "https://nta.ac.in/Download/Notice/Notice_20261026114247.pdf" },
  { label: "AIBE XXI results — Bar & Bench", url: "https://www.barandbench.com/Law-School/aibe-xxi-results-6592-of-candidates-pass-after-qualifying-marks-cut-by-3" },
  { label: "BCI withdraws age limit", url: "https://www.barcouncilofindia.org/info/age-limit--ffbw6v" },
];
