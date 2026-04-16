# ruff: noqa: INP001
"""Regression tests for gateway secret redaction and server-side status resolution."""

from __future__ import annotations

import asyncio
from types import SimpleNamespace
from uuid import uuid4

from app.models.gateways import Gateway
from app.schemas.gateways import GatewayRead
from app.services.openclaw.session_service import GatewaySessionService


def test_gateway_read_excludes_token_and_exposes_has_token() -> None:
    gateway = Gateway(
        id=uuid4(),
        organization_id=uuid4(),
        name="gateway",
        url="wss://gateway.example:18789",
        token="super-secret-token",
        workspace_root="/workspace",
    )

    payload = GatewayRead.model_validate(gateway, from_attributes=True)

    assert payload.has_token is True
    assert "token" not in payload.model_dump()


def test_gateway_status_can_resolve_saved_token_by_gateway_id() -> None:
    organization_id = uuid4()
    gateway = Gateway(
        id=uuid4(),
        organization_id=organization_id,
        name="gateway",
        url="wss://gateway.example:18789",
        token="super-secret-token",
        workspace_root="/workspace",
        allow_insecure_tls=True,
        disable_device_pairing=True,
    )

    class _FakeQuery:
        async def first(self, _session: object) -> Gateway:
            return gateway

    class _FakeManager:
        def filter_by(self, **kwargs: object) -> _FakeQuery:
            assert kwargs == {"id": str(gateway.id)}
            return _FakeQuery()

    session = SimpleNamespace(exec=None)
    service = GatewaySessionService(session)  # type: ignore[arg-type]
    original_manager = Gateway.objects
    Gateway.objects = _FakeManager()  # type: ignore[assignment]
    try:
        board, config, main_session = asyncio.run(
            service.resolve_gateway(
                service.to_resolve_query(
                    board_id=None,
                    gateway_id=str(gateway.id),
                    gateway_url=None,
                    gateway_token=None,
                    gateway_disable_device_pairing=None,
                    gateway_allow_insecure_tls=None,
                ),
                organization_id=organization_id,
            )
        )
    finally:
        Gateway.objects = original_manager  # type: ignore[assignment]

    assert board is None
    assert main_session is None
    assert config.url == gateway.url
    assert config.token == gateway.token
    assert config.allow_insecure_tls is True
    assert config.disable_device_pairing is True
