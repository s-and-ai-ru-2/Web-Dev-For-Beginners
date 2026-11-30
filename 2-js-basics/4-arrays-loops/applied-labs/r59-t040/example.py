"""Security-scenario structural rubric checker (R59-T040).

Fictional scenarios tied to JavaScript Arrays & Loops data processing.
Human review judges explanation quality; this checker verifies only the
stated structural rubric (required fields and threat-to-control alignment)
using Python 3 standard library only.
"""

from __future__ import annotations

import json
import re
from typing import Any

REQUIRED_FIELDS = ("asset", "threat", "control", "residual_risk")

# Explicit keyword families mapping threats to relevant controls for structural consistency.
THREAT_CONTROL_FAMILIES: dict[str, tuple[set[str], set[str]]] = {
    "bounds": (
        {"bounds", "index", "overflow", "oob", "length", "loop"},
        {"bounds", "length", "range", "guard", "check", "clamp", "slice"},
    ),
    "injection": (
        {"injection", "xss", "script", "untrusted", "html", "input"},
        {"escape", "sanitize", "encode", "textcontent", "allowlist", "validate"},
    ),
    "dos": (
        {"infinite", "dos", "exhaustion", "hang", "unbounded", "loop"},
        {"limit", "cap", "max", "timeout", "break", "counter", "bound"},
    ),
}

SCENARIOS: list[dict[str, str]] = [
    {
        "id": "scenario-1-complete",
        "asset": "Student grades array processed in a for-loop",
        "threat": "Out-of-bounds index access beyond array length",
        "control": "Enforce strict i < grades.length loop bounds check before indexing",
        "residual_risk": "Low: off-by-one edits in future refactoring still require code review",
    },
    {
        "id": "scenario-2-missing-asset",
        "asset": "",
        "threat": "Untrusted array item injection into DOM list rendering",
        "control": "Render each array item using textContent instead of innerHTML",
        "residual_risk": "Medium: missing asset scope prevents verifying all render targets",
    },
    {
        "id": "scenario-3-unrelated-control",
        "asset": "Shopping cart item array in a while-loop aggregator",
        "threat": "Unbounded while-loop exhaustion (DoS) on malformed input",
        "control": "Use dark-mode CSS variables for cart typography",
        "residual_risk": "High: loop termination is still unguarded against malformed input",
    },
]


def _tokenize(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower()))


def _is_control_related_to_threat(threat: str, control: str) -> bool:
    threat_tokens = _tokenize(threat)
    control_tokens = _tokenize(control)

    for threat_keys, control_keys in THREAT_CONTROL_FAMILIES.values():
        if (threat_tokens & threat_keys) and (control_tokens & control_keys):
            return True
    return False


def evaluate_scenario(scenario: dict[str, Any]) -> dict[str, Any]:
    """Evaluate a single scenario against the structural rubric."""
    missing_fields = [
        field
        for field in REQUIRED_FIELDS
        if not isinstance(scenario.get(field), str) or not scenario[field].strip()
    ]
    if missing_fields:
        return {
            "id": scenario.get("id", "unknown"),
            "status": "FAIL",
            "reason": f"Missing or empty required field(s): {', '.join(missing_fields)}.",
            "human_review_required": True,
        }

    if not _is_control_related_to_threat(scenario["threat"], scenario["control"]):
        return {
            "id": scenario.get("id", "unknown"),
            "status": "REVIEW_NEEDED",
            "reason": "Control does not align with the named threat and is flagged for review.",
            "human_review_required": True,
        }

    return {
        "id": scenario.get("id", "unknown"),
        "status": "PASS",
        "reason": "All required fields present and control aligns with named threat.",
        "human_review_required": True,
    }


def evaluate_all_scenarios() -> list[dict[str, Any]]:
    """Run the structural rubric checker over the three fictional scenarios."""
    return [evaluate_scenario(s) for s in SCENARIOS]


if __name__ == "__main__":
    for item in evaluate_all_scenarios():
        print(json.dumps(item))
