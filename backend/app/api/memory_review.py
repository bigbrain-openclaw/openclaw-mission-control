"""Memory review inbox routes for distillation and review-queue visibility."""

from __future__ import annotations

import sys
from datetime import UTC, date, datetime
from pathlib import Path

from fastapi import APIRouter, Depends

from app.api.deps import require_org_admin
from app.api.governance_paths import workspace_relative_path, workspace_root
from app.schemas.memory_review import (
    MemoryReviewHungerFindingRead,
    MemoryReviewHungerReportRead,
    MemoryReviewPacketRead,
    MemoryReviewQueueEntryRead,
    MemoryReviewResponse,
)
from app.services.organizations import OrganizationContext

router = APIRouter(prefix="/memory-review", tags=["governance"])
ORG_ADMIN_DEP = Depends(require_org_admin)
BOUNDING_NOTE = (
    "Memory review is a bounded operator inbox. The raw packet, review queue, and source paths remain authoritative."
)
SOURCE_AUTHORITY_NOTE = (
    "Raw distillation packets, review-queue entries, and cited source paths win on disagreement."
)


def _safe_read_text(path: Path) -> str | None:
    try:
        return path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        return None


def _safe_mtime(path: Path) -> float | None:
    try:
        return path.stat().st_mtime
    except OSError:
        return None


def _wave_dir() -> Path:
    return workspace_root() / "research" / "optimization" / "implementation-v1" / "10-memory-autonomy-wave"


def _review_queue_path() -> Path:
    return (
        workspace_root()
        / "research"
        / "optimization"
        / "implementation-v1"
        / "06-durable-consolidation"
        / "review-queue.md"
    )


def _strip_ticks(value: str) -> str:
    trimmed = value.strip()
    if trimmed.startswith("`") and trimmed.endswith("`"):
        return trimmed[1:-1]
    return trimmed


def _parse_sections(text: str) -> dict[str, list[str]]:
    sections: dict[str, list[str]] = {}
    current: str | None = None
    for raw_line in text.splitlines():
        line = raw_line.rstrip("\n")
        if line.startswith("## "):
            current = line[3:].strip()
            sections[current] = []
            continue
        if current is not None:
            sections[current].append(line)
    return sections


def _bullet_lines(lines: list[str]) -> list[str]:
    values: list[str] = []
    in_code = False
    for raw in lines:
        stripped = raw.strip()
        if stripped == "```":
            in_code = not in_code
            continue
        if in_code or not stripped:
            continue
        if stripped.startswith("- "):
            values.append(_strip_ticks(stripped[2:].strip()))
    return values


def _single_value(lines: list[str]) -> str | None:
    bullets = _bullet_lines(lines)
    return bullets[0] if bullets else None


def _latest_packet_path() -> Path | None:
    directory = _wave_dir()
    if not directory.exists():
        return None
    matches = [path for path in directory.glob("*-memory-distillation-operator-packet.md") if path.is_file()]
    if not matches:
        return None
    ranked = [(path, _safe_mtime(path)) for path in matches]
    viable = [(path, mtime) for path, mtime in ranked if mtime is not None]
    if not viable:
        return None
    return max(viable, key=lambda item: item[1])[0]


def _parse_packet(path: Path | None, *, root: Path) -> MemoryReviewPacketRead | None:
    if path is None or not path.exists():
        return None
    text = _safe_read_text(path)
    if text is None:
        return None
    lines = text.splitlines()
    title = lines[0][2:].strip() if lines and lines[0].startswith("# ") else path.stem
    sections = _parse_sections(text)
    generated_at = _safe_mtime(path)
    return MemoryReviewPacketRead(
        title=title,
        path=workspace_relative_path(path, root=root) or path.name,
        generated_at=datetime.fromtimestamp(generated_at, tz=UTC) if generated_at is not None else None,
        evidence_state=_single_value(sections.get("Evidence state", [])),
        source_paths=_bullet_lines(sections.get("Source paths", [])),
        verification_status=_single_value(sections.get("Verification status", [])),
        durable_candidates=_bullet_lines(sections.get("Durable candidates", [])),
        unresolved_uncertainty=_bullet_lines(sections.get("Conflicts or uncertainty", [])),
        suggested_destinations=_bullet_lines(sections.get("Suggested destinations", [])),
        recommended_destination=_bullet_lines(sections.get("Recommended destination", [])),
        prune_candidates=_bullet_lines(sections.get("Prune candidates", [])),
        reviewer_needed=_bullet_lines(sections.get("Reviewer needed", [])),
        rollback_or_narrowing_note=_bullet_lines(sections.get("Rollback or narrowing note", [])),
        desktop_summaries=_bullet_lines(sections.get("Desktop summaries reviewed", [])),
    )


def _parse_review_queue_entries(text: str) -> list[dict[str, str]]:
    entries: list[dict[str, str]] = []
    current: dict[str, str] | None = None
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if line.startswith("## [") and line.endswith("]"):
            if current:
                entries.append(current)
            current = {"name": line[4:].strip("[]")}
            continue
        if not current or ":" not in line:
            continue
        key, value = line.split(":", 1)
        current[key.strip().lower().replace(" ", "_")] = value.strip()
    if current:
        entries.append(current)
    return entries


def _priority_rank(value: str | None) -> int:
    normalized = (value or "").strip().lower()
    if normalized == "high":
        return 0
    if normalized == "medium":
        return 1
    if normalized == "low":
        return 2
    return 3


def _parse_queue(path: Path, *, anchor: date) -> list[MemoryReviewQueueEntryRead]:
    if not path.exists():
        return []
    text = _safe_read_text(path)
    if text is None:
        return []
    entries = _parse_review_queue_entries(text)
    parsed: list[MemoryReviewQueueEntryRead] = []
    for entry in entries:
        waiting_since = entry.get("waiting_since")
        age_days: int | None = None
        if waiting_since:
            try:
                age_days = (anchor - datetime.strptime(waiting_since, "%Y-%m-%d").date()).days
            except ValueError:
                age_days = None
        source_paths = [
            item.strip()
            for item in (entry.get("source_paths") or "").split(",")
            if item.strip()
        ]
        parsed.append(
            MemoryReviewQueueEntryRead(
                name=entry.get("name") or "Unnamed candidate",
                draft_date=entry.get("draft_date"),
                source=entry.get("source"),
                evidence_state=entry.get("evidence_state"),
                source_paths=source_paths,
                verification_status=entry.get("verification_status"),
                recommended_destination=entry.get("recommended_destination"),
                priority=entry.get("priority"),
                state=entry.get("state"),
                waiting_since=waiting_since,
                reviewer=entry.get("reviewer"),
                age_days=age_days,
            )
        )
    return sorted(
        parsed,
        key=lambda entry: (
            _priority_rank(entry.priority),
            -(entry.age_days or 0),
            entry.name.lower(),
        ),
    )


def _load_hunger_report(root: Path, *, anchor: date) -> MemoryReviewHungerReportRead:
    scripts_dir = root / "scripts"
    if str(scripts_dir) not in sys.path:
        sys.path.insert(0, str(scripts_dir))
    try:
        import run_system_hunger_scan  # type: ignore

        report = run_system_hunger_scan.build_report(root, anchor)
    except Exception:
        return MemoryReviewHungerReportRead(
            summary="Could not load hunger report. Inspect the source operator directly.",
            priority_score=1,
            suggested_next_operator="manual-review",
            silence_or_interrupt="interrupt",
            findings=[
                MemoryReviewHungerFindingRead(
                    id="H0",
                    severity="medium",
                    category="operator_error",
                    summary="system hunger report could not be generated",
                    evidence="run_system_hunger_scan.build_report raised before Mission Control could summarize it",
                    source="scripts/run_system_hunger_scan.py",
                    suggested_operator="manual-review",
                )
            ],
        )
    findings = [
        MemoryReviewHungerFindingRead(**finding)
        for finding in report.get("findings", [])
    ]
    return MemoryReviewHungerReportRead(
        summary=str(report.get("summary") or "No hunger report available."),
        priority_score=int(report.get("priority_score") or 0),
        suggested_next_operator=str(report.get("suggested_next_operator") or "stay-quiet"),
        silence_or_interrupt=str(report.get("silence_or_interrupt") or "stay_quiet"),
        findings=findings,
    )


def _operator_guidance(
    packet: MemoryReviewPacketRead | None,
    queue_entries: list[MemoryReviewQueueEntryRead],
    hunger_report: MemoryReviewHungerReportRead,
) -> str:
    if hunger_report.findings:
        return f"Review inbox attention needed: {hunger_report.suggested_next_operator}"
    if queue_entries:
        return "Queue is present. Review pending durable candidates before promoting anything."
    if packet is not None:
        return "Latest distillation packet is available. Review it before promoting or pruning."
    return "No distillation packet or review-queue entries are available yet."


@router.get("", response_model=MemoryReviewResponse)
async def get_memory_review(
    _: OrganizationContext = ORG_ADMIN_DEP,
) -> MemoryReviewResponse:
    root = workspace_root()
    anchor = date.today()
    latest_packet = _parse_packet(_latest_packet_path(), root=root)
    review_queue_path = _review_queue_path()
    review_queue_entries = _parse_queue(review_queue_path, anchor=anchor)
    hunger_report = _load_hunger_report(root, anchor=anchor)
    return MemoryReviewResponse(
        date=anchor.isoformat(),
        review_queue_path=workspace_relative_path(review_queue_path, root=root) or review_queue_path.name,
        latest_packet=latest_packet,
        review_queue_entries=review_queue_entries,
        hunger_report=hunger_report,
        operator_guidance=_operator_guidance(latest_packet, review_queue_entries, hunger_report),
        bounded_note=BOUNDING_NOTE,
        source_authority_note=SOURCE_AUTHORITY_NOTE,
    )
