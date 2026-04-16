# ruff: noqa: INP001
"""Regression tests for structured agent-token lookup hardening."""

from __future__ import annotations

import asyncio

import pytest

from app.core import agent_auth


def test_agent_token_lookup_should_not_verify_more_than_once(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class _FakeQuery:
        async def first(self, _session: object) -> object:
            return type("_Agent", (), {"agent_token_hash": "pbkdf2_sha256$1$salt$digest"})()

    class _FakeManager:
        def __init__(self) -> None:
            self.lookups: list[dict[str, object]] = []

        def filter_by(self, **kwargs: object) -> _FakeQuery:
            self.lookups.append(kwargs)
            return _FakeQuery()

    calls = {"n": 0}
    manager = _FakeManager()

    def _fake_verify(_token: str, _stored_hash: str) -> bool:
        calls["n"] += 1
        # Always invalid
        return False

    monkeypatch.setattr(agent_auth.Agent, "objects", manager)
    monkeypatch.setattr(agent_auth, "verify_agent_token", _fake_verify)

    out = asyncio.run(
        agent_auth._find_agent_for_token(object(), "agent-lookup.secret-value")  # type: ignore[arg-type]
    )
    assert out is None
    assert manager.lookups == [{"agent_token_lookup": "agent-lookup"}]
    assert calls["n"] <= 1


def test_agent_token_lookup_falls_back_for_legacy_tokens(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class _FakeSession:
        async def exec(self, _stmt: object) -> list[object]:
            return [
                type("_Agent", (), {"agent_token_hash": "hash-1"})(),
                type("_Agent", (), {"agent_token_hash": "hash-2"})(),
            ]

    calls = {"n": 0}

    def _fake_verify(_token: str, stored_hash: str) -> bool:
        calls["n"] += 1
        return stored_hash == "hash-2"

    monkeypatch.setattr(agent_auth, "verify_agent_token", _fake_verify)

    out = asyncio.run(agent_auth._find_agent_for_token(_FakeSession(), "legacytoken"))
    assert out is not None
    assert calls["n"] == 2
