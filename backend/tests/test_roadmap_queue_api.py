from __future__ import annotations

from types import SimpleNamespace
from uuid import UUID, uuid4

import pytest
from fastapi import APIRouter, FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api.deps import get_session, require_org_admin
from app.api.task_custom_fields import router as task_custom_fields_router
from app.models.boards import Board
from app.models.organizations import Organization
from app.models.task_custom_fields import (
    BoardTaskCustomField,
    TaskCustomFieldDefinition,
    TaskCustomFieldValue,
)
from app.models.tasks import Task


async def _make_session_maker() -> async_sessionmaker[AsyncSession]:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
    return async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


def _build_app(
    session_maker: async_sessionmaker[AsyncSession],
    *,
    organization_id: UUID,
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
) -> tuple[UUID, list[Board]]:
    organization_id = uuid4()
    boards = [
        Board(
            id=uuid4(),
            organization_id=organization_id,
            name="Alpha",
            slug="alpha",
        ),
        Board(
            id=uuid4(),
            organization_id=organization_id,
            name="Beta",
            slug="beta",
        ),
    ]

    async with session_maker() as session:
        session.add(Organization(id=organization_id, name="Mission Control"))
        for board in boards:
            session.add(board)
        await session.commit()

    return organization_id, boards


@pytest.mark.asyncio
async def test_get_roadmap_queue_aggregates_only_tasks_with_roadmap_metadata() -> None:
    session_maker = await _make_session_maker()
    organization_id, boards = await _seed_org_with_boards(session_maker)

    async with session_maker() as session:
        roadmap_status_definition = TaskCustomFieldDefinition(
            organization_id=organization_id,
            field_key="roadmap_queue_status",
            label="Roadmap queue status",
            field_type="text",
            ui_visibility="if_set",
        )
        leverage_definition = TaskCustomFieldDefinition(
            organization_id=organization_id,
            field_key="leverage_score",
            label="Leverage score",
            field_type="integer",
            ui_visibility="if_set",
        )
        session.add(roadmap_status_definition)
        session.add(leverage_definition)
        await session.flush()

        session.add(
            BoardTaskCustomField(
                board_id=boards[0].id,
                task_custom_field_definition_id=roadmap_status_definition.id,
            ),
        )
        session.add(
            BoardTaskCustomField(
                board_id=boards[0].id,
                task_custom_field_definition_id=leverage_definition.id,
            ),
        )

        roadmap_task = Task(
            id=uuid4(),
            board_id=boards[0].id,
            title="Stabilize startup flow",
            description="Tighten the startup drilldown.",
            status="in_progress",
            priority="high",
        )
        plain_task = Task(
            id=uuid4(),
            board_id=boards[1].id,
            title="Unrelated cleanup",
            description="No roadmap metadata here.",
        )
        session.add(roadmap_task)
        session.add(plain_task)
        await session.flush()

        session.add(
            TaskCustomFieldValue(
                task_id=roadmap_task.id,
                task_custom_field_definition_id=roadmap_status_definition.id,
                value="Active",
            ),
        )
        session.add(
            TaskCustomFieldValue(
                task_id=roadmap_task.id,
                task_custom_field_definition_id=leverage_definition.id,
                value=9,
            ),
        )
        await session.commit()

    app = _build_app(session_maker, organization_id=organization_id)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        response = await client.get("/api/v1/organizations/me/custom-fields/roadmap-queue")

    assert response.status_code == 200
    payload = response.json()
    assert [board["name"] for board in payload["boards"]] == ["Alpha", "Beta"]
    assert len(payload["items"]) == 1
    assert payload["items"][0]["board"]["id"] == str(boards[0].id)
    assert payload["items"][0]["task"]["title"] == "Stabilize startup flow"
    assert payload["items"][0]["task"]["custom_field_values"] == {
        "roadmap_queue_status": "Active",
        "leverage_score": 9,
    }


@pytest.mark.asyncio
async def test_get_roadmap_queue_returns_boards_even_when_no_metadata_exists() -> None:
    session_maker = await _make_session_maker()
    organization_id, boards = await _seed_org_with_boards(session_maker)

    async with session_maker() as session:
        session.add(
            Task(
                id=uuid4(),
                board_id=boards[0].id,
                title="Plain task",
                description="No roadmap metadata",
            ),
        )
        await session.commit()

    app = _build_app(session_maker, organization_id=organization_id)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        response = await client.get("/api/v1/organizations/me/custom-fields/roadmap-queue")

    assert response.status_code == 200
    payload = response.json()
    assert [board["id"] for board in payload["boards"]] == [
        str(boards[0].id),
        str(boards[1].id),
    ]
    assert payload["items"] == []
