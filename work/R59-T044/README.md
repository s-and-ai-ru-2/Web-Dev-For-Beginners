# R59-T044 evidence

Lesson: `2-js-basics/1-data-types/README.md`
Run: `python3 -m unittest discover -s 2-js-basics/1-data-types/applied-labs/r59-t044 -p "test_*.py"` from the repository root.
Setup: Python 3 standard library only — no network, model, or device needed.

What it does: the same rubric as R59-T043, but the residual-risk
rating comes through a callable interface (`RiskLookup`). The
supplied implementation is `LocalRiskLookup`, a deterministic local
adapter backed by a small fixture: same threat text always returns
the same rating. A claimed residual risk that disagrees with the
lookup is flagged for review. The tests prove the checker only uses
the interface (a stub adapter with a different rating changes the
verdict) and that the mock's limits are stated: it does not
establish real-service network behaviour, authentication, rating
freshness, or behaviour for threats outside the fixture.

Result: PASS — 15/15 tests pass. See results.json and
unittest-output.txt. This is a local simulation with fictional
scenarios; it makes no claim about real hardware, cloud services, or
trained-model performance.
