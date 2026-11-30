# R59-T043 evidence

Lesson: `2-js-basics/1-data-types/README.md`
Run: `python3 -m unittest discover -s 2-js-basics/1-data-types/applied-labs/r59-t043 -p "test_*.py"` from the repository root.
Setup: Python 3 standard library only — no network, model, or device needed.

What it does: three fictional scenarios tied to this lesson's data
types (a string name, a number age/total, a boolean flag), each
encoded as asset, threat, control and residual risk. The rubric
checker in `applied-labs/r59-t043/example.py` passes a complete
scenario, fails one without an asset, and flags a control unrelated
to its threat for human review. The checker records the intermediate
state after each step and tests the invariant linking that state to
the final verdict; `verify_trace()` recomputes the verdict from the
trace, so a tampered trace is caught.

Result: PASS — 13/13 tests pass. See results.json and
unittest-output.txt. This is a local simulation with fictional
scenarios; it makes no claim about real hardware, cloud services, or
trained-model performance.
