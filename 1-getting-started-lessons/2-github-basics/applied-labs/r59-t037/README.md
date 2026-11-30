# Applied Lab R59-T037: Training-Only Imputation (Fit/Transform Separation)

## How This Illustrates the Lesson

In [Introduction to GitHub](../../README.md), you learn how to keep work reproducible, isolated, and verifiable using versioned files and checks. In data workflows, **fit/transform separation** applies that same discipline to preprocessing: parameters learned from training data are frozen before evaluating validation data so validation observations never leak into training statistics.

## Worked Input-to-Output Explanation

1. **Training input:** `[2, None, 4]`
   - Non-missing observations are `[2, 4]`.
   - `fit([2, None, 4])` computes the training mean `(2 + 4) / 2 = 3.0` and stores `mean_ = 3.0`.
   - `transform([2, None, 4])` replaces `None` with `3.0` -> `[2, 3.0, 4]`.
2. **Validation input:** `[100, None]`
   - `transform([100, None])` reuses the stored `mean_ = 3.0` **without refitting** on `100`.
   - Output is `[100, 3.0]`, **not** `[100, 100]` (which would be data leakage from refitting on validation).
3. **Failure paths:**
   - All-missing (`[None, None]`) or empty (`[]`) training input raises `ValueError`.
   - Calling `transform(...)` before `fit(...)` raises `RuntimeError`.

## Exact Invocation & Expected Output

Run the worked example (uses a local synthetic fixture; no external services, models, or hardware):

```bash
python3 1-getting-started-lessons/2-github-basics/applied-labs/r59-t037/example.py
```

Expected output:

```text
train_input=[2, None, 4]
fitted_mean=3.0
imputed_train=[2, 3.0, 4]
validation_input=[100, None]
imputed_validation=[100, 3.0]
```

Run the regression test suite:

```bash
python3 -m unittest discover -s 1-getting-started-lessons/2-github-basics/applied-labs/r59-t037 -p "test_*.py"
```

## Scope & Limitations

- Uses only Python 3 standard library and small local synthetic fixtures (`[2, None, 4]` and `[100, None]`).
- Handles a single 1D numeric sequence with `None` as the missing-value sentinel and mean imputation only.
- Does not model multi-column tables, categorical encoding, distributed datasets, cloud services, or trained-model accuracy.
