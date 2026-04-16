import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import NewAgentPage from "./page";

const mockState = vi.hoisted(() => ({
  pushMock: vi.fn(),
  createMutateMock: vi.fn(),
  matchMutateAsyncMock: vi.fn(),
  previewMutateAsyncMock: vi.fn(),
  mockBoards: [
    {
      id: "board-ready",
      name: "Mission Control",
      gateway_id: "gateway-1",
    },
  ] as Array<{ id: string; name: string; gateway_id: string | null }>,
  mockGateways: [
    {
      id: "gateway-1",
      name: "Primary Gateway",
    },
  ] as Array<{ id: string; name: string }>,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockState.pushMock,
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
  }),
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

vi.mock("@/components/templates/DashboardPageLayout", () => ({
  DashboardPageLayout: ({ title, children }: React.PropsWithChildren<{ title: React.ReactNode }>) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

vi.mock("@/components/ui/searchable-select", () => ({
  default: ({
    value,
    onValueChange,
    options,
    ariaLabel,
    disabled,
  }: {
    value?: string;
    onValueChange: (value: string) => void;
    options: Array<{ value: string; label: string }>;
    ariaLabel: string;
    disabled?: boolean;
  }) => (
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
      disabled={disabled}
    >
      <option value="">Select board</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

vi.mock("@/api/generated/boards/boards", () => ({
  useListBoardsApiV1BoardsGet: () => ({
    data: {
      status: 200,
      data: {
        items: mockState.mockBoards,
      },
    },
    isLoading: false,
    error: null,
  }),
}));

vi.mock("@/api/generated/gateways/gateways", () => ({
  useListGatewaysApiV1GatewaysGet: () => ({
    data: {
      status: 200,
      data: {
        items: mockState.mockGateways,
      },
    },
    isLoading: false,
    error: null,
  }),
}));

vi.mock("@/api/generated/agents/agents", () => ({
  useCreateAgentApiV1AgentsPost: (options?: {
    mutation?: {
      onSuccess?: (result: { status: number; data: { id: string } }) => void;
      onError?: (error: Error) => void;
    };
  }) => ({
    isPending: false,
    mutate: mockState.createMutateMock.mockImplementation(({ data }) => {
      options?.mutation?.onSuccess?.({
        status: 200,
        data: {
          id: "agent-created",
        },
      });
      return data;
    }),
  }),
  useMatchAgentPersonasApiV1AgentsPersonaMatchPost: () => ({
    isPending: false,
    mutateAsync: mockState.matchMutateAsyncMock,
  }),
  usePreviewExpertSeedApiV1AgentsPreviewExpertSeedPost: () => ({
    isPending: false,
    mutateAsync: mockState.previewMutateAsyncMock,
  }),
}));

const frontendPersona = {
  path: "/personas/engineering/frontend.md",
  relative_path: "engineering/frontend.md",
  category: "engineering",
  slug: "frontend-developer",
  name: "Frontend Developer",
  description: "Owns React UI delivery and operator workflow polish.",
  emoji: "🖥️",
  vibe: "Calm, precise, and UI-obsessed.",
  color: "blue",
  score: 92,
  reason: "Best match for React dashboards and UI cleanup.",
  matched_terms: ["react", "dashboard", "ui"],
};

const previewResponse = {
  seed_id: "7ab5d9ea-b140-4eb9-a3ec-bf602e5bd1b2",
  workspace_path: "/tmp/workspace-frontend-expert",
  persona: frontendPersona,
  docs: [
    {
      name: "SOUL.md",
      content: "# SOUL\nFrontend Developer seed",
    },
    {
      name: "AGENTS.md",
      content: "# AGENTS\nRun focused UI cleanup loops",
    },
    {
      name: "IDENTITY.md",
      content: "# IDENTITY\nFrontend persona",
    },
    {
      name: "MEMORY.md",
      content: "# MEMORY\nInitial memory",
    },
  ],
  create_payload: {
    seed_id: "7ab5d9ea-b140-4eb9-a3ec-bf602e5bd1b2",
    identity_profile: {
      role: "Frontend Developer",
      emoji: "🖥️",
      communication_style: "Direct and UI-focused",
    },
    identity_template: null,
    soul_template: "You are the Frontend Developer expert.",
  },
};

describe("/agents/new", () => {
  beforeEach(() => {
    mockState.pushMock.mockReset();
    mockState.createMutateMock.mockReset();
    mockState.matchMutateAsyncMock.mockReset();
    mockState.previewMutateAsyncMock.mockReset();
    mockState.mockBoards = [
      {
        id: "board-ready",
        name: "Mission Control",
        gateway_id: "gateway-1",
      },
    ];
    mockState.mockGateways = [
      {
        id: "gateway-1",
        name: "Primary Gateway",
      },
    ];
  });

  it("requires an agent description before matching experts", async () => {
    const user = userEvent.setup();

    render(<NewAgentPage />);

    await user.type(screen.getByLabelText(/agent name/i), "Frontend Expert");
    await user.click(
      screen.getByRole("button", { name: /match expert personas/i }),
    );

    expect(
      screen.getByText(/agent description is required for expert matching/i),
    ).toBeInTheDocument();
    expect(mockState.matchMutateAsyncMock).not.toHaveBeenCalled();
  });

  it("shows direct recovery links when no boards exist yet", async () => {
    const user = userEvent.setup();
    mockState.mockBoards = [];

    render(<NewAgentPage />);

    await user.type(screen.getByLabelText(/agent name/i), "Frontend Expert");
    await user.type(
      screen.getByLabelText(/agent description/i),
      "React dashboard cleanup expert",
    );

    expect(screen.getByText(/no boards exist yet/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /create board/i })).toHaveAttribute(
      "href",
      "/boards/new",
    );
    expect(screen.getByRole("link", { name: /view boards/i })).toHaveAttribute(
      "href",
      "/boards",
    );
    expect(
      screen.getByText(/you can still draft the name, description, and heartbeat now/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /match expert personas/i }),
    ).toBeDisabled();
  });

  it("shows direct recovery links when no gateways exist yet", async () => {
    const user = userEvent.setup();
    mockState.mockGateways = [];

    render(<NewAgentPage />);

    await user.type(screen.getByLabelText(/agent name/i), "Frontend Expert");
    await user.type(
      screen.getByLabelText(/agent description/i),
      "React dashboard cleanup expert",
    );

    expect(screen.getByText(/no gateways are connected yet/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /create gateway/i })).toHaveAttribute(
      "href",
      "/gateways/new",
    );
    expect(screen.getByRole("link", { name: /view gateways/i })).toHaveAttribute(
      "href",
      "/gateways",
    );
    expect(
      screen.getByText(/you can still draft the name, description, and heartbeat now/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /match expert personas/i }),
    ).toBeDisabled();
  });

  it("keeps description drafting available while the selected board is missing a gateway", async () => {
    const user = userEvent.setup();
    mockState.mockBoards = [
      {
        id: "board-no-gateway",
        name: "Unassigned Board",
        gateway_id: null,
      },
    ];

    render(<NewAgentPage />);

    const description = screen.getByLabelText(/agent description/i);
    expect(description).toBeEnabled();

    await user.type(description, "React dashboard cleanup expert");
    expect(description).toHaveValue("React dashboard cleanup expert");

    expect(
      screen.getByText(/you can still draft the name, description, and heartbeat now/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /match expert personas/i }),
    ).toBeDisabled();
    expect(screen.getByRole("link", { name: /open board settings/i })).toHaveAttribute(
      "href",
      "/boards/board-no-gateway/edit",
    );
  });

  it("clears stale no-match errors when the description changes", async () => {
    const user = userEvent.setup();
    mockState.matchMutateAsyncMock.mockResolvedValue({
      data: {
        items: [],
      },
      status: 200,
      headers: new Headers(),
    });

    render(<NewAgentPage />);

    await user.type(screen.getByLabelText(/agent name/i), "Frontend Expert");
    await user.type(screen.getByLabelText(/agent description/i), "too vague");
    await user.click(screen.getByRole("button", { name: /match expert personas/i }));

    await screen.findByText(/no expert personas matched that description/i);

    await user.type(screen.getByLabelText(/agent description/i), " with more detail");

    expect(
      screen.queryByText(/no expert personas matched that description/i),
    ).not.toBeInTheDocument();
  });

  it("matches, previews, and creates with the previewed seed contract", async () => {
    const user = userEvent.setup();
    mockState.matchMutateAsyncMock.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        expect(data).toMatchObject({
          board_id: "board-ready",
          description: "React dashboard expert for Mission Control",
          limit: 4,
        });
        return {
          data: {
            items: [frontendPersona],
          },
          status: 200,
          headers: new Headers(),
        };
    });
    mockState.previewMutateAsyncMock.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        expect(data).toMatchObject({
          board_id: "board-ready",
          name: "Mission Control Frontend Expert",
          description: "React dashboard expert for Mission Control",
          persona_path: frontendPersona.path,
          heartbeat_config: {
            every: "15m",
            target: "last",
            includeReasoning: false,
          },
        });
        return {
          data: previewResponse,
          status: 200,
          headers: new Headers(),
        };
    });

    render(<NewAgentPage />);

    await user.type(
      screen.getByLabelText(/agent name/i),
      "Mission Control Frontend Expert",
    );
    await user.type(
      screen.getByLabelText(/agent description/i),
      "React dashboard expert for Mission Control",
    );
    await user.clear(screen.getByLabelText(/interval/i));
    await user.type(screen.getByLabelText(/interval/i), "15m");

    await user.click(screen.getByRole("button", { name: /match expert personas/i }));

    await screen.findByRole("button", { name: /frontend developer/i });
    expect(mockState.matchMutateAsyncMock).toHaveBeenCalledTimes(1);

    const previewButton = screen.getByRole("button", {
      name: /preview expert workspace/i,
    });
    expect(previewButton).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /frontend developer/i }));
    expect(previewButton).toBeEnabled();
    await user.click(previewButton);

    await screen.findByText(/frontend developer seed/i);
    expect(mockState.previewMutateAsyncMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText(previewResponse.workspace_path)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "SOUL.md" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "AGENTS.md" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "IDENTITY.md" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "MEMORY.md" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /create expert agent/i }));

    expect(mockState.createMutateMock).toHaveBeenCalledWith({
      data: {
        name: "Mission Control Frontend Expert",
        board_id: "board-ready",
        seed_id: previewResponse.create_payload.seed_id,
        heartbeat_config: {
          every: "15m",
          target: "last",
          includeReasoning: false,
        },
        identity_profile: previewResponse.create_payload.identity_profile,
        identity_template: previewResponse.create_payload.identity_template,
        soul_template: previewResponse.create_payload.soul_template,
      },
    });
    await waitFor(() => {
      expect(mockState.pushMock).toHaveBeenCalledWith("/agents/agent-created");
    });
  });

  it("invalidates matched personas and preview when the selected board changes", async () => {
    const user = userEvent.setup();
    mockState.mockBoards = [
      {
        id: "board-ready",
        name: "Mission Control",
        gateway_id: "gateway-1",
      },
      {
        id: "board-ready-2",
        name: "Ops Board",
        gateway_id: "gateway-1",
      },
    ];
    mockState.matchMutateAsyncMock.mockResolvedValue({
      data: {
        items: [frontendPersona],
      },
      status: 200,
      headers: new Headers(),
    });
    mockState.previewMutateAsyncMock.mockResolvedValue({
      data: previewResponse,
      status: 200,
      headers: new Headers(),
    });

    render(<NewAgentPage />);

    await user.type(screen.getByLabelText(/agent name/i), "Frontend Expert");
    await user.type(screen.getByLabelText(/agent description/i), "React UI expert");
    await user.click(screen.getByRole("button", { name: /match expert personas/i }));
    await user.click(screen.getByRole("button", { name: /frontend developer/i }));
    await user.click(
      screen.getByRole("button", { name: /preview expert workspace/i }),
    );

    await screen.findByText(/frontend developer seed/i);

    await user.selectOptions(screen.getByLabelText(/select board/i), "board-ready-2");

    expect(screen.queryByText(/frontend developer seed/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /frontend developer/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /match expert personas/i }),
    ).toBeInTheDocument();
  });

  it("invalidates matched personas and preview when the description changes after previewing", async () => {
    const user = userEvent.setup();
    mockState.matchMutateAsyncMock.mockResolvedValue({
      data: {
        items: [frontendPersona],
      },
      status: 200,
      headers: new Headers(),
    });
    mockState.previewMutateAsyncMock.mockResolvedValue({
      data: previewResponse,
      status: 200,
      headers: new Headers(),
    });

    render(<NewAgentPage />);

    await user.type(screen.getByLabelText(/agent name/i), "Frontend Expert");
    await user.type(screen.getByLabelText(/agent description/i), "React UI expert");
    await user.click(screen.getByRole("button", { name: /match expert personas/i }));
    await user.click(screen.getByRole("button", { name: /frontend developer/i }));
    await user.click(
      screen.getByRole("button", { name: /preview expert workspace/i }),
    );

    await screen.findByText(/frontend developer seed/i);
    expect(screen.getByRole("button", { name: /create expert agent/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/agent description/i), " with mobile polish");

    expect(screen.queryByText(/frontend developer seed/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /frontend developer/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /match expert personas/i }),
    ).toBeInTheDocument();
  });

  it("clears the preview when heartbeat timing changes after previewing", async () => {
    const user = userEvent.setup();
    mockState.matchMutateAsyncMock.mockResolvedValue({
      data: {
        items: [frontendPersona],
      },
      status: 200,
      headers: new Headers(),
    });
    mockState.previewMutateAsyncMock.mockResolvedValue({
      data: previewResponse,
      status: 200,
      headers: new Headers(),
    });

    render(<NewAgentPage />);

    await user.type(screen.getByLabelText(/agent name/i), "Frontend Expert");
    await user.type(screen.getByLabelText(/agent description/i), "React UI expert");
    await user.click(screen.getByRole("button", { name: /match expert personas/i }));
    await user.click(screen.getByRole("button", { name: /frontend developer/i }));
    await user.click(
      screen.getByRole("button", { name: /preview expert workspace/i }),
    );

    await screen.findByText(/frontend developer seed/i);

    await user.clear(screen.getByLabelText(/interval/i));
    await user.type(screen.getByLabelText(/interval/i), "30m");

    expect(screen.queryByText(/frontend developer seed/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /preview expert workspace/i }),
    ).toBeInTheDocument();
  });
});
