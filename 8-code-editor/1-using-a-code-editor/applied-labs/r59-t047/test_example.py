import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from example import summarize


HERE = Path(__file__).resolve().parent
EXAMPLE = HERE / "example.py"


class LaunchConfigurationTests(unittest.TestCase):
    def test_missing_command_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "command must be a non-empty string"):
            summarize({"args": []})

    def test_arguments_must_be_an_array(self):
        with self.assertRaisesRegex(ValueError, "args must be an array of strings"):
            summarize({"command": "python3", "args": "server.py"})

    def test_valid_record_preserves_argument_boundaries_and_redacts_values(self):
        result = summarize({
            "command": "python3",
            "args": ["server.py", "--port", "8000"],
            "environment": {"API_TOKEN": "not-for-output", "HOST": "127.0.0.1"},
        })
        self.assertEqual(result["args"], ["server.py", "--port", "8000"])
        self.assertEqual(
            result["environment"],
            {"API_TOKEN": "<redacted>", "HOST": "<redacted>"},
        )
        self.assertNotIn("not-for-output", json.dumps(result))

    def test_invalid_environment_value_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "environment value for PORT"):
            summarize({"command": "python3", "args": [], "environment": {"PORT": 8000}})

    def test_missing_command_fails_in_a_fresh_process(self):
        result = subprocess.run(
            [sys.executable, str(EXAMPLE), str(HERE / "fixtures/missing-command.json")],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(result.returncode, 2)
        self.assertIn("command must be a non-empty string", result.stderr)

    def test_string_arguments_fail_in_a_fresh_process(self):
        result = subprocess.run(
            [sys.executable, str(EXAMPLE), str(HERE / "fixtures/string-arguments.json")],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(result.returncode, 2)
        self.assertIn("args must be an array of strings", result.stderr)

    def test_valid_record_recovers_without_launching_command(self):
        result = subprocess.run(
            [sys.executable, str(EXAMPLE), str(HERE / "fixtures/valid-config.json")],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        summary = json.loads(result.stdout)
        self.assertEqual(summary["command"], "python3")
        self.assertEqual(summary["args"], ["server.py", "--port", "8000"])
        self.assertEqual(
            summary["environment"],
            {"API_TOKEN": "<redacted>", "HOST": "<redacted>"},
        )
        self.assertNotIn("demo-secret", result.stdout)

    def test_missing_config_file_fails_in_a_fresh_process(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            missing_path = Path(temporary_directory) / "missing.json"
            result = subprocess.run(
                [sys.executable, str(EXAMPLE), str(missing_path)],
                capture_output=True,
                text=True,
                check=False,
            )
        self.assertEqual(result.returncode, 2)
        self.assertIn("Configuration error:", result.stderr)


if __name__ == "__main__":
    unittest.main()
