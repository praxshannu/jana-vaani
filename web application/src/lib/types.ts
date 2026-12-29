export type Language = "te" | "en" | "hi" | "tenglish";

export type IssueType =
  | "workIncomplete"
  | "workQuality"
  | "moneyQuestion"
  | "recordMissing"
  | "other";

export type Agency = "gramPanchayat" | "panchayatRajEngineering";

export type WorkStatus = "inProgress" | "completed" | "planned";

export type OfficeId =
  | "panchayatSecretary"
  | "panchayatRajEngineer"
  | "districtPanchayatOfficer";

export interface HistoryMessage {
  role: "user" | "assistant";
  text: string;
}

export interface AskRequest {
  question: string;
  language: Language;
  history?: HistoryMessage[];
}

export interface Amounts {
  planned: number;
  spent: number;
  balance: number;
}

export interface SourceItem {
  title: string;
  issuer: string;
  url: string;
  checkedOn: string;
  isDemo: boolean;
}

export interface OfficeInfo {
  name: string;
  phone: string | null;
  carry: string[];
}

export interface AskResponse {
  status: "answered" | "no_evidence" | "out_of_scope" | "error";
  reply: string;
  amounts: Amounts | null;
  sources: SourceItem[];
  office: OfficeInfo | null;
  shareText: string | null;
  lastUpdated: string | null;
}

export interface HealthResponse {
  ok: true;
  lastUpdated: string | null;
  records: number;
}

export interface SelectorOutput {
  inScope: boolean;
  isGreeting: boolean;
  recordIds: string[];
  wantsContact: boolean;
  issueType: IssueType;
}

export interface WorkRecord {
  id: string;
  kind: "work";
  department: string;
  titleTe: string;
  titleEn: string;
  place: string;
  year: string;
  agency: Agency;
  status: WorkStatus;
  plannedInr: number | null;
  spentInr: number | null;
  balanceInr?: number | null;
  bodyText: string;
  updatedAt: string;
  source: SourceItem;
}

export interface DocumentRecord {
  id: string;
  kind: "document";
  docType: "document" | "release";
  department: string;
  titleTe: string | null;
  titleEn: string | null;
  bodyText: string;
  publishedOn: string | null;
  updatedAt: string;
  source: SourceItem;
}

export type RecordItem = WorkRecord | DocumentRecord;

export interface WatchlistSite {
  id: string;
  department: string;
  issuer: string;
  title: string;
  url: string;
  type: "html" | "rss";
}

export interface UpdatesFile {
  lastUpdated: string | null;
  hashes: Record<string, string>;
  records: DocumentRecord[];
}
