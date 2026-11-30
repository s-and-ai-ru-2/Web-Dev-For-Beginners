"""Regression tests for typed tool dispatch failure and recovery (R59-T038)."""

import importlib.util
import json
import pathlib
import subprocess
import sys
import unittest

MODULE_PATH = pathlib.Path(__file__).resolve().with_name("example.py")
SPEC = importlib.util.spec_from_file_location("r59_t038_example", MODULE_PATH)
assert SPEC is not None and SPEC.loader is not None
example = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(example)

dispatch_tool_call = example.dispatch_tool_call
run_failure_and_recovery_demo = example.run_failure_and_recovery_demo


class TestTypedToolDispatch(unittest.TestCase):
    """Covers normal, boundary, failure, isolation, and recovery scenarios."""

    def test_valid_add_and_multiply(self) -> None:
        add_resp = dispatch_tool_call(
            json.dumps({"tool": "add", "arguments": {"a": 2, "b": 3}})
        )
        self.assertEqual(add_resp, {"ok": True, "tool": "add", "result": 5})

        mul_resp = dispatch_tool_call(
            json.dumps({"tool": "multiply", "arguments": {"a": 2, "b": 3}})
        )
        self.assertEqual(mul_resp, {"ok": True, "tool": "multiply", "result": 6})

    def test_unknown_tool_returns_structured_error_and_executes_nothing(self) -> None:
        executed: list[str] = []
        spy_registry = {
            "add": lambda a, b: (executed.append("add"), a + b)[1],
            "multiply": lambda a, b: (executed.append("multiply"), a * b)[1],
        }

        resp = dispatch_tool_call(
            json.dumps({"tool": "divide", "arguments": {"a": 2, "b": 3}}),
            registry=spy_registry,
        )
        self.assertFalse(resp["ok"])
        self.assertEqual(resp["tool"], "divide")
        self.assertEqual(resp["error"]["code"], "UNKNOWN_TOOL")
        self.assertEqual(executed, [])

    def test_string_argument_returns_structured_error_and_recovers(self) -> None:
        executed: list[str] = []
        spy_registry = {
            "add": lambda a, b: (executed.append("add"), a + b)[1],
            "multiply": lambda a, b: (executed.append("multiply"), a * b)[1],
        }

        failed = dispatch_tool_call(
            json.dumps({"tool": "add", "arguments": {"a": "2", "b": 3}}),
            registry=spy_registry,
        )
        self.assertFalse(failed["ok"])
        self.assertEqual(failed["tool"], "add")
        self.assertEqual(failed["error"]["code"], "INVALID_ARGUMENT_TYPE")
        self.assertEqual(executed, [])

        # Recovery on the next valid call
        recovered = dispatch_tool_call(
            json.dumps({"tool": "multiply", "arguments": {"a": 2, "b": 3}}),
            registry=spy_registry,
        )
        self.assertEqual(recovered, {"ok": True, "tool": "multiply", "result": 6})
        self.assertEqual(executed, ["multiply"])

    def test_boundary_zero_negative_and_boolean_rejection(self) -> None:
        zero_resp = dispatch_tool_call(
            json.dumps({"tool": "multiply", "arguments": {"a": 0, "b": -4.5}})
        )
        self.assertEqual(zero_resp, {"ok": True, "tool": "multiply", "result": -0.0})

        bool_resp = dispatch_tool_call(
            json.dumps({"tool": "add", "arguments": {"a": True, "b": 3}})
        )
        self.assertFalse(bool_resp["ok"])
        self.assertEqual(bool_resp["error"]["code"], "INVALID_ARGUMENT_TYPE")

    def test_failure_missing_arguments_and_malformed_json(self) -> None:
        missing_arg = dispatch_tool_call(
            json.dumps({"tool": "add", "arguments": {"a": 2}})
        )
        self.assertFalse(missing_arg["ok"])
        self.assertEqual(missing_arg["error"]["code"], "MISSING_ARGUMENT")

        bad_json = dispatch_tool_call("{not valid json")
        self.assertFalse(bad_json["ok"])
        self.assertEqual(bad_json["error"]["code"], "INVALID_JSON")

    def test_cli_execution_in_fresh_process(self) -> None:
        proc = subprocess.run(
            [sys.executable, str(MODULE_PATH)],
            capture_output=True,
            text=True,
            check=True,
        )
        lines = proc.stdout.strip().splitlines()
        self.assertEqual(len(lines), 4)
        self.assertIn('"result": 5', lines[0])
        self.assertIn('"code": "INVALID_ARGUMENT_TYPE"', lines[1])
        self.assertIn('"code": "UNKNOWN_TOOL"', lines[2])
        self.assertIn('"result": 6', lines[3])


if __name__ == "__main__":
    unittest.main()
