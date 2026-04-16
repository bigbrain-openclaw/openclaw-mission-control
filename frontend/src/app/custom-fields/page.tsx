"use client";

export const dynamic = "force-dynamic";

import { useMemo, useState } from "react";
import Link from "next/link";

import { useAuth } from "@/auth/clerk";
import { useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/api/mutator";
import {
  useSyncRoadmapFieldPackApiV1OrganizationsMeCustomFieldsRoadmapPackSyncPost,
} from "@/api/generated/custom-fields/custom-fields";
import {
  type listBoardsApiV1BoardsGetResponse,
  useListBoardsApiV1BoardsGet,
} from "@/api/generated/boards/boards";
import {
  type listOrgCustomFieldsApiV1OrganizationsMeCustomFieldsGetResponse,
  getListOrgCustomFieldsApiV1OrganizationsMeCustomFieldsGetQueryKey,
  useDeleteOrgCustomFieldApiV1OrganizationsMeCustomFieldsTaskCustomFieldDefinitionIdDelete,
  useListOrgCustomFieldsApiV1OrganizationsMeCustomFieldsGet,
} from "@/api/generated/org-custom-fields/org-custom-fields";
import type { TaskCustomFieldDefinitionRead } from "@/api/generated/model";
import { CustomFieldsTable } from "@/components/custom-fields/CustomFieldsTable";
import { extractApiErrorMessage } from "@/components/custom-fields/custom-field-form-utils";
import { DashboardPageLayout } from "@/components/templates/DashboardPageLayout";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import {
  getRoadmapFieldPackCoverage,
  MISSION_CONTROL_ROADMAP_FIELD_PRESETS,
} from "@/lib/mission-control-roadmap-fields";
import { useOrganizationMembership } from "@/lib/use-organization-membership";
import { useUrlSorting } from "@/lib/use-url-sorting";

const CUSTOM_FIELD_SORTABLE_COLUMNS = ["field_key", "required", "updated_at"];

export default function CustomFieldsPage() {
  const { isSignedIn } = useAuth();
  const { isAdmin } = useOrganizationMembership(isSignedIn);
  const queryClient = useQueryClient();
  const { sorting, onSortingChange } = useUrlSorting({
    allowedColumnIds: CUSTOM_FIELD_SORTABLE_COLUMNS,
    defaultSorting: [{ id: "field_key", desc: false }],
    paramPrefix: "custom_fields",
  });

  const [deleteTarget, setDeleteTarget] =
    useState<TaskCustomFieldDefinitionRead | null>(null);
  const [isSeedDialogOpen, setIsSeedDialogOpen] = useState(false);
  const [seedResultMessage, setSeedResultMessage] = useState<string | null>(null);
  const [seedErrorMessage, setSeedErrorMessage] = useState<string | null>(null);

  const customFieldsQuery =
    useListOrgCustomFieldsApiV1OrganizationsMeCustomFieldsGet<
      listOrgCustomFieldsApiV1OrganizationsMeCustomFieldsGetResponse,
      ApiError
    >({
      query: {
        enabled: Boolean(isSignedIn),
        refetchOnMount: "always",
        refetchInterval: 30_000,
      },
    });
  const customFields = useMemo(
    () =>
      customFieldsQuery.data?.status === 200
        ? (customFieldsQuery.data.data ?? [])
        : [],
    [customFieldsQuery.data],
  );
  const boardsQuery = useListBoardsApiV1BoardsGet<
    listBoardsApiV1BoardsGetResponse,
    ApiError
  >(undefined, {
    query: {
      enabled: Boolean(isSignedIn),
      refetchOnMount: "always",
      refetchInterval: 30_000,
    },
  });
  const boards = useMemo(
    () =>
      boardsQuery.data?.status === 200 ? (boardsQuery.data.data.items ?? []) : [],
    [boardsQuery.data],
  );
  const boardIds = useMemo(() => boards.map((board) => board.id), [boards]);
  const roadmapCoverage = useMemo(
    () => getRoadmapFieldPackCoverage(customFields, boardIds),
    [customFields, boardIds],
  );
  const customFieldsKey =
    getListOrgCustomFieldsApiV1OrganizationsMeCustomFieldsGetQueryKey();
  const syncRoadmapFieldPackMutation =
    useSyncRoadmapFieldPackApiV1OrganizationsMeCustomFieldsRoadmapPackSyncPost<ApiError>();

  const deleteMutation =
    useDeleteOrgCustomFieldApiV1OrganizationsMeCustomFieldsTaskCustomFieldDefinitionIdDelete<ApiError>(
      {
        mutation: {
          onSuccess: async () => {
            setDeleteTarget(null);
            await queryClient.invalidateQueries({ queryKey: customFieldsKey });
          },
        },
      },
    );
  const isSeedingRoadmapPack = syncRoadmapFieldPackMutation.isPending;

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteMutation.mutate({ taskCustomFieldDefinitionId: deleteTarget.id });
  };

  const handleSeedRoadmapPack = async () => {
    if (!isAdmin || boardIds.length === 0) {
      setSeedErrorMessage("Create at least one board before seeding the roadmap field pack.");
      return;
    }

    setSeedErrorMessage(null);
    setSeedResultMessage(null);

    try {
      const response = await syncRoadmapFieldPackMutation.mutateAsync();
      if (response.status !== 200) {
        throw new Error("Unable to sync the roadmap field pack.");
      }

      await queryClient.invalidateQueries({ queryKey: customFieldsKey });
      const summary = response.data;
      setSeedResultMessage(
        `Roadmap field pack synced. Created ${summary.created ?? 0}, extended ${summary.extended ?? 0}, already covered ${summary.already_covered ?? 0}.`,
      );
      setIsSeedDialogOpen(false);
    } catch (error) {
      setSeedErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to seed the roadmap field pack.",
      );
    }
  };

  return (
    <>
      <DashboardPageLayout
        signedOut={{
          message: "Sign in to manage custom fields.",
          forceRedirectUrl: "/custom-fields",
          signUpForceRedirectUrl: "/custom-fields",
        }}
        title="Custom fields"
        description={`${customFields.length} custom field${customFields.length === 1 ? "" : "s"} configured for this organization.`}
        headerActions={
          isAdmin ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                onClick={() => setIsSeedDialogOpen(true)}
                disabled={boards.length === 0 || isSeedingRoadmapPack}
                title={
                  boards.length === 0
                    ? "Create a board first to seed roadmap fields."
                    : undefined
                }
              >
                {isSeedingRoadmapPack ? "Seeding roadmap pack…" : "Seed roadmap field pack"}
              </Button>
              <Link
                href="/custom-fields/new"
                className={buttonVariants({ size: "md", variant: "primary" })}
              >
                Add field
              </Link>
            </div>
          ) : null
        }
        isAdmin={isAdmin}
        adminOnlyMessage="Only organization owners and admins can manage custom fields."
        stickyHeader
      >
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 shadow-sm">
          <p className="font-semibold text-slate-900">Mission Control roadmap field pack</p>
          <p className="mt-1">
            Seed the canonical execution, checkpoint, recovery, and roadmap-prioritization fields across every board in this organization.
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-slate-600">
            <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">
              Boards: {boards.length}
            </span>
            <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">
              Create: {roadmapCoverage.creatable}
            </span>
            <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">
              Extend: {roadmapCoverage.extendable}
            </span>
            <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">
              Covered: {roadmapCoverage.alreadyCovered}
            </span>
          </div>
          {seedResultMessage ? (
            <p className="mt-3 text-sm text-emerald-700">{seedResultMessage}</p>
          ) : null}
          {seedErrorMessage ? (
            <p className="mt-3 text-sm text-rose-600">{seedErrorMessage}</p>
          ) : null}
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <CustomFieldsTable
            fields={customFields}
            isLoading={customFieldsQuery.isLoading}
            sorting={sorting}
            onSortingChange={onSortingChange}
            stickyHeader
            editHref={
              isAdmin ? (field) => `/custom-fields/${field.id}/edit` : undefined
            }
            onDelete={isAdmin ? setDeleteTarget : undefined}
            emptyState={{
              title: "No custom fields yet",
              description:
                "Create organization-level custom fields that appear on every task.",
              actionHref: isAdmin ? "/custom-fields/new" : undefined,
              actionLabel: isAdmin ? "Create your first field" : undefined,
            }}
          />
        </div>
        {customFieldsQuery.error ? (
          <p className="mt-4 text-sm text-rose-600">
            {customFieldsQuery.error.message}
          </p>
        ) : null}
      </DashboardPageLayout>

      <ConfirmActionDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        ariaLabel="Delete custom field"
        title="Delete custom field"
        description={
          <>
            This will delete <strong>{deleteTarget?.field_key}</strong>. This
            action cannot be undone.
          </>
        }
        errorMessage={
          deleteMutation.error
            ? extractApiErrorMessage(
                deleteMutation.error,
                "Unable to delete custom field.",
              )
            : undefined
        }
        onConfirm={handleDelete}
        isConfirming={deleteMutation.isPending}
      />
      <ConfirmActionDialog
        open={isSeedDialogOpen}
        onOpenChange={(open) => {
          setIsSeedDialogOpen(open);
          if (open) {
            setSeedErrorMessage(null);
          }
        }}
        ariaLabel="Seed roadmap field pack"
        title="Seed roadmap field pack"
        description={
          <>
            This will sync <strong>{MISSION_CONTROL_ROADMAP_FIELD_PRESETS.length}</strong> recommended Mission Control roadmap fields across <strong>{boards.length}</strong> board{boards.length === 1 ? "" : "s"}. Missing fields will be created, and existing roadmap fields will be extended to uncovered boards without overwriting labels or descriptions.
          </>
        }
        errorMessage={seedErrorMessage}
        confirmLabel="Seed field pack"
        confirmingLabel="Seeding…"
        onConfirm={handleSeedRoadmapPack}
        isConfirming={isSeedingRoadmapPack}
      />
    </>
  );
}
