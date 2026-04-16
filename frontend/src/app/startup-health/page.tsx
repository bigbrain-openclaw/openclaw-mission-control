"use client";

export const dynamic = "force-dynamic";

import { useMemo } from "react";

import { useAuth } from "@/auth/clerk";

import { ApiError } from "@/api/mutator";
import {
  type getStartupHealthApiV1StartupHealthGetResponse200,
  useGetStartupHealthApiV1StartupHealthGet,
} from "@/api/generated/health/health";
import type {
  StartupHealthResponse,
} from "@/api/generated/model";
import { DashboardPageLayout } from "@/components/templates/DashboardPageLayout";
import { Button } from "@/components/ui/button";
import { formatTimestamp } from "@/lib/formatters";
import {
  startupHealthBoundedStatusLabel,
  startupHealthBoundedStatusTone,
  startupHealthFreshnessTone,
} from "@/lib/startup-health";
import { useOrganizationMembership } from "@/lib/use-organization-membership";

const reportStatusTone = (status: string | undefined) => {
  if (status === "ok") {
    return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }
  if (status === "degraded") {
    return "bg-amber-50 text-amber-700 ring-amber-200";
  }
  return "bg-slate-100 text-slate-600 ring-slate-200";
};

export default function StartupHealthPage() {
  const { isSignedIn } = useAuth();
  const { isAdmin } = useOrganizationMembership(isSignedIn);

  const startupHealthQuery = useGetStartupHealthApiV1StartupHealthGet<
    getStartupHealthApiV1StartupHealthGetResponse200,
    ApiError
  >({
    query: {
      enabled: Boolean(isSignedIn && isAdmin),
      refetchInterval: 30_000,
      refetchOnMount: "always",
      retry: false,
    },
    request: {
      cache: "no-store",
    },
  });

  const startupHealth = useMemo<StartupHealthResponse | null>(
    () => startupHealthQuery.data?.data ?? null,
    [startupHealthQuery.data],
  );
  const latest = startupHealth?.latest ?? null;
  const history = startupHealth?.history ?? [];
  const latestChecks = useMemo(() => latest?.checks ?? [], [latest]);
  const latestReadyServices = latest?.ready_services ?? [];
  const latestMissingServices = latest?.missing_services ?? [];
  const isRefreshing = startupHealthQuery.isLoading || startupHealthQuery.isFetching;
  const hasNoReports = !latest && !isRefreshing && !startupHealthQuery.error;

  return (
    <DashboardPageLayout
      signedOut={{
        message: "Sign in to view startup health.",
        forceRedirectUrl: "/startup-health",
      }}
      title="Startup health"
      description="Review the latest Mission Control startup postflight reports and recent recovery drift."
      isAdmin={isAdmin}
      adminOnlyMessage="Only organization owners and admins can view startup health reports."
      stickyHeader
      headerActions={
        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={() => void startupHealthQuery.refetch()}
          disabled={startupHealthQuery.isFetching}
        >
          {startupHealthQuery.isFetching ? "Refreshing…" : "Refresh"}
        </Button>
      }
    >
      <div className="space-y-6">
        <section className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Latest postflight</p>
                <p className="mt-1 text-sm text-slate-500">
                  {latest ? formatTimestamp(latest.timestamp) : "No startup reports found yet."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {latest ? (
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ${startupHealthFreshnessTone(latest.freshness_status)}`}
                  >
                    {latest.freshness_status ?? "unknown"}
                  </span>
                ) : null}
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ${reportStatusTone(latest?.status ?? "unknown")}`}
                >
                  {latest?.status ?? "unknown"}
                </span>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Guidance</p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {startupHealth?.operator_guidance ?? "Review before continue"}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Freshness</p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {startupHealth?.freshness_summary ?? "No postflight report yet"}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Ready services</p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {latestReadyServices.length}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Missing services</p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {latestMissingServices.length}
                </p>
              </div>
            </div>

            {startupHealth?.latest_change_summary ? (
              <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800">
                {startupHealth.latest_change_summary}
              </div>
            ) : null}

            {startupHealthQuery.error && !latest ? (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-4 text-sm">
                <p className="font-semibold text-rose-700">Could not load startup health reports.</p>
                <p className="mt-1 text-rose-600">{startupHealthQuery.error.message}</p>
                <div className="mt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={() => void startupHealthQuery.refetch()}
                  >
                    Retry
                  </Button>
                </div>
              </div>
            ) : null}

            {isRefreshing && !latest ? (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-4 text-sm">
                <p className="font-semibold text-slate-900">Loading startup health…</p>
                <p className="mt-1 text-slate-500">
                  Reading the latest startup postflight reports from local artifacts.
                </p>
              </div>
            ) : null}

            {hasNoReports ? (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-4 text-sm">
                <p className="font-semibold text-slate-900">No startup reports found yet.</p>
                <p className="mt-1 text-slate-500">
                  Run the Mission Control startup postflight flow once, then this page will surface the latest snapshot and recent history.
                </p>
              </div>
            ) : null}

            {latest ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Bounded status
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {startupHealth?.bounded_note}
                      </p>
                    </div>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${startupHealthBoundedStatusTone(startupHealth?.bounded_status ?? "no_report")}`}
                    >
                      {startupHealthBoundedStatusLabel(startupHealth?.bounded_status ?? "no_report")}
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Ready services
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {latestReadyServices.length > 0 ? (
                      latestReadyServices.map((service) => (
                        <span
                          key={service}
                          className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200"
                        >
                          {service}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-slate-500">No ready services recorded.</span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Missing services
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {latestMissingServices.length > 0 ? (
                      latestMissingServices.map((service) => (
                        <span
                          key={service}
                          className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 ring-1 ring-rose-200"
                        >
                          {service}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-slate-500">No missing services recorded.</span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Service checks
                  </p>
                  <div className="mt-2 overflow-hidden rounded-lg border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                      <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-3 py-2 font-semibold">Service</th>
                          <th className="px-3 py-2 font-semibold">Port</th>
                          <th className="px-3 py-2 font-semibold">Result</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {latestChecks.length > 0 ? (
                          latestChecks.map((check) => (
                            <tr key={`${check.name}:${check.port ?? "none"}`}>
                              <td className="px-3 py-2 text-slate-900">{check.name}</td>
                              <td className="px-3 py-2 text-slate-600">{check.port ?? "—"}</td>
                              <td className="px-3 py-2">
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${check.ok ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-rose-50 text-rose-700 ring-rose-200"}`}
                                >
                                  {check.ok ? "ok" : "missing"}
                                </span>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td className="px-3 py-3 text-slate-500" colSpan={3}>
                              No service-level checks recorded in the latest report.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-semibold text-slate-900">Source authority</p>
              <p className="mt-2 text-sm text-slate-600">
                {startupHealth?.source_authority_note ??
                  "Source startup artifacts win on disagreement."}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-semibold text-slate-900">Logs root</p>
              <p className="mt-2 break-all font-mono text-xs text-slate-600">
                {startupHealth?.logs_root ?? "—"}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Recent history</p>
              <p className="mt-1 text-sm text-slate-500">
                Latest 10 startup postflight reports surfaced from the local logs folder.
              </p>
            </div>
          </div>

          <div className="mt-4 overflow-hidden rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-semibold">Timestamp</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Freshness</th>
                  <th className="px-3 py-2 font-semibold">Change</th>
                  <th className="px-3 py-2 font-semibold">Missing</th>
                  <th className="px-3 py-2 font-semibold">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {history.length > 0 ? (
                  history.map((report) => (
                    <tr key={report.source_path}>
                      <td className="px-3 py-2 text-slate-900">
                        {formatTimestamp(report.timestamp)}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ${reportStatusTone(report.status)}`}
                        >
                          {report.status}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ${startupHealthFreshnessTone(report.freshness_status)}`}
                        >
                          {report.freshness_status ?? "unknown"}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-600">
                        {report.change_summary ?? "—"}
                      </td>
                      <td className="px-3 py-2 text-slate-600">
                        {(report.missing_services ?? []).length}
                      </td>
                      <td className="px-3 py-2 break-all font-mono text-xs text-slate-500">
                        {report.source_path}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-3 py-3 text-slate-500" colSpan={6}>
                      No startup health history available yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {startupHealthQuery.error ? (
            <p className="mt-4 text-sm text-rose-600">{startupHealthQuery.error.message}</p>
          ) : null}
        </section>
      </div>
    </DashboardPageLayout>
  );
}
