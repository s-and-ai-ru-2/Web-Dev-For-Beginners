# R59-T048 evidence

## Local client-configuration example

Input: `fixtures/valid-config.json` contains the nested `launch` record with
`command=node`, arguments `["server.js","--port","3000"]`, and named `API_TOKEN`
and `PORT` values.

Expected and observed output: exit status 0; the command and three-element
argument array are preserved, both environment names remain visible, and both
values appear only as `<redacted>`.

The configured command is never launched; this is a local validation and
reporting example, not a running editor integration or a claim about a
server/client runtime.

## Failure cases

- `fixtures/missing-command.json`: exit status 2 with
  `launch.command must be a non-empty string`.
- `fixtures/string-arguments.json`: exit status 2 with
  `launch.args must be an array of strings`.
- A missing fixture and an invocation without the required filename both exit
  with status 2.

## Verification

Command:

```text
python3 -m unittest discover -s 8-code-editor/1-using-a-code-editor/applied-labs/r59-t048 -p "test_*.py"
```

Result: 5 tests ran and passed. A deliberate mutation that collapsed the
argument array into one joined string was applied only to a temporary copy;
the test suite rejected it with one failed assertion and a non-zero exit.

## Tool versions

- Python: 3.14.6
- Test framework: Python standard-library `unittest`
