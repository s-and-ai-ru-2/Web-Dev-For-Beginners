"""R59-T043 — security-scenario rubric: invariant and state trace.

A small local example for the "JavaScript Basics: Data Types" lesson
(2-js-basics/1-data-types). It encodes three fictional scenarios as
asset / threat / control / residual-risk, and checks them against a
structural rubric. The checker only verifies structure — a human
reviews whether the explanation itself is any good.

The rubric:
  * every field present and non-empty, residual risk low/medium/high,
    and the control related to the named threat  -> "pass"
  * a scenario without an asset (or threat, control, residual risk)
    -> "fail"
  * a control that does not address the named threat -> "review"

Focus of this task: the checker records the intermediate state after
each step, and the final verdict must satisfy an invariant linking
that state to the output — "pass" exactly when every recorded step
is ok, "fail" exactly when a step failed, "review" exactly when no
step failed but a step was flagged. verify_trace() recomputes the
verdict from the trace, so a trace that disagrees with its verdict
is caught.

This is a local simulation with fictional scenarios. It makes no
claim about real hardware, cloud services, or trained-model
performance, and it needs no network, model, or device.

Run:  python3 -m unittest discover -s 2-js-basics/1-data-types/applied-labs/r59-t043 -p "test_*.py"
"""

import re

# Words too generic to count as evidence that a control addresses a threat.
STOPWORDS = {
    "the", "and", "with", "from", "that", "this", "into", "after",
    "before", "using", "user", "users", "value", "values", "data",
    "when", "then", "than", "each", "also", "only", "such", "will",
    "must", "should", "check", "checks", "ensure", "make", "makes",
}

RESIDUAL_RISKS = {"low", "medium", "high"}

# Three fictional scenarios, each tied to a data type from the lesson:
# a string (name), a number (age / total), a boolean (is a student /
# is logged in). The threat in each case is a classic data-type
# mistake from the lesson; the control is the matching practice.
SCENARIOS = [
    {
        "name": "student-profile",
        "lesson_section": "Variables and data types (string, number, boolean)",
        "asset": "Student profile object: name (string), age (number), is_student (boolean)",
        "threat": "String-number confusion: '1' + 1 becomes '11' instead of 2, so the stored age is wrong",
        "control": "Convert the age with Number() and validate it is a finite number before storing it",
        "residual_risk": "low",
    },
    {
        "name": "cart-total",
        "lesson_section": "Numbers and arithmetic operators",
        "asset": "Shopping cart total (number) used at checkout",
        "threat": "A price stored as a string concatenates instead of adding, so the total is wrong",
        "control": "Parse each price with float() and reject any non-numeric price before adding it to the total",
        "residual_risk": "low",
    },
    {
        "name": "login-flag",
        "lesson_section": "Booleans and truthy/falsy values",
        "asset": "is_logged_in flag (boolean) guarding the account page",
        "threat": "The string 'false' is truthy, so a logged-out user looks logged in",
        "control": "Compare the flag strictly against the boolean true instead of relying on the truthy string 'false'",
        "residual_risk": "medium",
    },
]


def _words(text):
    return set(re.findall(r"[a-z][a-z0-9]*", text.lower())) - STOPWORDS


def _control_addresses_threat(control, threat):
    """A control addresses its threat when they share a meaningful word.

    This is a structural check only — it cannot judge whether the
    control actually works, which is why an unrelated control is
    flagged for human review instead of silently passing or failing.
    """
    return bool(_words(control) & _words(threat))


def check_scenario(scenario):
    """Check one scenario against the rubric.

    Returns a dict with the verdict ("pass", "fail" or "review"), the
    step-by-step trace (intermediate state after each step), and notes.
    The verdict is derived from the trace, so the two always agree —
    see verify_trace().
    """
    trace = []

    # Step 1 — parse: which fields are present and non-empty?
    fields = {
        field: bool(str(scenario.get(field) or "").strip())
        for field in ("asset", "threat", "control", "residual_risk")
    }
    trace.append({"step": "parse", "state": dict(fields)})

    # Step 2 — completeness: a scenario without an asset (or any other
    # required field) fails the rubric.
    missing = [field for field, present in fields.items() if not present]
    trace.append({"step": "completeness", "state": {"missing": missing}})

    # Step 3 — residual risk must be a recognised level.
    risk = str(scenario.get("residual_risk") or "").strip().lower()
    risk_ok = risk in RESIDUAL_RISKS
    trace.append({"step": "residual_risk", "state": {"value": risk, "recognised": risk_ok}})

    # Step 4 — relatedness: does the control address the named threat?
    related = False
    if fields["threat"] and fields["control"]:
        related = _control_addresses_threat(scenario["control"], scenario["threat"])
    trace.append({"step": "relatedness", "state": {"control_addresses_threat": related}})

    # Verdict, derived from the trace (the invariant):
    # fail if any step failed, review if a step was flagged, else pass.
    if missing or not risk_ok:
        verdict = "fail"
    elif not related:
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

    return {"name": scenario.get("name", "unnamed"), "verdict": verdict, "trace": trace, "notes": notes}


def verify_trace(result):
    """Recompute the verdict from a check result's trace.

    Returns True exactly when the recorded intermediate state agrees
    with the final verdict. A trace edited after the fact — for
    example a failed step flipped to ok — is caught here.
    """
    trace = result["trace"]
    by_step = {entry["step"]: entry["state"] for entry in trace}
    missing = by_step["completeness"]["missing"]
    risk_ok = by_step["residual_risk"]["recognised"]
    related = by_step["relatedness"]["control_addresses_threat"]
    if missing or not risk_ok:
        expected = "fail"
    elif not related:
        expected = "review"
    else:
        expected = "pass"
    return expected == result["verdict"]


def check_all(scenarios):
    """Check every scenario; returns a list of check results."""
    return [check_scenario(scenario) for scenario in scenarios]


if __name__ == "__main__":
    for result in check_all(SCENARIOS):
        print(f"{result['name']}: {result['verdict']}")
        for entry in result["trace"]:
            print(f"  {entry['step']}: {entry['state']}")
        for note in result["notes"]:
            print(f"  note: {note}")
        print(f"  trace agrees with verdict: {verify_trace(result)}")
