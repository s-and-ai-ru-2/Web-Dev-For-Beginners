"""Regression tests & applied-question checks for security-scenario rubric (R59-T040)."""

import importlib.util
import json
import pathlib
import subprocess
import sys
import unittest

MODULE_PATH = pathlib.Path(__file__).resolve().with_name("example.py")
SPEC = importlib.util.spec_from_file_location("r59_t040_example", MODULE_PATH)
assert SPEC is not None and SPEC.loader is not None
example = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(example)

evaluate_scenario = example.evaluate_scenario
evaluate_all_scenarios = example.evaluate_all_scenarios
SCENARIOS = example.SCENARIOS


class TestSecurityScenarioRubric(unittest.TestCase):
    """Covers normal, boundary, failure, and three applied-question checks."""

    def test_three_fictional_scenarios_rubric_outcomes(self) -> None:
        results = evaluate_all_scenarios()
        self.assertEqual(len(results), 3)
        self.assertEqual(results[0]["status"], "PASS")
        self.assertEqual(results[1]["status"], "FAIL")
        self.assertEqual(results[2]["status"], "REVIEW_NEEDED")

    def test_q1_predict_output_for_complete_scenario(self) -> None:
        """Q1 (Predict output): Complete scenario with matching bounds control -> PASS."""
        res = evaluate_scenario(SCENARIOS[0])
        self.assertEqual(res["status"], "PASS")
        self.assertTrue(res["human_review_required"])

    def test_q2_diagnose_failure_for_missing_asset_and_unrelated_control(self) -> None:
        """Q2 (Diagnose failure): Empty asset -> FAIL; unrelated control -> REVIEW_NEEDED."""
        missing_asset = evaluate_scenario(SCENARIOS[1])
        self.assertEqual(missing_asset["status"], "FAIL")
        self.assertIn("asset", missing_asset["reason"])

        unrelated_control = evaluate_scenario(SCENARIOS[2])
        self.assertEqual(unrelated_control["status"], "REVIEW_NEEDED")
        self.assertIn("flagged for review", unrelated_control["reason"])

    def test_q3_boundary_policy_whitespace_only_asset_rejected(self) -> None:
        """Q3 (Boundary policy): Whitespace-only asset must be treated as missing (FAIL)."""
        whitespace_scenario = {
            "id": "boundary-whitespace-asset",
            "asset": "   \t\n  ",
            "threat": "Out-of-bounds index access beyond array length",
            "control": "Enforce strict loop bounds check",
            "residual_risk": "Low",
        }
        res = evaluate_scenario(whitespace_scenario)
        self.assertEqual(res["status"], "FAIL")
        self.assertIn("asset", res["reason"])

    def test_failure_missing_multiple_fields(self) -> None:
        res = evaluate_scenario({"id": "incomplete", "asset": "Array"})
        self.assertEqual(res["status"], "FAIL")
        self.assertIn("threat", res["reason"])
        self.assertIn("control", res["reason"])
        self.assertIn("residual_risk", res["reason"])

    def test_cli_execution_in_fresh_process(self) -> None:
        proc = subprocess.run(
            [sys.executable, str(MODULE_PATH)],
            capture_output=True,
            text=True,
            check=True,
        )
        lines = [json.loads(line) for line in proc.stdout.strip().splitlines()]
        self.assertEqual([item["status"] for item in lines], ["PASS", "FAIL", "REVIEW_NEEDED"])


if __name__ == "__main__":
    unittest.main()
