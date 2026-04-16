"""Startup postflight health routes for Mission Control."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends

from app.api.deps import require_org_admin
from app.api.governance_paths import workspace_relative_path, workspace_root
from app.schemas.startup_health import (
    StartupHealthCheckRead,
    StartupHealthReportRead,
    StartupHealthResponse,
)
from app.services.organizations import OrganizationContext

router = APIRouter(prefix="/startup-health", tags=["health"])
ORG_ADMIN_DEP = Depends(require_org_admin)
BOUNDING_NOTE = (
    "Startup health is a bounded operator aid. Re-run postflight or inspect raw startup artifacts "
    "before making high-risk decisions."
)
SOURCE_AUTHORITY_NOTE = (
    "Source startup artifacts win on disagreement. The latest postflight JSON and direct service checks "
    "are authoritative."
)
FRESH_STARTUP_REPORT_MAX_AGE_SECONDS = 20 * 60


def _startup_logs_root() -> Path:
    return workspace_root() / "logs" / "startup"


def _parse_timestamp(value: Any) -> datetime | None:
    if not isinstance(value, str):
        return None
    normalized = value.strip()
    if not normalized:
        return None
    try:
        parsed = datetime.fromisoformat(normalized.replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=UTC)
    return parsed.astimezone(UTC)


def _normalize_report(path: Path, payload: dict[str, Any], *, root: Path) -> StartupHealthReportRead:
    checks_payload = payload.get("checks")
    checks: list[StartupHealthCheckRead] = []
    if isinstance(checks_payload, list):
        for item in checks_payload:
            if not isinstance(item, dict):
                continue
            checks.append(
                StartupHealthCheckRead(
                    name=str(item.get("name") or "Unnamed service"),
                    port=item.get("port") if isinstance(item.get("port"), int) else None,
                    ok=bool(item.get("ok")),
                ),
            )

    ready_services = payload.get("readyServices")
    missing_services = payload.get("missingServices")

    return StartupHealthReportRead(
        source_path=workspace_relative_path(path, root=root) or path.name,
        timestamp=_parse_timestamp(payload.get("timestamp")),
        status=str(payload.get("status") or "unknown"),
        waited_seconds=float(payload["waitedSeconds"])
        if isinstance(payload.get("waitedSeconds"), (int, float))
        else None,
        attempts=int(payload["attempts"]) if isinstance(payload.get("attempts"), int) else None,
        ready_services=[str(item) for item in ready_services] if isinstance(ready_services, list) else [],
        missing_services=[str(item) for item in missing_services] if isinstance(missing_services, list) else [],
        checks=checks,
    )


def _age_seconds(timestamp: datetime | None, *, now: datetime) -> int | None:
    if timestamp is None:
        return None
    age = int((now - timestamp).total_seconds())
    return max(age, 0)


def _freshness_status(timestamp: datetime | None, *, now: datetime) -> str:
    age = _age_seconds(timestamp, now=now)
    if age is None:
        return "unknown"
    if age <= FRESH_STARTUP_REPORT_MAX_AGE_SECONDS:
        return "fresh"
    return "stale"


def _decorate_report_freshness(
    report: StartupHealthReportRead,
    *,
    now: datetime,
) -> StartupHealthReportRead:
    report.age_seconds = _age_seconds(report.timestamp, now=now)
    report.freshness_status = _freshness_status(report.timestamp, now=now)
    return report


def _load_startup_reports(logs_root: Path | None = None) -> list[StartupHealthReportRead]:
    root = logs_root or _startup_logs_root()
    workspace = workspace_root()
    if not root.exists():
        return []

    reports: list[StartupHealthReportRead] = []
    for path in sorted(root.glob("postflight*.json"), reverse=True):
        try:
            payload = json.loads(path.read_text(encoding="utf-8-sig"))
        except (OSError, json.JSONDecodeError):
            continue
        if not isinstance(payload, dict):
            continue
        reports.append(_normalize_report(path, payload, root=workspace))

    reports.sort(
        key=lambda report: report.timestamp or datetime.min.replace(tzinfo=UTC),
        reverse=True,
    )
    return reports


def _change_summary(current: StartupHealthReportRead, previous: StartupHealthReportRead | None) -> str | None:
    if previous is None:
        return None

    current_missing = len(current.missing_services)
    previous_missing = len(previous.missing_services)

    if current.status == "ok" and previous_missing > 0 and current_missing == 0:
        return "Recovered since previous run"
    if current_missing < previous_missing:
        return "Improved since previous run"
    if current_missing > previous_missing:
        return "More drift than previous run"
    if current.status != previous.status:
        return "Status changed since previous run"
    return "Stable versus previous run"


def _bounded_status(latest: StartupHealthReportRead | None) -> str:
    if latest is None:
        return "no_report"
    if latest.freshness_status == "stale":
        return "stale_operator_aid"
    if latest.status == "ok" and not latest.missing_services:
        return "safe_to_continue"
    if len(latest.missing_services) <= 2:
        return "review_before_continue"
    return "reopen_source_artifacts"


def _operator_guidance(latest: StartupHealthReportRead | None) -> str:
    bounded_status = _bounded_status(latest)
    if bounded_status == "safe_to_continue":
        return "Safe to continue"
    if bounded_status in {"review_before_continue", "no_report"}:
        return "Review before continue"
    return "Reopen source artifacts first"


def _humanize_age(age_seconds: int | None) -> str:
    if age_seconds is None:
        return "Unknown age"
    if age_seconds < 60:
        return f"{age_seconds}s old"
    if age_seconds < 3600:
        return f"{age_seconds // 60}m old"
    if age_seconds < 86_400:
        return f"{age_seconds // 3600}h old"
    return f"{age_seconds // 86_400}d old"


def _freshness_summary(latest: StartupHealthReportRead | None) -> str:
    if latest is None:
        return "No postflight report yet"
    if latest.freshness_status == "fresh":
        return f"Fresh operator aid, {_humanize_age(latest.age_seconds)}"
    if latest.freshness_status == "stale":
        return f"Stale operator aid, {_humanize_age(latest.age_seconds)}"
    return "Freshness unknown"


@router.get("", response_model=StartupHealthResponse)
async def get_startup_health(
    _: OrganizationContext = ORG_ADMIN_DEP,
) -> StartupHealthResponse:
    """Return the latest startup postflight report plus recent history."""
    workspace = workspace_root()
    history = _load_startup_reports()
    now = datetime.now(tz=UTC)
    history = [_decorate_report_freshness(report, now=now) for report in history]
    latest = history[0] if history else None
    previous = history[1] if len(history) > 1 else None
    latest_change_summary = _change_summary(latest, previous) if latest else None
    if latest is not None:
        latest.change_summary = latest_change_summary
    for index, report in enumerate(history):
        report.change_summary = _change_summary(report, history[index + 1] if index + 1 < len(history) else None)

    return StartupHealthResponse(
        logs_root=workspace_relative_path(_startup_logs_root(), root=workspace) or "logs/startup",
        latest=latest,
        history=history[:10],
        latest_change_summary=latest_change_summary,
        freshness_summary=_freshness_summary(latest),
        bounded_status=_bounded_status(latest),
        operator_guidance=_operator_guidance(latest),
        bounded_note=BOUNDING_NOTE,
        source_authority_note=SOURCE_AUTHORITY_NOTE,
    )
