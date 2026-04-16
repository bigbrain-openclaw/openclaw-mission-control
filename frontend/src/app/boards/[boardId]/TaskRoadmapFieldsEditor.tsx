import type { Dispatch, SetStateAction } from "react";

import type { TaskCustomFieldDefinitionRead } from "@/api/generated/model";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  MISSION_CONTROL_ROADMAP_FIELD_GROUPS,
  ROADMAP_QUEUE_STATUS_OPTIONS,
  ROADMAP_RECOVERY_STATUS_OPTIONS,
  ROADMAP_VERIFICATION_STATUS_OPTIONS,
} from "@/lib/mission-control-roadmap-fields";

import {
  customFieldInputText,
  parseCustomFieldInputValue,
  type TaskCustomFieldValues,
} from "./custom-field-utils";

type TaskRoadmapFieldsEditorProps = {
  definitions: TaskCustomFieldDefinitionRead[];
  values: TaskCustomFieldValues;
  setValues: Dispatch<SetStateAction<TaskCustomFieldValues>>;
  isLoading: boolean;
  disabled: boolean;
  loadingMessage?: string;
  emptyMessage?: string;
};

const isValueSet = (value: unknown) => {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
};

const selectOptionsForKey = (fieldKey: string): string[] | null => {
  if (fieldKey === "verification_status") {
    return [...ROADMAP_VERIFICATION_STATUS_OPTIONS];
  }
  if (fieldKey === "recovery_status") {
    return [...ROADMAP_RECOVERY_STATUS_OPTIONS];
  }
  if (fieldKey === "roadmap_queue_status") {
    return [...ROADMAP_QUEUE_STATUS_OPTIONS];
  }
  return null;
};

export function TaskRoadmapFieldsEditor({
  definitions,
  values,
  setValues,
  isLoading,
  disabled,
  loadingMessage = "Loading roadmap fields…",
  emptyMessage = "Roadmap fields are not configured for this board yet.",
}: TaskRoadmapFieldsEditorProps) {
  if (isLoading) {
    return <p className="text-xs text-slate-500">{loadingMessage}</p>;
  }
  if (definitions.length === 0) {
    return <p className="text-xs text-slate-500">{emptyMessage}</p>;
  }

  const definitionsByKey = new Map(
    definitions.map((definition) => [definition.field_key, definition]),
  );

  return (
    <div className="space-y-4">
      {MISSION_CONTROL_ROADMAP_FIELD_GROUPS.map((group) => {
        const groupDefinitions = group.fieldKeys
          .map((fieldKey) => definitionsByKey.get(fieldKey))
          .filter(
            (
              definition,
            ): definition is TaskCustomFieldDefinitionRead => Boolean(definition),
          );
        if (groupDefinitions.length === 0) return null;

        const completedCount = groupDefinitions.filter((definition) =>
          isValueSet(values[definition.field_key]),
        ).length;

        return (
          <section
            key={group.id}
            className="rounded-xl border border-slate-200 bg-slate-50/80 p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {group.title}
                </p>
                <p className="mt-1 text-xs text-slate-500">{group.description}</p>
              </div>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                {completedCount}/{groupDefinitions.length} set
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {groupDefinitions.map((definition) => {
                const fieldValue = values[definition.field_key];
                const selectOptions = selectOptionsForKey(definition.field_key);
                const currentTextValue = customFieldInputText(fieldValue);
                const resolvedSelectOptions =
                  selectOptions &&
                  currentTextValue &&
                  !selectOptions.includes(currentTextValue)
                    ? [...selectOptions, currentTextValue]
                    : selectOptions;

                return (
                  <div key={definition.id} className="space-y-1.5">
                    <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      {definition.label || definition.field_key}
                      {definition.required === true ? (
                        <span className="ml-1 text-rose-600">*</span>
                      ) : null}
                    </label>

                    {resolvedSelectOptions ? (
                      <Select
                        value={currentTextValue || "unset"}
                        onValueChange={(value) =>
                          setValues((prev) => ({
                            ...prev,
                            [definition.field_key]: value === "unset" ? null : value,
                          }))
                        }
                        disabled={disabled}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Optional" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unset">Optional</SelectItem>
                          {resolvedSelectOptions.map((option) => (
                            <SelectItem key={option} value={option}>
                              {option}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : definition.field_type === "boolean" ? (
                      <Select
                        value={
                          fieldValue === true
                            ? "true"
                            : fieldValue === false
                              ? "false"
                              : "unset"
                        }
                        onValueChange={(value) =>
                          setValues((prev) => ({
                            ...prev,
                            [definition.field_key]:
                              value === "unset" ? null : value === "true",
                          }))
                        }
                        disabled={disabled}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Optional" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unset">Optional</SelectItem>
                          <SelectItem value="true">True</SelectItem>
                          <SelectItem value="false">False</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : definition.field_type === "text_long" ||
                      definition.field_type === "json" ? (
                      <Textarea
                        value={currentTextValue}
                        onChange={(event) => {
                          const nextFieldValue = parseCustomFieldInputValue(
                            definition,
                            event.target.value,
                          );
                          setValues((prev) => ({
                            ...prev,
                            [definition.field_key]: nextFieldValue,
                          }));
                        }}
                        placeholder={
                          definition.default_value !== undefined &&
                          definition.default_value !== null
                            ? `Default: ${customFieldInputText(definition.default_value)}`
                            : "Optional"
                        }
                        rows={definition.field_type === "text_long" ? 3 : 4}
                        disabled={disabled}
                      />
                    ) : (
                      <Input
                        type={
                          definition.field_type === "integer" ||
                          definition.field_type === "decimal"
                            ? "number"
                            : definition.field_type === "date"
                              ? "date"
                              : definition.field_type === "date_time"
                                ? "datetime-local"
                                : definition.field_type === "url"
                                  ? "url"
                                  : "text"
                        }
                        step={
                          definition.field_type === "decimal" ? "any" : undefined
                        }
                        value={currentTextValue}
                        onChange={(event) => {
                          const nextFieldValue = parseCustomFieldInputValue(
                            definition,
                            event.target.value,
                          );
                          setValues((prev) => ({
                            ...prev,
                            [definition.field_key]: nextFieldValue,
                          }));
                        }}
                        placeholder={
                          definition.default_value !== undefined &&
                          definition.default_value !== null
                            ? `Default: ${customFieldInputText(definition.default_value)}`
                            : "Optional"
                        }
                        disabled={disabled}
                      />
                    )}

                    {definition.description ? (
                      <p className="text-xs text-slate-500">{definition.description}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
