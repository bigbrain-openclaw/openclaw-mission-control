"""Organization-level task custom field definition management."""

from __future__ import annotations

from typing import TYPE_CHECKING
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlmodel import col, select

from app.api.deps import require_org_admin, require_org_member
from app.core.time import utcnow
from app.db.session import get_session
from app.models.boards import Board
from app.models.tasks import Task
from app.models.task_custom_fields import (
    BoardTaskCustomField,
    TaskCustomFieldDefinition,
    TaskCustomFieldValue,
)
from app.schemas.common import OkResponse
from app.schemas.task_custom_fields import (
    RoadmapQueueBoardRead,
    RoadmapQueueEntryRead,
    RoadmapQueueRead,
    RoadmapQueueTaskRead,
    RoadmapFieldPackSyncFieldResult,
    RoadmapFieldPackSyncRead,
    TaskCustomFieldDefinitionCreate,
    TaskCustomFieldDefinitionRead,
    TaskCustomFieldDefinitionUpdate,
    TaskCustomFieldDefinitionBase,
    validate_custom_field_definition,
)
from app.services.organizations import OrganizationContext

if TYPE_CHECKING:
    from sqlmodel.ext.asyncio.session import AsyncSession


router = APIRouter(prefix="/organizations/me/custom-fields", tags=["custom-fields"])
SESSION_DEP = Depends(get_session)
ORG_MEMBER_DEP = Depends(require_org_member)
ORG_ADMIN_DEP = Depends(require_org_admin)

MISSION_CONTROL_ROADMAP_FIELD_PRESETS: tuple[TaskCustomFieldDefinitionBase, ...] = (
    TaskCustomFieldDefinitionBase(
        field_key="execution_owner",
        label="Execution owner",
        field_type="text",
        ui_visibility="if_set",
        description="Primary owner of the current execution slice.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="execution_scope",
        label="Execution scope",
        field_type="text_long",
        ui_visibility="if_set",
        description="Bounded scope for the current block.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="expected_artifact",
        label="Expected artifact",
        field_type="text",
        ui_visibility="if_set",
        description="The concrete artifact expected from this task or workstream.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="verification_status",
        label="Verification status",
        field_type="text",
        ui_visibility="if_set",
        description="For example: Self-checked, Independently verified, Partially verified, Unverified.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="verified_what",
        label="What was verified",
        field_type="text_long",
        ui_visibility="if_set",
        description="What was actually checked or validated.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="next_owner",
        label="Next owner",
        field_type="text",
        ui_visibility="if_set",
        description="Who should take the next step after this block.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="rollback_note",
        label="Rollback or narrowing note",
        field_type="text_long",
        ui_visibility="if_set",
        description="Rollback path, narrowing note, or safe fallback.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="checkpoint_file",
        label="Checkpoint file",
        field_type="text",
        ui_visibility="if_set",
        description="Primary checkpoint or handoff file path.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="resume_point",
        label="Resume point",
        field_type="text_long",
        ui_visibility="if_set",
        description="Exact resume point for the next operator or session.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="desktop_summary_path",
        label="Desktop summary path",
        field_type="text",
        ui_visibility="if_set",
        description="Path to the desktop-visible summary or report.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="recovery_status",
        label="Recovery status",
        field_type="text",
        ui_visibility="if_set",
        description="Bounded recovery posture for this workstream.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="recovery_trust_score",
        label="Recovery trust score",
        field_type="integer",
        ui_visibility="if_set",
        description="Optional trust score, for example 7 out of 9.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="recovery_scorer_type",
        label="Recovery scorer type",
        field_type="text",
        ui_visibility="if_set",
        description="Who or what produced the recovery trust score.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="recovery_inaccuracy_warning",
        label="Recovery inaccuracy warning",
        field_type="text_long",
        ui_visibility="if_set",
        description="Specific warning about summary weakness or uncertainty.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="safe_reuse_scope",
        label="Safe reuse scope",
        field_type="text_long",
        ui_visibility="if_set",
        description="What can be safely reused without reopening source artifacts.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="authoritative_artifacts",
        label="Authoritative artifacts",
        field_type="json",
        ui_visibility="if_set",
        description="JSON array of artifact paths or {label, path} objects.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="roadmap_queue_status",
        label="Roadmap queue status",
        field_type="text",
        ui_visibility="if_set",
        description="For example: Candidate, Active, Blocked, Completed.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="leverage_score",
        label="Leverage score",
        field_type="integer",
        ui_visibility="if_set",
        description="Relative leverage score for prioritization.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="cost_score",
        label="Cost score",
        field_type="integer",
        ui_visibility="if_set",
        description="Relative cost score for prioritization.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="priority_rationale",
        label="Priority rationale",
        field_type="text_long",
        ui_visibility="if_set",
        description="Why this block should happen now, next, later, or remain blocked.",
    ),
    TaskCustomFieldDefinitionBase(
        field_key="blocker_reason",
        label="Blocker reason",
        field_type="text_long",
        ui_visibility="if_set",
        description="Specific blocker or dependency reason.",
    ),
)
MISSION_CONTROL_ROADMAP_FIELD_KEYS: tuple[str, ...] = tuple(
    preset.field_key for preset in MISSION_CONTROL_ROADMAP_FIELD_PRESETS
)


def _to_definition_read_payload(
    *,
    definition: TaskCustomFieldDefinition,
    board_ids: list[UUID],
) -> TaskCustomFieldDefinitionRead:
    payload = TaskCustomFieldDefinitionRead.model_validate(definition, from_attributes=True)
    payload.board_ids = board_ids
    return payload


async def _board_ids_by_definition_id(
    *,
    session: AsyncSession,
    definition_ids: list[UUID],
) -> dict[UUID, list[UUID]]:
    if not definition_ids:
        return {}
    rows = (
        await session.exec(
            select(
                col(BoardTaskCustomField.task_custom_field_definition_id),
                col(BoardTaskCustomField.board_id),
            ).where(
                col(BoardTaskCustomField.task_custom_field_definition_id).in_(definition_ids),
            ),
        )
    ).all()
    board_ids_by_definition_id: dict[UUID, list[UUID]] = {
        definition_id: [] for definition_id in definition_ids
    }
    for definition_id, board_id in rows:
        board_ids_by_definition_id.setdefault(definition_id, []).append(board_id)
    for definition_id in board_ids_by_definition_id:
        board_ids_by_definition_id[definition_id].sort(key=str)
    return board_ids_by_definition_id


async def _validated_board_ids_for_org(
    *,
    session: AsyncSession,
    ctx: OrganizationContext,
    board_ids: list[UUID],
) -> list[UUID]:
    normalized_board_ids = list(dict.fromkeys(board_ids))
    if not normalized_board_ids:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="At least one board must be selected.",
        )
    valid_board_ids = set(
        (
            await session.exec(
                select(col(Board.id)).where(
                    col(Board.organization_id) == ctx.organization.id,
                    col(Board.id).in_(normalized_board_ids),
                ),
            )
        ).all(),
    )
    missing_board_ids = sorted(
        {board_id for board_id in normalized_board_ids if board_id not in valid_board_ids},
        key=str,
    )
    if missing_board_ids:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "message": "Some selected boards are invalid for this organization.",
                "invalid_board_ids": [str(value) for value in missing_board_ids],
            },
        )
    return normalized_board_ids


def _normalized_text(value: object | None) -> str:
    return value.strip() if isinstance(value, str) else ""


def _has_any_roadmap_metadata(values: dict[str, object | None]) -> bool:
    has_execution = any(
        _normalized_text(values.get(field_key))
        for field_key in (
            "execution_owner",
            "execution_scope",
            "expected_artifact",
            "verification_status",
            "verified_what",
            "next_owner",
            "rollback_note",
        )
    )
    has_checkpoint = any(
        _normalized_text(values.get(field_key))
        for field_key in (
            "checkpoint_file",
            "resume_point",
            "desktop_summary_path",
        )
    )
    authoritative_artifacts = values.get("authoritative_artifacts")
    has_recovery = any(
        _normalized_text(values.get(field_key))
        for field_key in (
            "recovery_status",
            "recovery_scorer_type",
            "recovery_inaccuracy_warning",
            "safe_reuse_scope",
        )
    ) or (
        isinstance(values.get("recovery_trust_score"), (int, float))
        and not isinstance(values.get("recovery_trust_score"), bool)
    ) or (isinstance(authoritative_artifacts, list) and len(authoritative_artifacts) > 0)
    has_roadmap = any(
        _normalized_text(values.get(field_key))
        for field_key in (
            "roadmap_queue_status",
            "priority_rationale",
            "blocker_reason",
        )
    ) or any(
        isinstance(values.get(field_key), (int, float))
        and not isinstance(values.get(field_key), bool)
        for field_key in ("leverage_score", "cost_score")
    )
    return has_execution or has_checkpoint or has_recovery or has_roadmap


async def _roadmap_queue_custom_field_values_by_task_id(
    *,
    session: AsyncSession,
    boards: list[Board],
    tasks: list[Task],
) -> dict[UUID, dict[str, object | None]]:
    if not boards or not tasks:
        return {}

    board_ids = [board.id for board in boards]
    definitions = list(
        await session.exec(
            select(BoardTaskCustomField.board_id, TaskCustomFieldDefinition)
            .join(
                TaskCustomFieldDefinition,
                col(BoardTaskCustomField.task_custom_field_definition_id)
                == col(TaskCustomFieldDefinition.id),
            )
            .where(
                col(BoardTaskCustomField.board_id).in_(board_ids),
                col(TaskCustomFieldDefinition.field_key).in_(MISSION_CONTROL_ROADMAP_FIELD_KEYS),
            ),
        ),
    )

    definitions_by_board_id: dict[UUID, dict[str, TaskCustomFieldDefinition]] = {
        board.id: {} for board in boards
    }
    definitions_by_id: dict[UUID, TaskCustomFieldDefinition] = {}
    for board_id, definition in definitions:
        definitions_by_board_id.setdefault(board_id, {})[definition.field_key] = definition
        definitions_by_id[definition.id] = definition

    values_by_task_id: dict[UUID, dict[str, object | None]] = {}
    for task in tasks:
        if task.board_id is None:
            values_by_task_id[task.id] = {}
            continue
        defaults = {
            field_key: definition.default_value
            for field_key, definition in definitions_by_board_id.get(task.board_id, {}).items()
        }
        values_by_task_id[task.id] = defaults

    if not definitions_by_id:
        return values_by_task_id

    rows = (
        await session.exec(
            select(
                col(TaskCustomFieldValue.task_id),
                col(TaskCustomFieldValue.task_custom_field_definition_id),
                col(TaskCustomFieldValue.value),
            ).where(
                col(TaskCustomFieldValue.task_id).in_([task.id for task in tasks]),
                col(TaskCustomFieldValue.task_custom_field_definition_id).in_(
                    list(definitions_by_id),
                ),
            ),
        )
    ).all()
    for task_id, definition_id, value in rows:
        definition = definitions_by_id.get(definition_id)
        if definition is None:
            continue
        values_by_task_id.setdefault(task_id, {})[definition.field_key] = value

    return values_by_task_id


async def _get_org_definition(
    *,
    session: AsyncSession,
    ctx: OrganizationContext,
    definition_id: UUID,
) -> TaskCustomFieldDefinition:
    definition = (
        await session.exec(
            select(TaskCustomFieldDefinition).where(
                col(TaskCustomFieldDefinition.id) == definition_id,
                col(TaskCustomFieldDefinition.organization_id) == ctx.organization.id,
            ),
        )
    ).first()
    if definition is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    return definition


@router.get("", response_model=list[TaskCustomFieldDefinitionRead])
async def list_org_custom_fields(
    ctx: OrganizationContext = ORG_MEMBER_DEP,
    session: AsyncSession = SESSION_DEP,
) -> list[TaskCustomFieldDefinitionRead]:
    """List task custom field definitions for the authenticated organization."""
    definitions = list(
        await session.exec(
            select(TaskCustomFieldDefinition)
            .where(col(TaskCustomFieldDefinition.organization_id) == ctx.organization.id)
            .order_by(func.lower(col(TaskCustomFieldDefinition.label)).asc()),
        ),
    )
    board_ids_by_definition_id = await _board_ids_by_definition_id(
        session=session,
        definition_ids=[definition.id for definition in definitions],
    )
    return [
        _to_definition_read_payload(
            definition=definition,
            board_ids=board_ids_by_definition_id.get(definition.id, []),
        )
        for definition in definitions
    ]


@router.post("/roadmap-pack/sync", response_model=RoadmapFieldPackSyncRead)
async def sync_roadmap_field_pack(
    ctx: OrganizationContext = ORG_ADMIN_DEP,
    session: AsyncSession = SESSION_DEP,
) -> RoadmapFieldPackSyncRead:
    """Create or extend the canonical Mission Control roadmap custom-field pack."""
    board_ids = list(
        await session.exec(
            select(col(Board.id))
            .where(col(Board.organization_id) == ctx.organization.id)
            .order_by(col(Board.name).asc(), col(Board.id).asc()),
        ),
    )
    if not board_ids:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Create at least one board before syncing the roadmap field pack.",
        )

    field_keys = [preset.field_key for preset in MISSION_CONTROL_ROADMAP_FIELD_PRESETS]
    definitions = list(
        await session.exec(
            select(TaskCustomFieldDefinition).where(
                col(TaskCustomFieldDefinition.organization_id) == ctx.organization.id,
                col(TaskCustomFieldDefinition.field_key).in_(field_keys),
            ),
        ),
    )
    definitions_by_key = {definition.field_key: definition for definition in definitions}
    board_ids_by_definition_id = await _board_ids_by_definition_id(
        session=session,
        definition_ids=[definition.id for definition in definitions],
    )

    results: list[RoadmapFieldPackSyncFieldResult] = []
    created = 0
    extended = 0
    already_covered = 0

    for preset in MISSION_CONTROL_ROADMAP_FIELD_PRESETS:
        existing = definitions_by_key.get(preset.field_key)
        if existing is None:
            validate_custom_field_definition(
                field_type=preset.field_type,
                validation_regex=preset.validation_regex,
                default_value=preset.default_value,
            )
            definition = TaskCustomFieldDefinition(
                organization_id=ctx.organization.id,
                field_key=preset.field_key,
                label=preset.label or preset.field_key,
                field_type=preset.field_type,
                ui_visibility=preset.ui_visibility,
                validation_regex=preset.validation_regex,
                description=preset.description,
                required=preset.required,
                default_value=preset.default_value,
            )
            session.add(definition)
            await session.flush()
            for board_id in board_ids:
                session.add(
                    BoardTaskCustomField(
                        board_id=board_id,
                        task_custom_field_definition_id=definition.id,
                    ),
                )
            definitions_by_key[preset.field_key] = definition
            results.append(
                RoadmapFieldPackSyncFieldResult(
                    field_key=preset.field_key,
                    definition_id=definition.id,
                    action="created",
                    added_board_ids=board_ids,
                ),
            )
            created += 1
            continue

        current_board_ids = set(board_ids_by_definition_id.get(existing.id, []))
        missing_board_ids = [board_id for board_id in board_ids if board_id not in current_board_ids]
        if not missing_board_ids:
            results.append(
                RoadmapFieldPackSyncFieldResult(
                    field_key=preset.field_key,
                    definition_id=existing.id,
                    action="already_covered",
                ),
            )
            already_covered += 1
            continue

        for board_id in missing_board_ids:
            session.add(
                BoardTaskCustomField(
                    board_id=board_id,
                    task_custom_field_definition_id=existing.id,
                ),
            )
        results.append(
            RoadmapFieldPackSyncFieldResult(
                field_key=preset.field_key,
                definition_id=existing.id,
                action="extended",
                added_board_ids=missing_board_ids,
            ),
        )
        extended += 1

    await session.commit()
    return RoadmapFieldPackSyncRead(
        board_ids=board_ids,
        created=created,
        extended=extended,
        already_covered=already_covered,
        total=len(MISSION_CONTROL_ROADMAP_FIELD_PRESETS),
        results=results,
    )


@router.get("/roadmap-queue", response_model=RoadmapQueueRead)
async def get_roadmap_queue(
    ctx: OrganizationContext = ORG_ADMIN_DEP,
    session: AsyncSession = SESSION_DEP,
) -> RoadmapQueueRead:
    """Aggregate roadmap-bearing tasks across all boards in the organization."""
    boards = list(
        await session.exec(
            select(Board)
            .where(col(Board.organization_id) == ctx.organization.id)
            .order_by(func.lower(col(Board.name)).asc(), col(Board.id).asc()),
        ),
    )
    board_refs = [RoadmapQueueBoardRead(id=board.id, name=board.name) for board in boards]
    if not boards:
        return RoadmapQueueRead(boards=board_refs, items=[])

    board_ids = [board.id for board in boards]
    board_by_id = {board.id: board for board in boards}
    tasks = list(
        await session.exec(
            select(Task)
            .where(col(Task.board_id).in_(board_ids))
            .order_by(col(Task.updated_at).desc(), col(Task.created_at).desc(), col(Task.id).asc()),
        ),
    )
    if not tasks:
        return RoadmapQueueRead(boards=board_refs, items=[])

    values_by_task_id = await _roadmap_queue_custom_field_values_by_task_id(
        session=session,
        boards=boards,
        tasks=tasks,
    )

    items: list[RoadmapQueueEntryRead] = []
    for task in tasks:
        if task.board_id is None:
            continue
        board = board_by_id.get(task.board_id)
        if board is None:
            continue
        custom_field_values = values_by_task_id.get(task.id, {})
        if not _has_any_roadmap_metadata(custom_field_values):
            continue
        items.append(
            RoadmapQueueEntryRead(
                board=RoadmapQueueBoardRead(id=board.id, name=board.name),
                task=RoadmapQueueTaskRead.model_validate(task, from_attributes=True).model_copy(
                    update={"custom_field_values": custom_field_values},
                ),
            ),
        )

    return RoadmapQueueRead(boards=board_refs, items=items)


@router.post("", response_model=TaskCustomFieldDefinitionRead)
async def create_org_custom_field(
    payload: TaskCustomFieldDefinitionCreate,
    ctx: OrganizationContext = ORG_ADMIN_DEP,
    session: AsyncSession = SESSION_DEP,
) -> TaskCustomFieldDefinitionRead:
    """Create an organization-level task custom field definition."""
    board_ids = await _validated_board_ids_for_org(
        session=session,
        ctx=ctx,
        board_ids=payload.board_ids,
    )
    try:
        validate_custom_field_definition(
            field_type=payload.field_type,
            validation_regex=payload.validation_regex,
            default_value=payload.default_value,
        )
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(err),
        ) from err
    definition = TaskCustomFieldDefinition(
        organization_id=ctx.organization.id,
        field_key=payload.field_key,
        label=payload.label or payload.field_key,
        field_type=payload.field_type,
        ui_visibility=payload.ui_visibility,
        validation_regex=payload.validation_regex,
        description=payload.description,
        required=payload.required,
        default_value=payload.default_value,
    )
    session.add(definition)
    await session.flush()
    for board_id in board_ids:
        session.add(
            BoardTaskCustomField(
                board_id=board_id,
                task_custom_field_definition_id=definition.id,
            ),
        )
    try:
        await session.commit()
    except IntegrityError as err:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Field key already exists in this organization.",
        ) from err

    await session.refresh(definition)
    return _to_definition_read_payload(definition=definition, board_ids=board_ids)


@router.patch("/{task_custom_field_definition_id}", response_model=TaskCustomFieldDefinitionRead)
async def update_org_custom_field(
    task_custom_field_definition_id: UUID,
    payload: TaskCustomFieldDefinitionUpdate,
    ctx: OrganizationContext = ORG_ADMIN_DEP,
    session: AsyncSession = SESSION_DEP,
) -> TaskCustomFieldDefinitionRead:
    """Update an organization-level task custom field definition."""
    definition = await _get_org_definition(
        session=session,
        ctx=ctx,
        definition_id=task_custom_field_definition_id,
    )
    updates = payload.model_dump(exclude_unset=True)
    board_ids = updates.pop("board_ids", None)
    validated_board_ids: list[UUID] | None = None
    if board_ids is not None:
        validated_board_ids = await _validated_board_ids_for_org(
            session=session,
            ctx=ctx,
            board_ids=board_ids,
        )
    next_field_type = updates.get("field_type", definition.field_type)
    next_validation_regex = (
        updates["validation_regex"]
        if "validation_regex" in updates
        else definition.validation_regex
    )
    next_default_value = (
        updates["default_value"] if "default_value" in updates else definition.default_value
    )
    try:
        validate_custom_field_definition(
            field_type=next_field_type,
            validation_regex=next_validation_regex,
            default_value=next_default_value,
        )
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(err),
        ) from err
    for key, value in updates.items():
        setattr(definition, key, value)
    if validated_board_ids is not None:
        bindings = list(
            await session.exec(
                select(BoardTaskCustomField).where(
                    col(BoardTaskCustomField.task_custom_field_definition_id) == definition.id,
                ),
            ),
        )
        current_board_ids = {binding.board_id for binding in bindings}
        target_board_ids = set(validated_board_ids)
        for binding in bindings:
            if binding.board_id not in target_board_ids:
                await session.delete(binding)
        for board_id in validated_board_ids:
            if board_id in current_board_ids:
                continue
            session.add(
                BoardTaskCustomField(
                    board_id=board_id,
                    task_custom_field_definition_id=definition.id,
                ),
            )
    definition.updated_at = utcnow()
    session.add(definition)

    try:
        await session.commit()
    except IntegrityError as err:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Field key already exists in this organization.",
        ) from err

    await session.refresh(definition)
    if validated_board_ids is None:
        board_ids = (
            await _board_ids_by_definition_id(
                session=session,
                definition_ids=[definition.id],
            )
        ).get(definition.id, [])
    else:
        board_ids = validated_board_ids
    return _to_definition_read_payload(definition=definition, board_ids=board_ids)


@router.delete("/{task_custom_field_definition_id}", response_model=OkResponse)
async def delete_org_custom_field(
    task_custom_field_definition_id: UUID,
    ctx: OrganizationContext = ORG_ADMIN_DEP,
    session: AsyncSession = SESSION_DEP,
) -> OkResponse:
    """Delete an org-level definition when it has no persisted task values."""
    definition = await _get_org_definition(
        session=session,
        ctx=ctx,
        definition_id=task_custom_field_definition_id,
    )
    value_ids = (
        await session.exec(
            select(col(TaskCustomFieldValue.id)).where(
                col(TaskCustomFieldValue.task_custom_field_definition_id) == definition.id,
            ),
        )
    ).all()
    if value_ids:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete a custom field definition while task values exist.",
        )

    bindings = list(
        await session.exec(
            select(BoardTaskCustomField).where(
                col(BoardTaskCustomField.task_custom_field_definition_id) == definition.id,
            ),
        ),
    )
    for binding in bindings:
        await session.delete(binding)
    await session.delete(definition)
    await session.commit()
    return OkResponse()
