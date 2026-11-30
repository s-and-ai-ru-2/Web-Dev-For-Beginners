# Applied Lab R59-T038: Typed Tool Dispatch (Failure & Recovery)

## How This Illustrates the Lesson

In [Introduction to Programming Languages and Modern Developer Tools](../../README.md), you learn how programs turn structured instructions, types, and control flow into predictable behavior. Typed tool dispatch applies those fundamentals to JSON tool calls: an explicit allowlist checks the tool name, type validation checks argument schemas before execution, and invalid calls return structured error envelopes without crashing or running another tool.

## Failure & Recovery Walkthrough

1. **Valid call (`add`):** `{"tool": "add", "arguments": {"a": 2, "b": 3}}` -> `{"ok": true, "tool": "add", "result": 5}`.
2. **Invalid argument (`a` is a string):** `{"tool": "add", "arguments": {"a": "2", "b": 3}}` -> rejected with `INVALID_ARGUMENT_TYPE` before any tool executes.
3. **Unknown tool (`divide`):** `{"tool": "divide", "arguments": {"a": 6, "b": 2}}` -> rejected with `UNKNOWN_TOOL`; no fallback tool runs.
4. **Recovery on next valid call (`multiply`):** `{"tool": "multiply", "arguments": {"a": 2, "b": 3}}` -> `{"ok": true, "tool": "multiply", "result": 6}`.

## Exact Invocation & Expected Output

Run the local JSON contract fixture (simulated local dispatch; not a full MCP transport implementation):

```bash
python3 1-getting-started-lessons/1-intro-to-programming-languages/applied-labs/r59-t038/example.py
```

Expected output:

```text
call_1={"ok": true, "tool": "add", "result": 5}
call_2={"ok": false, "tool": "add", "error": {"code": "INVALID_ARGUMENT_TYPE", "message": "Arguments 'a' and 'b' must be finite numbers (int or float), not strings or booleans."}}
call_3={"ok": false, "tool": "divide", "error": {"code": "UNKNOWN_TOOL", "message": "Tool 'divide' is not in the allowlist (add, multiply)."}}
call_4={"ok": true, "tool": "multiply", "result": 6}
```

Run the regression test suite:

```bash
python3 -m unittest discover -s 1-getting-started-lessons/1-intro-to-programming-languages/applied-labs/r59-t038 -p "test_*.py"
```

## Scope & Limitations

- Local JSON contract fixture using Python 3 standard library only (`json`, `math`).
- Supports only `add(a, b)` and `multiply(a, b)` with finite numeric arguments.
- Not a full MCP transport, JSON-RPC server, async streaming protocol, or external service integration.
