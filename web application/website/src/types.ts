export type Language = "te" | "en" | "hi" | "tenglish";

export interface HistoryMessage {
  role: "user" | "assistant";
  text: string;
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
  ok: boolean;
  lastUpdated: string | null;
  records: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  amounts?: Amounts | null;
  sources?: SourceItem[];
  office?: OfficeInfo | null;
  shareText?: string | null;
  status?: AskResponse["status"];
}
