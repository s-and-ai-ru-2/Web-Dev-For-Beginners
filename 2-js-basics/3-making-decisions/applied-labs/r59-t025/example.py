"""
Security Scenario Rubric Checker - Applied Lab R59-T025
Curriculum: Web-Dev-For-Beginners: 2-js-basics/3-making-decisions

This module defines a structured security scenario rubric and an automated evaluator.
It evaluates scenarios defined by:
  - asset: The critical data or system resource being protected
  - threat: The security vulnerability or adversarial action
  - control: The mitigation strategy (implemented via conditional/decision logic)
  - residual_risk: The remaining risk after control application

Rubric Rules:
1. Complete scenario with relevant control -> PASS
2. Scenario missing required fields (e.g., missing asset) -> FAIL
3. Scenario where control is unrelated to the named threat -> REVIEW
"""

import sys
import json
from dataclasses import dataclass, asdict
from typing import Dict, Any, List, Optional


@dataclass
class SecurityScenario:
    scenario_id: str
    asset: Optional[str]
    threat: Optional[str]
    control: Optional[str]
    residual_risk: Optional[str]
    lesson_topic: str = "2-js-basics/3-making-decisions"


# Domain keywords mapped between threat vectors and expected control strategies
THREAT_CONTROL_DOMAINS = {
    "auth": {
        "threat_keywords": ["unauthorized", "session", "hijack", "access", "bypass", "impersonat", "login", "route"],
        "control_keywords": ["session", "token", "redirect", "auth", "login", "credential", "check", "if", "verify", "role", "permission"]
    },
    "brute_force": {
        "threat_keywords": ["brute force", "stuffing", "guessing", "repeated", "credential stuffing", "flood"],
        "control_keywords": ["rate limit", "attempts", "lockout", "counter", "delay", "throttle", "cooldown", "disable"]
    },
    "injection": {
        "threat_keywords": ["sql injection", "injection", "script injection", "xss", "tampering", "malicious payload"],
        "control_keywords": ["sanitize", "escape", "validate", "parameterize", "encode", "allowlist", "regex", "whitelist", "filter"]
    },
    "data_exposure": {
        "threat_keywords": ["leak", "exposure", "plain text", "unencrypted", "eavesdropping", "sniffing"],
        "control_keywords": ["encrypt", "hash", "tls", "https", "mask", "salt", "obfuscate"]
    }
}


class RubricChecker:
    @staticmethod
    def evaluate_scenario(scenario: SecurityScenario) -> Dict[str, Any]:
        """
        Evaluates a single scenario against structural completeness and threat-control relevance.
        """
        # Step 1: Check required fields completeness
        if not scenario.asset or not scenario.asset.strip():
            return {
                "scenario_id": scenario.scenario_id,
                "status": "FAIL",
                "code": "MISSING_ASSET",
                "message": "Scenario failed structural rubric: 'asset' field is missing or empty."
            }

        if not scenario.threat or not scenario.threat.strip():
            return {
                "scenario_id": scenario.scenario_id,
                "status": "FAIL",
                "code": "MISSING_THREAT",
                "message": "Scenario failed structural rubric: 'threat' field is missing or empty."
            }

        if not scenario.control or not scenario.control.strip():
            return {
                "scenario_id": scenario.scenario_id,
                "status": "FAIL",
                "code": "MISSING_CONTROL",
                "message": "Scenario failed structural rubric: 'control' field is missing or empty."
            }

        if not scenario.residual_risk or not scenario.residual_risk.strip():
            return {
                "scenario_id": scenario.scenario_id,
                "status": "FAIL",
                "code": "MISSING_RESIDUAL_RISK",
                "message": "Scenario failed structural rubric: 'residual_risk' field is missing or empty."
            }

        # Step 2: Evaluate threat-control alignment
        threat_lower = scenario.threat.lower()
        control_lower = scenario.control.lower()

        # Identify which threat domains are indicated by the threat description
        matching_domains = []
        for domain_name, domain_data in THREAT_CONTROL_DOMAINS.items():
            if any(k in threat_lower for k in domain_data["threat_keywords"]):
                matching_domains.append((domain_name, domain_data))

        if matching_domains:
            # Check if the control includes relevant mitigation terms for at least one matched domain
            control_addresses_threat = False
            for _, domain_data in matching_domains:
                if any(k in control_lower for k in domain_data["control_keywords"]):
                    control_addresses_threat = True
                    break

            if not control_addresses_threat:
                return {
                    "scenario_id": scenario.scenario_id,
                    "status": "REVIEW",
                    "code": "UNRELATED_CONTROL",
                    "message": (
                        f"Control appears unrelated to named threat '{scenario.threat}'. "
                        "Automated check flagged this scenario for human pedagogical review."
                    )
                }

        # Step 3: Complete scenario with relevant control passes structural check
        return {
            "scenario_id": scenario.scenario_id,
            "status": "PASS",
            "code": "COMPLETE_AND_RELEVANT",
            "message": "Scenario satisfies structural rubric: complete fields and relevant conditional control logic."
        }


def get_standard_scenarios() -> List[SecurityScenario]:
    """Returns the three canonical scenarios tied to 2-js-basics/3-making-decisions."""
    return [
        SecurityScenario(
            scenario_id="SCENARIO-01-AUTH-DECISION",
            asset="Bank Customer Account Dashboard",
            threat="Unauthorized direct navigation to protected banking route without active session",
            control="Evaluate session token state using JavaScript if (!session.token) { redirectToLogin(); } decision statement before rendering dashboard component",
            residual_risk="Low: Client-side routing check must be complemented by backend API token verification"
        ),
        SecurityScenario(
            scenario_id="SCENARIO-02-FAILED-LOGIN-LIMIT",
            asset="",  # Deliberately missing asset to demonstrate FAIL
            threat="Automated credential stuffing against login form",
            control="Track failed attempts with if (failedAttempts >= 5) { disableSubmitFor(300); } decision logic",
            residual_risk="Medium: Attacker can clear local client state unless rate limiting is also enforced server-side"
        ),
        SecurityScenario(
            scenario_id="SCENARIO-03-UNRELATED-MITIGATION",
            asset="User Profile Database Records",
            threat="SQL injection or script injection through unrestricted user profile text fields",
            control="Apply CSS animation easing and GZIP compression when delivering client static bundles",
            residual_risk="High: GZIP compression and animations do not mitigate script or SQL injection vulnerabilities"
        )
    ]


def run_scenarios(scenarios: Optional[List[SecurityScenario]] = None) -> List[Dict[str, Any]]:
    if scenarios is None:
        scenarios = get_standard_scenarios()
    return [RubricChecker.evaluate_scenario(s) for s in scenarios]


def main():
    scenarios = get_standard_scenarios()
    results = run_scenarios(scenarios)

    print("======================================================================")
    print("Security Scenario Rubric Checker — R59-T025 Worked Example")
    print("Lesson: 2-js-basics/3-making-decisions (Conditional Logic)")
    print("======================================================================\n")

    for s, r in zip(scenarios, results):
        print(f"Scenario ID: {s.scenario_id}")
        print(f"  - Asset:         {s.asset or '[MISSING]'}")
        print(f"  - Threat:        {s.threat}")
        print(f"  - Control:       {s.control}")
        print(f"  - Residual Risk: {s.residual_risk}")
        print(f"  -> Result:       [{r['status']}] ({r['code']}): {r['message']}\n")

    summary = {
        "total": len(results),
        "pass": sum(1 for r in results if r["status"] == "PASS"),
        "fail": sum(1 for r in results if r["status"] == "FAIL"),
        "review": sum(1 for r in results if r["status"] == "REVIEW")
    }
    print("Summary:")
    print(f"  Total Scenarios: {summary['total']}")
    print(f"  PASS:            {summary['pass']}")
    print(f"  FAIL:            {summary['fail']}")
    print(f"  REVIEW:          {summary['review']}")
    print("======================================================================")


if __name__ == "__main__":
    main()
