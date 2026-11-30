export type SourceRef = { documentId: string; sha256: string; records: number[] };

export interface SheetSummary {
  name: string | null;
  ministry: string | null;
  policyMinistry: string | null;
  bureau: string | null;
  purpose: string | null;
  issues: string | null;
  overview: string | null;
  overviewUrl: string | null;
  category: string | null;
  startYear: number | null;
  startYearUnknown: boolean | null;
  endYear: number | null;
  noEndPlanned: boolean | null;
  majorExpense: string | null;
  methods: string[];
  note: string | null;
  source: SourceRef;
}

export interface KPI {
  number: string;
  type: string | null;
  period: string | null;
  goalType: string | null;
  activity: string | null;
  goal: string | null;
  indicator: string | null;
  unit: string | null;
  direction: string | null;
  dataSource: string | null;
  qualitativeReason: string | null;
  qualitativeResult: string | null;
  values: Partial<Record<"targetYear" | "target" | "actual" | "achievement", Record<string, number>>>;
  source: SourceRef;
}

export interface Recipient {
  block: string | null;
  blockName: string | null;
  role: string | null;
  blockTotal: number | null;
  name: string | null;
  corporateNumber: string | null;
  recipientTotal: number | null;
  amount: number | null;
  contractMethod: string | null;
  bidders: number | null;
  winRate: number | null;
  source: SourceRef;
}

/** Normalized program record (data/programs/{id}.json). Keys of the per-year maps are review years. */
export interface GovernmentProgram {
  id: string;
  name: string;
  ministry: string;
  policyMinistry: string;
  selection: { rankInMinistry: number; metric: number };
  reviewYears: number[];
  sheets: Record<string, SheetSummary>;
  kpis: Record<string, KPI[]>;
  recipients: Record<string, Recipient[]>;
}

export interface FinancialYear {
  fiscalYear: number;
  reportedIn: number;
  completed: boolean;
  initialBudget: number | null;
  supplementaryBudget: number | null;
  carryoverFromPrevious: number | null;
  reserveFunds: number | null;
  totalBudget: number | null;
  expenditure: number | null;
  nextYearRequest: number | null;
  executionRate: number | null;
  executionRateReported: number | null;
  unexecuted: number | null;
  initialBudgetChangePct: number | null;
  changeReason: string | null;
  source: SourceRef;
}

export interface DiffLine { op: " " | "+" | "-"; text: string }

export interface TextChange {
  field: string;
  label: string;
  from: number;
  to: number;
  changed: boolean;
  similarity: number;
  added: number;
  removed: number;
  lines: DiffLine[];
}

export interface Comparison {
  id: string;
  financialSeries: FinancialYear[];
  restatements: { fiscalYear: number; field: string; values: { reviewYear: number; value: number | null }[] }[];
  textChanges: TextChange[];
  schedule: { reviewYear: number; startYear: number | null; endYear: number | null; noEndPlanned: boolean | null }[];
  kpiChanges: { from: number; to: number; removed: unknown[]; added: unknown[]; targetChanges: unknown[] }[];
  recipients: Record<string, { recipientCount: number; total: number | null; hhi: number | null; top: { name: string; amount: number; share: number | null }[]; rowsWithoutName: number }>;
  recipientChanges: { from: number; to: number; enteredTop5: string[]; leftTop5: string[] }[];
}

export interface Evidence {
  sourceUrl: string;
  documentId: string;
  documentTitle: string;
  documentSha256: string;
  reviewYear: number;
  fiscalYear: number | null;
  location: string;
  records: number[];
  field: string;
  excerpt: string;
  comparison: string | null;
  calculation: string | null;
  commit: string | null;
}

export type FindingStatus = "unreviewed" | "verified" | "clarification_required" | "resolved" | "retracted";

export interface Finding {
  id: string;
  programId: string;
  programName: string;
  ministry: string;
  rule: string;
  category: "financial" | "consistency" | "transparency";
  subcategory: string;
  title: string;
  summary: string;
  fiscalYears: number[];
  evidence: Evidence[];
  factStatus: "fact" | "analysis";
  whyItMatters?: string | null;
  question: string;
  possibleExplanations: string[];
  note?: string;
  ai?: { model: string; promptVersion: string; reviewedAt: string; changeType?: string };
  detection: { method: string; script: string };
  status: FindingStatus;
  retractionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentRecord {
  documentId: string;
  version: number;
  sourceUrl: string;
  publisher: string;
  ministry: string;
  title: string;
  fiscalYear: number;
  publishedAt: string | null;
  upstreamLastModified: string | null;
  retrievedAt: string;
  lastCheckedAt: string;
  sha256: string;
  bytes: number;
  format: string;
  storagePath: string;
  extraction: string;
  license: string;
  supersedes: string | null;
}
