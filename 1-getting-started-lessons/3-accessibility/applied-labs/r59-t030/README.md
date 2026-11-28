# Applied Lab R59-T030: Dependency-Plan Validation & Scenario Assessment

**Lesson:** [Creating Accessible Webpages](../../README.md)  
**Student:** Rounak Chhablani (`2601010293`)  
**Task ID:** `R59-T030`

## How This Example Connects to the Lesson (and Where Its Simplifications Stop)

In *Creating Accessible Webpages*, accessibility auditing follows a structured workflow: foundational semantic HTML comes first, enabling landmark and heading-outline checks, keyboard tab-order verification, and screen-reader sign-off. Running downstream checks when prerequisites are missing—or when two checks depend on each other in a cycle—produces misleading audit outcomes.

`example.py` models that workflow as a **pre-execution Directed Acyclic Graph (DAG) validator** using deterministic lexicographical Kahn's topological sort.

**Scope & Simulation Boundaries:**
- This lab is a **pure in-memory Python 3 standard-library simulation** operating on small local task dictionaries.
- It **does not** parse HTML, drive a browser or screen reader (NVDA/VoiceOver), call cloud services, or evaluate trained ML models.

## Contract

`validate_dependency_plan(plan, boundary_policy="fail_closed")` enforces:
1. **Linear dependency ordering:** `{"A": [], "B": ["A"], "C": ["B"]}` produces `valid=True`, `order=["A", "B", "C"]`.
2. **Cycle rejection:** `{"A": ["B"], "B": ["A"]}` fails before execution with `error_code="CYCLE_DETECTED"` and `cycle_nodes=["A", "B"]`.
3. **Unknown dependency reporting by task ID:** `{"A": [], "B": ["MISSING_TASK_X"]}` fails before execution with `error_code="UNKNOWN_DEPENDENCY"` and explicitly reports `task_id="B"` and `unknown_dependency_id="MISSING_TASK_X"`.

## Three Applied Scenario Questions

`build_scenario_assessments()` evaluates three applied questions with executable checks:

1. **Predict an Output (`Q1_PREDICT_OUTPUT`):**
   - *Fixture:* `{"SEMANTIC_HTML": [], "LANDMARK_AUDIT": ["SEMANTIC_HTML"], "HEADING_OUTLINE": ["SEMANTIC_HTML"], "VOICEOVER_PASS": ["HEADING_OUTLINE", "LANDMARK_AUDIT"]}`
   - *Answer:* `["SEMANTIC_HTML", "HEADING_OUTLINE", "LANDMARK_AUDIT", "VOICEOVER_PASS"]`
   - *Rationale:* `SEMANTIC_HTML` has in-degree `0`; removing it unlocks `HEADING_OUTLINE` and `LANDMARK_AUDIT` simultaneously, resolved deterministically in alphabetical order before `VOICEOVER_PASS`.
2. **Diagnose a Failure (`Q2_DIAGNOSE_FAILURE`):**
   - *Fixture:* `{"SEMANTIC_HTML": [], "SKIP_LINK_FOCUS": ["SEMANTIC_HTML", "KEYBOARD_TRAP_GUARD"], "CONTRAST_CHECK": ["SEMANTIC_HTML"]}`
   - *Answer:* `UNKNOWN_DEPENDENCY` on task `SKIP_LINK_FOCUS` referencing missing ID `KEYBOARD_TRAP_GUARD`.
   - *Rationale:* `KEYBOARD_TRAP_GUARD` is absent from the plan keys, so pre-execution validation halts before topological sorting.
3. **Choose a Boundary Policy (`Q3_CHOOSE_BOUNDARY_POLICY`):**
   - *Fixture:* `{"SCREEN_READER_SIGN_OFF": ["ARIA_LIVE_REGIONS"]}`
   - *Answer:* `fail_closed` (over `drop_unknown_unsafe`).
   - *Rationale:* `fail_closed` blocks execution (`order=[]`) when `ARIA_LIVE_REGIONS` is missing, whereas `drop_unknown_unsafe` strips the missing prerequisite and schedules `SCREEN_READER_SIGN_OFF` prematurely, risking a false-positive accessibility sign-off.

## Prerequisites & Exact Invocation

**Prerequisites:** Python 3 standard library only (local checkout).

Run the automated test suite from the repository root:

```bash
python3 -m unittest discover -s 1-getting-started-lessons/3-accessibility/applied-labs/r59-t030 -p "test_*.py"
```

Run the standalone CLI example and scenario checks:

```bash
python3 1-getting-started-lessons/3-accessibility/applied-labs/r59-t030/example.py
```
