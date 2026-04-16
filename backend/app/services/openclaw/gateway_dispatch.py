"""DB-backed gateway config resolution and message dispatch helpers.

This module exists to keep `app.api.*` thin: APIs should call OpenClaw services, not
directly orchestrate gateway RPC calls.
"""

from __future__ import annotations

from dataclasses import dataclass
from uuid import uuid4

from app.models.agents import Agent
from app.models.boards import Board
from app.models.gateways import Gateway
from app.services.openclaw.db_service import OpenClawDBService
from app.services.openclaw.gateway_resolver import (
    gateway_client_config,
    get_gateway_for_board,
    optional_gateway_client_config,
    require_gateway_for_board,
)
from app.services.openclaw.gateway_rpc import GatewayConfig as GatewayClientConfig
from app.services.openclaw.gateway_rpc import OpenClawGatewayError, ensure_session, send_message


@dataclass(frozen=True, slots=True)
class BoardMessageDispatchResult:
    """Outcome of attempting to deliver a board-scoped message."""

    attempted: bool
    delivered: bool
    error: OpenClawGatewayError | None = None
    skip_reason: str | None = None


class GatewayDispatchService(OpenClawDBService):
    """Resolve gateway config for boards and dispatch messages to agent sessions."""

    async def optional_gateway_config_for_board(
        self,
        board: Board,
    ) -> GatewayClientConfig | None:
        gateway = await get_gateway_for_board(self.session, board)
        return optional_gateway_client_config(gateway)

    async def require_gateway_config_for_board(
        self,
        board: Board,
    ) -> tuple[Gateway, GatewayClientConfig]:
        gateway = await require_gateway_for_board(self.session, board)
        return gateway, gateway_client_config(gateway)

    async def send_agent_message(
        self,
        *,
        session_key: str,
        config: GatewayClientConfig,
        agent_name: str,
        message: str,
        deliver: bool = False,
    ) -> None:
        await ensure_session(session_key, config=config, label=agent_name)
        await send_message(message, session_key=session_key, config=config, deliver=deliver)

    async def try_send_agent_message(
        self,
        *,
        session_key: str,
        config: GatewayClientConfig,
        agent_name: str,
        message: str,
        deliver: bool = False,
    ) -> OpenClawGatewayError | None:
        try:
            await self.send_agent_message(
                session_key=session_key,
                config=config,
                agent_name=agent_name,
                message=message,
                deliver=deliver,
            )
        except OpenClawGatewayError as exc:
            return exc
        return None

    async def try_send_board_message(
        self,
        board: Board,
        *,
        session_key: str | None,
        agent_name: str,
        message: str,
        deliver: bool = False,
    ) -> BoardMessageDispatchResult:
        if not session_key:
            return BoardMessageDispatchResult(
                attempted=False,
                delivered=False,
                skip_reason="missing_session",
            )
        config = await self.optional_gateway_config_for_board(board)
        if config is None:
            return BoardMessageDispatchResult(
                attempted=False,
                delivered=False,
                skip_reason="missing_gateway_config",
            )
        error = await self.try_send_agent_message(
            session_key=session_key,
            config=config,
            agent_name=agent_name,
            message=message,
            deliver=deliver,
        )
        return BoardMessageDispatchResult(
            attempted=True,
            delivered=error is None,
            error=error,
        )

    async def try_send_board_agent_message(
        self,
        board: Board,
        *,
        agent: Agent,
        message: str,
        deliver: bool = False,
    ) -> BoardMessageDispatchResult:
        return await self.try_send_board_message(
            board,
            session_key=agent.openclaw_session_id,
            agent_name=agent.name,
            message=message,
            deliver=deliver,
        )

    @staticmethod
    def resolve_trace_id(correlation_id: str | None, *, prefix: str) -> str:
        normalized = (correlation_id or "").strip()
        if normalized:
            return normalized
        return f"{prefix}:{uuid4().hex[:12]}"
