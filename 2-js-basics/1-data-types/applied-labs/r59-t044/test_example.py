"""Tests for the R59-T044 security-scenario rubric checker.

Run: python3 -m unittest discover -s 2-js-basics/1-data-types/applied-labs/r59-t044 -p "test_*.py"
"""

import copy
import unittest

from example import (
    SCENARIOS,
    LocalRiskLookup,
    check_all,
    check_scenario,
    verify_trace,
)


def complete_scenario():
    return {
        "name": "complete",
        "asset": "Library book record: title (string), copies (number)",
        "threat": "Copies stored as a string, so '2' + 1 gives '21' instead of 3",
        "control": "Convert copies with Number() before adding, and store the result as a number",
        "residual_risk": "low",
    }


class StubLookup:
    """A stand-in for the risk service, proving the checker only uses
    the RiskLookup interface — swap the adapter, the checker still works."""

    def __init__(self, rating):
        self.rating = rating
        self.calls = []

    def lookup(self, threat):
        self.calls.append(threat)
        return {"rating": self.rating, "source": "stub"}


class TestRubric(unittest.TestCase):
    def test_built_in_scenarios_all_pass(self):
        results = check_all(SCENARIOS)
        self.assertEqual(len(results), 3)
        for result in results:
            self.assertEqual(result["verdict"], "pass", result["name"])

    def test_complete_scenario_passes(self):
        self.assertEqual(check_scenario(complete_scenario())["verdict"], "pass")

    def test_adapter_is_deterministic(self):
        adapter = LocalRiskLookup()
        threat = "Copies stored as a string, so '2' + 1 gives '21' instead of 3"
        first = adapter.lookup(threat)
        second = adapter.lookup(threat)
        self.assertEqual(first, second)
        self.assertEqual(first["rating"], "low")
        self.assertEqual(first["source"], "local-fixture")

    def test_adapter_default_for_unknown_threat(self):
        result = LocalRiskLookup().lookup("a threat about nothing in the fixture")
        self.assertEqual(result, {"rating": "medium", "source": "local-default"})

    def test_checker_uses_the_interface_not_the_adapter(self):
        stub = StubLookup("low")
        result = check_scenario(complete_scenario(), risk_lookup=stub)
        self.assertEqual(result["verdict"], "pass")
        self.assertEqual(stub.calls, [complete_scenario()["threat"]])

    def test_stub_with_different_rating_changes_the_verdict(self):
        # The scenario claims "low"; a lookup that says "high" must
        # flag it for review, not pass it.
        stub = StubLookup("high")
        result = check_scenario(complete_scenario(), risk_lookup=stub)
        self.assertEqual(result["verdict"], "review")

    def test_claimed_risk_disagreeing_with_lookup_is_review(self):
        scenario = complete_scenario()
        scenario["residual_risk"] = "high"
        result = check_scenario(scenario)
        self.assertEqual(result["verdict"], "review")

    def test_scenario_without_asset_fails(self):
        scenario = complete_scenario()
        del scenario["asset"]
        result = check_scenario(scenario)
        self.assertEqual(result["verdict"], "fail")
        self.assertIn("scenario has no asset", result["notes"])

    def test_empty_threat_fails(self):
        scenario = complete_scenario()
        scenario["threat"] = ""
        self.assertEqual(check_scenario(scenario)["verdict"], "fail")

    def test_unrelated_control_flagged_for_review(self):
        scenario = complete_scenario()
        scenario["control"] = "Lock the account after five failed attempts"
        self.assertEqual(check_scenario(scenario)["verdict"], "review")

    def test_trace_records_intermediate_state_after_each_step(self):
        result = check_scenario(complete_scenario())
        steps = [entry["step"] for entry in result["trace"]]
        self.assertEqual(
            steps, ["parse", "completeness", "residual_risk", "relatedness", "risk_lookup"]
        )
        lookup_state = result["trace"][4]["state"]
        self.assertEqual(lookup_state["lookup"]["rating"], "low")
        self.assertTrue(lookup_state["agrees_with_claim"])

    def test_invariant_holds_for_every_verdict(self):
        cases = [complete_scenario()]
        no_asset = complete_scenario()
        del no_asset["asset"]
        cases.append(no_asset)
        unrelated = complete_scenario()
        unrelated["control"] = "Lock the account after five failed attempts"
        cases.append(unrelated)
        disagree = complete_scenario()
        disagree["residual_risk"] = "high"
        cases.append(disagree)
        for scenario in cases:
            self.assertTrue(verify_trace(check_scenario(scenario)))

    def test_tampered_trace_is_detected(self):
        result = check_scenario(complete_scenario())
        tampered = copy.deepcopy(result)
        tampered["trace"][4]["state"]["agrees_with_claim"] = False
        self.assertFalse(verify_trace(tampered))

    def test_mock_limitations_are_stated(self):
        limitations = LocalRiskLookup().limitations()
        self.assertGreaterEqual(len(limitations), 3)
        joined = " ".join(limitations).lower()
        self.assertIn("network", joined)
        self.assertIn("fresh", joined)
        self.assertIn("authentication", joined)

    def test_deliberate_wrong_result_fails(self):
        # A scenario that must fail: if the checker ever passed it,
        # this test fails, which is exactly the point.
        scenario = complete_scenario()
        del scenario["asset"]
        scenario["control"] = "Lock the account after five failed attempts"
        self.assertNotEqual(check_scenario(scenario)["verdict"], "pass")


if __name__ == "__main__":
    unittest.main()
