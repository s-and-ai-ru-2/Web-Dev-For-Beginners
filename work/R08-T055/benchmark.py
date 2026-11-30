#!/usr/bin/env python3

"""Measure the proverb reference over variable-sized input arrays."""

import json
import sqlite3
import statistics
import time
from pathlib import Path


ROOT = Path(__file__).resolve().parent
SOLUTION = (ROOT / "exercise" / ".meta" / "example.sql").read_text(encoding="utf-8")
SIZES = (1, 2, 4, 8, 16, 32, 64, 128, 256)
REPETITIONS = 7


def measure(size: int) -> list[int]:
    strings = [f"word{i:04d}" for i in range(size)]
    encoded = json.dumps(strings)
    durations = []
    for _ in range(REPETITIONS):
        connection = sqlite3.connect(":memory:")
        connection.execute("CREATE TABLE proverb (strings TEXT NOT NULL, result TEXT)")
        connection.execute(
            "INSERT INTO proverb (strings, result) VALUES (?, NULL)",
            (encoded,),
        )
        started = time.perf_counter_ns()
        connection.executescript(SOLUTION)
        elapsed = time.perf_counter_ns() - started
        result = connection.execute("SELECT result FROM proverb").fetchone()[0]
        connection.close()
        if not isinstance(result, str) or len(result.splitlines()) != size:
            raise RuntimeError(f"Incorrect result for input size {size}")
        durations.append(elapsed)
    return durations


def main() -> None:
    print(f"SQLite runtime: {sqlite3.sqlite_version}")
    print(f"Repetitions per size: {REPETITIONS}")
    print("items,median_ms,min_ms,max_ms")
    for size in SIZES:
        samples = measure(size)
        print(
            f"{size},{statistics.median(samples) / 1e6:.6f},"
            f"{min(samples) / 1e6:.6f},{max(samples) / 1e6:.6f}"
        )


if __name__ == "__main__":
    main()
