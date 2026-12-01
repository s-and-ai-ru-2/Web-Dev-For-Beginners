import json
import subprocess
import sys
import unittest
from pathlib import Path


HERE = Path(__file__).parent
EXAMPLE = HERE / "example.py"
FIXTURES = HERE / "fixtures"


class ClientConfigurationTests(unittest.TestCase):
    def run_example(self, fixture):
        return subprocess.run(
            [sys.executable, str(EXAMPLE), str(FIXTURES / fixture)],
            capture_output=True,
            text=True,
            check=False,
        )

    def test_valid_nested_record_preserves_array_and_redacts_values(self):
        result = self.run_example("valid-config.json")

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(
            json.loads(result.stdout),
            {
                "command": "node",
                "args": ["server.js", "--port", "3000"],
                "environment": {
                    "API_TOKEN": "<redacted>",
                    "PORT": "<redacted>",
                },
            },
        )
        self.assertNotIn("fixture-secret", result.stdout)

    def test_missing_command_fails_with_actionable_message(self):
        result = self.run_example("missing-command.json")

        self.assertEqual(result.returncode, 2)
        self.assertIn("launch.command must be a non-empty string", result.stderr)
        self.assertEqual(result.stdout, "")

    def test_string_instead_of_argument_array_fails(self):
        result = self.run_example("string-arguments.json")

        self.assertEqual(result.returncode, 2)
        self.assertIn("launch.args must be an array of strings", result.stderr)

    def test_missing_fixture_returns_nonzero(self):
        result = subprocess.run(
            [sys.executable, str(EXAMPLE), str(FIXTURES / "absent.json")],
            capture_output=True,
            text=True,
            check=False,
        )

        self.assertEqual(result.returncode, 2)
        self.assertIn("Configuration error:", result.stderr)

    def test_wrong_number_of_arguments_shows_usage(self):
        result = subprocess.run(
            [sys.executable, str(EXAMPLE)],
            capture_output=True,
            text=True,
            check=False,
        )

        self.assertEqual(result.returncode, 2)
        self.assertIn("Usage:", result.stderr)


if __name__ == "__main__":
    unittest.main()
