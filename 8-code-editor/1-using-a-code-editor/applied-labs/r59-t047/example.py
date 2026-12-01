#!/usr/bin/env python3
"""Validate and summarize a local server launch record without running it."""

import argparse
import json
import re
import sys
from pathlib import Path


ENVIRONMENT_KEY = re.compile(r"[A-Za-z_][A-Za-z0-9_]*\Z")


def summarize(configuration: object) -> dict[str, object]:
    if not isinstance(configuration, dict):
        raise ValueError("configuration must be a JSON object")

    command = configuration.get("command")
    if not isinstance(command, str) or not command.strip():
        raise ValueError("command must be a non-empty string")

    arguments = configuration.get("args")
    if not isinstance(arguments, list) or any(not isinstance(item, str) for item in arguments):
        raise ValueError("args must be an array of strings")

    environment = configuration.get("environment", {})
    if not isinstance(environment, dict):
        raise ValueError("environment must be an object of named string values")

    redacted_environment = {}
    for key, value in environment.items():
        if not isinstance(key, str) or not ENVIRONMENT_KEY.fullmatch(key):
            raise ValueError("environment keys must be valid variable names")
        if not isinstance(value, str):
            raise ValueError(f"environment value for {key} must be a string")
        redacted_environment[key] = "<redacted>"

    return {
        "command": command,
        "args": arguments,
        "environment": redacted_environment,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("config", type=Path, help="path to a JSON launch configuration")
    args = parser.parse_args(argv)

    try:
        configuration = json.loads(args.config.read_text(encoding="utf-8"))
        print(json.dumps(summarize(configuration), indent=2, sort_keys=True))
    except (OSError, json.JSONDecodeError, ValueError) as error:
        print(f"Configuration error: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
