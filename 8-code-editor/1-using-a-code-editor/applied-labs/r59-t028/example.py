"""
Client-Configuration Validation & Evaluation Experiment — Applied Lab R59-T028
Curriculum: Web-Dev-For-Beginners · 8-code-editor/1-using-a-code-editor
Student: Rounak Chhablani (2601010293)

Contract (pure static validation simulation — never launches a subprocess):
1. Validate a local server-launch configuration containing:
   - command: non-empty string naming the executable
   - args: list of string arguments (a single raw string fails explicitly)
   - env: mapping of explicitly named environment variable keys (UPPER_SNAKE_CASE /
     valid POSIX identifier) to string values
2. Missing or blank command fails.
3. Passing a single string where an argument array is required fails.
4. A valid configuration returns a redacted summary (all env values replaced with
   "[REDACTED]") without launching any OS process.
5. Evaluation experiment compares three controlled configuration sizes (small,
   medium, large) using deterministic structural metrics: contract accuracy,
   redaction coverage, structural check count, and serialized summary size.
"""

from __future__ import annotations

import json
import re
import sys
from dataclasses import dataclass, asdict
from typing import Any, Dict, List, Optional, Tuple

REDACTED_TOKEN = "[REDACTED]"
ENV_KEY_PATTERN = re.compile(r"^[A-Z_][A-Z0-9_]*$")


@dataclass(frozen=True)
class ValidationResult:
    valid: bool
    errors: List[str]
    summary: Optional[Dict[str, Any]]
    checks_performed: int
    process_launched: bool = False

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


def validate_launch_config(config: Any) -> ValidationResult:
    """
    Statically validate a server-launch configuration record and return a
    redacted summary when valid. Never spawns or executes a subprocess.
    """
    errors: List[str] = []
    checks = 0

    checks += 1
    if not isinstance(config, dict):
        return ValidationResult(
            valid=False,
            errors=["INVALID_RECORD: configuration must be a mapping/dict"],
            summary=None,
            checks_performed=checks,
            process_launched=False,
        )

    # 1. Validate `command`
    checks += 1
    raw_command = config.get("command")
    if not isinstance(raw_command, str) or not raw_command.strip():
        errors.append("MISSING_COMMAND: 'command' must be a non-empty string")

    # 2. Validate `args` (must be a list of strings; a raw string explicitly fails)
    checks += 1
    raw_args = config.get("args")
    if isinstance(raw_args, str):
        errors.append(
            "ARGS_NOT_ARRAY: 'args' must be an argument list, not a single string"
        )
    elif not isinstance(raw_args, list):
        errors.append("ARGS_NOT_ARRAY: 'args' must be a list of string arguments")
    else:
        for idx, item in enumerate(raw_args):
            checks += 1
            if not isinstance(item, str):
                errors.append(f"INVALID_ARG_TYPE: args[{idx}] must be a string")

    # 3. Validate `env` (must be a dict with explicitly named identifier keys)
    checks += 1
    raw_env = config.get("env")
    if not isinstance(raw_env, dict):
        errors.append(
            "INVALID_ENV_MAP: 'env' must be a dict of explicitly named keys"
        )
    else:
        for key, val in raw_env.items():
            checks += 1
            if not isinstance(key, str) or not key.strip():
                errors.append("UNNAMED_ENV_KEY: environment key must be non-empty")
            elif not ENV_KEY_PATTERN.match(key):
                errors.append(
                    f"INVALID_ENV_KEY_NAME: '{key}' must use explicit UPPER_SNAKE_CASE identifier syntax"
                )
            if not isinstance(val, str):
                errors.append(
                    f"INVALID_ENV_VALUE_TYPE: value for '{key}' must be a string"
                )

    if errors:
        return ValidationResult(
            valid=False,
            errors=errors,
            summary=None,
            checks_performed=checks,
            process_launched=False,
        )

    assert isinstance(raw_command, str)
    assert isinstance(raw_args, list)
    assert isinstance(raw_env, dict)

    sorted_keys = sorted(raw_env.keys())
    redacted_env = {k: REDACTED_TOKEN for k in sorted_keys}

    summary: Dict[str, Any] = {
        "command": raw_command.strip(),
        "arg_count": len(raw_args),
        "args": list(raw_args),
        "env_key_count": len(sorted_keys),
        "env_keys": sorted_keys,
        "env": redacted_env,
        "process_launched": False,
        "mode": "static-simulation",
    }

    return ValidationResult(
        valid=True,
        errors=[],
        summary=summary,
        checks_performed=checks,
        process_launched=False,
    )


def build_controlled_experiment_fixtures() -> List[Tuple[str, Dict[str, Any], str]]:
    """
    Return three controlled valid server-launch configurations of increasing size
    (small, medium, large) paired with secret values that must never leak.
    """
    small_cfg = {
        "command": "npx",
        "args": ["http-server", "./dist"],
        "env": {
            "API_TOKEN": "sk-live-small-secret-001",
        },
    }

    medium_cfg = {
        "command": "node",
        "args": [
            "server.mjs",
            "--host",
            "127.0.0.1",
            "--port",
            "8080",
            "--strict",
        ],
        "env": {
            "APP_ENV": "development",
            "SESSION_SECRET": "sec-medium-alpha-9921",
            "DB_PASSWORD": "pw-medium-vault-4410",
            "WEBHOOK_SIGNING_KEY": "whsec-medium-7782",
        },
    }

    large_cfg = {
        "command": "python3",
        "args": [
            "-m",
            "http.server",
            "9000",
            "--bind",
            "127.0.0.1",
            "--directory",
            "./public",
            "--protocol",
            "HTTP/1.1",
            "--log-format",
            "json",
            "--max-connections",
        ],
        "env": {
            f"SERVICE_CREDENTIAL_{i:02d}": f"ultra-secret-value-{i:02d}-xyz"
            for i in range(1, 11)
        },
    }

    return [
        ("small_2args_1env", small_cfg, "sk-live-small-secret-001"),
        ("medium_6args_4env", medium_cfg, "sec-medium-alpha-9921"),
        ("large_12args_10env", large_cfg, "ultra-secret-value-01-xyz"),
    ]


def evaluate_experiment() -> Dict[str, Any]:
    """
    Compare three small controlled configuration sizes using metrics tailored to
    this contract:
      - validation_correctness: exact match on expected valid/invalid outcomes
      - redaction_rate: fraction of environment keys whose secret values are masked
      - checks_performed: deterministic count of structural rule checks executed
      - summary_bytes: UTF-8 JSON byte length of the redacted summary

    Note: All measurements reflect deterministic in-memory contract validation on
    local fixtures, not trained-model accuracy or cloud/hardware benchmarks.
    """
    tiers: List[Dict[str, Any]] = []

    for label, cfg, sample_secret in build_controlled_experiment_fixtures():
        valid_res = validate_launch_config(cfg)

        # Pair each size tier with two negative probes (missing command + string args)
        missing_cmd_cfg = {**cfg, "command": ""}
        string_args_cfg = {**cfg, "args": " ".join(cfg["args"])}
        missing_res = validate_launch_config(missing_cmd_cfg)
        string_res = validate_launch_config(string_args_cfg)

        serialized = json.dumps(valid_res.summary, sort_keys=True)
        secret_leaked = sample_secret in serialized
        all_env_redacted = bool(
            valid_res.summary
            and all(v == REDACTED_TOKEN for v in valid_res.summary["env"].values())
        )

        outcomes_correct = (
            valid_res.valid is True
            and missing_res.valid is False
            and string_res.valid is False
            and not valid_res.process_launched
            and not secret_leaked
            and all_env_redacted
        )

        input_elements = len(cfg["args"]) + len(cfg["env"])
        tiers.append(
            {
                "tier": label,
                "arg_count": len(cfg["args"]),
                "env_key_count": len(cfg["env"]),
                "input_elements": input_elements,
                "checks_performed": valid_res.checks_performed,
                "summary_bytes": len(serialized.encode("utf-8")),
                "redaction_rate": 1.0 if all_env_redacted and not secret_leaked else 0.0,
                "contract_cases_passed": "3/3" if outcomes_correct else "FAILED",
                "all_correct": outcomes_correct,
            }
        )

    all_tiers_passed = all(t["all_correct"] for t in tiers)
    return {
        "experiment": "controlled_launch_config_size_comparison",
        "simulation_notice": (
            "Static local schema validation only; no subprocesses are spawned and "
            "no cloud service, hardware timing, or ML model accuracy is claimed."
        ),
        "all_tiers_passed": all_tiers_passed,
        "tiers": tiers,
        "observed_tradeoff": (
            "Strict per-argument and per-env-key validation scales linearly in rule "
            "checks (4 base checks + |args| + |env|) and grows redacted summary byte "
            "size with explicit key listings, trading compact raw command strings for "
            "unambiguous argument boundaries and 100% secret value redaction."
        ),
    }


def verify_report_assertion(result: ValidationResult, expected_valid: bool) -> None:
    """Strict assertion helper that raises ValueError on a wrong validation outcome."""
    if result.valid != expected_valid:
        raise ValueError(
            f"Contract mismatch: expected valid={expected_valid}, got valid={result.valid}"
        )
    if result.process_launched:
        raise ValueError("Safety violation: validator must never launch a process")


def main() -> int:
    sample_fixture = {
        "command": "npx",
        "args": ["http-server", "./dist", "--port", "8080"],
        "env": {
            "API_TOKEN": "super-secret-dev-token",
            "NODE_ENV": "development",
        },
    }
    sample_result = validate_launch_config(sample_fixture)
    verify_report_assertion(sample_result, expected_valid=True)

    experiment_report = evaluate_experiment()
    if not experiment_report["all_tiers_passed"]:
        print("Evaluation experiment failed!", file=sys.stderr)
        return 1

    output = {
        "sample_validation": sample_result.to_dict(),
        "evaluation_experiment": experiment_report,
    }
    print(json.dumps(output, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
