"use client";

export const dynamic = "force-dynamic";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

import { useAuth } from "@/auth/clerk";

import { ApiError } from "@/api/mutator";
import {
  type listBoardsApiV1BoardsGetResponse,
  useListBoardsApiV1BoardsGet,
} from "@/api/generated/boards/boards";
import {
  useCreateAgentApiV1AgentsPost,
  useMatchAgentPersonasApiV1AgentsPersonaMatchPost,
  usePreviewExpertSeedApiV1AgentsPreviewExpertSeedPost,
} from "@/api/generated/agents/agents";
import {
  type listGatewaysApiV1GatewaysGetResponse,
  useListGatewaysApiV1GatewaysGet,
} from "@/api/generated/gateways/gateways";
import type {
  AgentCreate,
  AgentExpertPreviewRequest,
  AgentExpertPreviewResponse,
  AgentPersonaMatchRequest,
  AgentPersonaSuggestion,
  BoardRead,
  GatewayRead,
} from "@/api/generated/model";
import { useOrganizationMembership } from "@/lib/use-organization-membership";
import { DashboardPageLayout } from "@/components/templates/DashboardPageLayout";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import SearchableSelect, {
  type SearchableSelectOption,
} from "@/components/ui/searchable-select";
import { Textarea } from "@/components/ui/textarea";

const getBoardOptions = (boards: BoardRead[]): SearchableSelectOption[] =>
  boards.map((board) => ({
    value: board.id,
    label: board.name,
  }));

const getGatewayCountLabel = (gateways: GatewayRead[]): string => {
  const count = gateways.length;
  return count === 1 ? "1 gateway is available." : `${count} gateways are available.`;
};

const getErrorMessage = (error: unknown): string => {
  if (error instanceof ApiError || error instanceof Error) {
    return error.message;
  }
  return "Something went wrong.";
};

export default function NewAgentPage() {
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const { isAdmin } = useOrganizationMembership(isSignedIn);

  const [name, setName] = useState("");
  const [boardId, setBoardId] = useState<string>("");
  const [expertDescription, setExpertDescription] = useState("");
  const [heartbeatEvery, setHeartbeatEvery] = useState("10m");
  const [personaMatches, setPersonaMatches] = useState<AgentPersonaSuggestion[]>([]);
  const [selectedPersona, setSelectedPersona] =
    useState<AgentPersonaSuggestion | null>(null);
  const [previewData, setPreviewData] =
    useState<AgentExpertPreviewResponse | null>(null);
  const [activePreviewDoc, setActivePreviewDoc] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const boardsQuery = useListBoardsApiV1BoardsGet<
    listBoardsApiV1BoardsGetResponse,
    ApiError
  >(undefined, {
    query: {
      enabled: Boolean(isSignedIn && isAdmin),
      refetchOnMount: "always",
    },
  });

  const gatewaysQuery = useListGatewaysApiV1GatewaysGet<
    listGatewaysApiV1GatewaysGetResponse,
    ApiError
  >(undefined, {
    query: {
      enabled: Boolean(isSignedIn && isAdmin),
      refetchOnMount: "always",
    },
  });

  const createAgentMutation = useCreateAgentApiV1AgentsPost<ApiError>({
    mutation: {
      onSuccess: (result) => {
        if (result.status === 200) {
          router.push(`/agents/${result.data.id}`);
        }
      },
      onError: (err) => {
        setError(err.message || "Something went wrong.");
      },
    },
  });
  const matchAgentPersonasMutation =
    useMatchAgentPersonasApiV1AgentsPersonaMatchPost<ApiError>();
  const previewExpertSeedMutation =
    usePreviewExpertSeedApiV1AgentsPreviewExpertSeedPost<ApiError>();

  const isMatching = matchAgentPersonasMutation.isPending;
  const isPreviewing = previewExpertSeedMutation.isPending;
  const boards =
    boardsQuery.data?.status === 200 ? (boardsQuery.data.data.items ?? []) : [];
  const gateways =
    gatewaysQuery.data?.status === 200 ? (gatewaysQuery.data.data.items ?? []) : [];
  const displayBoardId = boardId || boards[0]?.id || "";
  const selectedBoard = boards.find((board) => board.id === displayBoardId) ?? null;
  const isCreating = createAgentMutation.isPending;
  const isBusy =
    boardsQuery.isLoading || gatewaysQuery.isLoading || isMatching || isPreviewing || isCreating;
  const errorMessage =
    error ?? boardsQuery.error?.message ?? gatewaysQuery.error?.message ?? null;
  const hasBoards = boards.length > 0;
  const hasGateways = gateways.length > 0;
  const selectedBoardHasGateway = Boolean(selectedBoard?.gateway_id);
  const canProvisionExpertAgent = hasBoards && hasGateways && selectedBoardHasGateway;
  const previewDocs = previewData?.docs ?? [];
  const selectedPreviewDoc =
    previewDocs.find((doc) => doc.name === activePreviewDoc) ??
    previewDocs[0] ??
    null;
  const resolvedIdentityProfile = previewData?.create_payload.identity_profile ?? null;
  const primaryCtaLabel = isCreating
    ? "Creating…"
    : isPreviewing
      ? "Preparing preview…"
      : isMatching
        ? "Matching experts…"
        : previewData
          ? "Create expert agent"
          : personaMatches.length > 0
            ? "Preview expert workspace"
            : "Match expert personas";

  const clearPreview = () => {
    setPreviewData(null);
    setActivePreviewDoc("");
  };

  const clearError = () => {
    setError(null);
  };

  const clearExpertSelection = () => {
    setPersonaMatches([]);
    setSelectedPersona(null);
    clearPreview();
  };

  const validateCoreInputs = (): { trimmedName: string; resolvedBoardId: string } | null => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Agent name is required.");
      return null;
    }
    const resolvedBoardId = displayBoardId;
    if (!resolvedBoardId) {
      setError("Select a board before creating an agent.");
      return null;
    }
    if (!hasGateways) {
      setError("Create a gateway before creating an agent.");
      return null;
    }
    if (!selectedBoardHasGateway) {
      setError("Assign a gateway to the selected board before creating an agent.");
      return null;
    }
    if (!expertDescription.trim()) {
      setError("Agent description is required for expert matching.");
      return null;
    }
    return { trimmedName, resolvedBoardId };
  };

  const handleMatch = async () => {
    if (!isSignedIn) return;
    const validated = validateCoreInputs();
    if (!validated) return;
    setError(null);
    clearExpertSelection();
    try {
      const response = await matchAgentPersonasMutation.mutateAsync({
        data: {
          board_id: validated.resolvedBoardId,
          description: expertDescription.trim(),
          limit: 4,
        } satisfies AgentPersonaMatchRequest,
      });
      if (response.status !== 200) {
        throw new Error("Unable to match expert personas.");
      }
      const matches = response.data.items ?? [];
      setPersonaMatches(matches);
      if (matches.length === 0) {
        setError("No expert personas matched that description. Try being more specific.");
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handlePreview = async () => {
    if (!isSignedIn) return;
    const validated = validateCoreInputs();
    if (!validated) return;
    if (!selectedPersona) {
      setError("Select one of the suggested experts before previewing.");
      return;
    }
    setError(null);
    clearPreview();
    try {
      const response = await previewExpertSeedMutation.mutateAsync({
        data: {
          board_id: validated.resolvedBoardId,
          name: validated.trimmedName,
          description: expertDescription.trim(),
          persona_path: selectedPersona.path,
          seed_id: previewData?.seed_id,
          heartbeat_config: {
            every: heartbeatEvery.trim() || "10m",
            target: "last",
            includeReasoning: false,
          },
        } satisfies AgentExpertPreviewRequest,
      });
      if (response.status !== 200) {
        throw new Error("Unable to preview the expert workspace.");
      }
      const preview = response.data;
      setPreviewData(preview);
      setActivePreviewDoc(preview.docs?.[0]?.name ?? "");
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isSignedIn) return;
    const validated = validateCoreInputs();
    if (!validated) return;
    if (!previewData) {
      setError("Preview the expert workspace before creating the agent.");
      return;
    }
    setError(null);
    const createPayload = {
      name: validated.trimmedName,
      board_id: validated.resolvedBoardId,
      seed_id: previewData.create_payload.seed_id,
      heartbeat_config: {
        every: heartbeatEvery.trim() || "10m",
        target: "last",
        includeReasoning: false,
      },
      identity_profile: previewData.create_payload.identity_profile,
      identity_template: previewData.create_payload.identity_template,
      soul_template: previewData.create_payload.soul_template,
    } as AgentCreate;
    createAgentMutation.mutate({ data: createPayload });
  };

  return (
    <DashboardPageLayout
      signedOut={{
        message: "Sign in to create an agent.",
        forceRedirectUrl: "/agents/new",
        signUpForceRedirectUrl: "/agents/new",
      }}
      title="Create expert agent"
      description="Describe the agent you want, pick the best expert persona, preview the seeded workspace, then create."
      isAdmin={isAdmin}
      adminOnlyMessage="Only organization owners and admins can create agents."
    >
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-6"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Step 1, basics
          </p>
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="agent-name" className="text-sm font-medium text-slate-900">
                Agent name <span className="text-red-500">*</span>
              </label>
              <Input
                id="agent-name"
                value={name}
                onChange={(event) => {
                  clearError();
                  setName(event.target.value);
                  clearPreview();
                }}
                placeholder="e.g. Mission Control Frontend Expert"
                disabled={isBusy}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-900">
                Board <span className="text-red-500">*</span>
              </label>
              <SearchableSelect
                ariaLabel="Select board"
                value={displayBoardId}
                onValueChange={(value) => {
                  clearError();
                  setBoardId(value);
                  clearExpertSelection();
                }}
                options={getBoardOptions(boards)}
                placeholder="Select board"
                searchPlaceholder="Search boards..."
                emptyMessage="No matching boards."
                triggerClassName="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                contentClassName="rounded-xl border border-slate-200 shadow-lg"
                itemClassName="px-4 py-3 text-sm text-slate-700 data-[selected=true]:bg-slate-50 data-[selected=true]:text-slate-900"
                disabled={!hasBoards || isBusy}
              />
              {!hasBoards ? (
                <p className="text-xs text-slate-500">
                  Create a board before adding agents.
                </p>
              ) : selectedBoardHasGateway ? (
                <p className="text-xs text-emerald-600">
                  This board is connected to a gateway and ready for agent provisioning.
                </p>
              ) : (
                <p className="text-xs text-amber-600">
                  This board still needs a gateway assignment before agent creation can continue.
                </p>
              )}
            </div>
          </div>
        </div>

        {!hasBoards ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <p className="font-medium">No boards exist yet.</p>
            <p className="mt-1">
              Create a board first, then assign it to the expert agent you want to provision.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/boards/new" className={buttonVariants({ size: "sm", variant: "outline" })}>
                Create board
              </Link>
              <Link href="/boards" className={buttonVariants({ size: "sm", variant: "ghost" })}>
                View boards
              </Link>
            </div>
          </div>
        ) : null}

        {!hasGateways ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <p className="font-medium">No gateways are connected yet.</p>
            <p className="mt-1">
              Create or connect a gateway first, then come back to create this agent.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/gateways/new" className={buttonVariants({ size: "sm", variant: "outline" })}>
                Create gateway
              </Link>
              <Link href="/gateways" className={buttonVariants({ size: "sm", variant: "ghost" })}>
                View gateways
              </Link>
            </div>
          </div>
        ) : hasBoards && !selectedBoardHasGateway ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <p className="font-medium">This board does not have a gateway yet.</p>
            <p className="mt-1">
              Assign a gateway to <span className="font-medium">{selectedBoard?.name}</span> before creating an agent. {getGatewayCountLabel(gateways)}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href={`/boards/${displayBoardId}/edit`}
                className={buttonVariants({ size: "sm", variant: "outline" })}
              >
                Open board settings
              </Link>
              <Link href="/gateways" className={buttonVariants({ size: "sm", variant: "ghost" })}>
                View gateways
              </Link>
            </div>
          </div>
        ) : null}

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Step 2, describe the expert you want
          </p>
          <div className="mt-4 space-y-2">
            <label htmlFor="agent-description" className="text-sm font-medium text-slate-900">
              Agent description <span className="text-red-500">*</span>
            </label>
            <Textarea
              id="agent-description"
              value={expertDescription}
              onChange={(event) => {
                clearError();
                setExpertDescription(event.target.value);
                clearExpertSelection();
              }}
              placeholder="e.g. React-heavy frontend engineer for Mission Control dashboards, operator workflows, performance tuning, and pixel-precise UI cleanup."
              disabled={isBusy}
              className="min-h-[140px]"
            />
            <p className="text-xs text-slate-500">
              Use plain language. We match shared expert personas from the local
              agency-personas library, then seed the workspace from the one you choose.
            </p>
            {!canProvisionExpertAgent ? (
              <p className="text-xs text-amber-700">
                You can still draft the name, description, and heartbeat now. Matching,
                preview, and create unlock after the selected board is ready for provisioning.
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Schedule
          </p>
          <div className="mt-4 space-y-2 max-w-sm">
            <label htmlFor="agent-heartbeat-interval" className="text-sm font-medium text-slate-900">
              Interval
            </label>
            <Input
              id="agent-heartbeat-interval"
              value={heartbeatEvery}
              onChange={(event) => {
                clearError();
                setHeartbeatEvery(event.target.value);
                clearPreview();
              }}
              placeholder="e.g. 10m"
              disabled={isBusy}
            />
            <p className="text-xs text-slate-500">
              How often this agent runs HEARTBEAT.md (10m, 30m, 2h).
            </p>
          </div>
        </div>

        {personaMatches.length > 0 ? (
          <div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Step 3, choose an expert persona
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Pick the best fit. The selected persona will drive the seeded
                  role, emoji, communication style, and SOUL.md.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={handleMatch}
                disabled={isBusy}
              >
                Rematch
              </Button>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {personaMatches.map((persona) => {
                const isSelected = selectedPersona?.path === persona.path;
                return (
                  <button
                    key={persona.path}
                    type="button"
                    onClick={() => {
                      clearError();
                      setSelectedPersona(persona);
                      clearPreview();
                    }}
                    disabled={isBusy}
                    className={`rounded-xl border p-4 text-left transition ${
                      isSelected
                        ? "border-blue-500 bg-blue-50 shadow-sm"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-lg">{persona.emoji || "🧠"}</div>
                        <p className="mt-2 font-semibold text-slate-900">
                          {persona.name}
                        </p>
                      </div>
                      <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                        {persona.category}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-slate-600 line-clamp-4">
                      {persona.description}
                    </p>
                    {persona.vibe ? (
                      <p className="mt-3 text-xs text-slate-500">{persona.vibe}</p>
                    ) : null}
                    <div className="mt-3 space-y-1 text-xs text-slate-500">
                      <p>{persona.reason}</p>
                      {(persona.matched_terms ?? []).length > 0 ? (
                        <p>Matched terms: {(persona.matched_terms ?? []).join(", ")}</p>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {previewData ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Step 4, preview
                </p>
                <h3 className="mt-1 text-lg font-semibold text-slate-900">
                  {previewData.persona.emoji || "🧠"} {previewData.persona.name}
                </h3>
                <p className="mt-2 text-sm text-slate-600 max-w-3xl">
                  {previewData.persona.description}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  Workspace: <span className="font-mono">{previewData.workspace_path}</span>
                </p>
              </div>
              {resolvedIdentityProfile ? (
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm min-w-[260px]">
                  <p>
                    <span className="font-medium text-slate-900">Role:</span>{" "}
                    {resolvedIdentityProfile.role}
                  </p>
                  <p className="mt-1">
                    <span className="font-medium text-slate-900">Emoji:</span>{" "}
                    {resolvedIdentityProfile.emoji}
                  </p>
                  <p className="mt-1">
                    <span className="font-medium text-slate-900">Style:</span>{" "}
                    {resolvedIdentityProfile.communication_style}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {previewDocs.map((doc) => {
                const isActive = selectedPreviewDoc?.name === doc.name;
                return (
                  <button
                    key={doc.name}
                    type="button"
                    onClick={() => setActivePreviewDoc(doc.name)}
                    className={`rounded-full px-3 py-1 text-sm transition ${
                      isActive
                        ? "bg-slate-900 text-white"
                        : "bg-white text-slate-600 border border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {doc.name}
                  </button>
                );
              })}
            </div>

            {selectedPreviewDoc ? (
              <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 px-4 py-3 text-sm font-medium text-slate-700">
                  {selectedPreviewDoc.name}
                </div>
                <pre className="max-h-[28rem] overflow-auto whitespace-pre-wrap break-words px-4 py-4 text-xs leading-6 text-slate-700">
                  {selectedPreviewDoc.content}
                </pre>
              </div>
            ) : null}
          </div>
        ) : null}

        {errorMessage ? (
          <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-600 shadow-sm">
            {errorMessage}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          {previewData ? (
            <Button type="submit" disabled={isBusy || !canProvisionExpertAgent}>
              {primaryCtaLabel}
            </Button>
          ) : personaMatches.length > 0 ? (
            <Button
              type="button"
              onClick={handlePreview}
              disabled={isBusy || !canProvisionExpertAgent || !selectedPersona}
            >
              {primaryCtaLabel}
            </Button>
          ) : (
            <Button
              type="button"
              onClick={handleMatch}
              disabled={isBusy || !canProvisionExpertAgent}
            >
              {primaryCtaLabel}
            </Button>
          )}
          <Button
            variant="outline"
            type="button"
            onClick={() => router.push("/agents")}
          >
            Back to agents
          </Button>
        </div>
      </form>
    </DashboardPageLayout>
  );
}
