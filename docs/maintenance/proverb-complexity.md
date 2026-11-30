# Proverb reference complexity

The proverb input is a JSON array of strings. The interface and SQLite
instructions do not impose a fixed maximum number of items; the canonical
examples happen to contain between zero and seven. Therefore input size is
`n`, the number of proverb items, and the exercise domain is variable-sized.

The reference at
`exercism/sqlite/exercises/practice/proverb/.meta/example.sql` uses a recursive
CTE to generate a line for each adjacent pair, then adds the final line. That
is `n - 1` recursive transitions plus one final output line when `n > 0`.
Because each transition extracts values from the JSON array, the timing
measurements below are observations of this SQLite implementation, not a
portable asymptotic guarantee.

## Measurements

The included benchmark creates one in-memory row with `n` JSON strings, times
only execution of the reference SQL, and verifies that the output has `n`
lines. It runs seven repetitions for each size and reports the median. Python
was 3.14.6 with SQLite runtime 3.54.1. Timings are milliseconds and are
environment-specific.

| Items (`n`) | Median ms | Minimum ms | Maximum ms |
|---:|---:|---:|---:|
| 1 | 0.019250 | 0.014083 | 0.043084 |
| 2 | 0.014375 | 0.014041 | 0.016750 |
| 4 | 0.015084 | 0.014875 | 0.016666 |
| 8 | 0.016500 | 0.016125 | 0.017583 |
| 16 | 0.020042 | 0.019583 | 0.021834 |
| 32 | 0.027542 | 0.027084 | 0.030542 |
| 64 | 0.044334 | 0.043334 | 0.047791 |
| 128 | 0.095125 | 0.094167 | 0.102167 |
| 256 | 0.242041 | 0.240625 | 0.249417 |

The small-input timings are dominated by fixed SQL execution overhead. Larger
inputs show increasing cost, consistent with the repeated JSON extraction
inside the recursive query. No complexity conclusion should be drawn from the
smallest sizes alone.

Run `python3 work/R08-T055/check.py` for the six configured correctness cases
and `python3 work/R08-T055/benchmark.py` to repeat the measurement. Full
environment and output evidence is in `work/R08-T055/evidence.txt`.
