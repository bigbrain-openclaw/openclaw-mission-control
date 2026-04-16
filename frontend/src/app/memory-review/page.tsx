"use client";

export const dynamic = "force-dynamic";

import { useMemo } from "react";

import { useAuth } from "@/auth/clerk";
import { useGetMemoryReviewApiV1MemoryReviewGet } from "@/api/generated/governance/governance";
import { ApiError } from "@/api/mutator";
import { DashboardPageLayout } from "@/components/templates/DashboardPageLayout";
import { Button } from "@/components/ui/button";
import { formatTimestamp } from "@/lib/formatters";
import {
  getMemoryReviewQueueCounts,
  governanceSeverityTone,
  memoryReviewQueuePriorityTone,
  type MemoryReviewResponse,
} from "@/lib/governance-surfaces";
import { useOrganizationMembership } from "@/lib/use-organization-membership";

export default function MemoryReviewPage() {
  const { isSignedIn } = useAuth();
  const { isAdmin } = useOrganizationMembership(isSignedIn);

  const memoryReviewQuery = useGetMemoryReviewApiV1MemoryReviewGet<
    { data: MemoryReviewResponse; status: 200 },
    ApiError
  >({
    query: {
      queryKey: ["memory-review"],
      enabled: Boolean(isSignedIn && isAdmin),
      refetchInterval: 30_000,
      refetchOnMount: "always",
      retry: false,
    },
    request: {
      cache: "no-store",
    },
  });

  const memoryReview = memoryReviewQuery.data?.data ?? null;
  const latestPacket = memoryReview?.latest_packet ?? null;
  const latestPacketDurableCandidates = latestPacket?.durable_candidates ?? [];
  const reviewQueueEntries = memoryReview?.review_queue_entries ?? [];
  const hungerFindings = memoryReview?.hunger_report.findings ?? [];
  const queueCounts = useMemo(() => getMemoryReviewQueueCounts(reviewQueueEntries), [reviewQueueEntries]);
  const hasNoData = !memoryReview && !memoryReviewQuery.isLoading && !memoryReviewQuery.error;

  return (
    <DashboardPageLayout
      signedOut={{
        message: "Sign in to view the memory review inbox.",
        forceRedirectUrl: "/memory-review",
      }}
      title="Memory review inbox"
      description="Review the latest distillation packet, queue durable candidates, and inspect hunger signals before promotion or pruning."
      isAdmin={isAdmin}
      adminOnlyMessage="Only organization owners and admins can view the memory review inbox."
      stickyHeader
      headerActions={
        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={() => void memoryReviewQuery.refetch()}
          disabled={memoryReviewQuery.isFetching}
        >
          {memoryReviewQuery.isFetching ? "Refreshing…" : "Refresh"}
        </Button>
      }
    >
      <div className="space-y-6">
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Latest packet</p>
            <p className="mt-2 text-sm font-semibold text-slate-900">{latestPacket?.title ?? "No packet yet"}</p>
            <p className="mt-1 text-sm text-slate-500">{formatTimestamp(latestPacket?.generated_at)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Queue pending</p>
            <p className="mt-2 text-3xl font-semibold text-slate-900">{queueCounts.pending}</p>
            <p className="mt-1 text-sm text-slate-500">Blocked awaiting review: {queueCounts.blocked}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Hunger priority</p>
            <p className="mt-2 text-3xl font-semibold text-slate-900">{memoryReview?.hunger_report.priority_score ?? 0}</p>
            <p className="mt-1 text-sm text-slate-500">{memoryReview?.hunger_report.suggested_next_operator ?? "stay-quiet"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Review anchor</p>
            <p className="mt-2 text-sm font-semibold text-slate-900">{memoryReview?.date ?? "—"}</p>
            <p className="mt-1 text-sm text-slate-500">{memoryReview?.operator_guidance ?? "No guidance yet."}</p>
          </div>
        </section>

        {memoryReviewQuery.error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-700">
            Could not load the memory review inbox: {memoryReviewQuery.error.message}
          </div>
        ) : null}

        {memoryReviewQuery.isLoading && !memoryReview ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-500">
            Loading the latest distillation packet and review queue…
          </div>
        ) : null}

        {hasNoData ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-500">
            No memory review data is available yet.
          </div>
        ) : null}

        <section className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Latest distillation packet</p>
                <p className="mt-1 text-sm text-slate-500">{latestPacket?.path ?? "No packet generated yet."}</p>
              </div>
              {latestPacket?.verification_status ? (
                <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                  {latestPacket.verification_status}
                </span>
              ) : null}
            </div>

            {latestPacket ? (
              <div className="mt-4 space-y-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Durable candidates</p>
                  <div className="mt-2 space-y-2">
                    {latestPacketDurableCandidates.length > 0 ? (
                      latestPacketDurableCandidates.map((candidate) => (
                        <div key={candidate} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                          {candidate}
                        </div>
                      ))
                    ) : (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-500">
                        No durable candidates were extracted from the latest packet.
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <SectionList title="Prune candidates" items={latestPacket.prune_candidates} emptyLabel="No prune candidates listed." />
                  <SectionList title="Unresolved uncertainty" items={latestPacket.unresolved_uncertainty} emptyLabel="No explicit uncertainty listed." />
                  <SectionList title="Suggested destinations" items={latestPacket.suggested_destinations} emptyLabel="No destination guidance listed." />
                  <SectionList title="Reviewer needed" items={latestPacket.reviewer_needed} emptyLabel="No reviewer guidance listed." />
                </div>

                <SectionList title="Recommended destination" items={latestPacket.recommended_destination} emptyLabel="No recommended destination listed." />
                <SectionList title="Source paths" items={latestPacket.source_paths} emptyLabel="No source paths listed." />
                <SectionList title="Desktop summaries reviewed" items={latestPacket.desktop_summaries} emptyLabel="No desktop summaries listed." />
                <SectionList title="Rollback or narrowing note" items={latestPacket.rollback_or_narrowing_note} emptyLabel="No rollback note listed." />
              </div>
            ) : null}
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-semibold text-slate-900">Inbox guidance</p>
              <p className="mt-3 text-sm text-slate-600">{memoryReview?.operator_guidance ?? "No inbox guidance yet."}</p>
              <p className="mt-3 text-xs text-slate-500">{memoryReview?.bounded_note}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-semibold text-slate-900">Hunger report</p>
              <p className="mt-2 text-sm text-slate-600">{memoryReview?.hunger_report.summary ?? "No hunger report available."}</p>
              <div className="mt-3 space-y-2">
                {hungerFindings.length > 0 ? (
                  hungerFindings.map((finding) => (
                    <div key={`${finding.id}-${finding.summary}`} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="flex items-center gap-2">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${governanceSeverityTone(finding.severity)}`}>
                          {finding.severity}
                        </span>
                        <span className="text-xs text-slate-500">{finding.suggested_operator}</span>
                      </div>
                      <p className="mt-2 text-sm font-medium text-slate-900">{finding.summary}</p>
                      <p className="mt-1 text-sm text-slate-600">{finding.evidence}</p>
                    </div>
                  ))
                ) : (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                    No hunger finding exceeds the current threshold.
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Review queue</p>
              <p className="mt-1 text-sm text-slate-500">{memoryReview?.review_queue_path ?? "No review queue path available."}</p>
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {reviewQueueEntries.length > 0 ? (
              reviewQueueEntries.map((entry) => (
                <div key={entry.name} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">{entry.name}</p>
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${memoryReviewQueuePriorityTone(entry.priority)}`}>
                      {entry.priority ?? "Unknown priority"}
                    </span>
                    {entry.state ? (
                      <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        {entry.state}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-2 grid gap-2 text-sm text-slate-600 md:grid-cols-2">
                    <p>Reviewer: {entry.reviewer ?? "—"}</p>
                    <p>Waiting since: {entry.waiting_since ?? "—"}</p>
                    <p>Age: {entry.age_days ?? 0} day(s)</p>
                    <p>Verification: {entry.verification_status ?? "—"}</p>
                  </div>
                  {entry.recommended_destination ? (
                    <p className="mt-2 text-sm text-slate-700">Destination: {entry.recommended_destination}</p>
                  ) : null}
                  {(entry.source_paths ?? []).length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(entry.source_paths ?? []).map((path) => (
                        <span key={path} className="inline-flex rounded-full bg-white px-2 py-1 text-xs text-slate-600 ring-1 ring-slate-200">
                          {path}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-500">
                No review-queue entries are currently pending.
              </div>
            )}
          </div>
          <p className="mt-4 text-xs text-slate-500">{memoryReview?.source_authority_note}</p>
        </section>
      </div>
    </DashboardPageLayout>
  );
}

function SectionList({ title, items, emptyLabel }: { title: string; items?: string[]; emptyLabel: string }) {
  const normalizedItems = items ?? [];

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</p>
      <div className="mt-2 space-y-2">
        {normalizedItems.length > 0 ? (
          normalizedItems.map((item) => (
            <div key={item} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
              {item}
            </div>
          ))
        ) : (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-500">
            {emptyLabel}
          </div>
        )}
      </div>
    </div>
  );
}
