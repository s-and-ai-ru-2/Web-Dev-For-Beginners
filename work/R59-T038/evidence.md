# Evidence — R59-T038 (Issue #13)

- **Target Lesson:** `1-getting-started-lessons/1-intro-to-programming-languages/README.md`
- **Applied Lab:** `1-getting-started-lessons/1-intro-to-programming-languages/applied-labs/r59-t038/`
- **Branch:** `student/2601010237/R59-T038`

## Tool Versions

- **Python:** `Python 3.14.7` (standard library only, `unittest`)

## Inputs, Expected vs. Actual Results

### 1. Failure & Recovery CLI

Command:
```bash
python3 1-getting-started-lessons/1-intro-to-programming-languages/applied-labs/r59-t038/example.py
```

- **Inputs:**
  1. `{"tool": "add", "arguments": {"a": 2, "b": 3}}`
  2. `{"tool": "add", "arguments": {"a": "2", "b": 3}}`
  3. `{"tool": "divide", "arguments": {"a": 6, "b": 2}}`
  4. `{"tool": "multiply", "arguments": {"a": 2, "b": 3}}`
- **Expected:** `add(2, 3) -> 5`, string `a` -> `INVALID_ARGUMENT_TYPE` structured error, unknown tool `divide` -> `UNKNOWN_TOOL` structured error, recovery `multiply(2, 3) -> 6`.
- **Actual (exit code `0`):**
```text
call_1={"ok": true, "tool": "add", "result": 5}
call_2={"ok": false, "tool": "add", "error": {"code": "INVALID_ARGUMENT_TYPE", "message": "Arguments 'a' and 'b' must be finite numbers (int or float), not strings or booleans."}}
call_3={"ok": false, "tool": "divide", "error": {"code": "UNKNOWN_TOOL", "message": "Tool 'divide' is not in the allowlist (add, multiply)."}}
call_4={"ok": true, "tool": "multiply", "result": 6}
```

### 2. Automated Unittest Suite

Command:
```bash
python3 -m unittest discover -s 1-getting-started-lessons/1-intro-to-programming-languages/applied-labs/r59-t038 -p "test_*.py" -v
```

- **Expected:** Non-zero test count, all normal, boundary, isolation, failure, and recovery tests pass (`OK`), exit code `0` (and non-zero on assertion failure).
- **Actual (exit code `0`):** `Ran 6 tests in 0.019s` — `OK`.
