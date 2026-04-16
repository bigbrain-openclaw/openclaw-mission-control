import { describe, expect, it } from "vitest";

import type { TaskCustomFieldDefinitionRead } from "@/api/generated/model";
import {
  MISSION_CONTROL_ROADMAP_FIELD_PRESETS,
  filterRoadmapCustomFieldDefinitions,
  getRoadmapLensCounts,
  filterNonRoadmapCustomFieldDefinitions,
  getRoadmapFieldPackCoverage,
  matchesRoadmapLens,
  parseAuthoritativeArtifacts,
  parseTaskRoadmapSummary,
} from "./mission-control-roadmap-fields";

const buildField = (
  overrides: Partial<TaskCustomFieldDefinitionRead> = {},
): TaskCustomFieldDefinitionRead => ({
  id: "field-1",
  organization_id: "org-1",
  field_key: "execution_owner",
  field_type: "text",
  ui_visibility: "if_set",
  label: "Execution owner",
  required: false,
  default_value: null,
  description: null,
  validation_regex: null,
  board_ids: ["board-1"],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  ...overrides,
});

describe("mission-control-roadmap-fields", () => {
  it("parses execution, checkpoint, recovery, and roadmap metadata", () => {
    const summary = parseTaskRoadmapSummary({
      execution_owner: "BigBrain",
      execution_scope: "Tighten onboarding contract",
      expected_artifact: "Passing test suite",
      verification_status: "Independently verified",
      verified_what: "Frontend onboarding flows",
      next_owner: "Operator",
      rollback_note: "Revert the page test if UI regresses",
      checkpoint_file: "memory/checkpoints/2026-04-16.md",
      resume_point: "Re-run full frontend verification",
      desktop_summary_path: "C:/Users/hanji/Desktop/report.md",
      recovery_status: "Bounded continuation only",
      recovery_trust_score: "7",
      recovery_scorer_type: "manual",
      recovery_inaccuracy_warning: "Live summary may omit one regression",
      safe_reuse_scope: "Reuse test results only for onboarding",
      authoritative_artifacts: JSON.stringify([
        { label: "Checkpoint", path: "memory/checkpoints/2026-04-16.md" },
      ]),
      roadmap_queue_status: "Active",
      leverage_score: 9,
      cost_score: 3,
      priority_rationale: "High leverage, low ambiguity",
      blocker_reason: "",
    });

    expect(summary.hasAny).toBe(true);
    expect(summary.execution.owner).toBe("BigBrain");
    expect(summary.checkpoint.checkpointFile).toContain("memory/checkpoints");
    expect(summary.recovery.trustScore).toBe(7);
    expect(summary.recovery.authoritativeArtifacts).toEqual([
      {
        label: "Checkpoint",
        path: "memory/checkpoints/2026-04-16.md",
      },
    ]);
    expect(summary.roadmap.queueStatus).toBe("Active");
    expect(summary.roadmap.leverageScore).toBe(9);
  });

  it("parses authoritative artifacts from arrays of strings or objects", () => {
    expect(
      parseAuthoritativeArtifacts([
        "C:/tmp/report.md",
        { name: "Log", file: "logs/startup/latest.json" },
      ]),
    ).toEqual([
      { label: "C:/tmp/report.md", path: "C:/tmp/report.md" },
      { label: "Log", path: "logs/startup/latest.json" },
    ]);
  });

  it("filters roadmap fields out of the generic custom-field list", () => {
    const filtered = filterNonRoadmapCustomFieldDefinitions([
      buildField({ field_key: "execution_owner" }),
      buildField({ id: "field-2", field_key: "client_name", label: "Client name" }),
    ]);

    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.field_key).toBe("client_name");
  });

  it("filters only roadmap fields when needed for the dedicated editor", () => {
    const filtered = filterRoadmapCustomFieldDefinitions([
      buildField({ field_key: "execution_owner" }),
      buildField({ id: "field-2", field_key: "client_name", label: "Client name" }),
      buildField({ id: "field-3", field_key: "roadmap_queue_status" }),
    ]);

    expect(filtered.map((field) => field.field_key)).toEqual([
      "execution_owner",
      "roadmap_queue_status",
    ]);
  });

  it("matches roadmap lenses and computes counts for triage", () => {
    const active = parseTaskRoadmapSummary({
      execution_owner: "BigBrain",
      roadmap_queue_status: "Active",
      verification_status: "Independently verified",
      next_owner: "Operator",
    });
    const blocked = parseTaskRoadmapSummary({
      roadmap_queue_status: "Blocked",
      blocker_reason: "Waiting on gateway rollout",
    });
    const candidate = parseTaskRoadmapSummary({
      roadmap_queue_status: "Candidate",
      verification_status: "Partially verified",
      execution_owner: "BigBrain",
    });
    const needsNextOwner = parseTaskRoadmapSummary({
      execution_owner: "BigBrain",
      verification_status: "Self-checked",
    });

    expect(matchesRoadmapLens(active, "active")).toBe(true);
    expect(matchesRoadmapLens(blocked, "blocked")).toBe(true);
    expect(matchesRoadmapLens(candidate, "candidate")).toBe(true);
    expect(matchesRoadmapLens(candidate, "unverified")).toBe(true);
    expect(matchesRoadmapLens(needsNextOwner, "needs_next_owner")).toBe(true);

    expect(
      getRoadmapLensCounts([active, blocked, candidate, needsNextOwner]),
    ).toEqual({
      all: 4,
      active: 1,
      blocked: 1,
      candidate: 1,
      unverified: 1,
      needs_next_owner: 2,
    });
  });

  it("computes roadmap pack coverage for create, extend, and already-covered cases", () => {
    const coverage = getRoadmapFieldPackCoverage(
      [
        buildField({ field_key: "execution_owner", board_ids: ["board-1"] }),
        buildField({ id: "field-2", field_key: "execution_scope", board_ids: ["board-1", "board-2"] }),
      ],
      ["board-1", "board-2"],
    );

    expect(coverage.creatable).toBe(
      MISSION_CONTROL_ROADMAP_FIELD_PRESETS.length - 2,
    );
    expect(coverage.extendable).toBe(1);
    expect(coverage.alreadyCovered).toBe(1);
  });
});
