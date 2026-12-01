# R59-T047 evidence

## Failure and recovery

Inputs:
- `fixtures/missing-command.json`: arguments and a token are present but
  `command` is absent.
- `fixtures/valid-config.json`: `command=python3`,
  `args=["server.py","--port","8000"]`, and named `API_TOKEN` / `HOST`
  environment values.

Expected and observed:
- Missing command: exit status 2 and
  `Configuration error: command must be a non-empty string`.
- Valid record on the next invocation: exit status 0, the argument array is
  preserved, and environment values are replaced with `<redacted>`.
- The command is not launched. A valid summary is returned even though the
  fixture's `server.py` is intentionally not present.
- A string in `args` and a missing config file both return status 2.

## Verification

Command:

```text
python3 -m unittest discover -s 8-code-editor/1-using-a-code-editor/applied-labs/r59-t047 -p "test_*.py"
```

Result: 8 tests ran and passed, including validation and fresh-process CLI
checks.

The tests were also run against a temporary copy with value redaction
deliberately replaced by returning each original environment value. That
mutant failed 2 assertions and the test runner exited non-zero.

## Tool versions

- Python: 3.14.6
- Test framework: Python standard-library `unittest`
