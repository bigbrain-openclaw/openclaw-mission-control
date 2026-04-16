import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { TaskCustomFieldDefinitionRead } from "@/api/generated/model";
import { TaskRoadmapFieldsEditor } from "./TaskRoadmapFieldsEditor";

const buildDefinition = (
  overrides: Partial<TaskCustomFieldDefinitionRead> = {},
): TaskCustomFieldDefinitionRead => ({
  id: "field-1",
  organization_id: "org-1",
  field_key: "execution_owner",
  field_type: "text",
  ui_visibility: "if_set",
  label: "Execution owner",
  required: false,
  default_value: null,
  description: null,
  validation_regex: null,
  board_ids: ["board-1"],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  ...overrides,
});

describe("TaskRoadmapFieldsEditor", () => {
  it("renders loading and empty states", () => {
    const { rerender } = render(
      <TaskRoadmapFieldsEditor
        definitions={[]}
        values={{}}
        setValues={vi.fn()}
        isLoading
        disabled={false}
      />,
    );

    expect(screen.getByText("Loading roadmap fields…")).toBeInTheDocument();

    rerender(
      <TaskRoadmapFieldsEditor
        definitions={[]}
        values={{}}
        setValues={vi.fn()}
        isLoading={false}
        disabled={false}
      />,
    );

    expect(
      screen.getByText("Roadmap fields are not configured for this board yet."),
    ).toBeInTheDocument();
  });

  it("renders roadmap groups and updates text values", () => {
    const setValues = vi.fn();

    render(
      <TaskRoadmapFieldsEditor
        definitions={[
          buildDefinition({ field_key: "execution_owner", label: "Execution owner" }),
          buildDefinition({
            id: "field-2",
            field_key: "verification_status",
            label: "Verification status",
          }),
          buildDefinition({
            id: "field-3",
            field_key: "roadmap_queue_status",
            label: "Roadmap queue status",
          }),
        ]}
        values={{}}
        setValues={setValues}
        isLoading={false}
        disabled={false}
      />,
    );

    expect(screen.getByText("Execution")).toBeInTheDocument();
    expect(screen.getByText("Roadmap queue")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "BigBrain" },
    });

    const updater = setValues.mock.calls.at(-1)?.[0] as (
      prev: Record<string, unknown>,
    ) => Record<string, unknown>;
    expect(updater({})).toEqual({ execution_owner: "BigBrain" });
  });
});
