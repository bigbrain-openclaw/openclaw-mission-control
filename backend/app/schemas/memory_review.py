"""Response schemas for memory review inbox surfaces."""

from __future__ import annotations

from datetime import datetime

from sqlmodel import Field, SQLModel


class MemoryReviewPacketRead(SQLModel):
    title: str
    path: str
    generated_at: datetime | None = None
    evidence_state: str | None = None
    source_paths: list[str] = Field(default_factory=list)
    verification_status: str | None = None
    durable_candidates: list[str] = Field(default_factory=list)
    unresolved_uncertainty: list[str] = Field(default_factory=list)
    suggested_destinations: list[str] = Field(default_factory=list)
    recommended_destination: list[str] = Field(default_factory=list)
    prune_candidates: list[str] = Field(default_factory=list)
    reviewer_needed: list[str] = Field(default_factory=list)
    rollback_or_narrowing_note: list[str] = Field(default_factory=list)
    desktop_summaries: list[str] = Field(default_factory=list)


class MemoryReviewQueueEntryRead(SQLModel):
    name: str
    draft_date: str | None = None
    source: str | None = None
    evidence_state: str | None = None
    source_paths: list[str] = Field(default_factory=list)
    verification_status: str | None = None
    recommended_destination: str | None = None
    priority: str | None = None
    state: str | None = None
    waiting_since: str | None = None
    reviewer: str | None = None
    age_days: int | None = None


class MemoryReviewHungerFindingRead(SQLModel):
    id: str
    severity: str
    category: str
    summary: str
    evidence: str
    source: str
    suggested_operator: str


class MemoryReviewHungerReportRead(SQLModel):
    summary: str
    priority_score: int
    suggested_next_operator: str
    silence_or_interrupt: str
    findings: list[MemoryReviewHungerFindingRead] = Field(default_factory=list)


class MemoryReviewResponse(SQLModel):
    date: str
    review_queue_path: str
    latest_packet: MemoryReviewPacketRead | None = None
    review_queue_entries: list[MemoryReviewQueueEntryRead] = Field(default_factory=list)
    hunger_report: MemoryReviewHungerReportRead
    operator_guidance: str
    bounded_note: str
    source_authority_note: str
