import type {
  MemoryReviewHungerReportRead,
  MemoryReviewQueueEntryRead,
  MemoryReviewResponse,
  ProtocolHealthResponse,
} from "@/api/generated/model";

export type {
  MemoryReviewHungerReportRead,
  MemoryReviewQueueEntryRead,
  MemoryReviewResponse,
  ProtocolHealthResponse,
};

export const protocolCoverageTone = (value: string) => {
  if (value === "covered") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (value === "stale_log" || value === "missing_log") {
    return "bg-rose-50 text-rose-700 ring-rose-200";
  }
  return "bg-slate-100 text-slate-600 ring-slate-200";
};

export const protocolCoverageLabel = (value: string) => {
  if (value === "covered") return "Covered";
  if (value === "stale_log") return "Stale log";
  if (value === "missing_log") return "Missing log";
  if (value === "no_governed_changes") return "No governed changes";
  return value || "Unknown";
};

export const governanceSeverityTone = (value: string) => {
  const normalized = value.trim().toLowerCase();
  if (normalized === "high") return "bg-rose-50 text-rose-700 ring-rose-200";
  if (normalized === "medium") return "bg-amber-50 text-amber-700 ring-amber-200";
  if (normalized === "low") return "bg-blue-50 text-blue-700 ring-blue-200";
  return "bg-slate-100 text-slate-600 ring-slate-200";
};

export const memoryReviewQueuePriorityTone = (priority: string | null | undefined) => {
  const normalized = (priority ?? "").trim().toLowerCase();
  if (normalized === "high") return "bg-rose-100 text-rose-700";
  if (normalized === "medium") return "bg-amber-100 text-amber-700";
  if (normalized === "low") return "bg-slate-100 text-slate-700";
  return "bg-slate-100 text-slate-600";
};

export const getMemoryReviewQueueCounts = (entries: MemoryReviewQueueEntryRead[]) => ({
  pending: entries.filter((entry) => (entry.state ?? "").toLowerCase() === "pending").length,
  blocked: entries.filter((entry) => (entry.state ?? "").toLowerCase() === "blocked-awaiting-review").length,
});

export const getMemoryReviewHighFindingCount = (
  report: MemoryReviewHungerReportRead | null | undefined,
) =>
  (report?.findings ?? []).filter(
    (finding) => finding.severity.trim().toLowerCase() === "high",
  ).length;
