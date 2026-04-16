import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { BoardOnboardingRead } from "@/api/generated/model";
import { BoardOnboardingChat } from "./BoardOnboardingChat";

const startOnboardingMock = vi.fn();
const getOnboardingMock = vi.fn();
const answerOnboardingMock = vi.fn();
const confirmOnboardingMock = vi.fn();

vi.mock("@/hooks/usePageActive", () => ({
  usePageActive: () => true,
}));

vi.mock("@/components/ui/dialog", () => ({
  DialogHeader: ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  ),
  DialogFooter: ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  ),
  DialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
}));

vi.mock("@/api/generated/board-onboarding/board-onboarding", () => ({
  startOnboardingApiV1BoardsBoardIdOnboardingStartPost: (...args: unknown[]) =>
    startOnboardingMock(...args),
  getOnboardingApiV1BoardsBoardIdOnboardingGet: (...args: unknown[]) =>
    getOnboardingMock(...args),
  answerOnboardingApiV1BoardsBoardIdOnboardingAnswerPost: (
    ...args: unknown[]
  ) => answerOnboardingMock(...args),
  confirmOnboardingApiV1BoardsBoardIdOnboardingConfirmPost: (
    ...args: unknown[]
  ) => confirmOnboardingMock(...args),
}));

const buildQuestionSession = (question: string): BoardOnboardingRead => ({
  id: "session-1",
  board_id: "board-1",
  session_key: "session:key",
  status: "active",
  messages: [
    {
      role: "assistant",
      content: JSON.stringify({
        question,
        options: ["Option A", "Option B"],
      }),
      timestamp: "2026-02-15T00:00:00Z",
    },
  ],
  draft_goal: null,
  created_at: "2026-02-15T00:00:00Z",
  updated_at: "2026-02-15T00:00:00Z",
});

describe("BoardOnboardingChat polling", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    startOnboardingMock.mockReset();
    getOnboardingMock.mockReset();
    answerOnboardingMock.mockReset();
    confirmOnboardingMock.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not keep polling while waiting for user answer on a shown question", async () => {
    const session = buildQuestionSession("What should we prioritize?");
    startOnboardingMock.mockResolvedValue({ status: 200, data: session });
    getOnboardingMock.mockResolvedValue({ status: 200, data: session });

    render(
      <BoardOnboardingChat boardId="board-1" onConfirmed={() => undefined} />,
    );

    await screen.findByText("What should we prioritize?");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Option A" })).toBeEnabled();
    });
    const callsBeforeWait = getOnboardingMock.mock.calls.length;

    await act(async () => {
      vi.advanceTimersByTime(6500);
      await Promise.resolve();
    });

    expect(getOnboardingMock.mock.calls.length).toBe(callsBeforeWait);
  });

  it("continues polling after an answer is submitted and waiting for assistant", async () => {
    const session = buildQuestionSession("Pick a style");
    startOnboardingMock.mockResolvedValue({ status: 200, data: session });
    getOnboardingMock.mockResolvedValue({ status: 200, data: session });
    answerOnboardingMock.mockResolvedValue({ status: 200, data: session });

    render(
      <BoardOnboardingChat boardId="board-1" onConfirmed={() => undefined} />,
    );

    await screen.findByText("Pick a style");

    fireEvent.click(screen.getByRole("button", { name: "Option A" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => {
      expect(answerOnboardingMock).toHaveBeenCalledTimes(1);
    });

    const callsBeforePoll = getOnboardingMock.mock.calls.length;
    await act(async () => {
      vi.advanceTimersByTime(2500);
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(getOnboardingMock.mock.calls.length).toBeGreaterThan(
        callsBeforePoll,
      );
    });
  });

  it("resets stale onboarding state when the board changes", async () => {
    startOnboardingMock
      .mockResolvedValueOnce({
        status: 200,
        data: buildQuestionSession("Question for board one"),
      })
      .mockResolvedValueOnce({
        status: 200,
        data: {
          ...buildQuestionSession("Question for board two"),
          board_id: "board-2",
        },
      });

    const { rerender } = render(
      <BoardOnboardingChat boardId="board-1" onConfirmed={() => undefined} />,
    );

    await screen.findByText("Question for board one");

    rerender(
      <BoardOnboardingChat boardId="board-2" onConfirmed={() => undefined} />,
    );

    expect(
      screen.queryByText("Question for board one"),
    ).not.toBeInTheDocument();
    await screen.findByText("Question for board two");
    expect(startOnboardingMock).toHaveBeenCalledTimes(2);
    expect(startOnboardingMock.mock.calls[1][0]).toBe("board-2");
  });

  it("shows a startup error when onboarding cannot be created", async () => {
    startOnboardingMock.mockRejectedValue(new Error("Gateway unavailable"));

    render(
      <BoardOnboardingChat boardId="board-1" onConfirmed={() => undefined} />,
    );

    await screen.findByText("Gateway unavailable");
    expect(screen.getByText("Board onboarding")).toBeInTheDocument();
  });
});
