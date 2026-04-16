"use client";

export const dynamic = "force-dynamic";

import Link from "next/link";
import { useMemo, useState } from "react";

import { useAuth } from "@/auth/clerk";

import { ApiError } from "@/api/mutator";
import {
  type getRoadmapQueueApiV1OrganizationsMeCustomFieldsRoadmapQueueGetResponse200,
  useGetRoadmapQueueApiV1OrganizationsMeCustomFieldsRoadmapQueueGet,
} from "@/api/generated/custom-fields/custom-fields";
import type { RoadmapQueueEntryRead, RoadmapQueueRead } from "@/api/generated/model";
import { DashboardPageLayout } from "@/components/templates/DashboardPageLayout";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  getRoadmapLensCounts,
  matchesRoadmapLens,
  parseTaskRoadmapSummary,
  type RoadmapLensId,
  ROADMAP_LENS_OPTIONS,
} from "@/lib/mission-control-roadmap-fields";
import { formatTimestamp } from "@/lib/formatters";
import { useOrganizationMembership } from "@/lib/use-organization-membership";
import { cn } from "@/lib/utils";

const roadmapQueueTone = (value?: string | null) => {
  const normalized = value?.trim().toLowerCase() ?? "";
  if (normalized === "active") return "bg-indigo-100 text-indigo-700";
  if (normalized === "blocked") return "bg-rose-100 text-rose-700";
  if (normalized === "completed") return "bg-emerald-100 text-emerald-700";
  if (normalized === "candidate") return "bg-slate-100 text-slate-700";
  return "bg-slate-100 text-slate-600";
};

const verificationTone = (value?: string | null) => {
  const normalized = value?.trim().toLowerCase() ?? "";
  if (!normalized) return "bg-slate-100 text-slate-600";
  if (normalized.includes("independent") || normalized.includes("verified")) {
    return "bg-emerald-100 text-emerald-700";
  }
  if (normalized.includes("partial") || normalized.includes("review")) {
    return "bg-amber-100 text-amber-700";
  }
  if (normalized.includes("unverified")) {
    return "bg-rose-100 text-rose-700";
  }
  return "bg-slate-100 text-slate-600";
};

type SortKey = "leverage_desc" | "cost_asc" | "updated_desc";

type RoadmapQueueEntry = {
  board: RoadmapQueueEntryRead["board"];
  task: RoadmapQueueEntryRead["task"];
  summary: ReturnType<typeof parseTaskRoadmapSummary>;
};

export default function RoadmapQueuePage() {
  const { isSignedIn } = useAuth();
  const { isAdmin } = useOrganizationMembership(isSignedIn);
  const [roadmapLens, setRoadmapLens] = useState<RoadmapLensId>("all");
  const [boardFilter, setBoardFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("leverage_desc");

  const roadmapQueueQuery =
    useGetRoadmapQueueApiV1OrganizationsMeCustomFieldsRoadmapQueueGet<
      getRoadmapQueueApiV1OrganizationsMeCustomFieldsRoadmapQueueGetResponse200,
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

  const boards = useMemo(
    () => (roadmapQueueQuery.data?.status === 200 ? (roadmapQueueQuery.data.data.boards ?? []) : []),
    [roadmapQueueQuery.data],
  );

  const queueEntries = useMemo<RoadmapQueueEntry[]>(() => {
    const payload: RoadmapQueueRead | null =
      roadmapQueueQuery.data?.status === 200 ? roadmapQueueQuery.data.data : null;
    return (payload?.items ?? []).map((entry) => ({
      board: entry.board,
      task: entry.task,
      summary: parseTaskRoadmapSummary(entry.task.custom_field_values ?? undefined),
    }));
  }, [roadmapQueueQuery.data]);

  const lensCounts = useMemo(
    () => getRoadmapLensCounts(queueEntries.map((entry) => entry.summary)),
    [queueEntries],
  );

  const filteredEntries = useMemo(() => {
    const entries = queueEntries.filter((entry) => {
      if (boardFilter !== "all" && entry.board.id !== boardFilter) return false;
      return matchesRoadmapLens(entry.summary, roadmapLens);
    });

    const score = (value: number | null | undefined, fallback: number) =>
      typeof value === "number" ? value : fallback;

    return [...entries].sort((left, right) => {
      if (sortKey === "updated_desc") {
        return right.task.updated_at.localeCompare(left.task.updated_at);
      }
      if (sortKey === "cost_asc") {
        return (
          score(left.summary.roadmap.costScore, Number.MAX_SAFE_INTEGER) -
            score(right.summary.roadmap.costScore, Number.MAX_SAFE_INTEGER) ||
          score(right.summary.roadmap.leverageScore, -1) -
            score(left.summary.roadmap.leverageScore, -1) ||
          right.task.updated_at.localeCompare(left.task.updated_at)
        );
      }
      return (
        score(right.summary.roadmap.leverageScore, -1) -
          score(left.summary.roadmap.leverageScore, -1) ||
        score(left.summary.roadmap.costScore, Number.MAX_SAFE_INTEGER) -
          score(right.summary.roadmap.costScore, Number.MAX_SAFE_INTEGER) ||
        right.task.updated_at.localeCompare(left.task.updated_at)
      );
    });
  }, [boardFilter, queueEntries, roadmapLens, sortKey]);

  const isQueueRefreshing = roadmapQueueQuery.isLoading || roadmapQueueQuery.isFetching;
  const hasNoRoadmapItems =
    queueEntries.length === 0 && !isQueueRefreshing && !roadmapQueueQuery.error;

  return (
    <DashboardPageLayout
      signedOut={{
        message: "Sign in to view the roadmap queue.",
        forceRedirectUrl: "/roadmap-queue",
        signUpForceRedirectUrl: "/roadmap-queue",
      }}
      title="Roadmap queue"
      description="Cross-board triage view for execution, recovery, and roadmap metadata already carried by task custom fields."
      stickyHeader
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => void roadmapQueueQuery.refetch()}
            disabled={roadmapQueueQuery.isFetching}
          >
            {roadmapQueueQuery.isFetching ? "Refreshing…" : "Refresh"}
          </Button>
          <Link
            href="/custom-fields"
            className={buttonVariants({ size: "md", variant: "outline" })}
          >
            Seed roadmap fields
          </Link>
          <Link
            href="/boards"
            className={buttonVariants({ size: "md", variant: "primary" })}
          >
            Open boards
          </Link>
        </div>
      }
      isAdmin={isAdmin}
      adminOnlyMessage="Only organization owners and admins can view the roadmap queue."
    >
      <div className="space-y-6">
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Tasks with roadmap metadata
            </p>
            <p className="mt-2 text-3xl font-semibold text-slate-900">{queueEntries.length}</p>
            <p className="mt-1 text-sm text-slate-500">Across {boards.length} board{boards.length === 1 ? "" : "s"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active</p>
            <p className="mt-2 text-3xl font-semibold text-slate-900">{lensCounts.active}</p>
            <p className="mt-1 text-sm text-slate-500">Current execution slices already in motion.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Candidate</p>
            <p className="mt-2 text-3xl font-semibold text-slate-900">{lensCounts.candidate}</p>
            <p className="mt-1 text-sm text-slate-500">Ready-to-triage candidates for the next block.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Blocked</p>
            <p className="mt-2 text-3xl font-semibold text-slate-900">{lensCounts.blocked}</p>
            <p className="mt-1 text-sm text-slate-500">Items still waiting on a blocker to clear.</p>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Triage lens
              </span>
              {ROADMAP_LENS_OPTIONS.map((lens) => (
                <button
                  key={lens.id}
                  type="button"
                  onClick={() => setRoadmapLens(lens.id)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                    roadmapLens === lens.id
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900",
                  )}
                  title={lens.description}
                  aria-pressed={roadmapLens === lens.id}
                >
                  {lens.label} · {lensCounts[lens.id]}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Board
                </span>
                <select
                  value={boardFilter}
                  onChange={(event) => setBoardFilter(event.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                >
                  <option value="all">All boards</option>
                  {boards.map((board) => (
                    <option key={board.id} value={board.id}>
                      {board.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Sort
                </span>
                <select
                  value={sortKey}
                  onChange={(event) => setSortKey(event.target.value as SortKey)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                >
                  <option value="leverage_desc">Highest leverage</option>
                  <option value="cost_asc">Lowest cost</option>
                  <option value="updated_desc">Most recent</option>
                </select>
              </label>
            </div>
          </div>
        </section>

        {roadmapQueueQuery.error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {roadmapQueueQuery.error.message}
          </div>
        ) : null}

        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Triage queue</p>
                <p className="mt-1 text-sm text-slate-500">
                  {hasNoRoadmapItems
                    ? "No roadmap-bearing tasks are visible yet."
                    : `${filteredEntries.length} item${filteredEntries.length === 1 ? "" : "s"} match the current lens.`}
                </p>
              </div>
              {isQueueRefreshing ? (
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Refreshing roadmap metadata…
                </p>
              ) : null}
            </div>
          </div>
          <div className="divide-y divide-slate-200">
            {roadmapQueueQuery.error && queueEntries.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm font-semibold text-rose-700">Could not load the roadmap queue.</p>
                <p className="mt-1 text-sm text-slate-500">
                  {roadmapQueueQuery.error.message}
                </p>
                <div className="mt-4">
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={() => void roadmapQueueQuery.refetch()}
                  >
                    Retry
                  </Button>
                </div>
              </div>
            ) : isQueueRefreshing && queueEntries.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm font-semibold text-slate-900">Loading roadmap queue…</p>
                <p className="mt-1 text-sm text-slate-500">
                  Pulling board-level roadmap metadata across the organization.
                </p>
              </div>
            ) : hasNoRoadmapItems ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm font-semibold text-slate-900">No roadmap metadata found yet.</p>
                <p className="mt-1 text-sm text-slate-500">
                  Seed the roadmap field pack on boards, then fill in execution, recovery, or prioritization metadata to surface work here.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <Link
                    href="/custom-fields"
                    className={buttonVariants({ size: "md", variant: "outline" })}
                  >
                    Open custom fields
                  </Link>
                  <Link
                    href="/boards"
                    className={buttonVariants({ size: "md", variant: "primary" })}
                  >
                    Review boards
                  </Link>
                </div>
              </div>
            ) : filteredEntries.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm font-semibold text-slate-900">No roadmap items match this filter yet.</p>
                <p className="mt-1 text-sm text-slate-500">
                  Try a different board or lens, or clear filters to return to the full organization queue.
                </p>
              </div>
            ) : (
              filteredEntries.map((entry) => (
                <article key={entry.task.id} className="px-5 py-4">
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <Link href={`/boards/${entry.board.id}`} className="text-slate-700 hover:text-slate-900">
                          {entry.board.name}
                        </Link>
                        <span>•</span>
                        <span>Updated {formatTimestamp(entry.task.updated_at)}</span>
                      </div>
                      <div>
                        <Link
                          href={`/boards/${entry.board.id}`}
                          className="text-base font-semibold text-slate-900 hover:text-blue-700"
                        >
                          {entry.task.title}
                        </Link>
                        {entry.task.description ? (
                          <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                            {entry.task.description}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {entry.summary.roadmap.queueStatus ? (
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide",
                              roadmapQueueTone(entry.summary.roadmap.queueStatus),
                            )}
                          >
                            {entry.summary.roadmap.queueStatus}
                          </span>
                        ) : null}
                        {entry.summary.execution.verificationStatus ? (
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide",
                              verificationTone(entry.summary.execution.verificationStatus),
                            )}
                          >
                            {entry.summary.execution.verificationStatus}
                          </span>
                        ) : null}
                        {entry.summary.execution.nextOwner ? (
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                            Next: {entry.summary.execution.nextOwner}
                          </span>
                        ) : null}
                        {entry.summary.execution.owner ? (
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                            Owner: {entry.summary.execution.owner}
                          </span>
                        ) : null}
                        {entry.summary.roadmap.leverageScore !== null ? (
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                            Leverage {entry.summary.roadmap.leverageScore}
                          </span>
                        ) : null}
                        {entry.summary.roadmap.costScore !== null ? (
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                            Cost {entry.summary.roadmap.costScore}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="w-full xl:w-[360px]">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                        {entry.summary.roadmap.blockerReason ? (
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                              Blocker reason
                            </p>
                            <p className="mt-1">{entry.summary.roadmap.blockerReason}</p>
                          </div>
                        ) : entry.summary.roadmap.priorityRationale ? (
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                              Priority rationale
                            </p>
                            <p className="mt-1">{entry.summary.roadmap.priorityRationale}</p>
                          </div>
                        ) : entry.summary.execution.scope ? (
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                              Execution scope
                            </p>
                            <p className="mt-1">{entry.summary.execution.scope}</p>
                          </div>
                        ) : (
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                              Metadata note
                            </p>
                            <p className="mt-1">This task is visible here because it already carries execution, recovery, or roadmap metadata.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </DashboardPageLayout>
  );
}
