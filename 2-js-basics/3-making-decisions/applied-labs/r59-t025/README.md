# Applied Lab R59-T025: Security Scenario Rubric Checker

**Topic:** JavaScript Basics: Making Decisions (`2-js-basics/3-making-decisions`)  
**Student:** Vivek Thakur (2601010392)

## Overview

This lab demonstrates how decision-making and conditional logic (such as `if`, `if-else`, and comparison operators) apply to automated security rubric evaluation.

In security modeling and decision-making, an application or team evaluates threat scenarios characterized by:
- **Asset**: The critical system or data asset being guarded.
- **Threat**: The adversarial action or vulnerability.
- **Control**: The technical decision mechanism (e.g., conditional validation, authentication check, rate limiter) employed to mitigate the threat.
- **Residual Risk**: The evaluated level of risk remaining after the control is enforced.

## Rubric Contract

The rubric checker evaluates structural completeness and threat-control alignment:
1. **PASS (`COMPLETE_AND_RELEVANT`)**: All 4 required fields are present and non-empty, and the control implements relevant mitigation logic addressing the specified threat.
2. **FAIL (`MISSING_ASSET` / missing required fields)**: The scenario is missing an asset or required field. The automated evaluation immediately fails.
3. **REVIEW (`UNRELATED_CONTROL`)**: All fields are present, but the mitigation control has no logical relation to the named threat (e.g., using GZIP compression to mitigate SQL injection). The automated checker flags this for human pedagogical review.

## Three Worked Scenarios

### Scenario 1: Route Authorization Decision (PASS)
- **Asset**: Bank Customer Account Dashboard
- **Threat**: Unauthorized direct navigation to protected banking route without active session
- **Control**: Evaluate session token state using JavaScript `if (!session.token) { redirectToLogin(); }` decision statement before rendering dashboard component
- **Residual Risk**: Low: Client-side routing check must be complemented by backend API token verification
- **Result**: `PASS`

### Scenario 2: Failed Login Rate Limiter (FAIL)
- **Asset**: `[EMPTY]` (deliberately omitted)
- **Threat**: Automated credential stuffing against login form
- **Control**: Track failed attempts with `if (failedAttempts >= 5) { disableSubmitFor(300); }` decision logic
- **Residual Risk**: Medium: Attacker can clear local client state unless rate limiting is also enforced server-side
- **Result**: `FAIL` (`MISSING_ASSET`)

### Scenario 3: Unrelated Mitigation (REVIEW)
- **Asset**: User Profile Database Records
- **Threat**: SQL injection or script injection through unrestricted user profile text fields
- **Control**: Apply CSS animation easing and GZIP compression when delivering client static bundles
- **Residual Risk**: High: GZIP compression and animations do not mitigate script or SQL injection vulnerabilities
- **Result**: `REVIEW` (`UNRELATED_CONTROL`)

## Automated Check

Run the regression suite from the repository root:
```bash
python3 -m unittest discover -s 2-js-basics/3-making-decisions/applied-labs/r59-t025 -p "test_*.py" -v
```

To run the standalone CLI tool:
```bash
python3 2-js-basics/3-making-decisions/applied-labs/r59-t025/example.py
```
