"""add agent token lookup

Revision ID: e7f7a6b0d4a1
Revises: a9b1c2d3e4f7
Create Date: 2026-04-16 12:10:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


# revision identifiers, used by Alembic.
revision: str = "e7f7a6b0d4a1"
down_revision: str | Sequence[str] | None = "a9b1c2d3e4f7"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("agents", sa.Column("agent_token_lookup", sa.String(), nullable=True))
    op.create_index(op.f("ix_agents_agent_token_lookup"), "agents", ["agent_token_lookup"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_agents_agent_token_lookup"), table_name="agents")
    op.drop_column("agents", "agent_token_lookup")
