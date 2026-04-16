import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import StartupHealthPage from "./page";

const mockState = vi.hoisted(() => ({
  hookResult: {
    data: {
      status: 200,
      data: {
        logs_root: "/tmp/startup-logs",
        latest: {
          source_path: "/tmp/startup-logs/postflight-1.json",
          timestamp: "2026-04-15T16:55:00Z",
          status: "ok",
          waited_seconds: 12,
          attempts: 1,
          ready_services: ["frontend", "backend"],
          missing_services: ["worker"],
          checks: [
            { name: "frontend", port: 3001, ok: true },
            { name: "worker", port: 8000, ok: false },
          ],
          change_summary: "Recovered since previous run",
          age_seconds: 1800,
          freshness_status: "stale",
        },
        history: [
          {
            source_path: "/tmp/startup-logs/postflight-1.json",
            timestamp: "2026-04-15T16:55:00Z",
            status: "ok",
            waited_seconds: 12,
            attempts: 1,
            ready_services: ["frontend", "backend"],
            missing_services: ["worker"],
            checks: [],
            change_summary: "Recovered since previous run",
            age_seconds: 1800,
            freshness_status: "stale",
          },
        ],
        latest_change_summary: "Recovered since previous run",
        freshness_summary: "Stale operator aid, 30m old",
        bounded_status: "stale_operator_aid",
        operator_guidance: "Reopen source artifacts first",
        bounded_note: "Review source startup artifacts before making risky decisions.",
        source_authority_note: "Source startup artifacts win on disagreement.",
      },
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

vi.mock("@/api/generated/health/health", () => ({
  useGetStartupHealthApiV1StartupHealthGet: () => mockState.hookResult,
}));

describe("/startup-health", () => {
  it("shows bounded status and freshness cues from the generated startup-health contract", () => {
    render(<StartupHealthPage />);

    expect(screen.getByText("Startup health")).toBeInTheDocument();
    expect(screen.getByText(/stale operator aid, 30m old/i)).toBeInTheDocument();
    expect(screen.getByText(/reopen source artifacts first/i)).toBeInTheDocument();
    expect(screen.getByText(/bounded status/i)).toBeInTheDocument();
    expect(screen.getAllByText(/stale operator aid/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/source startup artifacts win on disagreement/i)).toBeInTheDocument();
    expect(screen.getAllByText("frontend").length).toBeGreaterThan(0);
    expect(screen.getAllByText("worker").length).toBeGreaterThan(0);
  });
});
