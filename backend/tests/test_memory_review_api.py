from __future__ import annotations

import asyncio
from datetime import date
from pathlib import Path
from types import SimpleNamespace
from types import ModuleType
import sys

from app.api.memory_review import get_memory_review


def test_memory_review_exposes_latest_packet_queue_and_hunger_report(
    tmp_path: Path,
    monkeypatch,
) -> None:
    wave_dir = (
        tmp_path
        / "research"
        / "optimization"
        / "implementation-v1"
        / "10-memory-autonomy-wave"
    )
    wave_dir.mkdir(parents=True)
    packet_path = wave_dir / "2026-04-16-memory-distillation-operator-packet.md"
    packet_path.write_text(
        "# 2026-04-16 Memory Distillation Operator Packet\n\n"
        "## Evidence state\n- integrated\n\n"
        "## Source paths\n- `memory/2026-04-16.md`\n\n"
        "## Verification status\n- self-checked operator output\n\n"
        "## Durable candidates\n- Candidate: `checkpoint-a.json` is `completed` and may contain reusable lessons worth review.\n\n"
        "## Conflicts or uncertainty\n- Promotion still needs independent review.\n\n"
        "## Suggested destinations\n- Destination: project implementation docs\n\n"
        "## Recommended destination\n- review queue or implementation docs first\n\n"
        "## Prune candidates\n- None auto-generated.\n\n"
        "## Reviewer needed\n- Main agent morning review.\n\n"
        "## Rollback or narrowing note\n- Keep this packet reviewable until reuse.\n\n"
        "## Desktop summaries reviewed\n- `summary.md`\n",
        encoding="utf-8",
    )

    queue_path = (
        tmp_path
        / "research"
        / "optimization"
        / "implementation-v1"
        / "06-durable-consolidation"
        / "review-queue.md"
    )
    queue_path.parent.mkdir(parents=True)
    queue_path.write_text(
        "# Review Queue\n\n"
        "## [Nightly memory packet]\n"
        "Draft date: 2026-04-16\n"
        "Source: 2026-04-16 Memory Distillation Operator Packet\n"
        "Evidence state: integrated\n"
        "Source paths: memory/2026-04-16.md\n"
        "Verification status: self-checked\n"
        "Recommended destination: review queue or implementation docs\n"
        "Priority: Medium\n"
        "State: pending\n"
        "Waiting since: 2026-04-16\n"
        "Reviewer: main agent\n",
        encoding="utf-8",
    )

    hunger_payload = {
        "summary": "system hunger detected: 0 high, 1 medium, 0 low finding(s)",
        "priority_score": 2,
        "suggested_next_operator": "review-queue-pass",
        "silence_or_interrupt": "stay_quiet",
        "findings": [
            {
                "id": "H2",
                "severity": "medium",
                "category": "review_backlog_pressure",
                "summary": "review queue entry is aging without resolution",
                "evidence": "age=8 days",
                "source": "research/optimization/implementation-v1/06-durable-consolidation/review-queue.md",
                "suggested_operator": "review-queue-pass",
            }
        ],
    }

    monkeypatch.setattr("app.api.memory_review.workspace_root", lambda: tmp_path)
    monkeypatch.setattr(
        "app.api.memory_review.date",
        type("_FrozenDate", (), {"today": staticmethod(lambda: date(2026, 4, 16))}),
    )
    monkeypatch.setattr(
        "app.api.memory_review._load_hunger_report",
        lambda root, anchor: SimpleNamespace(**hunger_payload),
    )

    result = asyncio.run(
        get_memory_review(_=SimpleNamespace(organization=SimpleNamespace(id="org-1")))
    )

    assert result.latest_packet is not None
    assert result.latest_packet.path == "research/optimization/implementation-v1/10-memory-autonomy-wave/2026-04-16-memory-distillation-operator-packet.md"
    assert result.latest_packet.evidence_state == "integrated"
    assert result.latest_packet.durable_candidates[0].startswith("Candidate:")
    assert result.review_queue_path == "research/optimization/implementation-v1/06-durable-consolidation/review-queue.md"
    assert result.review_queue_entries[0].name == "Nightly memory packet"
    assert result.review_queue_entries[0].priority == "Medium"
    assert result.hunger_report.suggested_next_operator == "review-queue-pass"
    assert "attention needed" in result.operator_guidance


def test_memory_review_falls_back_when_hunger_report_generation_breaks(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setattr("app.api.memory_review.workspace_root", lambda: tmp_path)
    monkeypatch.setattr(
        "app.api.memory_review.date",
        type("_FrozenDate", (), {"today": staticmethod(lambda: date(2026, 4, 16))}),
    )

    broken_module = ModuleType("run_system_hunger_scan")

    def _raise(*_args, **_kwargs):
        raise RuntimeError("boom")

    broken_module.build_report = _raise  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "run_system_hunger_scan", broken_module)

    result = asyncio.run(
        get_memory_review(_=SimpleNamespace(organization=SimpleNamespace(id="org-1")))
    )

    assert result.hunger_report.suggested_next_operator == "manual-review"
    assert result.hunger_report.findings[0].category == "operator_error"
    assert "manual-review" in result.operator_guidance
