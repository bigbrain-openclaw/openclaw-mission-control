import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import ProtocolHealthPage from "./page";

const mockState = vi.hoisted(() => ({
  queryResult: {
    data: {
      data: {
        date: "2026-04-16",
        protocol_log_path: "memory/protocol-events/2026-04-16.md",
        protocol_log_exists: true,
        latest_protocol_log_at: "2026-04-16T08:10:00Z",
        protocol_event_count: 2,
        latest_protocol_events: [
          "- agent=main layer=A action=apply target=x evidence=y verify=z rollback=r status=applied",
        ],
        latest_governed_artifact_path: "scripts/lint_memory_homeostasis.py",
        latest_governed_artifact_at: "2026-04-16T08:30:00Z",
        watched_paths: ["scripts/lint_memory_homeostasis.py"],
        coverage_status: "stale_log",
        operator_guidance: "Refresh the protocol event after verifying the governed change bundle",
        bounded_note: "Protocol coverage is a bounded governance aid.",
        source_authority_note: "Raw watched artifacts and the protocol log win on disagreement.",
        findings: [
          {
            dimension: "M4",
            severity: "high",
            summary: "watched governed artifacts changed after the latest same-day protocol event update",
            evidence: "latest watched artifact is newer than today's protocol log",
            source: "scripts/lint_memory_homeostasis.py",
            suggested_fix: "append or refresh the protocol event after the governed block is verified",
          },
        ],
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
  useGetProtocolHealthApiV1ProtocolHealthGet: () => mockState.queryResult,
}));

describe("/protocol-health", () => {
  it("shows protocol coverage status and findings", () => {
    render(<ProtocolHealthPage />);

    expect(screen.getByText("Protocol coverage")).toBeInTheDocument();
    expect(screen.getAllByText(/stale log/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/refresh the protocol event after verifying the governed change bundle/i)).toBeInTheDocument();
    expect(screen.getByText(/protocol events today/i)).toBeInTheDocument();
    expect(screen.getByText(/same-run coverage/i)).toBeInTheDocument();
    expect(screen.getByText(/watched governed artifacts changed after the latest same-day protocol event update/i)).toBeInTheDocument();
  });
});
