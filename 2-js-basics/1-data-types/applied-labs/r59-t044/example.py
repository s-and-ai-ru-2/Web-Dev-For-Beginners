"""R59-T044 — security-scenario rubric: offline service adapter.

A small local example for the "JavaScript Basics: Data Types" lesson
(2-js-basics/1-data-types). It encodes three fictional scenarios as
asset / threat / control / residual-risk, and checks them against a
structural rubric. The checker only verifies structure — a human
reviews whether the explanation itself is any good.

The rubric:
  * every field present and non-empty, residual risk low/medium/high,
    the control related to the named threat, and the claimed residual
    risk agreeing with the risk lookup  -> "pass"
  * a scenario without an asset (or threat, control, residual risk)
    -> "fail"
  * a control that does not address the named threat, or a claimed
    residual risk that disagrees with the lookup  -> "review"

Focus of this task: the external dependency — a risk-rating service
— sits behind a callable interface (RiskLookup), and the checker
only ever talks to that interface. The supplied implementation is
LocalRiskLookup, a deterministic local adapter backed by a small
fixture: same threat text always returns the same rating, with no
network, randomness, or clock involved.

What this mock does NOT establish (stated plainly, because a mock
must not pretend to be the real thing):
  * how the real service behaves on a slow or failing network
  * authentication, authorisation, or rate limiting
  * whether the real ratings are fresh or have drifted since the
    fixture was written
  * how the real service handles threats outside the fixture

This is a local simulation with fictional scenarios. It makes no
claim about real hardware, cloud services, or trained-model
performance, and it needs no network, model, or device.

Run:  python3 -m unittest discover -s 2-js-basics/1-data-types/applied-labs/r59-t044 -p "test_*.py"
"""

import re
from typing import Callable, Dict, Protocol

STOPWORDS = {
    "the", "and", "with", "from", "that", "this", "into", "after",
    "before", "using", "user", "users", "value", "values", "data",
    "when", "then", "than", "each", "also", "only", "such", "will",
    "must", "should", "check", "checks", "ensure", "make", "makes",
}

RESIDUAL_RISKS = {"low", "medium", "high"}

# What the local adapter does NOT establish about a real service.
MOCK_LIMITATIONS = [
    "network behaviour: latency, timeouts and failures are not exercised",
    "authentication, authorisation and rate limiting are not exercised",
    "rating freshness: the fixture cannot show whether live ratings have drifted",
    "threats outside the fixture fall back to a fixed default rating",
]


class RiskLookup(Protocol):
    """Callable interface for a risk-rating service.

    lookup(threat) returns {"rating": "low"|"medium"|"high",
    "source": <where the rating came from>}. Any object with a
    lookup method — the local adapter, a test stub, or a real
    service client — can be passed to check_scenario.
    """

    def lookup(self, threat: str) -> Dict[str, str]: ...


class LocalRiskLookup:
    """Deterministic local adapter for the RiskLookup interface.

    Ratings come from a fixed fixture keyed on words in the threat
    text, so the same input always returns the same output. No
    network, randomness, or clock is involved.
    """

    # (keywords that must all appear, rating). Checked in order, so a
    # threat mentioning "truthy" is rated medium even if it also
    # mentions a string. The keywords match the wording of the
    # scenarios in this file: "string" and "text" for the
    # string/number-confusion threats, "truthy" for the boolean one.
    _FIXTURE = (
        (("truthy",), "medium"),
        (("string",), "low"),
        (("text",), "low"),
    )
    DEFAULT_RATING = "medium"

    def lookup(self, threat: str) -> Dict[str, str]:
        words = set(re.findall(r"[a-z][a-z0-9]*", (threat or "").lower()))
        for keywords, rating in self._FIXTURE:
            if all(keyword in words for keyword in keywords):
                return {"rating": rating, "source": "local-fixture"}
        return {"rating": self.DEFAULT_RATING, "source": "local-default"}

    def limitations(self):
        """What this mock does not establish about a real service."""
        return list(MOCK_LIMITATIONS)


# Three fictional scenarios, each tied to a data type from the lesson.
SCENARIOS = [
    {
        "name": "library-record",
        "lesson_section": "Variables and data types (string, number, boolean)",
        "asset": "Library book record: title (string), copies (number), is_available (boolean)",
        "threat": "Copies stored as a string, so '2' + 1 gives '21' instead of 3",
        "control": "Convert copies with Number() before adding, and store the result as a number",
        "residual_risk": "low",
    },
    {
        "name": "game-score",
        "lesson_section": "Numbers and arithmetic operators",
        "asset": "Player score (number) shown on the leaderboard",
        "threat": "Score kept as text, so '10' + 5 becomes '105' instead of 15",
        "control": "Store the score as a number and add with + only after converting it with Number()",
        "residual_risk": "low",
    },
    {
        "name": "weather-reading",
        "lesson_section": "Booleans and truthy/falsy values",
        "asset": "Temperature reading (number) and is_raining flag (boolean)",
        "threat": "The string 'false' for is_raining is truthy, so rain is reported when it is dry",
        "control": "Parse is_raining as a real boolean with a strict comparison instead of trusting the truthy string 'false'",
        "residual_risk": "medium",
    },
]


def _words(text):
    return set(re.findall(r"[a-z][a-z0-9]*", text.lower())) - STOPWORDS


def _control_addresses_threat(control, threat):
    """A control addresses its threat when they share a meaningful word.

    Structural check only — it cannot judge whether the control
    actually works, which is why an unrelated control is flagged for
    human review instead of silently passing or failing.
    """
    return bool(_words(control) & _words(threat))


def check_scenario(scenario, risk_lookup: RiskLookup = None):
    """Check one scenario against the rubric.

    risk_lookup is any RiskLookup (default: LocalRiskLookup). The
    checker only talks to the interface, never to a real service.
    Returns a dict with the verdict ("pass", "fail" or "review"),
    the step-by-step trace (intermediate state after each step),
    and notes. The verdict is derived from the trace — see
    verify_trace().
    """
    lookup = risk_lookup if risk_lookup is not None else LocalRiskLookup()
    trace = []

    fields = {
        field: bool(str(scenario.get(field) or "").strip())
        for field in ("asset", "threat", "control", "residual_risk")
    }
    trace.append({"step": "parse", "state": dict(fields)})

    missing = [field for field, present in fields.items() if not present]
    trace.append({"step": "completeness", "state": {"missing": missing}})

    risk = str(scenario.get("residual_risk") or "").strip().lower()
    risk_ok = risk in RESIDUAL_RISKS
    trace.append({"step": "residual_risk", "state": {"value": risk, "recognised": risk_ok}})

    related = False
    if fields["threat"] and fields["control"]:
        related = _control_addresses_threat(scenario["control"], scenario["threat"])
    trace.append({"step": "relatedness", "state": {"control_addresses_threat": related}})

    # Step 5 — the external dependency, behind the interface: ask the
    # lookup for this threat and record what it returned.
    looked_up = lookup.lookup(scenario.get("threat") or "") if fields["threat"] else None
    agrees = looked_up is not None and looked_up.get("rating") == risk
    trace.append({
        "step": "risk_lookup",
        "state": {"lookup": looked_up, "claimed": risk, "agrees_with_claim": agrees},
    })

    if missing or not risk_ok:
        verdict = "fail"
    elif not related or not agrees:
        verdict = "review"
    else:
        verdict = "pass"

    notes = []
    if "asset" in missing:
        notes.append("scenario has no asset")
    if missing:
        notes.append("missing fields: " + ", ".join(missing))
    if not risk_ok:
        notes.append("residual risk is not low, medium or high")
    if not missing and risk_ok and not related:
        notes.append("control does not address the named threat; needs human review")
    if not missing and risk_ok and related and not agrees:
        notes.append("claimed residual risk disagrees with the risk lookup; needs human review")

    return {"name": scenario.get("name", "unnamed"), "verdict": verdict, "trace": trace, "notes": notes}


def verify_trace(result):
    """Recompute the verdict from a check result's trace.

    Returns True exactly when the recorded intermediate state agrees
    with the final verdict.
    """
    trace = result["trace"]
    by_step = {entry["step"]: entry["state"] for entry in trace}
    missing = by_step["completeness"]["missing"]
    risk_ok = by_step["residual_risk"]["recognised"]
    related = by_step["relatedness"]["control_addresses_threat"]
    agrees = by_step["risk_lookup"]["agrees_with_claim"]
    if missing or not risk_ok:
        expected = "fail"
    elif not related or not agrees:
        expected = "review"
    else:
        expected = "pass"
    return expected == result["verdict"]


def check_all(scenarios, risk_lookup: RiskLookup = None):
    """Check every scenario; returns a list of check results."""
    return [check_scenario(scenario, risk_lookup) for scenario in scenarios]


# A callable adapter, for callers that prefer a plain function.
def make_lookup() -> Callable[[str], Dict[str, str]]:
    adapter = LocalRiskLookup()
    return adapter.lookup


if __name__ == "__main__":
    for result in check_all(SCENARIOS):
        print(f"{result['name']}: {result['verdict']}")
        for entry in result["trace"]:
            print(f"  {entry['step']}: {entry['state']}")
        for note in result["notes"]:
            print(f"  note: {note}")
        print(f"  trace agrees with verdict: {verify_trace(result)}")
    print("mock limitations:")
    for limitation in LocalRiskLookup().limitations():
        print(f"  - {limitation}")
