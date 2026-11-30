"""Tests for the R59-T043 security-scenario rubric checker.

Run: python3 -m unittest discover -s 2-js-basics/1-data-types/applied-labs/r59-t043 -p "test_*.py"
"""

import copy
import unittest

from example import SCENARIOS, check_all, check_scenario, verify_trace


def complete_scenario():
    return {
        "name": "complete",
        "asset": "Student profile object: name (string), age (number)",
        "threat": "String-number confusion: '1' + 1 becomes '11' instead of 2",
        "control": "Convert the age with Number() and validate it is a finite number",
        "residual_risk": "low",
    }


class TestRubric(unittest.TestCase):
    def test_built_in_scenarios_all_pass(self):
        results = check_all(SCENARIOS)
        self.assertEqual(len(results), 3)
        for result in results:
            self.assertEqual(result["verdict"], "pass", result["name"])

    def test_complete_scenario_passes(self):
        self.assertEqual(check_scenario(complete_scenario())["verdict"], "pass")

    def test_scenario_without_asset_fails(self):
        scenario = complete_scenario()
        del scenario["asset"]
        result = check_scenario(scenario)
        self.assertEqual(result["verdict"], "fail")
        self.assertIn("scenario has no asset", result["notes"])

    def test_empty_asset_fails(self):
        scenario = complete_scenario()
        scenario["asset"] = "   "
        self.assertEqual(check_scenario(scenario)["verdict"], "fail")

    def test_scenario_without_threat_fails(self):
        scenario = complete_scenario()
        del scenario["threat"]
        self.assertEqual(check_scenario(scenario)["verdict"], "fail")

    def test_scenario_without_residual_risk_fails(self):
        scenario = complete_scenario()
        del scenario["residual_risk"]
        self.assertEqual(check_scenario(scenario)["verdict"], "fail")

    def test_unrecognised_residual_risk_fails(self):
        scenario = complete_scenario()
        scenario["residual_risk"] = "extreme"
        self.assertEqual(check_scenario(scenario)["verdict"], "fail")

    def test_unrelated_control_flagged_for_review(self):
        scenario = complete_scenario()
        scenario["control"] = "Lock the account after five failed attempts"
        result = check_scenario(scenario)
        self.assertEqual(result["verdict"], "review")
        self.assertTrue(any("review" in note for note in result["notes"]))

    def test_empty_control_fails_not_review(self):
        scenario = complete_scenario()
        scenario["control"] = ""
        self.assertEqual(check_scenario(scenario)["verdict"], "fail")

    def test_trace_records_intermediate_state_after_each_step(self):
        result = check_scenario(complete_scenario())
        steps = [entry["step"] for entry in result["trace"]]
        self.assertEqual(steps, ["parse", "completeness", "residual_risk", "relatedness"])
        for entry in result["trace"]:
            self.assertIn("state", entry)
        self.assertTrue(result["trace"][0]["state"]["asset"])

    def test_invariant_holds_for_every_verdict(self):
        cases = [complete_scenario()]
        no_asset = complete_scenario()
        del no_asset["asset"]
        cases.append(no_asset)
        unrelated = complete_scenario()
        unrelated["control"] = "Lock the account after five failed attempts"
        cases.append(unrelated)
        for scenario in cases:
            result = check_scenario(scenario)
            self.assertTrue(verify_trace(result), scenario["name"])

    def test_tampered_trace_is_detected(self):
        result = check_scenario(complete_scenario())
        tampered = copy.deepcopy(result)
        tampered["verdict"] = "fail"
        self.assertFalse(verify_trace(tampered))
        tampered2 = copy.deepcopy(result)
        tampered2["trace"][3]["state"]["control_addresses_threat"] = False
        self.assertFalse(verify_trace(tampered2))

    def test_deliberate_wrong_result_fails(self):
        # A scenario that must fail: if the checker ever passed it,
        # this test fails, which is exactly the point — a wrong
        # result from the checker must not slip through.
        scenario = complete_scenario()
        del scenario["asset"]
        scenario["control"] = "Lock the account after five failed attempts"
        self.assertNotEqual(check_scenario(scenario)["verdict"], "pass")


if __name__ == "__main__":
    unittest.main()
