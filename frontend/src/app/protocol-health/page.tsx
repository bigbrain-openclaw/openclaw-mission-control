"use client";

export const dynamic = "force-dynamic";

import { useAuth } from "@/auth/clerk";
import { useGetProtocolHealthApiV1ProtocolHealthGet } from "@/api/generated/governance/governance";
import { ApiError } from "@/api/mutator";
import { DashboardPageLayout } from "@/components/templates/DashboardPageLayout";
import { Button } from "@/components/ui/button";
import { formatTimestamp } from "@/lib/formatters";
import {
  protocolCoverageLabel,
  protocolCoverageTone,
  type ProtocolHealthResponse,
} from "@/lib/governance-surfaces";
import { useOrganizationMembership } from "@/lib/use-organization-membership";

export default function ProtocolHealthPage() {
  const { isSignedIn } = useAuth();
  const { isAdmin } = useOrganizationMembership(isSignedIn);

  const protocolHealthQuery = useGetProtocolHealthApiV1ProtocolHealthGet<
    { data: ProtocolHealthResponse; status: 200 },
    ApiError
  >({
    query: {
      queryKey: ["protocol-health"],
      enabled: Boolean(isSignedIn && isAdmin),
      refetchInterval: 30_000,
      refetchOnMount: "always",
      retry: false,
    },
    request: {
      cache: "no-store",
    },
  });

  const protocolHealth = protocolHealthQuery.data?.data ?? null;
  const findings = protocolHealth?.findings ?? [];
  const latestEvents = protocolHealth?.latest_protocol_events ?? [];
  const hasNoReport = !protocolHealth && !protocolHealthQuery.isLoading && !protocolHealthQuery.error;

  return (
    <DashboardPageLayout
      signedOut={{
        message: "Sign in to view protocol coverage.",
        forceRedirectUrl: "/protocol-health",
      }}
      title="Protocol coverage"
      description="Monitor same-run protocol-event coverage for protected-scope governance work."
      isAdmin={isAdmin}
      adminOnlyMessage="Only organization owners and admins can view protocol coverage."
      stickyHeader
      headerActions={
        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={() => void protocolHealthQuery.refetch()}
          disabled={protocolHealthQuery.isFetching}
        >
          {protocolHealthQuery.isFetching ? "Refreshing…" : "Refresh"}
        </Button>
      }
    >
      <div className="space-y-6">
        <section className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Same-run coverage</p>
                <p className="mt-1 text-sm text-slate-500">{protocolHealth?.operator_guidance ?? "No protocol coverage signal yet."}</p>
              </div>
              <span
                className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${protocolCoverageTone(protocolHealth?.coverage_status ?? "unknown")}`}
              >
                {protocolCoverageLabel(protocolHealth?.coverage_status ?? "unknown")}
              </span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Protocol events today</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{protocolHealth?.protocol_event_count ?? 0}</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Latest log update</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{formatTimestamp(protocolHealth?.latest_protocol_log_at)}</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Latest governed artifact</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{formatTimestamp(protocolHealth?.latest_governed_artifact_at)}</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Anchor date</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{protocolHealth?.date ?? "—"}</p>
              </div>
            </div>

            {protocolHealthQuery.error ? (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-4 text-sm">
                <p className="font-semibold text-rose-700">Could not load protocol coverage.</p>
                <p className="mt-1 text-rose-600">{protocolHealthQuery.error.message}</p>
              </div>
            ) : null}

            {protocolHealthQuery.isLoading && !protocolHealth ? (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-500">
                Loading protocol coverage…
              </div>
            ) : null}

            {hasNoReport ? (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-500">
                No protocol coverage data is available yet.
              </div>
            ) : null}

            {protocolHealth ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Bounded note</p>
                  <p className="mt-1 text-sm text-slate-600">{protocolHealth.bounded_note}</p>
                </div>

                <div className="space-y-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Latest governed artifact</p>
                    <p className="mt-1 break-all text-sm text-slate-900">{protocolHealth.latest_governed_artifact_path ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Protocol log path</p>
                    <p className="mt-1 break-all text-sm text-slate-900">{protocolHealth.protocol_log_path}</p>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-900">Findings</p>
            <div className="mt-3 space-y-3">
              {findings.length > 0 ? (
                findings.map((finding) => (
                  <div key={`${finding.dimension}-${finding.summary}`} className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm">
                    <p className="font-semibold text-rose-700">{finding.summary}</p>
                    <p className="mt-1 text-rose-600">{finding.evidence}</p>
                    <p className="mt-2 text-xs uppercase tracking-wide text-rose-700">Suggested fix</p>
                    <p className="mt-1 text-rose-600">{finding.suggested_fix}</p>
                  </div>
                ))
              ) : (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                  No protocol coverage gaps detected in the watched governed surfaces.
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-900">Recent protocol events</p>
            <div className="mt-3 space-y-2">
              {latestEvents.length > 0 ? (
                latestEvents.map((event) => (
                  <pre key={event} className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                    {event}
                  </pre>
                ))
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-500">
                  No protocol events logged for the anchor day.
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-900">Source authority</p>
            <p className="mt-3 text-sm text-slate-600">{protocolHealth?.source_authority_note ?? "Raw governed artifacts and the protocol log are authoritative."}</p>
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Watched paths</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(protocolHealth?.watched_paths ?? []).length > 0 ? (
                  (protocolHealth?.watched_paths ?? []).map((path) => (
                    <span key={path} className="inline-flex rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600 ring-1 ring-slate-200">
                      {path}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-slate-500">No watched paths configured.</span>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </DashboardPageLayout>
  );
}
