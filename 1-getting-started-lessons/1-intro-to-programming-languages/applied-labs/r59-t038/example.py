"""Typed tool dispatch with failure and recovery (R59-T038).

Local JSON contract fixture (not a full MCP transport implementation) using
only the Python 3 standard library. Demonstrates explicit tool allowlist,
numeric argument validation, structured error envelopes, and recovery on the
next valid call.
"""

from __future__ import annotations

import json
import math
from typing import Any, Callable


def _add(a: int | float, b: int | float) -> int | float:
    return a + b


def _multiply(a: int | float, b: int | float) -> int | float:
    return a * b


ALLOWED_TOOLS: dict[str, Callable[[int | float, int | float], int | float]] = {
    "add": _add,
    "multiply": _multiply,
}


def _is_valid_number(value: Any) -> bool:
    """Accept int or finite float, rejecting booleans and strings."""
    if isinstance(value, bool):
        return False
    if isinstance(value, int):
        return True
    if isinstance(value, float):
        return math.isfinite(value)
    return False


def _error_envelope(
    tool: str | None, code: str, message: str
) -> dict[str, Any]:
    return {
        "ok": False,
        "tool": tool,
        "error": {
            "code": code,
            "message": message,
        },
    }


def dispatch_tool_call(
    raw_json: str,
    registry: dict[str, Callable[[int | float, int | float], int | float]] | None = None,
) -> dict[str, Any]:
    """Parse and dispatch a single JSON tool call with strict validation."""
    tools = ALLOWED_TOOLS if registry is None else registry

    try:
        payload = json.loads(raw_json)
    except json.JSONDecodeError as exc:
        return _error_envelope(None, "INVALID_JSON", f"Malformed JSON payload: {exc.msg}")

    if not isinstance(payload, dict):
        return _error_envelope(None, "INVALID_REQUEST", "Request must be a JSON object.")

    tool_name = payload.get("tool")
    if not isinstance(tool_name, str) or not tool_name:
        return _error_envelope(None, "MISSING_TOOL", "Field 'tool' must be a non-empty string.")

    if tool_name not in tools:
        return _error_envelope(
            tool_name,
            "UNKNOWN_TOOL",
            f"Tool '{tool_name}' is not in the allowlist ({', '.join(sorted(tools))}).",
        )

    args = payload.get("arguments")
    if not isinstance(args, dict):
        return _error_envelope(
            tool_name,
            "INVALID_ARGUMENTS",
            "Field 'arguments' must be a JSON object with keys 'a' and 'b'.",
        )

    if "a" not in args or "b" not in args:
        return _error_envelope(
            tool_name,
            "MISSING_ARGUMENT",
            "Both numeric arguments 'a' and 'b' are required.",
        )

    a, b = args["a"], args["b"]
    if not _is_valid_number(a) or not _is_valid_number(b):
        return _error_envelope(
            tool_name,
            "INVALID_ARGUMENT_TYPE",
            "Arguments 'a' and 'b' must be finite numbers (int or float), not strings or booleans.",
        )

    result = tools[tool_name](a, b)
    return {
        "ok": True,
        "tool": tool_name,
        "result": result,
    }


def run_failure_and_recovery_demo() -> list[dict[str, Any]]:
    """Run normal, invalid-argument, unknown-tool, and recovery JSON calls."""
    requests = [
        json.dumps({"tool": "add", "arguments": {"a": 2, "b": 3}}),
        json.dumps({"tool": "add", "arguments": {"a": "2", "b": 3}}),
        json.dumps({"tool": "divide", "arguments": {"a": 6, "b": 2}}),
        json.dumps({"tool": "multiply", "arguments": {"a": 2, "b": 3}}),
    ]
    return [dispatch_tool_call(req) for req in requests]


if __name__ == "__main__":
    for idx, response in enumerate(run_failure_and_recovery_demo(), start=1):
        print(f"call_{idx}={json.dumps(response)}")
