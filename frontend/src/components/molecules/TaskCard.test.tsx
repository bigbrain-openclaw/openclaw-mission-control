import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TaskCard } from "./TaskCard";
import { parseTaskRoadmapSummary } from "@/lib/mission-control-roadmap-fields";

describe("TaskCard", () => {
  it("renders title, assignee, and due date", () => {
    render(
      <TaskCard
        title="Fix flaky test"
        assignee="Zara"
        due="Feb 11"
        priority="high"
      />,
    );

    expect(screen.getByText("Fix flaky test")).toBeInTheDocument();
    expect(screen.getByText("Zara")).toBeInTheDocument();
    expect(screen.getByText("Feb 11")).toBeInTheDocument();
    expect(screen.getByText("HIGH")).toBeInTheDocument();
  });

  it("shows blocked state with count", () => {
    render(
      <TaskCard title="Blocked task" isBlocked blockedByCount={2} priority="low" />,
    );

    expect(screen.getByText(/Blocked · 2/i)).toBeInTheDocument();
  });

  it("shows approvals pending indicator", () => {
    render(
      <TaskCard
        title="Needs approval"
        approvalsPendingCount={3}
        priority="medium"
      />,
    );

    expect(screen.getByText(/Approval needed · 3/i)).toBeInTheDocument();
  });

  it("shows lead review indicator when status is review with no approvals and not blocked", () => {
    render(<TaskCard title="Waiting" status="review" approvalsPendingCount={0} />);

    expect(screen.getByText(/Waiting for lead review/i)).toBeInTheDocument();
  });

  it("invokes onClick for mouse and keyboard activation", () => {
    const onClick = vi.fn();

    render(<TaskCard title="Clickable" onClick={onClick} />);

    fireEvent.click(screen.getByRole("button", { name: /Clickable/i }));
    expect(onClick).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(screen.getByRole("button", { name: /Clickable/i }), {
      key: "Enter",
    });
    expect(onClick).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(screen.getByRole("button", { name: /Clickable/i }), {
      key: " ",
    });
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it("renders roadmap execution, checkpoint, recovery, and queue summaries when provided", () => {
    render(
      <TaskCard
        title="Roadmap block"
        roadmapSummary={
          parseTaskRoadmapSummary({
            execution_owner: "BigBrain",
            verification_status: "Independently verified",
            next_owner: "Operator",
            checkpoint_file: "memory/checkpoints/2026-04-16.md",
            resume_point: "Run full regression suite",
            recovery_status: "Review before continue",
            recovery_trust_score: 7,
            roadmap_queue_status: "Active",
            leverage_score: 9,
            cost_score: 3,
          })
        }
      />,
    );

    expect(screen.getByText("Execution")).toBeInTheDocument();
    expect(screen.getByText(/Independently verified/i)).toBeInTheDocument();
    expect(screen.getByText(/Owner: BigBrain/i)).toBeInTheDocument();
    expect(screen.getByText(/Next: Operator/i)).toBeInTheDocument();
    expect(screen.getByText("Checkpoint & recovery")).toBeInTheDocument();
    expect(screen.getByText(/memory\/checkpoints\/2026-04-16.md/i)).toBeInTheDocument();
    expect(screen.getByText(/Review before continue/i)).toBeInTheDocument();
    expect(screen.getByText(/Trust 7/i)).toBeInTheDocument();
    expect(screen.getByText("Roadmap queue")).toBeInTheDocument();
    expect(screen.getByText(/^Active$/i)).toBeInTheDocument();
    expect(screen.getByText(/Leverage 9/i)).toBeInTheDocument();
    expect(screen.getByText(/Cost 3/i)).toBeInTheDocument();
  });
});
