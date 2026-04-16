/// <reference types="cypress" />

describe("/boards/:id roadmap metadata", () => {
  const apiBase = "**/api/v1";
  const email = "local-auth-user@example.com";

  function stubEmptySse() {
    const emptySse = {
      statusCode: 200,
      headers: { "content-type": "text/event-stream" },
      body: "",
    };

    cy.intercept("GET", `${apiBase}/boards/*/tasks/stream*`, emptySse);
    cy.intercept("GET", `${apiBase}/boards/*/approvals/stream*`, emptySse);
    cy.intercept("GET", `${apiBase}/boards/*/memory/stream*`, emptySse);
    cy.intercept("GET", `${apiBase}/agents/stream*`, emptySse);
  }

  it("renders execution, checkpoint, recovery, and roadmap queue metadata on the board and in task detail", () => {
    stubEmptySse();

    cy.intercept("GET", `${apiBase}/organizations/me/member*`, {
      statusCode: 200,
      body: {
        id: "m1",
        organization_id: "o1",
        user_id: "u1",
        role: "owner",
        all_boards_read: true,
        all_boards_write: true,
        created_at: "2026-02-11T00:00:00Z",
        updated_at: "2026-02-11T00:00:00Z",
        board_access: [{ board_id: "b1", can_read: true, can_write: true }],
      },
    }).as("membership");

    cy.intercept("GET", `${apiBase}/users/me*`, {
      statusCode: 200,
      body: {
        id: "u1",
        clerk_user_id: "clerk_u1",
        email,
        name: "Jane Test",
        preferred_name: "Jane",
        timezone: "America/New_York",
        is_super_admin: false,
      },
    }).as("me");

    cy.intercept("GET", `${apiBase}/organizations/me/list*`, {
      statusCode: 200,
      body: [{ id: "o1", name: "Personal", role: "owner", is_active: true }],
    }).as("organizations");

    cy.intercept("GET", `${apiBase}/tags*`, {
      statusCode: 200,
      body: { items: [], total: 0, limit: 200, offset: 0 },
    }).as("tags");

    cy.intercept("GET", `${apiBase}/organizations/me/custom-fields*`, {
      statusCode: 200,
      body: [
        {
          id: "f1",
          organization_id: "o1",
          field_key: "execution_owner",
          label: "Execution owner",
          field_type: "text",
          ui_visibility: "if_set",
          description: null,
          required: false,
          default_value: null,
          validation_regex: null,
          board_ids: ["b1"],
          created_at: "2026-02-11T00:00:00Z",
          updated_at: "2026-02-11T00:00:00Z",
        },
        {
          id: "f2",
          organization_id: "o1",
          field_key: "verification_status",
          label: "Verification status",
          field_type: "text",
          ui_visibility: "if_set",
          description: null,
          required: false,
          default_value: null,
          validation_regex: null,
          board_ids: ["b1"],
          created_at: "2026-02-11T00:00:00Z",
          updated_at: "2026-02-11T00:00:00Z",
        },
        {
          id: "f3",
          organization_id: "o1",
          field_key: "checkpoint_file",
          label: "Checkpoint file",
          field_type: "text",
          ui_visibility: "if_set",
          description: null,
          required: false,
          default_value: null,
          validation_regex: null,
          board_ids: ["b1"],
          created_at: "2026-02-11T00:00:00Z",
          updated_at: "2026-02-11T00:00:00Z",
        },
        {
          id: "f4",
          organization_id: "o1",
          field_key: "resume_point",
          label: "Resume point",
          field_type: "text_long",
          ui_visibility: "if_set",
          description: null,
          required: false,
          default_value: null,
          validation_regex: null,
          board_ids: ["b1"],
          created_at: "2026-02-11T00:00:00Z",
          updated_at: "2026-02-11T00:00:00Z",
        },
        {
          id: "f5",
          organization_id: "o1",
          field_key: "recovery_status",
          label: "Recovery status",
          field_type: "text",
          ui_visibility: "if_set",
          description: null,
          required: false,
          default_value: null,
          validation_regex: null,
          board_ids: ["b1"],
          created_at: "2026-02-11T00:00:00Z",
          updated_at: "2026-02-11T00:00:00Z",
        },
        {
          id: "f6",
          organization_id: "o1",
          field_key: "recovery_trust_score",
          label: "Recovery trust score",
          field_type: "integer",
          ui_visibility: "if_set",
          description: null,
          required: false,
          default_value: null,
          validation_regex: null,
          board_ids: ["b1"],
          created_at: "2026-02-11T00:00:00Z",
          updated_at: "2026-02-11T00:00:00Z",
        },
        {
          id: "f7",
          organization_id: "o1",
          field_key: "roadmap_queue_status",
          label: "Roadmap queue status",
          field_type: "text",
          ui_visibility: "if_set",
          description: null,
          required: false,
          default_value: null,
          validation_regex: null,
          board_ids: ["b1"],
          created_at: "2026-02-11T00:00:00Z",
          updated_at: "2026-02-11T00:00:00Z",
        },
        {
          id: "f8",
          organization_id: "o1",
          field_key: "leverage_score",
          label: "Leverage score",
          field_type: "integer",
          ui_visibility: "if_set",
          description: null,
          required: false,
          default_value: null,
          validation_regex: null,
          board_ids: ["b1"],
          created_at: "2026-02-11T00:00:00Z",
          updated_at: "2026-02-11T00:00:00Z",
        },
        {
          id: "f9",
          organization_id: "o1",
          field_key: "cost_score",
          label: "Cost score",
          field_type: "integer",
          ui_visibility: "if_set",
          description: null,
          required: false,
          default_value: null,
          validation_regex: null,
          board_ids: ["b1"],
          created_at: "2026-02-11T00:00:00Z",
          updated_at: "2026-02-11T00:00:00Z",
        },
      ],
    }).as("customFields");

    cy.intercept("GET", `${apiBase}/boards/b1/snapshot*`, {
      statusCode: 200,
      body: {
        board: {
          id: "b1",
          name: "Demo Board",
          slug: "demo-board",
          description: "Demo",
          gateway_id: "g1",
          board_group_id: null,
          board_type: "general",
          objective: null,
          success_metrics: null,
          target_date: null,
          goal_confirmed: true,
          goal_source: "test",
          organization_id: "o1",
          created_at: "2026-02-11T00:00:00Z",
          updated_at: "2026-02-11T00:00:00Z",
        },
        tasks: [
          {
            id: "t1",
            board_id: "b1",
            title: "Roadmap task",
            description: "Task carrying roadmap metadata",
            status: "in_progress",
            priority: "high",
            due_at: null,
            assigned_agent_id: null,
            depends_on_task_ids: [],
            created_by_user_id: null,
            in_progress_at: null,
            created_at: "2026-02-11T00:00:00Z",
            updated_at: "2026-02-11T00:00:00Z",
            blocked_by_task_ids: [],
            is_blocked: false,
            assignee: null,
            approvals_count: 0,
            approvals_pending_count: 0,
            custom_field_values: {
              execution_owner: "BigBrain",
              verification_status: "Independently verified",
              checkpoint_file: "memory/checkpoints/2026-04-16.md",
              resume_point: "Run deep regression suite",
              recovery_status: "Review before continue",
              recovery_trust_score: 7,
              roadmap_queue_status: "Active",
              leverage_score: 9,
              cost_score: 3,
            },
          },
        ],
        agents: [],
        approvals: [],
        chat_messages: [],
        pending_approvals_count: 0,
      },
    }).as("snapshot");

    cy.intercept("GET", `${apiBase}/boards/b1/group-snapshot*`, {
      statusCode: 200,
      body: { group: null, boards: [] },
    }).as("groupSnapshot");

    cy.intercept("GET", `${apiBase}/boards/b1/tasks/t1/comments*`, {
      statusCode: 200,
      body: { items: [], total: 0, limit: 200, offset: 0 },
    }).as("taskComments");

    cy.loginWithLocalAuth();
    cy.visit("/boards/b1");
    cy.waitForAppLoaded();

    cy.wait([
      "@snapshot",
      "@groupSnapshot",
      "@membership",
      "@me",
      "@organizations",
      "@tags",
      "@customFields",
    ]);

    cy.contains("Roadmap task").should("be.visible");
    cy.contains("Execution").should("be.visible");
    cy.contains("Owner: BigBrain").should("be.visible");
    cy.contains("Independently verified").should("be.visible");
    cy.contains("Checkpoint & recovery").should("be.visible");
    cy.contains("Review before continue").should("be.visible");
    cy.contains("Roadmap queue").should("be.visible");
    cy.contains(/^Active$/).should("be.visible");
    cy.contains("Leverage 9").should("be.visible");
    cy.contains("Cost 3").should("be.visible");

    cy.contains("Roadmap task").click();
    cy.wait("@taskComments");

    cy.contains(/task detail/i).should("be.visible");
    cy.contains("Execution & recovery").should("be.visible");
    cy.contains("Execution").should("be.visible");
    cy.contains("Checkpoint & recovery").should("be.visible");
    cy.contains("Roadmap queue & prioritization").should("be.visible");
    cy.contains("Checkpoint file").should("be.visible");
    cy.contains("memory/checkpoints/2026-04-16.md").should("be.visible");
    cy.contains("Trust score").should("be.visible");
    cy.contains(/^7$/).should("be.visible");
  });
});
