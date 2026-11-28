"""
Unit Tests for Security Scenario Rubric Checker (R59-T025)
Command: python3 -m unittest discover -s 2-js-basics/3-making-decisions/applied-labs/r59-t025 -p "test_*.py"
"""

import unittest

try:
    from .example import RubricChecker, SecurityScenario, get_standard_scenarios, run_scenarios
except ImportError:
    from example import RubricChecker, SecurityScenario, get_standard_scenarios, run_scenarios



class TestSecurityScenarioRubric(unittest.TestCase):
    def setUp(self):
        self.scenarios = get_standard_scenarios()

    def test_complete_scenario_passes(self):
        """Scenario 1: Complete fields and relevant decision control passes rubric."""
        scenario = self.scenarios[0]
        res = RubricChecker.evaluate_scenario(scenario)
        self.assertEqual(res["status"], "PASS")
        self.assertEqual(res["code"], "COMPLETE_AND_RELEVANT")
        self.assertIn("satisfies structural rubric", res["message"])

    def test_missing_asset_fails(self):
        """Scenario 2: Missing asset fails rubric with non-zero error status."""
        scenario = self.scenarios[1]
        res = RubricChecker.evaluate_scenario(scenario)
        self.assertEqual(res["status"], "FAIL")
        self.assertEqual(res["code"], "MISSING_ASSET")
        self.assertIn("'asset' field is missing or empty", res["message"])

    def test_none_asset_fails(self):
        """Scenario with None asset also fails with MISSING_ASSET."""
        scenario = SecurityScenario(
            scenario_id="TEST-NONE-ASSET",
            asset=None,
            threat="Unauthorized direct access",
            control="Check session with if (auth) allow();",
            residual_risk="Low"
        )
        res = RubricChecker.evaluate_scenario(scenario)
        self.assertEqual(res["status"], "FAIL")
        self.assertEqual(res["code"], "MISSING_ASSET")

    def test_unrelated_control_flagged_for_review(self):
        """Scenario 3: Control unrelated to named threat is flagged as REVIEW."""
        scenario = self.scenarios[2]
        res = RubricChecker.evaluate_scenario(scenario)
        self.assertEqual(res["status"], "REVIEW")
        self.assertEqual(res["code"], "UNRELATED_CONTROL")
        self.assertIn("flagged this scenario for human pedagogical review", res["message"])

    def test_run_scenarios_summary_counts(self):
        """Standard run_scenarios produces exactly one PASS, one FAIL, and one REVIEW."""
        results = run_scenarios(self.scenarios)
        self.assertEqual(len(results), 3)
        statuses = [r["status"] for r in results]
        self.assertEqual(statuses.count("PASS"), 1)
        self.assertEqual(statuses.count("FAIL"), 1)
        self.assertEqual(statuses.count("REVIEW"), 1)

    def test_deliberate_wrong_result_assertion(self):
        """Demonstrate that an invalid evaluation produces an assertion failure as required by rubric."""
        scenario = self.scenarios[1]
        res = RubricChecker.evaluate_scenario(scenario)
        # Verify that asserting PASS on an incomplete scenario fails
        with self.assertRaises(AssertionError):
            self.assertEqual(res["status"], "PASS", "Incomplete scenario should not pass rubric")


if __name__ == "__main__":
    unittest.main()
