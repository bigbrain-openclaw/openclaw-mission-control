"""Shared path helpers for bounded governance surfaces."""

from __future__ import annotations

from pathlib import Path


def workspace_root() -> Path:
    return Path(__file__).resolve().parents[4]


def workspace_relative_path(path: Path | None, *, root: Path | None = None) -> str | None:
    if path is None:
        return None
    base = (root or workspace_root()).resolve()
    candidate = path.resolve()
    try:
        return candidate.relative_to(base).as_posix()
    except ValueError:
        return path.name
