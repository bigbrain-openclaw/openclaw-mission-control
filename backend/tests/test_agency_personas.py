from __future__ import annotations

from pathlib import Path

import pytest

import app.services.openclaw.agency_personas as agency_personas


@pytest.fixture
def persona_root(tmp_path: Path) -> Path:
    root = tmp_path / "references"
    engineering = root / "engineering"
    product = root / "product"
    engineering.mkdir(parents=True)
    product.mkdir(parents=True)

    (engineering / "engineering-frontend-developer.md").write_text(
        """---
name: Frontend Developer
description: Expert frontend developer specializing in React, UI implementation, and performance optimization
emoji: 🖥️
vibe: Builds responsive, accessible web apps with pixel-perfect precision.
---

# Frontend Developer Agent Personality

## Identity & Memory
- Role: Modern web application and UI implementation specialist
- Personality: Detail-oriented, performance-focused, user-centric

## Core Mission
- Build responsive, performant web applications using React and modern UI frameworks
- Optimize dashboards, component libraries, and operator workflows

## Critical Rules
- Prioritize accessibility and performance from the start
- Keep interfaces clear and fast

## Communication Style
- Be precise about UI tradeoffs
- Focus on user experience outcomes
""",
        encoding="utf-8",
    )
    (engineering / "engineering-backend-architect.md").write_text(
        """---
name: Backend Architect
description: API, data, and distributed systems specialist
emoji: 🧱
vibe: Designs resilient systems and clear service boundaries.
---

# Backend Architect

## Core Mission
- Design APIs and service boundaries
- Improve database and backend reliability

## Critical Rules
- Protect correctness before convenience
""",
        encoding="utf-8",
    )
    (product / "product-manager.md").write_text(
        """---
name: Product Manager
description: Outcome-focused product strategist for roadmap and prioritization
emoji: 🧭
vibe: Ships the right thing, not just the next thing.
---

# Product Manager

## Core Mission
- Clarify priorities and roadmap tradeoffs

## Critical Rules
- Lead with the problem, not the solution
""",
        encoding="utf-8",
    )
    return root


def test_suggest_agency_personas_prefers_frontend_for_react_ui_query(persona_root: Path):
    suggestions = agency_personas.suggest_agency_personas(
        "给我一个React前端界面和dashboard优化专家",
        root=persona_root,
    )

    assert suggestions
    assert suggestions[0].name == "Frontend Developer"
    assert suggestions[0].relative_path == "engineering/engineering-frontend-developer.md"


def test_load_agency_persona_rejects_path_outside_root(persona_root: Path, tmp_path: Path):
    outside = tmp_path / "outside.md"
    outside.write_text("# no", encoding="utf-8")

    with pytest.raises(ValueError):
        agency_personas.load_agency_persona(str(outside), root=persona_root)


def test_build_expert_seed_config_uses_persona_metadata(persona_root: Path):
    persona = agency_personas.load_agency_persona(
        str(persona_root / "engineering" / "engineering-frontend-developer.md"),
        root=persona_root,
    )

    config = agency_personas.build_expert_seed_config(
        persona=persona,
        description="Own Mission Control dashboard UX, React components, and UI performance.",
    )

    assert config.identity_profile["role"] == "Frontend Developer"
    assert config.identity_profile["emoji"] == "🖥️"
    assert "Mission Control dashboard UX" in config.identity_profile["purpose"]
    assert "Frontend Developer" in config.soul_template
    assert "Local assignment" in config.soul_template
