import type {
  StartupHealthReportRead,
  StartupHealthResponseBoundedStatus,
} from "@/api/generated/model";

export const startupHealthFreshnessTone = (
  status: StartupHealthReportRead["freshness_status"] | undefined,
) => {
  if (status === "fresh") {
    return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }
  if (status === "stale") {
    return "bg-amber-50 text-amber-700 ring-amber-200";
  }
  return "bg-slate-100 text-slate-600 ring-slate-200";
};

export const startupHealthBoundedStatusTone = (
  status: StartupHealthResponseBoundedStatus,
) => {
  if (status === "safe_to_continue") {
    return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }
  if (status === "review_before_continue") {
    return "bg-blue-50 text-blue-700 ring-blue-200";
  }
  if (status === "stale_operator_aid") {
    return "bg-amber-50 text-amber-700 ring-amber-200";
  }
  if (status === "reopen_source_artifacts") {
    return "bg-rose-50 text-rose-700 ring-rose-200";
  }
  return "bg-slate-100 text-slate-600 ring-slate-200";
};

export const startupHealthBoundedStatusLabel = (
  status: StartupHealthResponseBoundedStatus,
) => {
  if (status === "safe_to_continue") return "Safe to continue";
  if (status === "review_before_continue") return "Review before continue";
  if (status === "stale_operator_aid") return "Stale operator aid";
  if (status === "reopen_source_artifacts") return "Reopen source artifacts";
  return "No report";
};

export const startupHealthBoundedStatusShortLabel = (
  status: StartupHealthResponseBoundedStatus,
) => {
  if (status === "safe_to_continue") return "Safe";
  if (status === "review_before_continue") return "Review";
  if (status === "stale_operator_aid") return "Stale aid";
  if (status === "reopen_source_artifacts") return "Reopen";
  return "No report";
};
