import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import MemoryReviewPage from "./page";

const mockState = vi.hoisted(() => ({
  queryResult: {
    data: {
      data: {
        date: "2026-04-16",
        review_queue_path: "research/optimization/implementation-v1/06-durable-consolidation/review-queue.md",
        latest_packet: {
          title: "2026-04-16 Memory Distillation Operator Packet",
          path: "research/optimization/implementation-v1/10-memory-autonomy-wave/2026-04-16-memory-distillation-operator-packet.md",
          generated_at: "2026-04-16T08:00:00Z",
          evidence_state: "integrated",
          source_paths: ["memory/2026-04-16.md"],
          verification_status: "self-checked operator output",
          durable_candidates: ["Candidate: checkpoint-a.json is completed and may contain reusable lessons worth review."],
          unresolved_uncertainty: ["Promotion still needs independent review."],
          suggested_destinations: ["Destination: project implementation docs"],
          recommended_destination: ["review queue or implementation docs first"],
          prune_candidates: ["None auto-generated."],
          reviewer_needed: ["Main agent morning review."],
          rollback_or_narrowing_note: ["Keep this packet reviewable until reuse."],
          desktop_summaries: ["summary.md"],
        },
        review_queue_entries: [
          {
            name: "Nightly memory packet",
            draft_date: "2026-04-16",
            source: "2026-04-16 Memory Distillation Operator Packet",
            evidence_state: "integrated",
            source_paths: ["memory/2026-04-16.md"],
            verification_status: "self-checked",
            recommended_destination: "review queue or implementation docs",
            priority: "Medium",
            state: "pending",
            waiting_since: "2026-04-16",
            reviewer: "main agent",
            age_days: 0,
          },
        ],
        hunger_report: {
          summary: "system hunger detected: 0 high, 1 medium, 0 low finding(s)",
          priority_score: 2,
          suggested_next_operator: "review-queue-pass",
          silence_or_interrupt: "stay_quiet",
          findings: [
            {
              id: "H2",
              severity: "medium",
              category: "review_backlog_pressure",
              summary: "review queue entry is aging without resolution",
              evidence: "age=8 days",
              source: "review-queue.md",
              suggested_operator: "review-queue-pass",
            },
          ],
        },
        operator_guidance: "Review inbox attention needed: review-queue-pass",
        bounded_note: "Memory review is a bounded operator inbox.",
        source_authority_note: "Raw distillation packets and review-queue entries win on disagreement.",
      },
      status: 200,
      headers: new Headers(),
    },
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  },
}));

vi.mock("@/auth/clerk", () => ({
  useAuth: () => ({ isSignedIn: true }),
}));

vi.mock("@/lib/use-organization-membership", () => ({
  useOrganizationMembership: () => ({ isAdmin: true }),
}));

vi.mock("@/components/templates/DashboardPageLayout", () => ({
  DashboardPageLayout: ({ title, children }: React.PropsWithChildren<{ title: React.ReactNode }>) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

vi.mock("@/api/generated/governance/governance", () => ({
  useGetMemoryReviewApiV1MemoryReviewGet: () => mockState.queryResult,
}));

describe("/memory-review", () => {
  it("shows the latest packet, queue entries, and hunger findings", () => {
    render(<MemoryReviewPage />);

    expect(screen.getByText("Memory review inbox")).toBeInTheDocument();
    expect(screen.getAllByText(/review inbox attention needed/i)).toHaveLength(2);
    expect(screen.getByText(/durable candidates/i)).toBeInTheDocument();
    expect(screen.getByText(/nightly memory packet/i)).toBeInTheDocument();
    expect(screen.getByText(/review queue entry is aging without resolution/i)).toBeInTheDocument();
    expect(screen.getByText(/raw distillation packets and review-queue entries win on disagreement/i)).toBeInTheDocument();
  });
});
