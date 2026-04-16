from __future__ import annotations

import asyncio
from datetime import date
from pathlib import Path
from types import SimpleNamespace

from app.api.protocol_health import get_protocol_health


def _set_mtime(path: Path, value: int) -> None:
    path.touch()
    path.chmod(0o666)
    import os

    os.utime(path, (value, value))


def test_protocol_health_reports_stale_log_when_governed_artifact_is_newer(
    tmp_path: Path,
    monkeypatch,
) -> None:
    protocol_dir = tmp_path / "memory" / "protocol-events"
    protocol_dir.mkdir(parents=True)
    protocol_path = protocol_dir / "2026-04-16.md"
    protocol_path.write_text("# 2026-04-16\n\n- agent=main layer=A action=apply target=x evidence=y verify=z rollback=r status=applied\n", encoding="utf-8")

    watched = tmp_path / "scripts" / "lint_memory_homeostasis.py"
    watched.parent.mkdir(parents=True)
    watched.write_text("print('changed')\n", encoding="utf-8")

    _set_mtime(protocol_path, 1_000)
    _set_mtime(watched, 2_000)

    monkeypatch.setattr("app.api.protocol_health.workspace_root", lambda: tmp_path)
    monkeypatch.setattr(
        "app.api.protocol_health.date",
        type("_FrozenDate", (), {"today": staticmethod(lambda: date(2026, 4, 16))}),
    )

    result = asyncio.run(
        get_protocol_health(_=SimpleNamespace(organization=SimpleNamespace(id="org-1")))
    )

    assert result.coverage_status == "stale_log"
    assert result.protocol_event_count == 1
    assert result.latest_governed_artifact_path == "scripts/lint_memory_homeostasis.py"
    assert result.protocol_log_path == "memory/protocol-events/2026-04-16.md"
    assert "scripts/lint_memory_homeostasis.py" in result.watched_paths
    assert result.findings[0].dimension == "M4"
    assert "newer than" in result.findings[0].evidence


def test_protocol_health_reports_covered_when_log_is_current(
    tmp_path: Path,
    monkeypatch,
) -> None:
    protocol_dir = tmp_path / "memory" / "protocol-events"
    protocol_dir.mkdir(parents=True)
    protocol_path = protocol_dir / "2026-04-16.md"
    protocol_path.write_text("# 2026-04-16\n\n- agent=main layer=A action=apply target=x evidence=y verify=z rollback=r status=applied\n", encoding="utf-8")

    watched = tmp_path / "scripts" / "run_memory_distillation_operator.py"
    watched.parent.mkdir(parents=True)
    watched.write_text("print('artifact')\n", encoding="utf-8")

    _set_mtime(watched, 1_000)
    _set_mtime(protocol_path, 2_000)

    monkeypatch.setattr("app.api.protocol_health.workspace_root", lambda: tmp_path)
    monkeypatch.setattr(
        "app.api.protocol_health.date",
        type("_FrozenDate", (), {"today": staticmethod(lambda: date(2026, 4, 16))}),
    )

    result = asyncio.run(
        get_protocol_health(_=SimpleNamespace(organization=SimpleNamespace(id="org-1")))
    )

    assert result.coverage_status == "covered"
    assert result.protocol_event_count == 1
    assert result.protocol_log_path == "memory/protocol-events/2026-04-16.md"
    assert "scripts/run_memory_distillation_operator.py" in result.watched_paths
    assert result.findings == []
    assert result.operator_guidance == "Protocol coverage looks current"
