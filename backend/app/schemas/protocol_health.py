"""Response schemas for protocol-event coverage monitoring."""

from __future__ import annotations

from datetime import datetime

from sqlmodel import Field, SQLModel


class ProtocolHealthFindingRead(SQLModel):
    dimension: str
    severity: str
    summary: str
    evidence: str
    source: str
    suggested_fix: str


class ProtocolHealthResponse(SQLModel):
    date: str
    protocol_log_path: str
    protocol_log_exists: bool
    latest_protocol_log_at: datetime | None = None
    protocol_event_count: int
    latest_protocol_events: list[str] = Field(default_factory=list)
    latest_governed_artifact_path: str | None = None
    latest_governed_artifact_at: datetime | None = None
    watched_paths: list[str] = Field(default_factory=list)
    coverage_status: str
    operator_guidance: str
    bounded_note: str
    source_authority_note: str
    findings: list[ProtocolHealthFindingRead] = Field(default_factory=list)
