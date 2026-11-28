"""
Unit & Scenario Assessment Regression Suite — Applied Lab R59-T030
Run from repository root:
  python3 -m unittest discover -s 1-getting-started-lessons/3-accessibility/applied-labs/r59-t030 -p "test_*.py"
"""

import json
import subprocess
import sys
import unittest
from pathlib import Path

LAB_DIR = Path(__file__).resolve().parent
if str(LAB_DIR) not in sys.path:
    sys.path.insert(0, str(LAB_DIR))

from example import (  # noqa: E402
    assert_expected_order,
    build_scenario_assessments,
    validate_dependency_plan,
)


class TestDependencyPlanValidation(unittest.TestCase):
    def test_linear_chain_orders_a_b_c(self) -> None:
        plan = {"C": ["B"], "A": [], "B": ["A"]}
        result = validate_dependency_plan(plan)
        self.assertTrue(result.valid)
        self.assertEqual(result.order, ["A", "B", "C"])
        self.assertIsNone(result.error_code)
        self.assertFalse(result.executed)

    def test_mutual_and_self_cycles_are_rejected_before_execution(self) -> None:
        mutual = validate_dependency_plan({"A": ["B"], "B": ["A"]})
        self.assertFalse(mutual.valid)
        self.assertEqual(mutual.order, [])
        self.assertEqual(mutual.error_code, "CYCLE_DETECTED")
        self.assertEqual(mutual.cycle_nodes, ["A", "B"])
        self.assertFalse(mutual.executed)

        self_cycle = validate_dependency_plan({"A": ["A"]})
        self.assertFalse(self_cycle.valid)
        self.assertEqual(self_cycle.error_code, "CYCLE_DETECTED")
        self.assertEqual(self_cycle.cycle_nodes, ["A"])

    def test_unknown_dependency_reported_by_task_id(self) -> None:
        plan = {"A": [], "B": ["A", "MISSING_AUDIT_STEP"]}
        result = validate_dependency_plan(plan)
        self.assertFalse(result.valid)
        self.assertEqual(result.order, [])
        self.assertEqual(result.error_code, "UNKNOWN_DEPENDENCY")
        self.assertEqual(
            result.unknown_dependencies,
            [{"task_id": "B", "unknown_dependency_id": "MISSING_AUDIT_STEP"}],
        )
        self.assertTrue(
            any("MISSING_AUDIT_STEP" in err and "'B'" in err for err in result.errors)
        )

    def test_boundary_empty_and_malformed_inputs_rejected(self) -> None:
        for bad in [{}, None, [], {"": []}, {"A": "B"}]:
            with self.subTest(bad=bad):
                res = validate_dependency_plan(bad)
                self.assertFalse(res.valid)
                self.assertEqual(res.order, [])

    def test_three_applied_scenario_questions_and_executable_checks(self) -> None:
        assessments = build_scenario_assessments()
        self.assertEqual(len(assessments), 3)
        categories = [q["category"] for q in assessments]
        self.assertEqual(
            categories,
            ["predict_output", "diagnose_failure", "choose_boundary_policy"],
        )
        for item in assessments:
            with self.subTest(question_id=item["id"]):
                self.assertTrue(item["check_passed"], msg=f"Failed check: {item}")
                self.assertTrue(isinstance(item["rationale"], str) and item["rationale"])

    def test_deliberate_wrong_order_expectation_fails(self) -> None:
        res = validate_dependency_plan({"A": [], "B": ["A"], "C": ["B"]})
        with self.assertRaises(AssertionError):
            # Deliberately inverted order ["C", "B", "A"] must fail strict check
            assert_expected_order(res, ["C", "B", "A"])

    def test_cli_entry_point_runs_cleanly_in_fresh_process(self) -> None:
        proc = subprocess.run(
            [sys.executable, str(LAB_DIR / "example.py")],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, msg=proc.stderr)
        data = json.loads(proc.stdout)
        self.assertEqual(data["core_contract"]["linear_A_B_C"]["order"], ["A", "B", "C"])
        self.assertFalse(data["core_contract"]["cycle_A_B_A"]["valid"])
        self.assertEqual(len(data["scenario_assessments"]), 3)


if __name__ == "__main__":
    unittest.main()
