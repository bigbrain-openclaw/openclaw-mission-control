"""Schemas for startup postflight health reports surfaced in Mission Control."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from sqlmodel import Field, SQLModel


StartupHealthFreshnessStatus = Literal["fresh", "stale", "unknown"]
StartupHealthBoundedStatus = Literal[
    "safe_to_continue",
    "review_before_continue",
    "reopen_source_artifacts",
    "stale_operator_aid",
    "no_report",
]


class StartupHealthCheckRead(SQLModel):
    """One service check from a startup postflight report."""

    name: str
    port: int | None = None
    ok: bool = False


class StartupHealthReportRead(SQLModel):
    """Normalized startup postflight report."""

    source_path: str
    timestamp: datetime | None = None
    status: str = "unknown"
    waited_seconds: float | None = None
    attempts: int | None = None
    ready_services: list[str] = Field(default_factory=list)
    missing_services: list[str] = Field(default_factory=list)
    checks: list[StartupHealthCheckRead] = Field(default_factory=list)
    change_summary: str | None = None
    age_seconds: int | None = None
    freshness_status: StartupHealthFreshnessStatus = "unknown"


class StartupHealthResponse(SQLModel):
    """Mission Control startup-health response payload."""

    logs_root: str
    latest: StartupHealthReportRead | None = None
    history: list[StartupHealthReportRead] = Field(default_factory=list)
    latest_change_summary: str | None = None
    freshness_summary: str
    bounded_status: StartupHealthBoundedStatus
    operator_guidance: str
    bounded_note: str
    source_authority_note: str
