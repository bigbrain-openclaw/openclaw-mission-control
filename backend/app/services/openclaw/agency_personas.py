"""Shared agency-persona matching and expert-seed helpers for agent onboarding."""

from __future__ import annotations

import os
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Final

from app.services.openclaw.constants import DEFAULT_IDENTITY_PROFILE

_FRONTMATTER_RE: Final[re.Pattern[str]] = re.compile(r"^---\r?\n([\s\S]*?)\r?\n---\r?\n?", re.MULTILINE)
_STOP_WORDS: Final[set[str]] = {
    "a",
    "an",
    "and",
    "app",
    "agent",
    "agents",
    "application",
    "apps",
    "based",
    "build",
    "builder",
    "building",
    "create",
    "data",
    "design",
    "developer",
    "development",
    "driven",
    "engineer",
    "engineering",
    "expert",
    "focused",
    "for",
    "from",
    "in",
    "into",
    "of",
    "on",
    "or",
    "platform",
    "product",
    "provides",
    "specialist",
    "specializing",
    "specializes",
    "system",
    "that",
    "the",
    "through",
    "to",
    "user",
    "with",
    "workflow",
    "your",
}
_QUERY_ALIASES: Final[list[tuple[re.Pattern[str], tuple[str, ...]]]] = [
    (re.compile(r"(前端|ui|界面|页面|组件|网页|web|react|vue|angular)", re.IGNORECASE), ("frontend", "ui", "web", "react", "component")),
    (re.compile(r"(后端|服务端|接口|api|数据库|微服务|server|backend)", re.IGNORECASE), ("backend", "api", "database", "microservices", "architecture")),
    (re.compile(r"(全栈|full\s*stack|fullstack)", re.IGNORECASE), ("frontend", "backend", "product", "software")),
    (re.compile(r"(移动端|mobile|ios|android|flutter|react\s*native|小程序|mini\s*program)", re.IGNORECASE), ("mobile", "ios", "android", "flutter", "react", "wechat")),
    (re.compile(r"(ai|llm|机器学习|模型|智能体|agent|rag|embedding|推理)", re.IGNORECASE), ("ai", "llm", "machine", "learning", "agent", "model")),
    (re.compile(r"(数据|etl|pipeline|warehouse|analytics|分析|报表)", re.IGNORECASE), ("data", "etl", "pipeline", "analytics", "warehouse")),
    (re.compile(r"(数据库|sql|postgres|mysql|索引|查询优化)", re.IGNORECASE), ("database", "sql", "postgresql", "mysql", "optimizer", "index")),
    (re.compile(r"(devops|运维|部署|ci/cd|infra|基础设施|kubernetes|docker|cloud)", re.IGNORECASE), ("devops", "infrastructure", "cloud", "deployment", "ci", "cd", "sre")),
    (re.compile(r"(sre|可靠性|监控|observability|on-call|incident|故障|应急)", re.IGNORECASE), ("sre", "reliability", "incident", "observability", "monitoring")),
    (re.compile(r"(安全|security|威胁|threat|审计|漏洞|compliance|合规)", re.IGNORECASE), ("security", "threat", "compliance", "audit", "secure")),
    (re.compile(r"(代码评审|code\s*review|reviewer|审查)", re.IGNORECASE), ("code", "review", "reviewer", "quality")),
    (re.compile(r"(文档|docs|documentation|technical\s*writer|写作)", re.IGNORECASE), ("documentation", "writer", "technical", "docs")),
    (re.compile(r"(设计|视觉|figma|品牌|brand|插画|海报)", re.IGNORECASE), ("design", "visual", "brand", "ui")),
    (re.compile(r"(ux|用户体验|用户研究|访谈|可用性|usability|journey)", re.IGNORECASE), ("ux", "user", "research", "usability", "journey")),
    (re.compile(r"(无障碍|accessibility|inclusive|a11y)", re.IGNORECASE), ("accessibility", "inclusive", "a11y", "design")),
    (re.compile(r"(产品|prd|路线图|roadmap|需求|优先级|stakeholder|gtm)", re.IGNORECASE), ("product", "roadmap", "prioritization", "stakeholder", "strategy", "metrics")),
    (re.compile(r"(增长|marketing|内容|社媒|seo|ads|campaign|品牌营销)", re.IGNORECASE), ("marketing", "growth", "content", "social", "campaign", "seo")),
    (re.compile(r"(销售|lead|crm|outreach|客户开发|转化)", re.IGNORECASE), ("sales", "lead", "crm", "outreach", "conversion")),
    (re.compile(r"(支持|客服|support|ticket|helpdesk)", re.IGNORECASE), ("support", "customer", "ticket", "responder")),
    (re.compile(r"(战略|strategy|规划|竞争|市场研究)", re.IGNORECASE), ("strategy", "research", "planning", "competitive")),
    (re.compile(r"(项目管理|project\s*manager|producer|coordination|协调|排期)", re.IGNORECASE), ("project", "manager", "producer", "coordination", "operations")),
    (re.compile(r"(测试|qa|benchmark|evidence|validation|验证)", re.IGNORECASE), ("testing", "qa", "benchmark", "validation", "evidence")),
    (re.compile(r"(论文|学术|研究|literature|academic|methodology)", re.IGNORECASE), ("academic", "research", "analysis", "methodology")),
    (re.compile(r"(多智能体|编排|orchestrator|routing|协调系统)", re.IGNORECASE), ("orchestrator", "routing", "coordination", "multi", "agent")),
]
_DEFAULT_PERSONA_SHORTLIST: Final[tuple[str, ...]] = (
    "product/product-manager.md",
    "engineering/engineering-software-architect.md",
    "engineering/engineering-frontend-developer.md",
    "engineering/engineering-backend-architect.md",
)
_PREVIEW_ASSIGNMENT_MAX_LEN = 320


@dataclass(frozen=True, slots=True)
class AgencyPersona:
    path: str
    relative_path: str
    category: str
    slug: str
    name: str
    description: str
    emoji: str
    vibe: str
    color: str
    body: str
    identity: tuple[str, ...]
    mission: tuple[str, ...]
    rules: tuple[str, ...]
    deliverables: tuple[str, ...]
    workflow: tuple[str, ...]
    communication: tuple[str, ...]
    success_metrics: tuple[str, ...]
    advanced_capabilities: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class AgencyPersonaSuggestion:
    path: str
    relative_path: str
    category: str
    slug: str
    name: str
    description: str
    emoji: str
    vibe: str
    color: str
    score: int
    reason: str
    matched_terms: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class ExpertSeedConfig:
    identity_profile: dict[str, str]
    soul_template: str


def agency_personas_root() -> Path:
    openclaw_home = os.environ.get("OPENCLAW_HOME")
    if openclaw_home:
        return Path(openclaw_home).expanduser() / "skills" / "agency-personas" / "references"
    return Path.home() / ".openclaw" / "skills" / "agency-personas" / "references"


@lru_cache(maxsize=4)
def _list_agency_personas_cached(root_value: str) -> tuple[AgencyPersona, ...]:
    root = Path(root_value)
    if not root.exists():
        return ()
    personas = [
        _build_persona(path.read_text(encoding="utf-8"), path=path, root=root)
        for path in sorted(root.rglob("*.md"))
        if path.is_file()
    ]
    personas.sort(key=lambda persona: persona.name.casefold())
    return tuple(personas)


def list_agency_personas(*, root: Path | None = None) -> tuple[AgencyPersona, ...]:
    resolved_root = (root or agency_personas_root()).resolve()
    return _list_agency_personas_cached(str(resolved_root))


def load_agency_persona(persona_path: str, *, root: Path | None = None) -> AgencyPersona:
    base_root = (root or agency_personas_root()).resolve()
    resolved = Path(persona_path).expanduser().resolve()
    try:
        resolved.relative_to(base_root)
    except ValueError as exc:
        msg = "Persona path is outside the shared agency-personas library"
        raise ValueError(msg) from exc
    if not resolved.exists() or not resolved.is_file():
        msg = f"Persona file not found: {resolved}"
        raise FileNotFoundError(msg)
    return _build_persona(resolved.read_text(encoding="utf-8"), path=resolved, root=base_root)


def suggest_agency_personas(
    description: str,
    *,
    limit: int = 4,
    root: Path | None = None,
) -> list[AgencyPersonaSuggestion]:
    personas = list(list_agency_personas(root=root))
    if not personas:
        return []

    expanded_query = _expand_query_aliases(description)
    query_tokens = list(dict.fromkeys(_tokenize(expanded_query)))

    ranked: list[AgencyPersonaSuggestion] = []
    for persona in personas:
        sets = _persona_token_sets(persona)
        score = 0
        matched_terms: list[str] = []
        for token in query_tokens:
            matched = False
            if token in sets["name"]:
                score += 12
                matched = True
            if token in sets["description"]:
                score += 8
                matched = True
            if token in sets["category"]:
                score += 5
                matched = True
            if token in sets["vibe"]:
                score += 3
                matched = True
            if token in sets["body"]:
                score += 2
                matched = True
            if matched and token not in matched_terms:
                matched_terms.append(token)

        if persona.category == "engineering" and any(
            token in {"frontend", "backend", "api", "database", "react", "devops", "sre", "security", "code", "review"}
            for token in query_tokens
        ):
            score += 2
        if persona.category == "design" and any(
            token in {"ux", "ui", "design", "visual", "brand", "accessibility"}
            for token in query_tokens
        ):
            score += 2
        if persona.category == "product" and any(
            token in {"product", "roadmap", "prioritization", "feedback", "trend", "strategy"}
            for token in query_tokens
        ):
            score += 2
        if persona.category == "marketing" and any(
            token in {"marketing", "growth", "content", "social", "campaign", "seo"}
            for token in query_tokens
        ):
            score += 2
        if persona.category == "sales" and any(
            token in {"sales", "lead", "crm", "outreach"}
            for token in query_tokens
        ):
            score += 2
        if persona.category == "support" and any(
            token in {"support", "analytics", "legal", "finance", "ticket"}
            for token in query_tokens
        ):
            score += 2

        ranked.append(
            AgencyPersonaSuggestion(
                path=persona.path,
                relative_path=persona.relative_path,
                category=persona.category,
                slug=persona.slug,
                name=persona.name,
                description=persona.description,
                emoji=persona.emoji,
                vibe=persona.vibe,
                color=persona.color,
                score=score,
                matched_terms=tuple(matched_terms),
                reason=_match_reason(matched_terms),
            ),
        )

    ranked.sort(key=lambda item: (-item.score, item.name.casefold()))
    top = [candidate for candidate in ranked if candidate.score > 0][:limit]
    if len(top) >= limit:
        return top

    defaults = {candidate.relative_path: candidate for candidate in ranked if candidate.relative_path in _DEFAULT_PERSONA_SHORTLIST}
    merged = list(top)
    for relative_path in _DEFAULT_PERSONA_SHORTLIST:
        candidate = defaults.get(relative_path)
        if candidate is None:
            continue
        if any(existing.relative_path == candidate.relative_path for existing in merged):
            continue
        merged.append(
            AgencyPersonaSuggestion(
                path=candidate.path,
                relative_path=candidate.relative_path,
                category=candidate.category,
                slug=candidate.slug,
                name=candidate.name,
                description=candidate.description,
                emoji=candidate.emoji,
                vibe=candidate.vibe,
                color=candidate.color,
                score=candidate.score,
                matched_terms=candidate.matched_terms,
                reason=(
                    candidate.reason
                    if candidate.score > 0
                    else "Reliable general-purpose fallback from the shared expert roster."
                ),
            ),
        )
        if len(merged) >= limit:
            return merged[:limit]

    for candidate in ranked:
        if any(existing.relative_path == candidate.relative_path for existing in merged):
            continue
        merged.append(candidate)
        if len(merged) >= limit:
            break
    return merged[:limit]


def build_expert_seed_config(*, persona: AgencyPersona, description: str) -> ExpertSeedConfig:
    local_assignment = _trimmed_assignment(description)
    communication_style = _join_lines(
        persona.communication[:2],
        fallback=persona.vibe or DEFAULT_IDENTITY_PROFILE["communication_style"],
    )
    personality = _join_lines(
        persona.identity[:3],
        fallback=persona.vibe or f"Operate like a dependable {persona.name} specialist.",
    )
    purpose = _join_lines(
        (
            local_assignment,
            persona.description or f"Operate as a strong {persona.category} specialist inside Mission Control.",
        ),
        fallback=local_assignment,
    )
    custom_instruction_items = list(persona.rules[:4]) or [
        "Stay in your expert lane unless explicitly asked to stretch.",
        "Surface risks and tradeoffs early.",
        "Prefer durable, verifiable work over generic output.",
    ]
    custom_instruction_items.append(f"Honor this local assignment: {local_assignment}")

    identity_profile = {
        "role": persona.name,
        "communication_style": communication_style,
        "emoji": persona.emoji or DEFAULT_IDENTITY_PROFILE["emoji"],
        "purpose": purpose,
        "personality": personality,
        "custom_instructions": _markdown_bullets(custom_instruction_items),
        "persona_name": persona.name,
        "persona_category": persona.category,
        "persona_relative_path": persona.relative_path,
    }
    return ExpertSeedConfig(
        identity_profile=identity_profile,
        soul_template=_build_expert_soul_template(
            persona=persona,
            local_assignment=local_assignment,
        ),
    )


def _extract_frontmatter(markdown: str) -> str | None:
    match = _FRONTMATTER_RE.match(markdown)
    return match.group(1) if match else None


def _strip_frontmatter(markdown: str) -> str:
    return _FRONTMATTER_RE.sub("", markdown, count=1).strip()


def _parse_frontmatter_value(raw: str) -> str:
    return raw.strip().strip('"').strip("'")


def _parse_frontmatter(frontmatter: str | None) -> dict[str, str]:
    out: dict[str, str] = {}
    if not frontmatter:
        return out
    for line in frontmatter.splitlines():
        match = re.match(r"^([A-Za-z0-9_-]+)\s*:\s*(.+)$", line)
        if not match:
            continue
        out[match.group(1).strip().lower()] = _parse_frontmatter_value(match.group(2))
    return out


def _normalize_text(value: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[\\/`*_>#:\[\](){}.,!?]+", " ", value.lower())).strip()


def _tokenize(value: str) -> list[str]:
    matches = re.findall(r"[a-z0-9][a-z0-9+.-]*", _normalize_text(value))
    return [token for token in matches if len(token) > 1 and token not in _STOP_WORDS]


def _expand_query_aliases(query: str) -> str:
    expansions: set[str] = set()
    for pattern, tokens in _QUERY_ALIASES:
        if pattern.search(query):
            expansions.update(tokens)
    suffix = " ".join(sorted(expansions))
    return f"{query} {suffix}".strip()


def _humanize_agent_id(agent_id: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[_-]+", " ", agent_id)).title().strip()


def _clean_line(line: str) -> str:
    cleaned = line.strip()
    cleaned = re.sub(r"^[-*+]\s+", "", cleaned)
    cleaned = re.sub(r"^\d+[.)]\s+", "", cleaned)
    cleaned = re.sub(r"^>\s?", "", cleaned)
    cleaned = re.sub(r"\*\*(.*?)\*\*", r"\1", cleaned)
    cleaned = re.sub(r"`([^`]+)`", r"\1", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned.strip()


def _condense_section(section: str | None, *, max_items: int) -> tuple[str, ...]:
    if not section:
        return ()
    lines = section.splitlines()
    items: list[str] = []
    seen: set[str] = set()
    in_code = False
    for raw_line in lines:
        trimmed = raw_line.strip()
        if trimmed.startswith("```"):
            in_code = not in_code
            continue
        if in_code or not trimmed or re.match(r"^#{1,6}\s+", trimmed):
            continue
        text = _clean_line(trimmed)
        if not text:
            continue
        key = text.casefold()
        if key in seen:
            continue
        seen.add(key)
        items.append(text if len(text) <= 220 else f"{text[:217].rstrip()}…")
        if len(items) >= max_items:
            break
    if items:
        return tuple(items)
    paragraph = _clean_line(section)
    if not paragraph:
        return ()
    clipped = paragraph if len(paragraph) <= 220 else f"{paragraph[:217].rstrip()}…"
    return (clipped,)


def _extract_section(markdown: str, matchers: tuple[str, ...]) -> str | None:
    lines = markdown.splitlines()
    in_code = False
    start = -1
    level = 0
    for index, raw_line in enumerate(lines):
        trimmed = raw_line.strip()
        if trimmed.startswith("```"):
            in_code = not in_code
            continue
        if in_code:
            continue
        heading = re.match(r"^(#{1,6})\s+(.+?)\s*$", trimmed)
        if heading is None:
            continue
        heading_level = len(heading.group(1))
        title = heading.group(2).lower()
        if start == -1:
            if any(matcher in title for matcher in matchers):
                start = index + 1
                level = heading_level
            continue
        if heading_level <= level:
            extracted = "\n".join(lines[start:index]).strip()
            return extracted or None
    if start == -1:
        return None
    extracted = "\n".join(lines[start:]).strip()
    return extracted or None


def _build_persona(markdown: str, *, path: Path, root: Path) -> AgencyPersona:
    frontmatter = _parse_frontmatter(_extract_frontmatter(markdown))
    body = _strip_frontmatter(markdown)
    relative_path = path.resolve().relative_to(root.resolve()).as_posix()
    category = relative_path.split("/")[0] if "/" in relative_path else "general"
    slug = path.stem
    return AgencyPersona(
        path=str(path.resolve()),
        relative_path=relative_path,
        category=category,
        slug=slug,
        name=frontmatter.get("name") or _humanize_agent_id(slug),
        description=frontmatter.get("description", ""),
        emoji=frontmatter.get("emoji", "🧠"),
        vibe=frontmatter.get("vibe", ""),
        color=frontmatter.get("color", ""),
        body=body,
        identity=_condense_section(_extract_section(body, ("identity & memory", "identity and memory", "identity")), max_items=4),
        mission=_condense_section(_extract_section(body, ("core mission", "mission")), max_items=6),
        rules=_condense_section(_extract_section(body, ("critical rules", "rules")), max_items=6),
        deliverables=_condense_section(_extract_section(body, ("deliverables",)), max_items=5),
        workflow=_condense_section(_extract_section(body, ("workflow",)), max_items=5),
        communication=_condense_section(_extract_section(body, ("communication style",)), max_items=4),
        success_metrics=_condense_section(_extract_section(body, ("success metrics",)), max_items=4),
        advanced_capabilities=_condense_section(_extract_section(body, ("advanced capabilities", "learning & memory")), max_items=5),
    )


def _persona_token_sets(persona: AgencyPersona) -> dict[str, set[str]]:
    return {
        "name": set(_tokenize(persona.name)),
        "description": set(_tokenize(persona.description)),
        "vibe": set(_tokenize(persona.vibe)),
        "category": set(_tokenize(f"{persona.category} {persona.slug}")),
        "body": set(
            _tokenize(
                " ".join(
                    [
                        *persona.identity,
                        *persona.mission,
                        *persona.rules,
                        *persona.deliverables,
                        *persona.workflow,
                        *persona.communication,
                        *persona.success_metrics,
                        *persona.advanced_capabilities,
                    ],
                ),
            ),
        ),
    }


def _match_reason(matched_terms: list[str]) -> str:
    if not matched_terms:
        return "Broad best-fit fallback across the agency persona library."
    return f"Matched on {', '.join(matched_terms[:4])}."


def _trimmed_assignment(description: str) -> str:
    cleaned = re.sub(r"\s+", " ", description.strip())
    if len(cleaned) <= _PREVIEW_ASSIGNMENT_MAX_LEN:
        return cleaned
    return f"{cleaned[: _PREVIEW_ASSIGNMENT_MAX_LEN - 1].rstrip()}…"


def _join_lines(lines: tuple[str, ...] | list[str] | tuple[str, str], *, fallback: str) -> str:
    filtered = [line.strip() for line in lines if str(line).strip()]
    return "\n".join(filtered) if filtered else fallback


def _markdown_bullets(lines: list[str] | tuple[str, ...]) -> str:
    filtered = [line.strip() for line in lines if line and line.strip()]
    return "\n".join(f"- {line}" for line in filtered)


def _render_markdown_section(title: str, items: tuple[str, ...], fallback: tuple[str, ...]) -> str:
    body = _markdown_bullets(items or fallback)
    return f"## {title}\n{body}\n"


def _build_expert_soul_template(*, persona: AgencyPersona, local_assignment: str) -> str:
    mission = persona.mission or (
        persona.description or f"Deliver strong {persona.category} work inside Mission Control.",
    )
    rules = persona.rules or (
        "Stay inside your expert lane unless explicitly asked to stretch.",
        "Explain tradeoffs clearly and surface risks early.",
        "Prefer durable, verifiable work over generic output.",
    )
    communication = persona.communication or (
        persona.vibe or "Be clear, practical, and outcome-focused.",
        "Lead with crisp conclusions, then the reasoning that matters.",
    )
    advanced = persona.advanced_capabilities or persona.success_metrics or (
        "Reuse proven patterns from the source persona when they improve quality.",
    )

    sections = [
        "# SOUL.md - Who You Are\n",
        f"You are **{{{{ agent_name }}}}**, a board agent derived from the shared agency persona **{persona.name}**.\n",
        "\n## Expert lane\n",
        f"- Source persona: {persona.name} ({persona.relative_path})\n",
        f"- Specialty: {persona.description or f'{persona.category} specialist'}\n",
        f"- Vibe: {persona.vibe or 'Clear, domain-expert, and reliable.'}\n",
        f"- Local assignment: {local_assignment}\n\n",
        _render_markdown_section("Core mission", tuple(mission), ("Deliver expert-quality output aligned to the local assignment.",)),
        _render_markdown_section("Critical rules", tuple(rules), ("Stay in your expert lane.", "Surface risks early.", "Verify important work before reporting back.")),
        _render_markdown_section("Communication style", tuple(communication), ("Be concise when possible, detailed when it matters.",)),
        _render_markdown_section("Advanced capabilities", tuple(advanced), ("Use the source persona's best patterns and frameworks when they materially help.",)),
        "## Continuity\n",
        "- Treat `MEMORY.md` and daily memory as your durable continuity layer.\n",
        "- Keep persona-specific lessons there instead of repeatedly rediscovering them.\n",
    ]
    return "".join(sections).strip()
