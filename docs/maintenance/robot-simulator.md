# Robot-simulator mutation check

The SQLite contract represents a robot as a direction and an `(x, y)` position.
`R` and `L` rotate without changing position; `A` advances one coordinate in
the current direction. The reference implementation is maintained in
`exercism/sqlite/exercises/practice/robot-simulator/.meta/example.sql`.

The enabled suite contains 18 cases: two creation cases, four clockwise turns,
four counter-clockwise turns, four one-step advances, and four instruction
sequences. The group names and UUIDs are maintained in `.meta/tests.toml`;
the canonical inputs and expected values are in
`exercism/problem-specifications/exercises/robot-simulator/canonical-data.json`.

## Mutation evidence

I made a temporary mutation to the rotation update: subtract the requested
turn angle where the reference adds it. This reverses clockwise and
counter-clockwise rotation while leaving the reference file untouched. The
existing `changes north to east` case under the `Rotating clockwise` group
rejects this mutation: starting north and applying `R` must end east, not
west. It is the smallest existing assertion needed to distinguish this
mutation; no new assertion is necessary. A reproducible copy of the mutation
and test output are recorded in `work/R08-T053/evidence.txt`.

## Debugging hint

When a movement sequence fails, check one instruction at a time: turns should
change direction but not coordinates, while an advance changes exactly one
coordinate according to the current direction.

The local reference check is `python3 work/R08-T053/check.py`. It runs the
configured test SQL against a temporary copy with the example substituted for
the student solution; it does not change the learner stub.
