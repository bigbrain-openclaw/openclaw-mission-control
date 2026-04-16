import type {
  TaskCustomFieldDefinitionRead,
  TaskReadCustomFieldValues,
} from "@/api/generated/model";
import type { TaskRoadmapSummary } from "@/lib/mission-control-roadmap-fields";

import {
  formatCustomFieldDetailValue,
  isCustomFieldVisible,
} from "./custom-field-utils";

const DetailRow = ({
  label,
  value,
  breakWords = false,
}: {
  label: string;
  value: string | number;
  breakWords?: boolean;
}) => (
  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[160px_1fr] sm:gap-3">
    <dt className="font-semibold text-slate-600">{label}</dt>
    <dd className={breakWords ? "break-words text-slate-800" : "text-slate-800"}>{value}</dd>
  </div>
);

export function TaskRoadmapSummaryPanel({
  summary,
  customFieldDefinitionsLoading,
  nonRoadmapDefinitions,
  customFieldValues,
}: {
  summary: TaskRoadmapSummary;
  customFieldDefinitionsLoading: boolean;
  nonRoadmapDefinitions: TaskCustomFieldDefinitionRead[];
  customFieldValues: TaskReadCustomFieldValues | undefined;
}) {
  return (
    <>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Execution & recovery
        </p>
        {summary.hasAny ? (
          <div className="space-y-3">
            {summary.hasExecution ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Execution
                </p>
                <dl className="mt-2 space-y-2 text-xs">
                  {summary.execution.owner ? <DetailRow label="Owner" value={summary.execution.owner} /> : null}
                  {summary.execution.scope ? <DetailRow label="Scope" value={summary.execution.scope} /> : null}
                  {summary.execution.expectedArtifact ? (
                    <DetailRow label="Expected artifact" value={summary.execution.expectedArtifact} />
                  ) : null}
                  {summary.execution.verificationStatus ? (
                    <DetailRow label="Verification status" value={summary.execution.verificationStatus} />
                  ) : null}
                  {summary.execution.verifiedWhat ? (
                    <DetailRow label="What was verified" value={summary.execution.verifiedWhat} />
                  ) : null}
                  {summary.execution.nextOwner ? (
                    <DetailRow label="Next owner" value={summary.execution.nextOwner} />
                  ) : null}
                  {summary.execution.rollbackNote ? (
                    <DetailRow label="Rollback or narrowing note" value={summary.execution.rollbackNote} />
                  ) : null}
                </dl>
              </div>
            ) : null}
            {summary.hasCheckpoint || summary.hasRecovery ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Checkpoint & recovery
                </p>
                <dl className="mt-2 space-y-2 text-xs">
                  {summary.checkpoint.checkpointFile ? (
                    <DetailRow
                      label="Checkpoint file"
                      value={summary.checkpoint.checkpointFile}
                      breakWords
                    />
                  ) : null}
                  {summary.checkpoint.resumePoint ? (
                    <DetailRow label="Resume point" value={summary.checkpoint.resumePoint} />
                  ) : null}
                  {summary.checkpoint.desktopSummaryPath ? (
                    <DetailRow
                      label="Desktop summary path"
                      value={summary.checkpoint.desktopSummaryPath}
                      breakWords
                    />
                  ) : null}
                  {summary.recovery.status ? (
                    <DetailRow label="Recovery status" value={summary.recovery.status} />
                  ) : null}
                  {summary.recovery.trustScore !== null ? (
                    <DetailRow
                      label="Trust score"
                      value={`${summary.recovery.trustScore}${summary.recovery.scorerType ? ` (${summary.recovery.scorerType})` : ""}`}
                    />
                  ) : null}
                  {summary.recovery.inaccuracyWarning ? (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800">
                      <p className="text-[11px] font-semibold uppercase tracking-wider">
                        Inaccuracy warning
                      </p>
                      <p className="mt-1 text-xs">{summary.recovery.inaccuracyWarning}</p>
                    </div>
                  ) : null}
                  {summary.recovery.safeReuseScope ? (
                    <DetailRow label="Safe reuse scope" value={summary.recovery.safeReuseScope} />
                  ) : null}
                  {summary.recovery.authoritativeArtifacts.length > 0 ? (
                    <div className="space-y-2">
                      <dt className="text-xs font-semibold text-slate-600">Authoritative artifacts</dt>
                      <dd className="space-y-2">
                        {summary.recovery.authoritativeArtifacts.map((artifact) => (
                          <div
                            key={`${artifact.label}-${artifact.path}`}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2"
                          >
                            <p className="text-xs font-semibold text-slate-800">{artifact.label}</p>
                            <p className="mt-1 break-words text-[11px] text-slate-500">{artifact.path}</p>
                          </div>
                        ))}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            ) : null}
            {summary.hasRoadmap ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Roadmap queue & prioritization
                </p>
                <dl className="mt-2 space-y-2 text-xs">
                  {summary.roadmap.queueStatus ? (
                    <DetailRow label="Queue status" value={summary.roadmap.queueStatus} />
                  ) : null}
                  {summary.roadmap.leverageScore !== null ? (
                    <DetailRow label="Leverage score" value={summary.roadmap.leverageScore} />
                  ) : null}
                  {summary.roadmap.costScore !== null ? (
                    <DetailRow label="Cost score" value={summary.roadmap.costScore} />
                  ) : null}
                  {summary.roadmap.priorityRationale ? (
                    <DetailRow label="Priority rationale" value={summary.roadmap.priorityRationale} />
                  ) : null}
                  {summary.roadmap.blockerReason ? (
                    <DetailRow label="Blocker reason" value={summary.roadmap.blockerReason} />
                  ) : null}
                </dl>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No execution, recovery, or roadmap metadata yet.</p>
        )}
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {summary.hasAny ? "Additional custom fields" : "Custom fields"}
        </p>
        {customFieldDefinitionsLoading ? (
          <p className="text-sm text-slate-500">Loading custom fields…</p>
        ) : nonRoadmapDefinitions.length > 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <dl className="space-y-2">
              {nonRoadmapDefinitions.map((definition) => {
                const value = customFieldValues?.[definition.field_key];
                if (!isCustomFieldVisible(definition, value)) {
                  return null;
                }
                return (
                  <div
                    key={definition.id}
                    className="grid grid-cols-1 gap-2 sm:grid-cols-[160px_1fr] sm:gap-3"
                  >
                    <dt className="text-xs font-semibold text-slate-600">
                      {definition.label || definition.field_key}
                      {definition.required === true ? (
                        <span className="ml-1 text-rose-600">*</span>
                      ) : null}
                    </dt>
                    <dd className="text-xs text-slate-800">
                      {formatCustomFieldDetailValue(definition, value)}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        ) : summary.hasAny ? (
          <p className="text-sm text-slate-500">No additional custom fields.</p>
        ) : (
          <p className="text-sm text-slate-500">No custom fields.</p>
        )}
      </div>
    </>
  );
}
