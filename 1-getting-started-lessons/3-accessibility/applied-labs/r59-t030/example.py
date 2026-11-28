"""
Dependency-Plan Validation & Scenario Assessment — Applied Lab R59-T030
Curriculum: Web-Dev-For-Beginners · 1-getting-started-lessons/3-accessibility
Student: Rounak Chhablani (2601010293)

Contract (pure static in-memory DAG simulation — no external services or browsers):
1. Validate and topologically order a small task plan before execution using
   deterministic lexicographical Kahn's algorithm.
2. Core cases:
   - A has no dependencies, B depends on A, C depends on B -> order ["A", "B", "C"].
   - Cycle A -> B -> A is rejected before execution (CYCLE_DETECTED).
   - Unknown dependency is reported explicitly by task ID (UNKNOWN_DEPENDENCY).
3. Scenario assessment provides three applied questions (predict an output,
   diagnose a failure, choose a boundary policy), each paired with an explicit
   rationale and an executable factual check.
"""

from __future__ import annotations

import heapq
import json
import sys
from dataclasses import dataclass, asdict
from typing import Any, Callable, Dict, List, Optional, Sequence, Set


@dataclass(frozen=True)
class PlanValidationResult:
    valid: bool
    order: List[str]
    error_code: Optional[str]
    errors: List[str]
    unknown_dependencies: List[Dict[str, str]]
    cycle_nodes: List[str]
    executed: bool = False

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


def validate_dependency_plan(
    plan: Any, boundary_policy: str = "fail_closed"
) -> PlanValidationResult:
    """
    Validate a task dependency mapping `{task_id: [prereq_task_ids]}` and compute
    a deterministic topological execution order before any task executes.

    Supported boundary policies:
      - "fail_closed" (default, recommended): reject empty plans, unknown
        dependencies, duplicate IDs, and cycles before execution (`executed=False`).
      - "drop_unknown_unsafe" (for boundary-policy comparison only): strips unknown
        dependencies instead of failing closed, demonstrating why permissive
        handling risks running downstream checks without prerequisites.
    """
    if boundary_policy not in ("fail_closed", "drop_unknown_unsafe"):
        raise ValueError(f"Unsupported boundary_policy: {boundary_policy}")

    if not isinstance(plan, dict) or len(plan) == 0:
        return PlanValidationResult(
            valid=False,
            order=[],
            error_code="INVALID_OR_EMPTY_PLAN",
            errors=["INVALID_OR_EMPTY_PLAN: plan must be a non-empty mapping of task IDs to dependency lists"],
            unknown_dependencies=[],
            cycle_nodes=[],
            executed=False,
        )

    normalized: Dict[str, List[str]] = {}
    structural_errors: List[str] = []

    for task_id, deps in plan.items():
        if not isinstance(task_id, str) or not task_id.strip():
            structural_errors.append("INVALID_TASK_ID: task ID must be a non-empty string")
            continue
        if not isinstance(deps, list) or not all(
            isinstance(d, str) and d.strip() for d in deps
        ):
            structural_errors.append(
                f"INVALID_DEPENDENCY_LIST: dependencies for '{task_id}' must be a list of non-empty task ID strings"
            )
            continue
        # Deduplicate while preserving deterministic order
        seen: Set[str] = set()
        clean_deps: List[str] = []
        for dep in deps:
            if dep not in seen:
                seen.add(dep)
                clean_deps.append(dep)
        normalized[task_id] = clean_deps

    if structural_errors:
        return PlanValidationResult(
            valid=False,
            order=[],
            error_code="INVALID_STRUCTURE",
            errors=structural_errors,
            unknown_dependencies=[],
            cycle_nodes=[],
            executed=False,
        )

    known_tasks: Set[str] = set(normalized.keys())
    unknown_records: List[Dict[str, str]] = []
    unknown_errors: List[str] = []

    for task_id in sorted(normalized.keys()):
        kept_deps: List[str] = []
        for dep_id in normalized[task_id]:
            if dep_id not in known_tasks:
                unknown_records.append({"task_id": task_id, "unknown_dependency_id": dep_id})
                unknown_errors.append(
                    f"UNKNOWN_DEPENDENCY: task '{task_id}' depends on unknown task ID '{dep_id}'"
                )
            else:
                kept_deps.append(dep_id)
        if boundary_policy == "drop_unknown_unsafe":
            normalized[task_id] = kept_deps

    if unknown_records and boundary_policy == "fail_closed":
        return PlanValidationResult(
            valid=False,
            order=[],
            error_code="UNKNOWN_DEPENDENCY",
            errors=unknown_errors,
            unknown_dependencies=unknown_records,
            cycle_nodes=[],
            executed=False,
        )

    # Kahn's algorithm with min-heap for deterministic tie-breaking
    in_degree: Dict[str, int] = {t: 0 for t in normalized}
    dependents: Dict[str, List[str]] = {t: [] for t in normalized}

    for task_id, deps in normalized.items():
        for prereq in deps:
            in_degree[task_id] += 1
            dependents[prereq].append(task_id)

    ready_heap: List[str] = [t for t, deg in in_degree.items() if deg == 0]
    heapq.heapify(ready_heap)

    order: List[str] = []
    while ready_heap:
        current = heapq.heappop(ready_heap)
        order.append(current)
        for nxt in sorted(dependents[current]):
            in_degree[nxt] -= 1
            if in_degree[nxt] == 0:
                heapq.heappush(ready_heap, nxt)

    if len(order) != len(normalized):
        cycle_nodes = sorted([t for t, deg in in_degree.items() if deg > 0])
        return PlanValidationResult(
            valid=False,
            order=[],
            error_code="CYCLE_DETECTED",
            errors=[
                f"CYCLE_DETECTED: circular dependency prevents ordering across tasks {cycle_nodes}"
            ],
            unknown_dependencies=[],
            cycle_nodes=cycle_nodes,
            executed=False,
        )

    return PlanValidationResult(
        valid=True,
        order=order,
        error_code=None,
        errors=[],
        unknown_dependencies=unknown_records,
        cycle_nodes=[],
        executed=False,
    )


def build_scenario_assessments() -> List[Dict[str, Any]]:
    """
    Construct three applied scenario assessment questions grounded in the
    accessibility audit workflow, each with an explicit rationale and an
    executable check verifying the factual answer.
    """
    # Question 1: Predict an output
    q1_plan = {
        "SEMANTIC_HTML": [],
        "LANDMARK_AUDIT": ["SEMANTIC_HTML"],
        "HEADING_OUTLINE": ["SEMANTIC_HTML"],
        "VOICEOVER_PASS": ["HEADING_OUTLINE", "LANDMARK_AUDIT"],
    }
    q1_expected_order = [
        "SEMANTIC_HTML",
        "HEADING_OUTLINE",
        "LANDMARK_AUDIT",
        "VOICEOVER_PASS",
    ]
    q1_actual = validate_dependency_plan(q1_plan)
    q1_check_passed = q1_actual.valid and q1_actual.order == q1_expected_order

    # Question 2: Diagnose a failure
    q2_plan = {
        "SEMANTIC_HTML": [],
        "SKIP_LINK_FOCUS": ["SEMANTIC_HTML", "KEYBOARD_TRAP_GUARD"],
        "CONTRAST_CHECK": ["SEMANTIC_HTML"],
    }
    q2_actual = validate_dependency_plan(q2_plan)
    q2_check_passed = (
        not q2_actual.valid
        and q2_actual.error_code == "UNKNOWN_DEPENDENCY"
        and q2_actual.unknown_dependencies
        == [{"task_id": "SKIP_LINK_FOCUS", "unknown_dependency_id": "KEYBOARD_TRAP_GUARD"}]
        and q2_actual.order == []
    )

    # Question 3: Choose a boundary policy
    q3_plan = {
        "SCREEN_READER_SIGN_OFF": ["ARIA_LIVE_REGIONS"],
    }
    strict_res = validate_dependency_plan(q3_plan, boundary_policy="fail_closed")
    unsafe_res = validate_dependency_plan(q3_plan, boundary_policy="drop_unknown_unsafe")
    q3_check_passed = (
        strict_res.valid is False
        and strict_res.error_code == "UNKNOWN_DEPENDENCY"
        and strict_res.order == []
        and unsafe_res.valid is True
        and unsafe_res.order == ["SCREEN_READER_SIGN_OFF"]
    )

    return [
        {
            "id": "Q1_PREDICT_OUTPUT",
            "category": "predict_output",
            "question": (
                "Given an accessibility workflow plan where SEMANTIC_HTML has no "
                "dependencies, both HEADING_OUTLINE and LANDMARK_AUDIT depend on "
                "SEMANTIC_HTML, and VOICEOVER_PASS depends on both HEADING_OUTLINE "
                "and LANDMARK_AUDIT, what exact execution order does deterministic "
                "lexicographical Kahn's ordering produce?"
            ),
            "fixture": q1_plan,
            "factual_answer": q1_expected_order,
            "rationale": (
                "SEMANTIC_HTML starts with in-degree 0 and runs first. Removing its "
                "outgoing edges unlocks HEADING_OUTLINE and LANDMARK_AUDIT simultaneously; "
                "min-heap lexicographical tie-breaking selects HEADING_OUTLINE before "
                "LANDMARK_AUDIT, and VOICEOVER_PASS runs last once both prerequisites finish."
            ),
            "actual_result": q1_actual.to_dict(),
            "check_passed": q1_check_passed,
        },
        {
            "id": "Q2_DIAGNOSE_FAILURE",
            "category": "diagnose_failure",
            "question": (
                "Why does the plan {SEMANTIC_HTML: [], SKIP_LINK_FOCUS: "
                "['SEMANTIC_HTML', 'KEYBOARD_TRAP_GUARD'], CONTRAST_CHECK: "
                "['SEMANTIC_HTML']} fail pre-execution validation, and which exact "
                "task ID is reported?"
            ),
            "fixture": q2_plan,
            "factual_answer": {
                "error_code": "UNKNOWN_DEPENDENCY",
                "referencing_task_id": "SKIP_LINK_FOCUS",
                "missing_dependency_id": "KEYBOARD_TRAP_GUARD",
            },
            "rationale": (
                "SKIP_LINK_FOCUS references KEYBOARD_TRAP_GUARD, which is not a "
                "registered key in the plan dictionary. Pre-execution validation "
                "halts before Kahn's ordering runs and reports both the dependent "
                "task ('SKIP_LINK_FOCUS') and unknown task ID ('KEYBOARD_TRAP_GUARD')."
            ),
            "actual_result": q2_actual.to_dict(),
            "check_passed": q2_check_passed,
        },
        {
            "id": "Q3_CHOOSE_BOUNDARY_POLICY",
            "category": "choose_boundary_policy",
            "question": (
                "When SCREEN_READER_SIGN_OFF depends on an undeclared prerequisite "
                "ARIA_LIVE_REGIONS, which boundary policy ('fail_closed' vs "
                "'drop_unknown_unsafe') preserves workflow integrity and why?"
            ),
            "fixture": q3_plan,
            "factual_answer": "fail_closed",
            "rationale": (
                "Choosing 'fail_closed' rejects the incomplete plan immediately with "
                "UNKNOWN_DEPENDENCY (`order=[]`). By contrast, 'drop_unknown_unsafe' "
                "silently strips 'ARIA_LIVE_REGIONS' and schedules 'SCREEN_READER_SIGN_OFF' "
                "as if its prerequisite passed, risking a false-positive accessibility sign-off."
            ),
            "actual_result": {
                "fail_closed": strict_res.to_dict(),
                "drop_unknown_unsafe": unsafe_res.to_dict(),
            },
            "check_passed": q3_check_passed,
        },
    ]


def assert_expected_order(
    result: PlanValidationResult, expected_order: Sequence[str]
) -> None:
    """Strict assertion helper that raises AssertionError on a wrong plan result."""
    if not result.valid or list(result.order) != list(expected_order):
        raise AssertionError(
            f"Expected valid order {list(expected_order)}, got valid={result.valid}, order={result.order}"
        )


def main() -> int:
    canonical_linear = validate_dependency_plan({"A": [], "B": ["A"], "C": ["B"]})
    assert_expected_order(canonical_linear, ["A", "B", "C"])

    canonical_cycle = validate_dependency_plan({"A": ["B"], "B": ["A"]})
    if canonical_cycle.valid or canonical_cycle.error_code != "CYCLE_DETECTED":
        print("Cycle check failed!", file=sys.stderr)
        return 1

    canonical_unknown = validate_dependency_plan({"A": [], "B": ["MISSING_TASK_X"]})
    if canonical_unknown.valid or canonical_unknown.error_code != "UNKNOWN_DEPENDENCY":
        print("Unknown dependency check failed!", file=sys.stderr)
        return 1

    assessments = build_scenario_assessments()
    if not all(item["check_passed"] for item in assessments):
        print("Scenario assessment executable check failed!", file=sys.stderr)
        return 1

    payload = {
        "simulation_notice": (
            "Pure in-memory Python stdlib DAG validation; does not inspect live "
            "DOM pages, assistive technology hardware, cloud APIs, or ML models."
        ),
        "core_contract": {
            "linear_A_B_C": canonical_linear.to_dict(),
            "cycle_A_B_A": canonical_cycle.to_dict(),
            "unknown_dependency": canonical_unknown.to_dict(),
        },
        "scenario_assessments": assessments,
    }
    print(json.dumps(payload, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
