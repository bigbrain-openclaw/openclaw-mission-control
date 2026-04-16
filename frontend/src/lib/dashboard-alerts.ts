import type { StartupHealthResponse } from "@/api/generated/model";

export type DashboardAlertTone = "warning" | "danger";

export type DashboardAlertItem = {
  id: string;
  tone: DashboardAlertTone;
  title: string;
  description: string;
  href: string;
  source: string;
};

export type DashboardRoadmapLensCounts = {
  blocked: number;
  unverified: number;
  needs_next_owner: number;
};

type BuildDashboardAlertsInput = {
  gatewayTargetsCount: number;
  gatewayDisconnectedCount: number;
  gatewayUnavailableCount: number;
  gatewayHealthErrorCount: number;
  pendingApprovalsTotal: number;
  startupHealth: StartupHealthResponse | null;
  roadmapLensCounts: DashboardRoadmapLensCounts | null;
  protocolCoverageStatus: string | null;
  memoryReviewBlockedCount: number;
  memoryReviewHighFindingCount: number;
};

const bySeverity = (tone: DashboardAlertTone) => (tone === "danger" ? 0 : 1);

export const buildDashboardAlerts = ({
  gatewayTargetsCount,
  gatewayDisconnectedCount,
  gatewayUnavailableCount,
  gatewayHealthErrorCount,
  pendingApprovalsTotal,
  startupHealth,
  roadmapLensCounts,
  protocolCoverageStatus,
  memoryReviewBlockedCount,
  memoryReviewHighFindingCount,
}: BuildDashboardAlertsInput): DashboardAlertItem[] => {
  const alerts: DashboardAlertItem[] = [];

  if (gatewayTargetsCount > 0 && gatewayUnavailableCount > 0) {
    alerts.push({
      id: "gateway-unavailable",
      tone: "danger",
      title: `${gatewayUnavailableCount} gateway${gatewayUnavailableCount === 1 ? "" : "s"} unavailable`,
      description:
        "Session status is incomplete until the unreachable gateway checks recover.",
      href: "/dashboard",
      source: "Gateway health",
    });
  } else if (gatewayDisconnectedCount > 0 || gatewayHealthErrorCount > 0) {
    const issueCount = gatewayDisconnectedCount + gatewayHealthErrorCount;
    alerts.push({
      id: "gateway-issues",
      tone: gatewayHealthErrorCount > 0 ? "danger" : "warning",
      title: `${issueCount} gateway health issue${issueCount === 1 ? "" : "s"}`,
      description:
        gatewayHealthErrorCount > 0
          ? "At least one reachable gateway reported an error or main-session issue."
          : "At least one configured gateway is disconnected.",
      href: "/dashboard",
      source: "Gateway health",
    });
  }

  if (pendingApprovalsTotal > 0) {
    alerts.push({
      id: "pending-approvals",
      tone: "warning",
      title: `${pendingApprovalsTotal} pending approval${pendingApprovalsTotal === 1 ? "" : "s"}`,
      description: "Human review is waiting, so execution may be stalled until approvals are cleared.",
      href: "/approvals",
      source: "Approvals",
    });
  }

  if (startupHealth) {
    const latest = startupHealth.latest ?? null;
    if (!latest) {
      alerts.push({
        id: "startup-health-missing",
        tone: "warning",
        title: "No startup health report yet",
        description:
          "Run the startup postflight flow once so Mission Control can anchor operator guidance in a real report.",
        href: "/startup-health",
        source: "Startup health",
      });
    } else if (startupHealth.bounded_status !== "safe_to_continue") {
      alerts.push({
        id: "startup-health-review",
        tone:
          startupHealth.bounded_status === "reopen_source_artifacts" ? "danger" : "warning",
        title: startupHealth.operator_guidance || "Review startup health",
        description:
          startupHealth.latest_change_summary ||
          startupHealth.freshness_summary ||
          startupHealth.bounded_note,
        href: "/startup-health",
        source: "Startup health",
      });
    }
  }

  if (roadmapLensCounts) {
    if (roadmapLensCounts.blocked > 0) {
      alerts.push({
        id: "roadmap-blocked",
        tone: "danger",
        title: `${roadmapLensCounts.blocked} roadmap block${roadmapLensCounts.blocked === 1 ? "" : "s"} blocked`,
        description: "At least one planned Mission Control block is waiting on a dependency or explicit blocker.",
        href: "/roadmap-queue",
        source: "Roadmap queue",
      });
    }

    if (roadmapLensCounts.unverified > 0) {
      alerts.push({
        id: "roadmap-unverified",
        tone: "warning",
        title: `${roadmapLensCounts.unverified} roadmap item${roadmapLensCounts.unverified === 1 ? "" : "s"} still unverified`,
        description: "Execution-card coverage exists, but verification state still needs tightening before reuse.",
        href: "/roadmap-queue",
        source: "Roadmap queue",
      });
    }

    if (roadmapLensCounts.needs_next_owner > 0) {
      alerts.push({
        id: "roadmap-next-owner",
        tone: "warning",
        title: `${roadmapLensCounts.needs_next_owner} roadmap item${roadmapLensCounts.needs_next_owner === 1 ? "" : "s"} missing a next owner`,
        description: "Checkpoint continuity is present, but the handoff boundary is still underspecified.",
        href: "/roadmap-queue",
        source: "Roadmap queue",
      });
    }
  }

  if (protocolCoverageStatus === "missing_log" || protocolCoverageStatus === "stale_log") {
    alerts.push({
      id: "protocol-coverage",
      tone: "danger",
      title:
        protocolCoverageStatus === "missing_log"
          ? "Protocol coverage log missing"
          : "Protocol coverage is stale",
      description:
        protocolCoverageStatus === "missing_log"
          ? "A governed change landed without a same-day protocol event log entry."
          : "A watched governed artifact changed after the latest same-day protocol event update.",
      href: "/protocol-health",
      source: "Protocol coverage",
    });
  }

  if (memoryReviewBlockedCount > 0 || memoryReviewHighFindingCount > 0) {
    const titleParts: string[] = [];
    if (memoryReviewHighFindingCount > 0) {
      titleParts.push(
        `${memoryReviewHighFindingCount} high-severity hunger finding${memoryReviewHighFindingCount === 1 ? "" : "s"}`,
      );
    }
    if (memoryReviewBlockedCount > 0) {
      titleParts.push(
        `${memoryReviewBlockedCount} blocked review candidate${memoryReviewBlockedCount === 1 ? "" : "s"}`,
      );
    }
    alerts.push({
      id: "memory-review",
      tone: memoryReviewHighFindingCount > 0 ? "danger" : "warning",
      title: `${titleParts.join(" and ")} need attention`,
      description:
        memoryReviewHighFindingCount > 0 && memoryReviewBlockedCount > 0
          ? "The memory review inbox has both high-severity hunger findings and blocked review candidates."
          : memoryReviewHighFindingCount > 0
            ? "The memory review inbox has at least one high-severity hunger finding."
            : "At least one review candidate is blocked awaiting review.",
      href: "/memory-review",
      source: "Memory review",
    });
  }

  return alerts.sort((left, right) => bySeverity(left.tone) - bySeverity(right.tone));
};
