# Hello-world contract

The canonical Hello World specification has one enabled case. Its `property`
is `hello`, its input is the empty object, and its exact expected greeting is
`Hello, World!`.

| Property | Input | Expected output |
|---|---|---|
| `hello` | `{}` | `Hello, World!` |

This is the complete current contract. The specification does not define
behavior for extra inputs, missing or null values, alternate casing,
punctuation, or other greetings. Those behaviors are unspecified; do not treat
the single case as evidence for additional requirements.

The exercise reference is
`exercism/sqlite/exercises/practice/hello-world/.meta/example.sql`; the
canonical case is maintained in
`exercism/problem-specifications/exercises/hello-world/canonical-data.json`.
The saved local check runs the configured test with the reference substituted
only in a temporary copy. Run it with `python3 work/R08-T050/check.py`.

The learner hint in the captured exercise snapshot gives a short walkthrough:
the test calls the `hello` property with no arguments, and the result is the
exact greeting string. Verification details are in `work/R08-T050/evidence.txt`.
