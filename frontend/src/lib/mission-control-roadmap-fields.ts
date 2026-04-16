import type { TaskCustomFieldDefinitionRead } from "@/api/generated/model";

export type RoadmapFieldPreset = {
  field_key: string;
  label: string;
  field_type:
    | "text"
    | "text_long"
    | "integer"
    | "decimal"
    | "boolean"
    | "date"
    | "date_time"
    | "url"
    | "json";
  ui_visibility: "always" | "if_set" | "hidden";
  description?: string;
};

export type RoadmapFieldGroup = {
  id: "execution" | "checkpoint_recovery" | "roadmap";
  title: string;
  description: string;
  fieldKeys: string[];
};

export type RoadmapLensId =
  | "all"
  | "active"
  | "blocked"
  | "candidate"
  | "unverified"
  | "needs_next_owner";

export type RoadmapLensOption = {
  id: RoadmapLensId;
  label: string;
  description: string;
};

export type RoadmapArtifact = {
  label: string;
  path: string;
};

export type TaskRoadmapSummary = {
  execution: {
    owner: string | null;
    scope: string | null;
    expectedArtifact: string | null;
    verificationStatus: string | null;
    verifiedWhat: string | null;
    nextOwner: string | null;
    rollbackNote: string | null;
  };
  checkpoint: {
    checkpointFile: string | null;
    resumePoint: string | null;
    desktopSummaryPath: string | null;
  };
  recovery: {
    status: string | null;
    trustScore: number | null;
    scorerType: string | null;
    inaccuracyWarning: string | null;
    safeReuseScope: string | null;
    authoritativeArtifacts: RoadmapArtifact[];
  };
  roadmap: {
    queueStatus: string | null;
    leverageScore: number | null;
    costScore: number | null;
    priorityRationale: string | null;
    blockerReason: string | null;
  };
  hasExecution: boolean;
  hasCheckpoint: boolean;
  hasRecovery: boolean;
  hasRoadmap: boolean;
  hasAny: boolean;
};

export const MISSION_CONTROL_ROADMAP_FIELD_PRESETS: RoadmapFieldPreset[] = [
  {
    field_key: "execution_owner",
    label: "Execution owner",
    field_type: "text",
    ui_visibility: "if_set",
    description: "Primary owner of the current execution slice.",
  },
  {
    field_key: "execution_scope",
    label: "Execution scope",
    field_type: "text_long",
    ui_visibility: "if_set",
    description: "Bounded scope for the current block.",
  },
  {
    field_key: "expected_artifact",
    label: "Expected artifact",
    field_type: "text",
    ui_visibility: "if_set",
    description: "The concrete artifact expected from this task or workstream.",
  },
  {
    field_key: "verification_status",
    label: "Verification status",
    field_type: "text",
    ui_visibility: "if_set",
    description: "For example: Self-checked, Independently verified, Partially verified, Unverified.",
  },
  {
    field_key: "verified_what",
    label: "What was verified",
    field_type: "text_long",
    ui_visibility: "if_set",
    description: "What was actually checked or validated.",
  },
  {
    field_key: "next_owner",
    label: "Next owner",
    field_type: "text",
    ui_visibility: "if_set",
    description: "Who should take the next step after this block.",
  },
  {
    field_key: "rollback_note",
    label: "Rollback or narrowing note",
    field_type: "text_long",
    ui_visibility: "if_set",
    description: "Rollback path, narrowing note, or safe fallback.",
  },
  {
    field_key: "checkpoint_file",
    label: "Checkpoint file",
    field_type: "text",
    ui_visibility: "if_set",
    description: "Primary checkpoint or handoff file path.",
  },
  {
    field_key: "resume_point",
    label: "Resume point",
    field_type: "text_long",
    ui_visibility: "if_set",
    description: "Exact resume point for the next operator or session.",
  },
  {
    field_key: "desktop_summary_path",
    label: "Desktop summary path",
    field_type: "text",
    ui_visibility: "if_set",
    description: "Path to the desktop-visible summary or report.",
  },
  {
    field_key: "recovery_status",
    label: "Recovery status",
    field_type: "text",
    ui_visibility: "if_set",
    description: "Bounded recovery posture for this workstream.",
  },
  {
    field_key: "recovery_trust_score",
    label: "Recovery trust score",
    field_type: "integer",
    ui_visibility: "if_set",
    description: "Optional trust score, for example 7 out of 9.",
  },
  {
    field_key: "recovery_scorer_type",
    label: "Recovery scorer type",
    field_type: "text",
    ui_visibility: "if_set",
    description: "Who or what produced the recovery trust score.",
  },
  {
    field_key: "recovery_inaccuracy_warning",
    label: "Recovery inaccuracy warning",
    field_type: "text_long",
    ui_visibility: "if_set",
    description: "Specific warning about summary weakness or uncertainty.",
  },
  {
    field_key: "safe_reuse_scope",
    label: "Safe reuse scope",
    field_type: "text_long",
    ui_visibility: "if_set",
    description: "What can be safely reused without reopening source artifacts.",
  },
  {
    field_key: "authoritative_artifacts",
    label: "Authoritative artifacts",
    field_type: "json",
    ui_visibility: "if_set",
    description: "JSON array of artifact paths or {label, path} objects.",
  },
  {
    field_key: "roadmap_queue_status",
    label: "Roadmap queue status",
    field_type: "text",
    ui_visibility: "if_set",
    description: "For example: Candidate, Active, Blocked, Completed.",
  },
  {
    field_key: "leverage_score",
    label: "Leverage score",
    field_type: "integer",
    ui_visibility: "if_set",
    description: "Relative leverage score for prioritization.",
  },
  {
    field_key: "cost_score",
    label: "Cost score",
    field_type: "integer",
    ui_visibility: "if_set",
    description: "Relative cost score for prioritization.",
  },
  {
    field_key: "priority_rationale",
    label: "Priority rationale",
    field_type: "text_long",
    ui_visibility: "if_set",
    description: "Why this block should happen now, next, later, or remain blocked.",
  },
  {
    field_key: "blocker_reason",
    label: "Blocker reason",
    field_type: "text_long",
    ui_visibility: "if_set",
    description: "Specific blocker or dependency reason.",
  },
];

export const MISSION_CONTROL_ROADMAP_FIELD_GROUPS: RoadmapFieldGroup[] = [
  {
    id: "execution",
    title: "Execution",
    description: "Owner, scope, verification posture, and handoff.",
    fieldKeys: [
      "execution_owner",
      "execution_scope",
      "expected_artifact",
      "verification_status",
      "verified_what",
      "next_owner",
      "rollback_note",
    ],
  },
  {
    id: "checkpoint_recovery",
    title: "Checkpoint & recovery",
    description: "Resume cues, trust scoring, and authoritative artifacts.",
    fieldKeys: [
      "checkpoint_file",
      "resume_point",
      "desktop_summary_path",
      "recovery_status",
      "recovery_trust_score",
      "recovery_scorer_type",
      "recovery_inaccuracy_warning",
      "safe_reuse_scope",
      "authoritative_artifacts",
    ],
  },
  {
    id: "roadmap",
    title: "Roadmap queue",
    description: "Queue posture, leverage, cost, and blockers for triage.",
    fieldKeys: [
      "roadmap_queue_status",
      "leverage_score",
      "cost_score",
      "priority_rationale",
      "blocker_reason",
    ],
  },
];

export const ROADMAP_VERIFICATION_STATUS_OPTIONS = [
  "Self-checked",
  "Independently verified",
  "Partially verified",
  "Unverified",
] as const;

export const ROADMAP_RECOVERY_STATUS_OPTIONS = [
  "Fresh source verified",
  "Bounded continuation only",
  "Needs source reopen",
  "Blocked",
] as const;

export const ROADMAP_QUEUE_STATUS_OPTIONS = [
  "Candidate",
  "Active",
  "Blocked",
  "Later",
  "Completed",
] as const;

export const ROADMAP_LENS_OPTIONS: RoadmapLensOption[] = [
  {
    id: "all",
    label: "All",
    description: "Show every task on this board.",
  },
  {
    id: "active",
    label: "Active",
    description: "Work that is actively being executed right now.",
  },
  {
    id: "blocked",
    label: "Blocked",
    description: "Tasks with explicit blockers or blocked queue posture.",
  },
  {
    id: "candidate",
    label: "Candidate",
    description: "Ready-to-triage candidates for the next execution slice.",
  },
  {
    id: "unverified",
    label: "Unverified",
    description: "Tasks missing strong verification posture.",
  },
  {
    id: "needs_next_owner",
    label: "Needs next owner",
    description: "Execution slices that still need a clear next owner.",
  },
];

export const MISSION_CONTROL_ROADMAP_FIELD_KEYS = new Set(
  MISSION_CONTROL_ROADMAP_FIELD_PRESETS.map((field) => field.field_key),
);

const readString = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

const readNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number.parseFloat(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const toArtifactRecord = (value: unknown): Record<string, unknown> | null => {
  if (!value || Array.isArray(value) || typeof value !== "object") return null;
  return value as Record<string, unknown>;
};

const parseArtifactEntry = (value: unknown): RoadmapArtifact | null => {
  if (typeof value === "string") {
    const path = value.trim();
    return path ? { label: path, path } : null;
  }
  const record = toArtifactRecord(value);
  if (!record) return null;
  const path =
    readString(record.path) ??
    readString(record.file) ??
    readString(record.url) ??
    readString(record.href);
  if (!path) return null;
  const label =
    readString(record.label) ??
    readString(record.name) ??
    readString(record.title) ??
    path;
  return { label, path };
};

export const parseAuthoritativeArtifacts = (value: unknown): RoadmapArtifact[] => {
  const arrayValue = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? (() => {
          try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : null;
          } catch {
            return null;
          }
        })()
      : null;

  if (!arrayValue) return [];

  const artifacts: RoadmapArtifact[] = [];
  for (const entry of arrayValue) {
    const artifact = parseArtifactEntry(entry);
    if (artifact) {
      artifacts.push(artifact);
    }
  }
  return artifacts;
};

export const parseTaskRoadmapSummary = (
  values: Record<string, unknown> | null | undefined,
): TaskRoadmapSummary => {
  const source = values ?? {};

  const execution = {
    owner: readString(source.execution_owner),
    scope: readString(source.execution_scope),
    expectedArtifact: readString(source.expected_artifact),
    verificationStatus: readString(source.verification_status),
    verifiedWhat: readString(source.verified_what),
    nextOwner: readString(source.next_owner),
    rollbackNote: readString(source.rollback_note),
  };

  const checkpoint = {
    checkpointFile: readString(source.checkpoint_file),
    resumePoint: readString(source.resume_point),
    desktopSummaryPath: readString(source.desktop_summary_path),
  };

  const recovery = {
    status: readString(source.recovery_status),
    trustScore: readNumber(source.recovery_trust_score),
    scorerType: readString(source.recovery_scorer_type),
    inaccuracyWarning: readString(source.recovery_inaccuracy_warning),
    safeReuseScope: readString(source.safe_reuse_scope),
    authoritativeArtifacts: parseAuthoritativeArtifacts(
      source.authoritative_artifacts,
    ),
  };

  const roadmap = {
    queueStatus: readString(source.roadmap_queue_status),
    leverageScore: readNumber(source.leverage_score),
    costScore: readNumber(source.cost_score),
    priorityRationale: readString(source.priority_rationale),
    blockerReason: readString(source.blocker_reason),
  };

  const hasExecution = Object.values(execution).some(Boolean);
  const hasCheckpoint = Object.values(checkpoint).some(Boolean);
  const hasRecovery =
    Boolean(recovery.status) ||
    recovery.trustScore !== null ||
    Boolean(recovery.scorerType) ||
    Boolean(recovery.inaccuracyWarning) ||
    Boolean(recovery.safeReuseScope) ||
    recovery.authoritativeArtifacts.length > 0;
  const hasRoadmap =
    Boolean(roadmap.queueStatus) ||
    roadmap.leverageScore !== null ||
    roadmap.costScore !== null ||
    Boolean(roadmap.priorityRationale) ||
    Boolean(roadmap.blockerReason);

  return {
    execution,
    checkpoint,
    recovery,
    roadmap,
    hasExecution,
    hasCheckpoint,
    hasRecovery,
    hasRoadmap,
    hasAny: hasExecution || hasCheckpoint || hasRecovery || hasRoadmap,
  };
};

export const filterNonRoadmapCustomFieldDefinitions = (
  definitions: TaskCustomFieldDefinitionRead[],
): TaskCustomFieldDefinitionRead[] =>
  definitions.filter(
    (definition) => !MISSION_CONTROL_ROADMAP_FIELD_KEYS.has(definition.field_key),
  );

export const filterRoadmapCustomFieldDefinitions = (
  definitions: TaskCustomFieldDefinitionRead[],
): TaskCustomFieldDefinitionRead[] =>
  definitions.filter((definition) =>
    MISSION_CONTROL_ROADMAP_FIELD_KEYS.has(definition.field_key),
  );

const normalizeText = (value: string | null | undefined) =>
  (value ?? "").trim().toLowerCase();

export const matchesRoadmapLens = (
  summary: TaskRoadmapSummary | null | undefined,
  lens: RoadmapLensId,
): boolean => {
  if (lens === "all") return true;
  if (!summary?.hasAny) return false;

  const queueStatus = normalizeText(summary.roadmap.queueStatus);
  const verificationStatus = normalizeText(summary.execution.verificationStatus);
  const blockerReason = normalizeText(summary.roadmap.blockerReason);

  if (lens === "active") {
    return queueStatus === "active";
  }
  if (lens === "blocked") {
    return queueStatus === "blocked" || blockerReason.length > 0;
  }
  if (lens === "candidate") {
    return queueStatus === "candidate";
  }
  if (lens === "unverified") {
    if (!summary.hasExecution) return false;
    return (
      !verificationStatus ||
      verificationStatus.includes("unverified") ||
      verificationStatus.includes("partially")
    );
  }
  if (lens === "needs_next_owner") {
    return summary.hasExecution && !normalizeText(summary.execution.nextOwner);
  }
  return true;
};

export const getRoadmapLensCounts = (
  summaries: Array<TaskRoadmapSummary | null | undefined>,
) =>
  ROADMAP_LENS_OPTIONS.reduce(
    (acc, lens) => {
      acc[lens.id] = summaries.filter((summary) => matchesRoadmapLens(summary, lens.id))
        .length;
      return acc;
    },
    {
      all: 0,
      active: 0,
      blocked: 0,
      candidate: 0,
      unverified: 0,
      needs_next_owner: 0,
    } satisfies Record<RoadmapLensId, number>,
  );

export const getRoadmapFieldPackCoverage = (
  fields: TaskCustomFieldDefinitionRead[],
  boardIds: string[],
) => {
  const normalizedBoardIds = [...new Set(boardIds)].sort();

  let creatable = 0;
  let extendable = 0;
  let alreadyCovered = 0;

  for (const preset of MISSION_CONTROL_ROADMAP_FIELD_PRESETS) {
    const existing = fields.find((field) => field.field_key === preset.field_key);
    if (!existing) {
      creatable += 1;
      continue;
    }
    const currentBoardIds = [...new Set(existing.board_ids ?? [])].sort();
    const missingBoards = normalizedBoardIds.filter(
      (boardId) => !currentBoardIds.includes(boardId),
    );
    if (missingBoards.length > 0) {
      extendable += 1;
    } else {
      alreadyCovered += 1;
    }
  }

  return {
    creatable,
    extendable,
    alreadyCovered,
    total: MISSION_CONTROL_ROADMAP_FIELD_PRESETS.length,
  };
};
