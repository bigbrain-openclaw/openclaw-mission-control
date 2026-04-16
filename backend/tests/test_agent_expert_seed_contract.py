from __future__ import annotations

import asyncio
from dataclasses import dataclass
from pathlib import Path
from types import SimpleNamespace
from uuid import uuid4

import pytest

import app.services.openclaw.agency_personas as agency_personas
import app.services.openclaw.provisioning_db as agent_service
from app.schemas.agents import (
    AgentCreate,
    AgentExpertPreviewRequest,
    AgentPersonaMatchRequest,
)


@dataclass
class _FakeSession:
    async def exec(self, *_args: object, **_kwargs: object) -> None:
        return None


@pytest.fixture
def persona_root(tmp_path: Path) -> Path:
    root = tmp_path / "references"
    engineering = root / "engineering"
    engineering.mkdir(parents=True)
    persona_path = engineering / "engineering-frontend-developer.md"
    persona_path.write_text(
        """---
name: Frontend Developer
description: React and dashboard expert
emoji: 🖥️
vibe: Pixel-perfect and practical.
---

# Frontend Developer

## Core Mission
- Own dashboards and UI workflows

## Critical Rules
- Keep interfaces clear
""",
        encoding="utf-8",
    )
    return root


def test_match_agent_personas_returns_service_level_suggestions(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    service = agent_service.AgentLifecycleService(_FakeSession())  # type: ignore[arg-type]
    board_id = uuid4()
    actor = SimpleNamespace(actor_type="user", user=SimpleNamespace(id=uuid4()))

    async def _fake_coerce(payload: AgentCreate, _actor: object) -> AgentCreate:
        return payload

    monkeypatch.setattr(service, "coerce_agent_create_payload", _fake_coerce)
    monkeypatch.setattr(
        agent_service,
        "suggest_agency_personas",
        lambda _description, limit=4: [
            agency_personas.AgencyPersonaSuggestion(
                path="/personas/engineering/frontend.md",
                relative_path="engineering/frontend.md",
                category="engineering",
                slug="frontend-developer",
                name="Frontend Developer",
                description="React and dashboard expert",
                emoji="🖥️",
                vibe="Pixel-perfect and practical.",
                color="blue",
                score=88,
                reason="Matched React and dashboard terms.",
                matched_terms=("react", "dashboard"),
            )
        ][:limit],
    )

    result = asyncio.run(
        service.match_agent_personas(
            payload=AgentPersonaMatchRequest(
                board_id=board_id,
                description="React dashboard expert",
                limit=4,
            ),
            actor=actor,
        )
    )

    assert len(result.items) == 1
    assert result.items[0].name == "Frontend Developer"
    assert result.items[0].relative_path == "engineering/frontend.md"
    assert result.items[0].matched_terms == ["react", "dashboard"]


def test_preview_expert_seed_returns_stable_create_contract(
    monkeypatch: pytest.MonkeyPatch,
    persona_root: Path,
) -> None:
    service = agent_service.AgentLifecycleService(_FakeSession())  # type: ignore[arg-type]
    board_id = uuid4()
    gateway_id = uuid4()
    seed_id = uuid4()
    persona_path = persona_root / "engineering" / "engineering-frontend-developer.md"

    board = SimpleNamespace(id=board_id, name="Mission Control")
    gateway = SimpleNamespace(id=gateway_id, workspace_root="/tmp/openclaw")
    actor = SimpleNamespace(actor_type="user", user=SimpleNamespace(id=uuid4()))

    async def _fake_coerce(payload: AgentCreate, _actor: object) -> AgentCreate:
        return payload

    async def _fake_require_board(*_args: object, **_kwargs: object) -> SimpleNamespace:
        return board

    async def _fake_require_gateway(_board: object) -> tuple[SimpleNamespace, object]:
        return gateway, object()

    class _FakeManager:
        def __init__(self, _gateway: object, _control_plane: object) -> None:
            pass

        def _build_context(
            self,
            *,
            agent: object,
            auth_token: str,
            user: object,
            board: object,
        ) -> dict[str, object]:
            return {
                "agent": agent,
                "auth_token": auth_token,
                "user": user,
                "board": board,
            }

        async def _augment_context(
            self,
            *,
            agent: object,
            context: dict[str, object],
        ) -> dict[str, object]:
            return context

        def _file_names(self, _agent: object) -> list[str]:
            return ["SOUL.md", "AGENTS.md", "IDENTITY.md", "MEMORY.md"]

        def _template_overrides(self, _agent: object) -> dict[str, object]:
            return {}

    def _fake_render_agent_files(*_args: object, **_kwargs: object) -> dict[str, str]:
        return {
            "SOUL.md": "# SOUL\nFrontend seed",
            "AGENTS.md": "# AGENTS\nOperator workflow",
            "IDENTITY.md": "# IDENTITY\nFrontend persona",
            "MEMORY.md": "# MEMORY\nInitial memory",
        }

    monkeypatch.setattr(service, "coerce_agent_create_payload", _fake_coerce)
    monkeypatch.setattr(service, "require_board", _fake_require_board)
    monkeypatch.setattr(service, "require_gateway", _fake_require_gateway)
    monkeypatch.setattr(agent_service, "BoardAgentLifecycleManager", _FakeManager)
    monkeypatch.setattr(agent_service, "_render_agent_files", _fake_render_agent_files)
    monkeypatch.setattr(
        agent_service,
        "load_agency_persona",
        lambda path: agency_personas.load_agency_persona(path, root=persona_root),
    )

    preview = asyncio.run(
        service.preview_expert_seed(
            payload=AgentExpertPreviewRequest(
                board_id=board_id,
                name="Mission Control Frontend Expert",
                description="Own Mission Control dashboards and React UI cleanup.",
                persona_path=str(persona_path),
                seed_id=seed_id,
                heartbeat_config={"every": "15m", "target": "last"},
            ),
            actor=actor,
        )
    )

    assert preview.seed_id == seed_id
    assert preview.create_payload.seed_id == seed_id
    assert preview.persona.name == "Frontend Developer"
    assert preview.workspace_path.endswith(f"workspace-mc-{seed_id}")
    assert [doc.name for doc in preview.docs] == [
        "SOUL.md",
        "AGENTS.md",
        "IDENTITY.md",
        "MEMORY.md",
    ]
    assert preview.create_payload.identity_profile is not None
    assert preview.create_payload.identity_profile["role"] == "Frontend Developer"
    assert "Mission Control dashboards" in preview.create_payload.identity_profile["purpose"]
    assert preview.create_payload.identity_template is None
    assert preview.create_payload.soul_template is not None
    assert "Frontend Developer" in preview.create_payload.soul_template


def test_create_agent_reuses_preview_seed_id_and_templates(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    service = agent_service.AgentLifecycleService(_FakeSession())  # type: ignore[arg-type]
    board_id = uuid4()
    gateway_id = uuid4()
    seed_id = uuid4()
    board = SimpleNamespace(id=board_id, name="Mission Control")
    gateway = SimpleNamespace(id=gateway_id, workspace_root="/tmp/openclaw")
    actor = SimpleNamespace(actor_type="user", user=SimpleNamespace(id=uuid4()))
    captured: dict[str, object] = {}

    payload = AgentCreate(
        name="Mission Control Frontend Expert",
        board_id=board_id,
        seed_id=seed_id,
        heartbeat_config={"every": "15m", "target": "last"},
        identity_profile={"role": "Frontend Developer", "emoji": "🖥️"},
        identity_template=None,
        soul_template="You are the Frontend Developer expert.",
    )

    async def _fake_coerce(original: AgentCreate, _actor: object) -> AgentCreate:
        return original

    async def _fake_require_board(*_args: object, **_kwargs: object) -> SimpleNamespace:
        return board

    async def _fake_enforce_limit(*_args: object, **_kwargs: object) -> None:
        return None

    async def _fake_require_gateway(_board: object) -> tuple[SimpleNamespace, object]:
        return gateway, object()

    async def _fake_ensure_unique_agent_name(*_args: object, **_kwargs: object) -> None:
        return None

    async def _fake_persist_new_agent(*, data: dict[str, object]) -> tuple[SimpleNamespace, str]:
        captured.update(data)
        return (
            SimpleNamespace(id=data["id"], board_id=data["board_id"], name=data["name"]),
            "raw-agent-token",
        )

    async def _fake_provision_new_agent(**kwargs: object) -> None:
        captured["provision_kwargs"] = kwargs

    monkeypatch.setattr(service, "coerce_agent_create_payload", _fake_coerce)
    monkeypatch.setattr(service, "require_board", _fake_require_board)
    monkeypatch.setattr(service, "enforce_board_spawn_limit_for_lead", _fake_enforce_limit)
    monkeypatch.setattr(service, "require_gateway", _fake_require_gateway)
    monkeypatch.setattr(service, "ensure_unique_agent_name", _fake_ensure_unique_agent_name)
    monkeypatch.setattr(service, "persist_new_agent", _fake_persist_new_agent)
    monkeypatch.setattr(service, "provision_new_agent", _fake_provision_new_agent)
    monkeypatch.setattr(service, "with_computed_status", lambda agent: agent)
    monkeypatch.setattr(service, "to_agent_read", lambda agent: agent)

    created = asyncio.run(service.create_agent(payload=payload, actor=actor))

    assert created.id == seed_id
    assert captured["id"] == seed_id
    assert captured["board_id"] == board_id
    assert captured["gateway_id"] == gateway_id
    assert captured["name"] == "Mission Control Frontend Expert"
    assert captured["heartbeat_config"] == {"every": "15m", "target": "last"}
    assert captured["identity_profile"] == {
        "role": "Frontend Developer",
        "emoji": "🖥️",
    }
    assert "identity_template" not in captured
    assert captured["soul_template"] == "You are the Frontend Developer expert."
    assert "seed_id" not in captured
    provision_kwargs = captured["provision_kwargs"]
    assert isinstance(provision_kwargs, dict)
    assert provision_kwargs["board"] is board
    assert provision_kwargs["gateway"] is gateway
    assert provision_kwargs["auth_token"] == "raw-agent-token"
