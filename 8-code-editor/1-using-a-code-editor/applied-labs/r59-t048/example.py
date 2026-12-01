#!/usr/bin/env python3
"""Validate a nested local client-launch record without starting its command."""

import json
import sys
from pathlib import Path


def summarize(configuration):
    if not isinstance(configuration, dict):
        raise ValueError("configuration must be a JSON object")

    launch = configuration.get("launch")
    if not isinstance(launch, dict):
        raise ValueError("launch must be a JSON object")

    command = launch.get("command")
    if not isinstance(command, str) or not command.strip():
        raise ValueError("launch.command must be a non-empty string")

    args = launch.get("args")
    if not isinstance(args, list) or not all(isinstance(arg, str) for arg in args):
        raise ValueError("launch.args must be an array of strings")

    environment = launch.get("env")
    if not isinstance(environment, dict):
        raise ValueError("launch.env must be an object of named string values")
    if not all(
        isinstance(key, str)
        and key.strip()
        and isinstance(value, str)
        for key, value in environment.items()
    ):
        raise ValueError("launch.env must contain non-empty names and string values")

    return {
        "command": command,
        "args": args,
        "environment": {key: "<redacted>" for key in environment},
    }


def main(argv):
    if len(argv) != 2:
        print(f"Usage: {Path(argv[0]).name} CONFIG.json", file=sys.stderr)
        return 2

    try:
        configuration = json.loads(Path(argv[1]).read_text(encoding="utf-8"))
        result = summarize(configuration)
    except (OSError, json.JSONDecodeError, ValueError) as error:
        print(f"Configuration error: {error}", file=sys.stderr)
        return 2

    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
