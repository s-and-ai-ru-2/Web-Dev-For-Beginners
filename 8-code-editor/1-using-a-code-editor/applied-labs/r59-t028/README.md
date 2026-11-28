# Applied Lab R59-T028: Client-Configuration Validation & Evaluation Experiment

**Lesson:** [Using a Code Editor: Mastering VSCode.dev](../../README.md)  
**Student:** Rounak Chhablani (`2601010293`)  
**Task ID:** `R59-T028`

## How This Example Connects to the Lesson (and Where Its Simplifications Stop)

When working across browser and desktop workspaces (such as VSCode.dev, `.vscode/launch.json`, or project task configs committed through Source Control), developers define local server-launch configurations specifying an executable `command`, an explicit `args` array, and `env` keys. Two mistakes commonly cause bugs or leaks when editing workspace files:

1. **Blurred argument boundaries:** Writing `"args": "server.js --port 3000"` as a single shell string instead of `["server.js", "--port", "3000"]` introduces shell-splitting ambiguity.
2. **Accidental secret exposure:** Logging or committing launch diagnostics that include raw `env` secret values instead of redacting them.

**Scope & Simulation Boundaries:**
- This lab is a **pure static, in-memory Python 3 standard-library simulation**.
- It **never spawns a subprocess**, opens network sockets, or connects to live VSCode.dev / GitHub cloud services.
- Metrics reported in the evaluation experiment measure deterministic contract rule checks, redaction coverage, and serialized summary size on local fixtures—they make **no claims** about real hardware latency, cloud runtime behavior, or trained-model accuracy.

## Contract

`validate_launch_config(config)` enforces:
- `command`: Required non-empty `str`. Missing or blank `command` fails (`MISSING_COMMAND`).
- `args`: Required `list[str]`. Passing a single `str` fails (`ARGS_NOT_ARRAY`).
- `env`: Required `dict[str, str]` with explicit `UPPER_SNAKE_CASE` identifier keys (`^[A-Z_][A-Z0-9_]*$`).
- Valid configurations produce a summary where every value in `env` is replaced with `"[REDACTED]"` and `process_launched` is `False`.

## Controlled Evaluation Experiment (Three Input Sizes)

`evaluate_experiment()` compares three controlled valid configurations paired with missing-command and string-args negative probes:

| Tier | `arg_count` | `env_key_count` | Rule Checks (`4 + \|args\| + \|env\|`) | Summary Size (bytes) | Redaction Rate | Contract Cases |
|---|---:|---:|---:|---:|---:|---:|
| `small_2args_1env` | 2 | 1 | 7 | 208 | 1.0 | 3/3 |
| `medium_6args_4env` | 6 | 4 | 14 | 401 | 1.0 | 3/3 |
| `large_12args_10env` | 12 | 10 | 26 | 939 | 1.0 | 3/3 |

**Observed Trade-off:** Validating every argument element and explicit environment key name adds linear validation checks (`4 + |args| + |env|`) and increases summary JSON payload size as explicit key names are listed, trading compact raw command strings for deterministic argument boundaries and 100% secret redaction.

## Prerequisites & Exact Invocation

**Prerequisites:** Python 3 standard library only (local checkout).

Run the automated test suite from the repository root:

```bash
python3 -m unittest discover -s 8-code-editor/1-using-a-code-editor/applied-labs/r59-t028 -p "test_*.py"
```

Run the standalone CLI example and controlled evaluation experiment:

```bash
python3 8-code-editor/1-using-a-code-editor/applied-labs/r59-t028/example.py
```
