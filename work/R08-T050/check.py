#!/usr/bin/env python3

"""Run Hello World's reference against its configured test suite."""

import json
import shutil
import subprocess
import tempfile
import tomllib
from pathlib import Path


EXERCISE = Path(__file__).resolve().parent / "exercise"


def configured_file(config: dict, key: str) -> Path:
    paths = config.get("files", {}).get(key)
    if not isinstance(paths, list) or len(paths) != 1 or not isinstance(paths[0], str):
        raise ValueError(f"Expected exactly one configured {key} file")
    relative = Path(paths[0])
    if relative.is_absolute() or ".." in relative.parts:
        raise ValueError(f"Configured {key} path must stay inside the exercise")
    root = EXERCISE.resolve()
    path = (root / relative).resolve()
    if not path.is_relative_to(root) or not path.is_file():
        raise ValueError(f"Configured {key} file is missing or outside the exercise: {relative}")
    return path


def active_test_count() -> int:
    with (EXERCISE / ".meta" / "tests.toml").open("rb") as source:
        tests = tomllib.load(source)
    included = {uuid: test for uuid, test in tests.items() if test.get("include", True)}
    replaced = {
        test["reimplements"]
        for test in included.values()
        if "reimplements" in test
    }
    return sum(uuid not in replaced for uuid in included)


def main() -> int:
    root = EXERCISE.resolve()
    config = json.loads((root / ".meta" / "config.json").read_text(encoding="utf-8"))
    solution = configured_file(config, "solution")
    test_sql = configured_file(config, "test")
    reference = configured_file(config, "example")
    count = active_test_count()
    if count == 0:
        raise ValueError("No active test cases are configured")

    with tempfile.TemporaryDirectory(prefix="r08-t050-") as directory:
        copy = Path(directory) / "exercise"
        shutil.copytree(root, copy)
        shutil.copy2(copy / reference.relative_to(root), copy / solution.relative_to(root))
        output = copy / "output.json"
        with (copy / test_sql.relative_to(root)).open(encoding="utf-8") as script:
            result = subprocess.run(
                ["sqlite3", "-bail"], cwd=copy, stdin=script,
                capture_output=True, text=True, check=False,
            )
        if result.returncode:
            raise RuntimeError(
                f"sqlite3 -bail exited {result.returncode}: "
                f"{result.stderr.strip() or result.stdout.strip()}"
            )
        if not output.is_file():
            raise RuntimeError("The test runner did not create output.json")
        results = json.loads(output.read_text(encoding="utf-8"))
        if not isinstance(results, list) or not results:
            raise RuntimeError("output.json must contain at least one result")
        if len(results) != count:
            raise RuntimeError(f"Expected {count} test results, got {len(results)}")
        failed_results = [
            item
            for item in results
            if not isinstance(item, dict) or item.get("status") != "pass"
        ]
        failures = [
            item.get("name", item.get("description", "<unnamed>"))
            if isinstance(item, dict)
            else "<invalid result>"
            for item in failed_results
        ]
        if failures:
            raise RuntimeError("Failing tests: " + ", ".join(failures))
    print(f"Executed tests: {len(results)}/{count} passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
