import { FIXED_SENTENCES, OFFICES, SHARE_TEXT_LABELS } from "./constants.ts";
import type {
  Agency,
  IssueType,
  Language,
  OfficeId,
  OfficeInfo,
  SourceItem,
} from "./types.ts";

/**
 * Deterministic Office Rule (Spec Section 4):
 * - issueType === "other" -> districtPanchayatOfficer
 * - agency === "panchayatRajEngineering" AND issueType in ["workIncomplete", "workQuality"] -> panchayatRajEngineer
 * - Everything else -> panchayatSecretary
 */
export function resolveOfficeId(
  issueType: IssueType,
  agency?: Agency | null,
): OfficeId {
  if (issueType === "other") {
    return "districtPanchayatOfficer";
  }
  if (
    agency === "panchayatRajEngineering" &&
    (issueType === "workIncomplete" || issueType === "workQuality")
  ) {
    return "panchayatRajEngineer";
  }
  return "panchayatSecretary";
}

export function getOfficeInfo(officeId: OfficeId, language: Language): OfficeInfo {
  const def = OFFICES[officeId];
  return {
    name: def.names[language],
    phone: def.phone,
    carry: [...def.carry],
  };
}

export function buildNoEvidenceReply(
  language: Language,
  officeName: string,
): string {
  return FIXED_SENTENCES.no_evidence[language].replace("{office}", officeName);
}

/**
 * Deterministic shareText builder (Spec Section 6):
 * One item per line, generated strictly in code when office !== null.
 */
export function buildShareText(params: {
  language: Language;
  question: string;
  office: OfficeInfo;
  sources: SourceItem[];
}): string {
  const labels = SHARE_TEXT_LABELS[params.language];
  const lines: string[] = [
    "JANA VAANI",
    `${labels.question}: ${params.question}`,
    `${labels.contact}: ${params.office.name}`,
    `${labels.carry}: ${params.office.carry.join(", ")}`,
  ];

  if (params.sources.length > 0) {
    const primary = params.sources[0];
    const sourceValue = primary.isDemo ? "DEMO DATA" : primary.url;
    lines.push(`${labels.source}: ${sourceValue}`);
  }

  lines.push(labels.footer);
  return lines.join("\n");
}
