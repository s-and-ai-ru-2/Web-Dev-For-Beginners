# Evidence — R59-T040 (Issue #15)

- **Target Lesson:** `2-js-basics/4-arrays-loops/README.md`
- **Applied Lab:** `2-js-basics/4-arrays-loops/applied-labs/r59-t040/`
- **Branch:** `student/2601010237/R59-T040`

## Tool Versions

- **Python:** `Python 3.14.7` (standard library only, `unittest`)

## Inputs, Expected vs. Actual Results

### 1. Security-Scenario Rubric CLI

Command:
```bash
python3 2-js-basics/4-arrays-loops/applied-labs/r59-t040/example.py
```

- **Inputs:** Three fictional scenarios (`scenario-1-complete`, `scenario-2-missing-asset`, `scenario-3-unrelated-control`) encoded with `asset`, `threat`, `control`, and `residual_risk`.
- **Expected:** `scenario-1-complete` -> `PASS`; `scenario-2-missing-asset` -> `FAIL`; `scenario-3-unrelated-control` -> `REVIEW_NEEDED` (all with `human_review_required: true`).
- **Actual (exit code `0`):**
```text
{"id": "scenario-1-complete", "status": "PASS", "reason": "All required fields present and control aligns with named threat.", "human_review_required": true}
{"id": "scenario-2-missing-asset", "status": "FAIL", "reason": "Missing or empty required field(s): asset.", "human_review_required": true}
{"id": "scenario-3-unrelated-control", "status": "REVIEW_NEEDED", "reason": "Control does not align with the named threat and is flagged for review.", "human_review_required": true}
```

### 2. Automated Unittest Suite

Command:
```bash
python3 -m unittest discover -s 2-js-basics/4-arrays-loops/applied-labs/r59-t040 -p "test_*.py" -v
```

- **Expected:** Non-zero test count covering the three scenarios, all three applied questions (predict output, diagnose failure, boundary policy), missing-field failure, and fresh-process CLI execution (`OK`, exit code `0`, non-zero on failure).
- **Actual (exit code `0`):** `Ran 6 tests in 0.018s` — `OK`.
