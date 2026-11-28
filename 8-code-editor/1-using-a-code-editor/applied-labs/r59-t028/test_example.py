"""
Unit & Contract Regression Suite — Applied Lab R59-T028
Run from repository root:
  python3 -m unittest discover -s 8-code-editor/1-using-a-code-editor/applied-labs/r59-t028 -p "test_*.py"
"""

import json
import subprocess
import sys
import unittest
from pathlib import Path
from unittest import mock

LAB_DIR = Path(__file__).resolve().parent
if str(LAB_DIR) not in sys.path:
    sys.path.insert(0, str(LAB_DIR))

from example import (  # noqa: E402
    REDACTED_TOKEN,
    ValidationResult,
    evaluate_experiment,
    validate_launch_config,
    verify_report_assertion,
)


class TestLaunchConfigValidation(unittest.TestCase):
    def test_valid_record_produces_redacted_summary_without_launching_process(self) -> None:
        secret = "ghp_secretTokenValueDoNotLeak123"
        fixture = {
            "command": "npx",
            "args": ["http-server", "./dist", "--port", "8080"],
            "env": {
                "GITHUB_TOKEN": secret,
                "NODE_ENV": "development",
            },
        }
        with mock.patch("subprocess.Popen") as mock_popen, mock.patch(
            "subprocess.run"
        ) as mock_run:
            result = validate_launch_config(fixture)
            mock_popen.assert_not_called()
            mock_run.assert_not_called()

        self.assertTrue(result.valid)
        self.assertEqual(result.errors, [])
        self.assertFalse(result.process_launched)
        self.assertIsNotNone(result.summary)
        assert result.summary is not None
        self.assertEqual(result.summary["command"], "npx")
        self.assertEqual(result.summary["arg_count"], 4)
        self.assertEqual(
            result.summary["args"], ["http-server", "./dist", "--port", "8080"]
        )
        self.assertEqual(result.summary["env_keys"], ["GITHUB_TOKEN", "NODE_ENV"])
        self.assertEqual(
            result.summary["env"],
            {"GITHUB_TOKEN": REDACTED_TOKEN, "NODE_ENV": REDACTED_TOKEN},
        )
        serialized = json.dumps(result.to_dict())
        self.assertNotIn(secret, serialized)
        self.assertNotIn("development", serialized)

    def test_missing_or_blank_command_fails(self) -> None:
        for bad_cmd in [None, "", "   ", 123]:
            with self.subTest(command=bad_cmd):
                cfg = {"args": ["--port", "3000"], "env": {"PORT": "3000"}}
                if bad_cmd is not None:
                    cfg["command"] = bad_cmd
                result = validate_launch_config(cfg)
                self.assertFalse(result.valid)
                self.assertIsNone(result.summary)
                self.assertTrue(
                    any("MISSING_COMMAND" in err for err in result.errors),
                    f"Expected MISSING_COMMAND in {result.errors}",
                )

    def test_single_string_where_argument_array_is_required_fails(self) -> None:
        cfg = {
            "command": "node",
            "args": "server.js --port 3000",
            "env": {"NODE_ENV": "test"},
        }
        result = validate_launch_config(cfg)
        self.assertFalse(result.valid)
        self.assertIsNone(result.summary)
        self.assertTrue(
            any("ARGS_NOT_ARRAY" in err for err in result.errors),
            f"Expected ARGS_NOT_ARRAY in {result.errors}",
        )

    def test_unnamed_or_malformed_env_keys_fail(self) -> None:
        bad_configs = [
            {"command": "node", "args": [], "env": {"": "secret"}},
            {"command": "node", "args": [], "env": {"lowercase-key": "secret"}},
            {"command": "node", "args": [], "env": ["API_KEY=secret"]},
            {"command": "node", "args": [123], "env": {"API_KEY": "secret"}},
        ]
        for cfg in bad_configs:
            with self.subTest(cfg=cfg):
                result = validate_launch_config(cfg)
                self.assertFalse(result.valid)
                self.assertIsNone(result.summary)
                self.assertGreaterEqual(len(result.errors), 1)

    def test_controlled_three_size_evaluation_experiment(self) -> None:
        report = evaluate_experiment()
        self.assertTrue(report["all_tiers_passed"])
        tiers = report["tiers"]
        self.assertEqual(len(tiers), 3)

        # Verify monotonic scaling across the 3 controlled sizes
        checks = [t["checks_performed"] for t in tiers]
        byte_sizes = [t["summary_bytes"] for t in tiers]
        self.assertLess(checks[0], checks[1])
        self.assertLess(checks[1], checks[2])
        self.assertLess(byte_sizes[0], byte_sizes[1])
        self.assertLess(byte_sizes[1], byte_sizes[2])
        for tier in tiers:
            self.assertEqual(tier["redaction_rate"], 1.0)
            self.assertEqual(tier["contract_cases_passed"], "3/3")

            # Verify exact linear check formula: 4 structural base checks + |args| + |env|
            expected_checks = 4 + tier["arg_count"] + tier["env_key_count"]
            self.assertEqual(tier["checks_performed"], expected_checks)

    def test_deliberate_wrong_result_causes_failure(self) -> None:
        wrong_result = ValidationResult(
            valid=True,
            errors=[],
            summary={"command": "", "process_launched": False},
            checks_performed=1,
            process_launched=False,
        )
        with self.assertRaises(ValueError):
            verify_report_assertion(wrong_result, expected_valid=False)

        unsafe_process_result = ValidationResult(
            valid=True,
            errors=[],
            summary={"command": "node"},
            checks_performed=4,
            process_launched=True,
        )
        with self.assertRaises(ValueError):
            verify_report_assertion(unsafe_process_result, expected_valid=True)

    def test_cli_entry_point_runs_cleanly_in_fresh_process(self) -> None:
        proc = subprocess.run(
            [sys.executable, str(LAB_DIR / "example.py")],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, msg=proc.stderr)
        payload = json.loads(proc.stdout)
        self.assertTrue(payload["sample_validation"]["valid"])
        self.assertNotIn("super-secret-dev-token", proc.stdout)
        self.assertTrue(payload["evaluation_experiment"]["all_tiers_passed"])


if __name__ == "__main__":
    unittest.main()
