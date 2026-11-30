#!/usr/bin/env python3

"""Run the reusable word-count course check against the captured exercise."""

import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
CHECKER = ROOT / "tools" / "course_checks" / "r08-t052.py"
EXERCISE = Path(__file__).resolve().parent / "exercise"

result = subprocess.run(
    [sys.executable, str(CHECKER), "--exercise", str(EXERCISE)],
    check=False,
)
raise SystemExit(result.returncode)
