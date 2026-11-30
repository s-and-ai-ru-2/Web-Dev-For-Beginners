#!/usr/bin/env python3

"""Run the Exercism word-count reference solution against its configured tests."""

import argparse
import json
import shutil
import subprocess
import tempfile
import tomllib
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
DEFAULT_EXERCISE = ROOT / "work" / "R08-T052" / "exercise"


class CheckError(Exception):
    """Raised when the exercise check cannot be completed successfully."""


def configured_file(config: dict, key: str, exercise: Path) -> Path:
    paths = config.get("files", {}).get(key)
    if not isinstance(paths, list) or len(paths) != 1 or not isinstance(paths[0], str):
        raise CheckError(f"Expected exactly one configured {key} file in .meta/config.json")

    relative = Path(paths[0])
    if relative.is_absolute() or ".." in relative.parts:
        raise CheckError(f"Configured {key} path must stay inside the exercise: {relative}")

    resolved = (exercise / relative).resolve()
    if not resolved.is_relative_to(exercise.resolve()):
        raise CheckError(f"Configured {key} path must stay inside the exercise: {relative}")
    if not resolved.is_file():
        raise CheckError(f"Configured {key} file does not exist: {relative}")
    return resolved


def active_test_count(exercise: Path) -> int:
    tests_path = exercise / ".meta" / "tests.toml"
    with tests_path.open("rb") as tests_file:
        tests = tomllib.load(tests_file)

    included = {
        uuid: details
        for uuid, details in tests.items()
        if details.get("include", True)
    }
    reimplemented = {
        details["reimplements"]
        for details in included.values()
        if "reimplements" in details
    }
    return sum(uuid not in reimplemented for uuid in included)


def run_check(exercise: Path) -> int:
    exercise = exercise.resolve()
    config_path = exercise / ".meta" / "config.json"
    if not config_path.is_file():
        raise CheckError(f"Exercise config not found: {config_path}")

    config = json.loads(config_path.read_text(encoding="utf-8"))
    solution = configured_file(config, "solution", exercise)
    test_sql = configured_file(config, "test", exercise)
    reference = configured_file(config, "example", exercise)
    expected_count = active_test_count(exercise)
    if expected_count == 0:
        raise CheckError("No active test cases are configured")

    with tempfile.TemporaryDirectory(prefix="r08-t052-") as temporary_directory:
        temporary_exercise = Path(temporary_directory) / "exercise"
        shutil.copytree(exercise, temporary_exercise)

        temporary_solution = temporary_exercise / solution.relative_to(exercise)
        temporary_reference = temporary_exercise / reference.relative_to(exercise)
        temporary_test = temporary_exercise / test_sql.relative_to(exercise)
        shutil.copy2(temporary_reference, temporary_solution)

        output_json = temporary_exercise / "output.json"
        output_json.unlink(missing_ok=True)
        with temporary_test.open(encoding="utf-8") as test_input:
            result = subprocess.run(
                ["sqlite3", "-bail"],
                cwd=temporary_exercise,
                stdin=test_input,
                capture_output=True,
                text=True,
                check=False,
            )

        if result.returncode != 0:
            details = result.stderr.strip() or result.stdout.strip()
            raise CheckError(
                f"sqlite3 -bail exited with status {result.returncode}"
                + (f":\n{details}" if details else "")
            )
        if not output_json.is_file():
            raise CheckError("The test runner succeeded but did not create output.json")

        results = json.loads(output_json.read_text(encoding="utf-8"))
        if not isinstance(results, list) or not results:
            raise CheckError("output.json must contain at least one test result")
        if len(results) != expected_count:
            raise CheckError(
                f"Expected {expected_count} results from tests.toml, got {len(results)}"
            )

        failures = [
            item
            for item in results
            if not isinstance(item, dict) or item.get("status") != "pass"
        ]
        if failures:
            labels = [
                f"{item.get('description', '<unnamed>')}: {item.get('status', '<missing status>')}"
                if isinstance(item, dict)
                else "<invalid result>"
                for item in failures
            ]
            raise CheckError("Failing test results: " + "; ".join(labels))

    print(f"Executed tests: {len(results)}/{expected_count} passed.")
    return len(results)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--exercise",
        type=Path,
        default=DEFAULT_EXERCISE,
        help="exercise directory containing .meta/config.json",
    )
    args = parser.parse_args()
    run_check(args.exercise)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
