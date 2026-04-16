# ruff: noqa: INP001
"""Pytest configuration shared across backend tests."""

import asyncio
import importlib.util
import os
import sys
from pathlib import Path

import inspect
from functools import lru_cache

import pytest

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# Tests should fail fast if auth-mode wiring breaks, but still need deterministic
# defaults during import-time settings initialization, regardless of shell env.
os.environ["AUTH_MODE"] = "local"
os.environ["LOCAL_AUTH_TOKEN"] = "test-local-token-0123456789-0123456789-0123456789x"
os.environ["BASE_URL"] = "http://localhost:8000"

_HAS_PYTEST_ASYNCIO = importlib.util.find_spec("pytest_asyncio") is not None
_HAS_AIOSQLITE = importlib.util.find_spec("aiosqlite") is not None


@lru_cache(maxsize=None)
def _test_file_requires_aiosqlite(path_str: str) -> bool:
    path = Path(path_str)
    try:
        return "sqlite+aiosqlite" in path.read_text(encoding="utf-8")
    except OSError:
        return False


def pytest_collection_modifyitems(config: pytest.Config, items: list[pytest.Item]) -> None:
    del config
    if _HAS_AIOSQLITE:
        return
    skip_marker = pytest.mark.skip(reason="aiosqlite is not installed in this Python environment")
    for item in items:
        test_path = getattr(item, "path", None)
        if test_path is None:
            continue
        if _test_file_requires_aiosqlite(str(test_path)):
            item.add_marker(skip_marker)


if not _HAS_PYTEST_ASYNCIO:
    def pytest_addoption(parser: pytest.Parser) -> None:
        parser.addini(
            "asyncio_default_fixture_loop_scope",
            "Fallback no-op ini key when pytest-asyncio is unavailable.",
            default="function",
        )


    def pytest_configure(config: pytest.Config) -> None:
        config.addinivalue_line(
            "markers",
            "asyncio: run coroutine tests in a local event loop when pytest-asyncio is unavailable",
        )


    @pytest.hookimpl(tryfirst=True)
    def pytest_pyfunc_call(pyfuncitem: pytest.Function) -> bool | None:
        if "asyncio" not in pyfuncitem.keywords:
            return None
        test_func = pyfuncitem.obj
        if not inspect.iscoroutinefunction(test_func):
            return None

        kwargs = {
            name: pyfuncitem.funcargs[name]
            for name in pyfuncitem._fixtureinfo.argnames
        }
        loop = asyncio.new_event_loop()
        try:
            asyncio.set_event_loop(loop)
            loop.run_until_complete(test_func(**kwargs))
        finally:
            try:
                loop.run_until_complete(loop.shutdown_asyncgens())
            finally:
                asyncio.set_event_loop(None)
                loop.close()
        return True
