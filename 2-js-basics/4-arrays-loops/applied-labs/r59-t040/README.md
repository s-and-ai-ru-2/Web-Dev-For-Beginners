# Applied Lab R59-T040: Security-Scenario Rubric (Arrays & Loops)

## How This Illustrates the Lesson

In [JavaScript Basics: Arrays and Loops](../../README.md), you iterate over arrays with `for` and `while` loops to process lists of data. Real-world array-processing code also carries security and reliability risks (out-of-bounds indexing, untrusted item injection, or unbounded `while` loops). This local example models three fictional scenarios (`asset`, `threat`, `control`, `residual_risk`) and checks their structural completeness and threat-to-control alignment.

> **Limits of Automated Grading:** Human review judges the quality and accuracy of the explanation; this checker only verifies the stated structural rubric (non-empty required fields and keyword alignment between `threat` and `control`).

## Three Fictional Scenarios

1. **`scenario-1-complete` (`PASS`):** Student grades array `for`-loop; threat = out-of-bounds index access; control = strict `i < grades.length` bounds check; residual risk = Low.
2. **`scenario-2-missing-asset` (`FAIL`):** Missing/empty `asset` field (`""`); fails structural completeness even though threat/control are present.
3. **`scenario-3-unrelated-control` (`REVIEW_NEEDED`):** Shopping cart `while`-loop exhaustion (DoS) paired with an unrelated CSS dark-mode control; flagged for human review.

## Three Applied Questions (with Rationales & Executable Checks)

1. **Predict an output:** What status does `scenario-1-complete` produce?
   - **Answer:** `PASS` (with `human_review_required: true`).
   - **Rationale:** All four required fields are non-empty strings and the `bounds`/`length` control aligns with the `bounds`/`index` threat.
   - **Executable check:** `test_q1_predict_output_for_complete_scenario` in `test_example.py`.

2. **Diagnose a failure:** Why does `scenario-2-missing-asset` return `FAIL` while `scenario-3-unrelated-control` returns `REVIEW_NEEDED`?
   - **Answer:** `scenario-2-missing-asset` has an empty `asset` field, failing required-field validation before alignment is checked; `scenario-3-unrelated-control` has all four fields, but its CSS control shares no threat-mitigation family with unbounded-loop DoS.
   - **Executable check:** `test_q2_diagnose_failure_for_missing_asset_and_unrelated_control` in `test_example.py`.

3. **Choose a boundary policy:** How should the rubric treat whitespace-only fields like `asset = "   \t\n  "`?
   - **Answer:** Reject them as `FAIL` via `.strip()` validation rather than accepting non-empty string length.
   - **Rationale:** Whitespace carries no asset identity and would otherwise bypass completeness checks.
   - **Executable check:** `test_q3_boundary_policy_whitespace_only_asset_rejected` in `test_example.py`.

## Exact Invocation & Expected Output

Run the local rubric fixture (simulated local rubric check; Python 3 standard library only):

```bash
python3 2-js-basics/4-arrays-loops/applied-labs/r59-t040/example.py
```

Expected output:

```text
{"id": "scenario-1-complete", "status": "PASS", "reason": "All required fields present and control aligns with named threat.", "human_review_required": true}
{"id": "scenario-2-missing-asset", "status": "FAIL", "reason": "Missing or empty required field(s): asset.", "human_review_required": true}
{"id": "scenario-3-unrelated-control", "status": "REVIEW_NEEDED", "reason": "Control does not align with the named threat and is flagged for review.", "human_review_required": true}
```

Run the regression test suite:

```bash
python3 -m unittest discover -s 2-js-basics/4-arrays-loops/applied-labs/r59-t040 -p "test_*.py"
```

## Scope & Limitations

- Local synthetic scenario fixture using Python 3 standard library only.
- Uses a small keyword-family table for structural threat-control alignment; it does not perform semantic NLP grading or replace human review.
