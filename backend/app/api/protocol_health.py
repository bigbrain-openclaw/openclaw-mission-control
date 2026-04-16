"""Protocol-event coverage routes for Mission Control governance visibility."""

from __future__ import annotations

from datetime import UTC, date, datetime
from pathlib import Path

from fastapi import APIRouter, Depends

from app.api.deps import require_org_admin
from app.api.governance_paths import workspace_relative_path, workspace_root
from app.schemas.protocol_health import ProtocolHealthFindingRead, ProtocolHealthResponse
from app.services.organizations import OrganizationContext

router = APIRouter(prefix="/protocol-health", tags=["governance"])
ORG_ADMIN_DEP = Depends(require_org_admin)
BOUNDING_NOTE = (
    "Protocol coverage is a bounded governance aid. The watched artifacts and raw protocol-event log "
    "are authoritative."
)
SOURCE_AUTHORITY_NOTE = (
    "Raw watched artifacts plus memory/protocol-events/YYYY-MM-DD.md win on disagreement."
)


def _safe_mtime(path: Path) -> float | None:
    try:
        return path.stat().st_mtime
    except OSError:
        return None


def _safe_read_text(path: Path) -> str | None:
    try:
        return path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        return None


def _protocol_log_path(anchor: date) -> Path:
    return workspace_root() / "memory" / "protocol-events" / f"{anchor.isoformat()}.md"


def _watched_paths() -> list[Path]:
    root = workspace_root()
    return [
        root / "research" / "optimization" / "implementation-v1" / "11-myco-borrow-wave",
        root / "scripts" / "run_system_hunger_scan.py",
        root / "scripts" / "lint_memory_homeostasis.py",
        root / "scripts" / "build_memory_distillation_packet.py",
        root / "scripts" / "run_memory_distillation_operator.py",
    ]


def _watched_path_labels() -> list[str]:
    root = workspace_root()
    labels: list[str] = []
    for path in _watched_paths():
        try:
            labels.append(str(path.relative_to(root)).replace("\\", "/"))
        except ValueError:
            labels.append(str(path))
    return labels


def _latest_governed_artifact() -> Path | None:
    newest: Path | None = None
    newest_mtime: float | None = None
    for target in _watched_paths():
        if target.is_dir():
            candidates = [path for path in target.rglob("*") if path.is_file()]
        elif target.exists():
            candidates = [target]
        else:
            candidates = []
        for candidate in candidates:
            mtime = _safe_mtime(candidate)
            if mtime is None:
                continue
            if newest_mtime is None or mtime > newest_mtime:
                newest = candidate
                newest_mtime = mtime
    return newest


def _load_protocol_events(path: Path) -> list[str]:
    if not path.exists():
        return []
    text = _safe_read_text(path)
    if text is None:
        return []
    return [line.strip() for line in text.splitlines() if line.strip().startswith("-")]


def _coverage_status(protocol_path: Path, newest: Path | None) -> str:
    if newest is None:
        return "no_governed_changes"
    if not protocol_path.exists():
        return "missing_log"
    newest_mtime = _safe_mtime(newest)
    protocol_mtime = _safe_mtime(protocol_path)
    if newest_mtime is None or protocol_mtime is None:
        return "stale_log"
    if newest_mtime > protocol_mtime:
        return "stale_log"
    return "covered"


def _operator_guidance(status: str) -> str:
    if status == "covered":
        return "Protocol coverage looks current"
    if status == "missing_log":
        return "Log a same-run protocol event before treating the governed change as complete"
    if status == "stale_log":
        return "Refresh the protocol event after verifying the governed change bundle"
    return "No watched governed changes detected today"


def _findings(status: str, newest: Path | None) -> list[ProtocolHealthFindingRead]:
    root = workspace_root()
    if status == "missing_log" and newest is not None:
        relative_newest = workspace_relative_path(newest, root=root) or newest.name
        return [
            ProtocolHealthFindingRead(
                dimension="M4",
                severity="high",
                summary="governed changes exist but today's protocol event log is missing",
                evidence=f"newest watched artifact: {relative_newest}",
                source=relative_newest,
                suggested_fix="log a same-run protocol event covering the governed change bundle",
            )
        ]
    if status == "stale_log" and newest is not None:
        relative_newest = workspace_relative_path(newest, root=root) or newest.name
        relative_protocol_log = workspace_relative_path(_protocol_log_path(date.today()), root=root) or _protocol_log_path(date.today()).name
        return [
            ProtocolHealthFindingRead(
                dimension="M4",
                severity="high",
                summary="watched governed artifacts changed after the latest same-day protocol event update",
                evidence=(
                    f"latest watched artifact {relative_newest} is newer than "
                    f"{relative_protocol_log}"
                ),
                source=relative_newest,
                suggested_fix="append or refresh the protocol event after the governed block is verified",
            )
        ]
    return []


@router.get("", response_model=ProtocolHealthResponse)
async def get_protocol_health(
    _: OrganizationContext = ORG_ADMIN_DEP,
) -> ProtocolHealthResponse:
    anchor = date.today()
    root = workspace_root()
    protocol_path = _protocol_log_path(anchor)
    newest = _latest_governed_artifact()
    status = _coverage_status(protocol_path, newest)
    events = _load_protocol_events(protocol_path)

    return ProtocolHealthResponse(
        date=anchor.isoformat(),
        protocol_log_path=workspace_relative_path(protocol_path, root=root) or protocol_path.name,
        protocol_log_exists=protocol_path.exists(),
        latest_protocol_log_at=(
            datetime.fromtimestamp(protocol_mtime, tz=UTC)
            if (protocol_mtime := _safe_mtime(protocol_path)) is not None
            else None
        ),
        protocol_event_count=len(events),
        latest_protocol_events=events[-5:][::-1],
        latest_governed_artifact_path=workspace_relative_path(newest, root=root),
        latest_governed_artifact_at=(
            datetime.fromtimestamp(newest_mtime, tz=UTC)
            if newest is not None and (newest_mtime := _safe_mtime(newest)) is not None
            else None
        ),
        watched_paths=_watched_path_labels(),
        coverage_status=status,
        operator_guidance=_operator_guidance(status),
        bounded_note=BOUNDING_NOTE,
        source_authority_note=SOURCE_AUTHORITY_NOTE,
        findings=_findings(status, newest),
    )
