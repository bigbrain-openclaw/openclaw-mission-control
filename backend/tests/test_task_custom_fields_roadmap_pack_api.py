from __future__ import annotations

from types import SimpleNamespace
from uuid import UUID, uuid4

import pytest
from fastapi import APIRouter, FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlmodel import SQLModel, col, select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.deps import get_session, require_org_admin
from app.api.task_custom_fields import (
    MISSION_CONTROL_ROADMAP_FIELD_PRESETS,
    router as task_custom_fields_router,
)
from app.models.boards import Board
from app.models.organizations import Organization
from app.models.task_custom_fields import BoardTaskCustomField, TaskCustomFieldDefinition


async def _make_session_maker() -> async_sessionmaker[AsyncSession]:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
    return async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


def _build_app(
    session_maker: async_sessionmaker[AsyncSession],
    *,
    organization_id,
) -> FastAPI:
    app = FastAPI()
    api_v1 = APIRouter(prefix="/api/v1")
    api_v1.include_router(task_custom_fields_router)
    app.include_router(api_v1)

    async def _override_get_session() -> AsyncSession:
        async with session_maker() as session:
            yield session

    app.dependency_overrides[get_session] = _override_get_session
    app.dependency_overrides[require_org_admin] = lambda: SimpleNamespace(
        organization=SimpleNamespace(id=organization_id),
    )
    return app


async def _seed_org_with_boards(
    session_maker: async_sessionmaker[AsyncSession],
    *,
    board_count: int,
) -> tuple[UUID, list[UUID]]:
    organization_id = uuid4()
    board_ids: list[UUID] = []

    async with session_maker() as session:
        session.add(Organization(id=organization_id, name="Mission Control"))
        for index in range(board_count):
            board_id = uuid4()
            board_ids.append(board_id)
            session.add(
                Board(
                    id=board_id,
                    organization_id=organization_id,
                    name=f"Board {index + 1}",
                    slug=f"board-{index + 1}",
                ),
            )
        await session.commit()

    return organization_id, board_ids


@pytest.mark.asyncio
async def test_sync_roadmap_field_pack_creates_and_extends_missing_bindings() -> None:
    session_maker = await _make_session_maker()
    organization_id, board_ids = await _seed_org_with_boards(session_maker, board_count=2)

    async with session_maker() as session:
        definition = TaskCustomFieldDefinition(
            organization_id=organization_id,
            field_key="execution_owner",
            label="Execution owner",
            field_type="text",
            ui_visibility="if_set",
            description="Primary owner of the current execution slice.",
            required=False,
            default_value=None,
        )
        session.add(definition)
        await session.flush()
        session.add(
            BoardTaskCustomField(
                board_id=board_ids[0],
                task_custom_field_definition_id=definition.id,
            ),
        )
        await session.commit()

    app = _build_app(session_maker, organization_id=organization_id)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        response = await client.post("/api/v1/organizations/me/custom-fields/roadmap-pack/sync")

    assert response.status_code == 200
    payload = response.json()
    assert payload["created"] == len(MISSION_CONTROL_ROADMAP_FIELD_PRESETS) - 1
    assert payload["extended"] == 1
    assert payload["already_covered"] == 0
    assert payload["total"] == len(MISSION_CONTROL_ROADMAP_FIELD_PRESETS)

    by_field = {item["field_key"]: item for item in payload["results"]}
    assert by_field["execution_owner"]["action"] == "extended"
    assert by_field["execution_owner"]["added_board_ids"] == [str(board_ids[1])]

    async with session_maker() as session:
        definitions = list(
            await session.exec(
                select(TaskCustomFieldDefinition).where(
                    col(TaskCustomFieldDefinition.organization_id) == organization_id,
                ),
            ),
        )
        bindings = list(await session.exec(select(BoardTaskCustomField)))

    assert len(definitions) == len(MISSION_CONTROL_ROADMAP_FIELD_PRESETS)
    assert len(bindings) == len(MISSION_CONTROL_ROADMAP_FIELD_PRESETS) * 2


@pytest.mark.asyncio
async def test_sync_roadmap_field_pack_requires_at_least_one_board() -> None:
    session_maker = await _make_session_maker()
    organization_id, _board_ids = await _seed_org_with_boards(session_maker, board_count=0)
    app = _build_app(session_maker, organization_id=organization_id)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        response = await client.post("/api/v1/organizations/me/custom-fields/roadmap-pack/sync")

    assert response.status_code == 422
    assert response.json()["detail"] == (
        "Create at least one board before syncing the roadmap field pack."
    )
