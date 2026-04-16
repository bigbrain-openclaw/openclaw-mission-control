from __future__ import annotations

import asyncio
import json
from datetime import UTC, datetime
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi import APIRouter, FastAPI
from httpx import ASGITransport, AsyncClient

from app.api.deps import require_org_admin
from app.api.startup_health import get_startup_health, router as startup_health_router


@pytest.fixture
def startup_logs_root(tmp_path: Path) -> Path:
    root = tmp_path / "logs" / "startup"
    root.mkdir(parents=True)
    (root / "postflight-2026-04-15_080333.json").write_text(
        json.dumps(
            {
                "timestamp": "2026-04-15T08:03:33+02:00",
                "status": "degraded",
                "readyServices": ["Mission Control Backend"],
                "missingServices": ["OpenClaw Gateway", "Mission Control UI"],
                "checks": [
                    {"name": "Mission Control Backend", "port": 8000, "ok": True},
                    {"name": "OpenClaw Gateway", "port": 18789, "ok": False},
                ],
            }
        ),
        encoding="utf-8",
    )
    (root / "postflight-manual-verification.json").write_text(
        "\ufeff"
        + json.dumps(
            {
                "timestamp": "2026-04-15T18:56:29+02:00",
                "status": "ok",
                "waitedSeconds": 1.6,
                "attempts": 1,
                "readyServices": [
                    "OpenClaw Gateway",
                    "Mission Control Backend",
                    "Mission Control UI",
                ],
                "missingServices": [],
                "checks": [
                    {"name": "OpenClaw Gateway", "port": 18789, "ok": True},
                    {"name": "Mission Control Backend", "port": 8000, "ok": True},
                ],
            }
        ),
        encoding="utf-8",
    )
    return root


def test_startup_health_route_returns_latest_report_and_history(
    startup_logs_root: Path,
    monkeypatch,
) -> None:
    monkeypatch.setattr("app.api.startup_health.workspace_root", lambda: startup_logs_root.parents[1])
    monkeypatch.setattr(
        "app.api.startup_health._startup_logs_root",
        lambda: startup_logs_root,
    )

    app = FastAPI()
    api_v1 = APIRouter(prefix="/api/v1")
    api_v1.include_router(startup_health_router)
    app.include_router(api_v1)
    app.dependency_overrides[require_org_admin] = lambda: SimpleNamespace(
        organization=SimpleNamespace(id="org-1"),
    )

    async def _run() -> None:
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://test",
        ) as client:
            response = await client.get("/api/v1/startup-health")

        assert response.status_code == 200
        payload = response.json()
        assert payload["latest"]["status"] == "ok"
        assert payload["latest"]["freshness_status"] == "stale"
        assert payload["latest_change_summary"] == "Recovered since previous run"
        assert payload["bounded_status"] == "stale_operator_aid"
        assert payload["freshness_summary"].startswith("Stale operator aid")
        assert payload["operator_guidance"] == "Reopen source artifacts first"
        assert payload["logs_root"] == "logs/startup"
        assert payload["history"][0]["source_path"] == "logs/startup/postflight-manual-verification.json"
        assert payload["history"][0]["change_summary"] == "Recovered since previous run"
        assert payload["history"][1]["change_summary"] is None

    asyncio.run(_run())


def test_startup_health_route_handles_missing_logs(monkeypatch) -> None:
    empty_root = Path("C:/does-not-exist/startup")
    monkeypatch.setattr(
        "app.api.startup_health._startup_logs_root",
        lambda: empty_root,
    )

    result = asyncio.run(
        get_startup_health(
            _=SimpleNamespace(organization=SimpleNamespace(id="org-1")),
        )
    )

    assert result.latest is None
    assert result.history == []
    assert result.bounded_status == "no_report"
    assert result.freshness_summary == "No postflight report yet"
    assert result.operator_guidance == "Review before continue"


def test_startup_health_route_marks_fresh_reports_when_recent(
    startup_logs_root: Path,
    monkeypatch,
) -> None:
    monkeypatch.setattr("app.api.startup_health.workspace_root", lambda: startup_logs_root.parents[1])
    monkeypatch.setattr(
        "app.api.startup_health._startup_logs_root",
        lambda: startup_logs_root,
    )
    monkeypatch.setattr(
        "app.api.startup_health.datetime",
        type(
            "_FrozenDatetime",
            (),
            {
                "now": staticmethod(
                    lambda tz=None: datetime(2026, 4, 15, 16, 57, tzinfo=UTC),
                ),
                "fromisoformat": staticmethod(datetime.fromisoformat),
                "min": datetime.min,
            },
        ),
    )

    result = asyncio.run(
        get_startup_health(
            _=SimpleNamespace(organization=SimpleNamespace(id="org-1")),
        )
    )

    assert result.latest is not None
    assert result.latest.freshness_status == "fresh"
    assert result.bounded_status == "safe_to_continue"
    assert result.freshness_summary.startswith("Fresh operator aid")
    assert result.operator_guidance == "Safe to continue"
