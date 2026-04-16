import { describe, expect, it } from "vitest";

import { buildDashboardAlerts } from "./dashboard-alerts";

describe("dashboard-alerts", () => {
  it("stays quiet when surfaces are healthy", () => {
    expect(
      buildDashboardAlerts({
        gatewayTargetsCount: 2,
        gatewayDisconnectedCount: 0,
        gatewayUnavailableCount: 0,
        gatewayHealthErrorCount: 0,
        pendingApprovalsTotal: 0,
        startupHealth: {
          bounded_note: "Fresh startup report available.",
          bounded_status: "safe_to_continue",
          freshness_summary: "Latest postflight is fresh.",
          history: [],
          latest: {
            attempts: 1,
            checks: [],
            freshness_status: "fresh",
            missing_services: [],
            ready_services: ["frontend", "backend"],
            source_path: "C:/tmp/startup.json",
            status: "ok",
            timestamp: "2026-04-16T08:00:00Z",
            waited_seconds: 10,
          },
          latest_change_summary: null,
          logs_root: "C:/tmp",
          operator_guidance: "Safe to continue",
          source_authority_note: "Source artifacts win.",
        },
        roadmapLensCounts: {
          blocked: 0,
          unverified: 0,
          needs_next_owner: 0,
        },
        protocolCoverageStatus: "covered",
        memoryReviewBlockedCount: 0,
        memoryReviewHighFindingCount: 0,
      }),
    ).toEqual([]);
  });

  it("surfaces the highest-signal operator alerts", () => {
    const alerts = buildDashboardAlerts({
      gatewayTargetsCount: 3,
      gatewayDisconnectedCount: 0,
      gatewayUnavailableCount: 1,
      gatewayHealthErrorCount: 1,
      pendingApprovalsTotal: 2,
      startupHealth: {
        bounded_note: "Reopen source artifacts first.",
        bounded_status: "reopen_source_artifacts",
        freshness_summary: "Latest report is stale.",
        history: [],
        latest: {
          attempts: 2,
          checks: [],
          freshness_status: "stale",
          missing_services: ["gateway"],
          ready_services: ["frontend"],
          source_path: "C:/tmp/startup.json",
          status: "degraded",
          timestamp: "2026-04-16T06:00:00Z",
          waited_seconds: 45,
        },
        latest_change_summary: "Gateway stopped responding after the last known-good run.",
        logs_root: "C:/tmp",
        operator_guidance: "Reopen source artifacts first",
        source_authority_note: "Source artifacts win.",
      },
      roadmapLensCounts: {
        blocked: 1,
        unverified: 2,
        needs_next_owner: 3,
      },
      protocolCoverageStatus: "stale_log",
      memoryReviewBlockedCount: 1,
      memoryReviewHighFindingCount: 0,
    });

    expect(alerts.map((alert) => alert.id)).toEqual([
      "gateway-unavailable",
      "startup-health-review",
      "roadmap-blocked",
      "protocol-coverage",
      "pending-approvals",
      "roadmap-unverified",
      "roadmap-next-owner",
      "memory-review",
    ]);
    expect(alerts[0]?.tone).toBe("danger");
    expect(alerts[1]?.title).toContain("Reopen source artifacts first");
    expect(alerts[4]).toMatchObject({
      href: "/approvals",
      source: "Approvals",
    });
  });

  it("describes distinct memory-review pressures without vague issue counts", () => {
    const alerts = buildDashboardAlerts({
      gatewayTargetsCount: 0,
      gatewayDisconnectedCount: 0,
      gatewayUnavailableCount: 0,
      gatewayHealthErrorCount: 0,
      pendingApprovalsTotal: 0,
      startupHealth: null,
      roadmapLensCounts: null,
      protocolCoverageStatus: null,
      memoryReviewBlockedCount: 2,
      memoryReviewHighFindingCount: 1,
    });

    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      id: "memory-review",
      tone: "danger",
      title: "1 high-severity hunger finding and 2 blocked review candidates need attention",
    });
  });
});
