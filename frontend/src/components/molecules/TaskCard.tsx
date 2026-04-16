import { CalendarClock, UserCircle } from "lucide-react";

import { cn } from "@/lib/utils";
import type { TaskRoadmapSummary } from "@/lib/mission-control-roadmap-fields";

type TaskStatus = "inbox" | "in_progress" | "review" | "done";

interface TaskCardProps {
  title: string;
  status?: TaskStatus;
  priority?: string;
  assignee?: string;
  due?: string;
  isOverdue?: boolean;
  approvalsPendingCount?: number;
  tags?: Array<{ id: string; name: string; color: string }>;
  isBlocked?: boolean;
  blockedByCount?: number;
  onClick?: () => void;
  draggable?: boolean;
  isDragging?: boolean;
  roadmapSummary?: TaskRoadmapSummary | null;
  onDragStart?: (event: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd?: (event: React.DragEvent<HTMLDivElement>) => void;
}

export function TaskCard({
  title,
  status,
  priority,
  assignee,
  due,
  isOverdue = false,
  approvalsPendingCount = 0,
  tags = [],
  isBlocked = false,
  blockedByCount = 0,
  roadmapSummary,
  onClick,
  draggable = false,
  isDragging = false,
  onDragStart,
  onDragEnd,
}: TaskCardProps) {
  const hasPendingApproval = approvalsPendingCount > 0;
  const needsLeadReview =
    status === "review" && !isBlocked && !hasPendingApproval;
  const leftBarClassName = isBlocked
    ? "bg-rose-400"
    : hasPendingApproval
      ? "bg-amber-400"
      : needsLeadReview
        ? "bg-indigo-400"
        : null;
  const priorityBadge = (value?: string) => {
    if (!value) return null;
    const normalized = value.toLowerCase();
    if (normalized === "high") {
      return "bg-rose-100 text-rose-700";
    }
    if (normalized === "medium") {
      return "bg-amber-100 text-amber-700";
    }
    if (normalized === "low") {
      return "bg-emerald-100 text-emerald-700";
    }
    return "bg-slate-100 text-slate-600";
  };

  const priorityLabel = priority ? priority.toUpperCase() : "MEDIUM";
  const visibleTags = tags.slice(0, 3);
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
  const roadmapTone = (value?: string | null) => {
    const normalized = value?.trim().toLowerCase() ?? "";
    if (normalized === "active") return "bg-indigo-100 text-indigo-700";
    if (normalized === "blocked") return "bg-rose-100 text-rose-700";
    if (normalized === "completed") return "bg-emerald-100 text-emerald-700";
    if (normalized === "candidate") return "bg-slate-100 text-slate-700";
    return "bg-slate-100 text-slate-600";
  };
  const recoveryTone = (value?: string | null) => {
    const normalized = value?.trim().toLowerCase() ?? "";
    if (!normalized) return "bg-slate-100 text-slate-600";
    if (normalized.includes("safe")) return "bg-emerald-100 text-emerald-700";
    if (normalized.includes("review") || normalized.includes("bounded")) {
      return "bg-amber-100 text-amber-700";
    }
    if (normalized.includes("reopen") || normalized.includes("blocked")) {
      return "bg-rose-100 text-rose-700";
    }
    return "bg-slate-100 text-slate-600";
  };

  return (
    <div
      className={cn(
        "group relative cursor-pointer rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md",
        isDragging && "opacity-60 shadow-none",
        hasPendingApproval && "border-amber-200 bg-amber-50/40",
        isBlocked && "border-rose-200 bg-rose-50/50",
        needsLeadReview && "border-indigo-200 bg-indigo-50/30",
      )}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick?.();
        }
      }}
    >
      {leftBarClassName ? (
        <span
          className={cn(
            "absolute left-0 top-0 h-full w-1 rounded-l-lg",
            leftBarClassName,
          )}
        />
      ) : null}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-medium text-slate-900 line-clamp-2 break-words">
            {title}
          </p>
          {isBlocked ? (
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-rose-700">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
              Blocked{blockedByCount > 0 ? ` · ${blockedByCount}` : ""}
            </div>
          ) : null}
          {hasPendingApproval ? (
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Approval needed · {approvalsPendingCount}
            </div>
          ) : null}
          {needsLeadReview ? (
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-indigo-700">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
              Waiting for lead review
            </div>
          ) : null}
          {visibleTags.length ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {visibleTags.map((tag) => (
                <span
                  key={tag.id}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: `#${tag.color}` }}
                  />
                  {tag.name}
                </span>
              ))}
              {tags.length > visibleTags.length ? (
                <span className="text-[10px] font-semibold text-slate-500">
                  +{tags.length - visibleTags.length}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="flex flex-shrink-0 flex-col items-end gap-2">
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide",
              priorityBadge(priority) ?? "bg-slate-100 text-slate-600",
            )}
          >
            {priorityLabel}
          </span>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <UserCircle className="h-4 w-4 text-slate-400" />
          <span>{assignee ?? "Unassigned"}</span>
        </div>
        {due ? (
          <div
            className={cn(
              "flex items-center gap-2",
              isOverdue && "font-semibold text-rose-600",
            )}
          >
            <CalendarClock
              className={cn(
                "h-4 w-4",
                isOverdue ? "text-rose-500" : "text-slate-400",
              )}
            />
            <span>{due}</span>
          </div>
        ) : null}
      </div>
      {roadmapSummary?.hasAny ? (
        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
          {roadmapSummary.hasExecution ? (
            <div className="space-y-1.5">
              <p className="font-semibold uppercase tracking-wide text-slate-500">
                Execution
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {roadmapSummary.execution.verificationStatus ? (
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide",
                      verificationTone(
                        roadmapSummary.execution.verificationStatus,
                      ),
                    )}
                  >
                    {roadmapSummary.execution.verificationStatus}
                  </span>
                ) : null}
                {roadmapSummary.execution.owner ? (
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-700">
                    Owner: {roadmapSummary.execution.owner}
                  </span>
                ) : null}
                {roadmapSummary.execution.nextOwner ? (
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-700">
                    Next: {roadmapSummary.execution.nextOwner}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}
          {(roadmapSummary.hasCheckpoint || roadmapSummary.hasRecovery) ? (
            <div className="space-y-1.5">
              <p className="font-semibold uppercase tracking-wide text-slate-500">
                Checkpoint & recovery
              </p>
              <div className="space-y-1 text-[11px] text-slate-600">
                {roadmapSummary.checkpoint.checkpointFile ? (
                  <p>
                    <span className="font-semibold text-slate-700">Checkpoint:</span>{" "}
                    {roadmapSummary.checkpoint.checkpointFile}
                  </p>
                ) : null}
                {roadmapSummary.checkpoint.resumePoint ? (
                  <p>
                    <span className="font-semibold text-slate-700">Resume:</span>{" "}
                    {roadmapSummary.checkpoint.resumePoint}
                  </p>
                ) : null}
                {roadmapSummary.recovery.status ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide",
                        recoveryTone(roadmapSummary.recovery.status),
                      )}
                    >
                      {roadmapSummary.recovery.status}
                    </span>
                    {roadmapSummary.recovery.trustScore !== null ? (
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Trust {roadmapSummary.recovery.trustScore}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
          {roadmapSummary.hasRoadmap ? (
            <div className="space-y-1.5">
              <p className="font-semibold uppercase tracking-wide text-slate-500">
                Roadmap queue
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {roadmapSummary.roadmap.queueStatus ? (
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide",
                      roadmapTone(roadmapSummary.roadmap.queueStatus),
                    )}
                  >
                    {roadmapSummary.roadmap.queueStatus}
                  </span>
                ) : null}
                {roadmapSummary.roadmap.leverageScore !== null ? (
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-700">
                    Leverage {roadmapSummary.roadmap.leverageScore}
                  </span>
                ) : null}
                {roadmapSummary.roadmap.costScore !== null ? (
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-700">
                    Cost {roadmapSummary.roadmap.costScore}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
