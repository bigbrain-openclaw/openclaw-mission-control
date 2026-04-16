import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import RoadmapQueuePage from "./page";

const mockState = vi.hoisted(() => ({
  data: {
    boards: [
      { id: "board-1", name: "Alpha" },
      { id: "board-2", name: "Beta" },
    ],
    items: [
      {
        board: { id: "board-1", name: "Alpha" },
        task: {
          id: "task-1",
          board_id: "board-1",
          title: "Stabilize startup flow",
          description: "Improve startup postflight visibility.",
          status: "in_progress",
          priority: "high",
          created_at: "2026-04-16T05:00:00Z",
          updated_at: "2026-04-16T06:00:00Z",
          custom_field_values: {
            roadmap_queue_status: "Candidate",
            leverage_score: 9,
            cost_score: 3,
            next_owner: "BigBrain",
            priority_rationale: "Fast product leverage.",
          },
        },
      },
      {
        board: { id: "board-2", name: "Beta" },
        task: {
          id: "task-2",
          board_id: "board-2",
          title: "Recover agent baseline",
          description: "Fix the last broken operator edge.",
          status: "inbox",
          priority: "medium",
          created_at: "2026-04-16T04:00:00Z",
          updated_at: "2026-04-16T05:00:00Z",
          custom_field_values: {
            roadmap_queue_status: "Blocked",
            blocker_reason: "Waiting on auth cleanup.",
          },
        },
      },
    ],
  },
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.PropsWithChildren<{ href: string }>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/auth/clerk", () => ({
  useAuth: () => ({ isSignedIn: true }),
}));

vi.mock("@/lib/use-organization-membership", () => ({
  useOrganizationMembership: () => ({ isAdmin: true }),
}));

vi.mock("@/api/generated/custom-fields/custom-fields", () => ({
  useGetRoadmapQueueApiV1OrganizationsMeCustomFieldsRoadmapQueueGet: () => ({
    data: {
      status: 200,
      data: mockState.data,
      headers: new Headers(),
    },
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock("@/components/templates/DashboardPageLayout", () => ({
  DashboardPageLayout: ({ title, children }: React.PropsWithChildren<{ title: React.ReactNode }>) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

describe("/roadmap-queue", () => {
  it("aggregates roadmap metadata across boards and filters by board", () => {
    render(<RoadmapQueuePage />);

    expect(screen.getByText("Roadmap queue")).toBeInTheDocument();
    expect(screen.getByText("Stabilize startup flow")).toBeInTheDocument();
    expect(screen.getByText("Recover agent baseline")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();

    fireEvent.change(screen.getByDisplayValue("All boards"), {
      target: { value: "board-1" },
    });

    expect(screen.getByText("Stabilize startup flow")).toBeInTheDocument();
    expect(screen.queryByText("Recover agent baseline")).not.toBeInTheDocument();
  });
});
