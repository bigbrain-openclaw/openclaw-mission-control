import {
  Activity,
  MessageSquare,
  Pause,
  Play,
  Plus,
  Settings,
  ShieldCheck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  ROADMAP_LENS_OPTIONS,
  type RoadmapLensId,
} from "@/lib/mission-control-roadmap-fields";
import { cn } from "@/lib/utils";

export function BoardHeaderControls({
  viewMode,
  onViewModeChange,
  showRoadmapLens,
  roadmapLens,
  roadmapLensCounts,
  onRoadmapLensChange,
  onNewTask,
  onOpenApprovals,
  pendingApprovalsCount,
  isOrgAdmin,
  isSignedIn,
  boardId,
  isAgentsControlSending,
  canWrite,
  isAgentsPaused,
  onToggleAgentsControl,
  onOpenBoardChat,
  onOpenLiveFeed,
  onOpenBoardSettings,
}: {
  viewMode: "board" | "list";
  onViewModeChange: (value: "board" | "list") => void;
  showRoadmapLens: boolean;
  roadmapLens: RoadmapLensId;
  roadmapLensCounts: Record<RoadmapLensId, number>;
  onRoadmapLensChange: (value: RoadmapLensId) => void;
  onNewTask: () => void;
  onOpenApprovals: () => void;
  pendingApprovalsCount: number;
  isOrgAdmin: boolean;
  isSignedIn: boolean;
  boardId: string;
  isAgentsControlSending: boolean;
  canWrite: boolean;
  isAgentsPaused: boolean;
  onToggleAgentsControl: () => void;
  onOpenBoardChat: () => void;
  onOpenLiveFeed: () => void;
  onOpenBoardSettings: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
        <button
          className={cn(
            "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
            viewMode === "board"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:bg-slate-200 hover:text-slate-900",
          )}
          onClick={() => onViewModeChange("board")}
        >
          Board
        </button>
        <button
          className={cn(
            "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
            viewMode === "list"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:bg-slate-200 hover:text-slate-900",
          )}
          onClick={() => onViewModeChange("list")}
        >
          List
        </button>
      </div>
      {showRoadmapLens ? (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1">
          <span className="px-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            Triage lens
          </span>
          {ROADMAP_LENS_OPTIONS.map((lens) => (
            <button
              key={lens.id}
              type="button"
              onClick={() => onRoadmapLensChange(lens.id)}
              className={cn(
                "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                roadmapLens === lens.id
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
              title={lens.description}
              aria-pressed={roadmapLens === lens.id}
            >
              {lens.label} · {roadmapLensCounts[lens.id]}
            </button>
          ))}
        </div>
      ) : null}
      <Button
        onClick={onNewTask}
        className="h-9 w-9 p-0"
        aria-label="New task"
        title={canWrite ? "New task" : "Read-only access"}
        disabled={!canWrite}
      >
        <Plus className="h-4 w-4" />
      </Button>
      <Button
        variant="outline"
        onClick={onOpenApprovals}
        className="relative h-9 w-9 p-0"
        aria-label="Approvals"
        title="Approvals"
      >
        <ShieldCheck className="h-4 w-4" />
        {pendingApprovalsCount > 0 ? (
          <span className="absolute -right-1 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">
            {pendingApprovalsCount}
          </span>
        ) : null}
      </Button>
      {isOrgAdmin ? (
        <Button
          variant="outline"
          onClick={onToggleAgentsControl}
          disabled={!isSignedIn || !boardId || isAgentsControlSending || !canWrite}
          className={cn(
            "h-9 w-9 p-0",
            isAgentsPaused
              ? "border-amber-200 bg-amber-50/60 text-amber-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
              : "",
          )}
          aria-label={isAgentsPaused ? "Resume agents" : "Pause agents"}
          title={canWrite ? (isAgentsPaused ? "Resume agents" : "Pause agents") : "Read-only access"}
        >
          {isAgentsPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
        </Button>
      ) : null}
      <Button
        variant="outline"
        onClick={onOpenBoardChat}
        className="h-9 w-9 p-0"
        aria-label="Board chat"
        title="Board chat"
      >
        <MessageSquare className="h-4 w-4" />
      </Button>
      <Button
        variant="outline"
        onClick={onOpenLiveFeed}
        className="h-9 w-9 p-0"
        aria-label="Live feed"
        title="Live feed"
      >
        <Activity className="h-4 w-4" />
      </Button>
      {isOrgAdmin ? (
        <button
          type="button"
          onClick={onOpenBoardSettings}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
          aria-label="Board settings"
          title="Board settings"
        >
          <Settings className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}
