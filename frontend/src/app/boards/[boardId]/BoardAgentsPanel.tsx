import { ArrowUpRight } from "lucide-react";

import { StatusDot } from "@/components/atoms/StatusDot";
import { cn } from "@/lib/utils";

export type BoardAgentsPanelItem = {
  id: string;
  name: string;
  roleLabel: string;
  avatarLabel: string;
  status: string;
  isWorking: boolean;
  isLead: boolean;
};

export function BoardAgentsPanel({
  agents,
  onOpenAgent,
  onAddAgent,
  onOpenAgentsDirectory,
}: {
  agents: BoardAgentsPanelItem[];
  onOpenAgent: (agentId: string) => void;
  onAddAgent: () => void;
  onOpenAgentsDirectory: () => void;
}) {
  const onlineAgents = agents.filter((agent) => agent.status === "online").length;
  const workingAgents = agents.filter((agent) => agent.isWorking).length;
  const leadAgents = agents.filter((agent) => agent.isLead).length;

  return (
    <aside className="flex w-full flex-col rounded-xl border border-slate-200 bg-white shadow-sm md:h-full md:w-72">
      <div className="border-b border-slate-200 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Agent operations
            </p>
            <p className="text-xs text-slate-400">{agents.length} total</p>
          </div>
          <button
            type="button"
            onClick={onAddAgent}
            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
          >
            Add
          </button>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
          <div className="rounded-lg bg-slate-50 px-2 py-2">
            <p className="font-semibold text-slate-900">{onlineAgents}</p>
            <p className="mt-0.5 uppercase tracking-wide text-slate-500">Online</p>
          </div>
          <div className="rounded-lg bg-slate-50 px-2 py-2">
            <p className="font-semibold text-slate-900">{workingAgents}</p>
            <p className="mt-0.5 uppercase tracking-wide text-slate-500">Working</p>
          </div>
          <div className="rounded-lg bg-slate-50 px-2 py-2">
            <p className="font-semibold text-slate-900">{leadAgents}</p>
            <p className="mt-0.5 uppercase tracking-wide text-slate-500">Lead</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenAgentsDirectory}
          className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-600 transition hover:text-slate-900"
        >
          Open agents directory
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {agents.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">
            No agents assigned yet.
          </div>
        ) : (
          agents.map((agent) => (
            <button
              key={agent.id}
              type="button"
              className="flex w-full items-center gap-3 rounded-lg border border-transparent px-2 py-2 text-left transition hover:border-slate-200 hover:bg-slate-50"
              onClick={() => onOpenAgent(agent.id)}
            >
              <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                {agent.avatarLabel}
                <StatusDot
                  status={agent.status}
                  variant="agent"
                  className={cn(
                    "absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-white",
                    agent.isWorking && "ring-2 ring-emerald-200",
                  )}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {agent.name}
                  </p>
                  {agent.isLead ? (
                    <span className="inline-flex rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                      Lead
                    </span>
                  ) : null}
                </div>
                <p className="text-[11px] text-slate-500">{agent.roleLabel}</p>
              </div>
            </button>
          ))
        )}
      </div>
    </aside>
  );
}
