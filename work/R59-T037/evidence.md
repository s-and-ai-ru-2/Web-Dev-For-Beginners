# Evidence — R59-T037 (Issue #12)

- **Target Lesson:** `1-getting-started-lessons/2-github-basics/README.md`
- **Applied Lab:** `1-getting-started-lessons/2-github-basics/applied-labs/r59-t037/`
- **Branch:** `student/2601010237/R59-T037`

## Tool Versions

- **Python:** `Python 3.14.7` (standard library only, `unittest`)

## Inputs, Expected vs. Actual Results

### 1. Worked Example CLI

Command:
```bash
python3 1-getting-started-lessons/2-github-basics/applied-labs/r59-t037/example.py
```

- **Inputs:** `train = [2, None, 4]`, `validation = [100, None]`
- **Expected:** `fitted_mean=3.0`, `imputed_train=[2, 3.0, 4]`, `imputed_validation=[100, 3.0]` (not `[100, 100]`)
- **Actual (exit code `0`):**
```text
train_input=[2, None, 4]
fitted_mean=3.0
imputed_train=[2, 3.0, 4]
validation_input=[100, None]
imputed_validation=[100, 3.0]
```

### 2. Automated Unittest Suite

Command:
```bash
python3 -m unittest discover -s 1-getting-started-lessons/2-github-basics/applied-labs/r59-t037 -p "test_*.py" -v
```

- **Expected:** Non-zero test count, all normal, boundary, and failure tests pass (`OK`), exit code `0` (and non-zero exit on assertion failure).
- **Actual (exit code `0`):** `Ran 8 tests in 0.017s` — `OK`:
  - `test_canonical_worked_example_prevents_validation_leakage` (`[2, None, 4]` -> `3.0`, `[100, None]` -> `[100, 3.0]` != `[100, 100]`)
  - `test_run_worked_example_output`
  - `test_cli_execution_in_fresh_process`
  - `test_boundary_single_observed_and_repeated_transforms`
  - `test_boundary_negative_and_float_values`
  - `test_failure_all_missing_training_input_rejected` (`[None, None]` raises `ValueError`)
  - `test_failure_empty_training_input_rejected` (`[]` raises `ValueError`)
  - `test_failure_transform_before_fit_rejected` (`RuntimeError`)
