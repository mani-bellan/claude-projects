// QS World University Rankings by Subject 2026 — Law & Legal Studies (published 25 Mar 2026).
// Tuition: 2026-27 published rates from each school's official fees page (international /
// non-resident where different).
// Last updated: 2026-11-24
export interface AbroadSchool {
  qsRank2026: number;
  name: string;
  country: string;
  flagshipDegrees: string[];
  indicativeAnnualTuition: string;
  website: string;
  highlight?: string;
}

export const abroadSchools: AbroadSchool[] = [
  {
    qsRank2026: 1,
    name: "Harvard University",
    country: "USA",
    flagshipDegrees: ["JD (3 yr)", "LLM (1 yr)", "SJD"],
    indicativeAnnualTuition: "USD 84,400 (JD and LLM)",
    website: "https://hls.harvard.edu/",
    highlight: "World #1 since 2022; very strong corporate, public-interest, IP",
  },
  {
    qsRank2026: 2,
    name: "University of Oxford",
    country: "UK",
    flagshipDegrees: ["BA Jurisprudence", "BCL", "MJur", "MSt", "DPhil"],
    indicativeAnnualTuition: "BCL/MJur £49,660; BA Law £43,600 (overseas)",
    website: "https://www.law.ox.ac.uk/",
    highlight: "BCL is one of the most prestigious 1-year LLMs globally",
  },
  {
    qsRank2026: 3,
    name: "University of Cambridge",
    country: "UK",
    flagshipDegrees: ["BA Law (Tripos)", "LLM", "MCL", "PhD"],
    indicativeAnnualTuition: "LLM £45,516; BA Law £29,052 + college fee £11,500–14,950 (overseas)",
    website: "https://www.law.cam.ac.uk/",
    highlight: "Strong jurisprudence, comparative, international law",
  },
  {
    qsRank2026: 4,
    name: "Yale University",
    country: "USA",
    flagshipDegrees: ["JD", "LLM", "JSD"],
    indicativeAnnualTuition: "USD 79,318 + USD 2,500 university fee",
    website: "https://law.yale.edu/",
    highlight: "Smallest top-tier US JD class; deeply academic culture",
  },
  {
    qsRank2026: 5,
    name: "Stanford University",
    country: "USA",
    flagshipDegrees: ["JD", "LLM", "JSD", "JSM"],
    indicativeAnnualTuition: "USD 79,779 (JD)",
    website: "https://law.stanford.edu/",
    highlight: "Tech, IP, entrepreneurship powerhouse",
  },
  {
    qsRank2026: 6,
    name: "National University of Singapore (NUS)",
    country: "Singapore",
    flagshipDegrees: ["LLB", "JD (graduate-entry)", "LLM", "PhD"],
    indicativeAnnualTuition: "LLM S$40,250; JD S$74,000 (2-yr total) or S$98,650 (3-yr total)",
    website: "https://law.nus.edu.sg/",
    highlight: "Asia's highest-ranked law school; entered the QS top 10 in 2026",
  },
  {
    qsRank2026: 7,
    name: "New York University (NYU)",
    country: "USA",
    flagshipDegrees: ["JD", "LLM (incl. famed Tax LLM)", "JSD"],
    indicativeAnnualTuition: "USD 87,312 (JD and LLM)",
    website: "https://www.law.nyu.edu/",
    highlight: "NYU Tax LLM is the global gold standard for tax law",
  },
  {
    qsRank2026: 8,
    name: "Columbia University",
    country: "USA",
    flagshipDegrees: ["JD", "LLM", "JSD"],
    indicativeAnnualTuition: "USD 88,996 (JD and LLM)",
    website: "https://www.law.columbia.edu/",
    highlight: "Wall Street pipeline; corporate / securities focus",
  },
  {
    qsRank2026: 9,
    name: "London School of Economics (LSE)",
    country: "UK",
    flagshipDegrees: ["LLB", "LLM", "MPhil/PhD"],
    indicativeAnnualTuition: "LLM £39,900; LLB £35,700 (overseas)",
    website: "https://www.lse.ac.uk/law",
    highlight: "Reputed for international, corporate, regulatory law",
  },
  {
    qsRank2026: 10,
    name: "UC Berkeley (Berkeley Law)",
    country: "USA",
    flagshipDegrees: ["JD", "LLM", "JSD"],
    indicativeAnnualTuition: "JD USD 84,476 (non-resident); LLM USD 84,637",
    website: "https://www.law.berkeley.edu/",
    highlight: "Strong tech, IP, environmental, public-interest",
  },
];

export const indianStudentRoutes = [
  {
    title: "LLM (1 year)",
    body:
      "Most common route after Indian LLB. Boosts CV for India-return jobs, foreign-firm offices in Singapore/HK, or NY Bar / SQE routes.",
    application: "LSAT not required. Use LSAC LLM CAS — transcripts, LORs, personal statement, IELTS/TOEFL.",
  },
  {
    title: "JD (3 years, US)",
    body:
      "Required to practice in the US (most states). Few Indians choose this directly — usually those committing to a US legal career.",
    application: "LSAT (Law School Admission Test); not LSAT-India. CAS file, essays, LORs.",
  },
  {
    title: "UK BA Law / LLB (undergrad)",
    body:
      "Direct entry from Class 12 to Oxford, Cambridge, LSE, UCL, KCL. Very competitive — Oxbridge requires the LNAT exam plus interviews.",
    application: "UCAS application, LNAT for Oxbridge/UCL, A-levels or equivalent.",
  },
  {
    title: "Singapore — NUS / SMU",
    body:
      "NUS is ranked #6 globally (QS 2026) and a popular alternative for Indian students (undergrad LLB and LLM). Substantially cheaper than US/UK with strong placement in regional offices.",
    application: "NUS-specific application; SAT or A-levels for undergrad LLB.",
  },
];

export const barRequirements = [
  { country: "USA", requirement: "JD + state bar (NY and California most accessible to foreign-trained; NY allows LLM holders to sit the bar)." },
  { country: "UK", requirement: "SQE (Solicitors Qualifying Exam) — two stages, no compulsory law degree. SQE replaced QLTS in 2021. From January 2027 each SQE1 paper has 170 questions (down from 180)." },
  { country: "Singapore", requirement: "Foreign-qualified must take Part A & B exams. International arbitration roles often don't require local Bar." },
  { country: "Australia", requirement: "Practical Legal Training (PLT) after JD/LLB to practice as solicitor." },
  { country: "Canada", requirement: "NCA assessment for foreign-trained lawyers, then provincial bar exam." },
];

export const abroadSources = [
  { label: "QS Law & Legal Studies 2026", url: "https://www.topuniversities.com/university-subject-rankings/law-legal-studies" },
  { label: "QS 2026 top 10 — TaxProf Blog", url: "https://taxprofblog.aals.org/2026/04/01/2026-qs-world-university-rankings-law-and-legal-studies" },
  { label: "Times Higher Education — Law 2026", url: "https://www.timeshighereducation.com/world-university-rankings/2026/subject-ranking/law" },
  { label: "SQE1 changes from Jan 2027 — SRA", url: "https://sqe.sra.org.uk/news-item/2026/09/10/important-changes-to-sqe1-for-january-2027-onwards" },
];
