"""Regression tests for training-only mean imputation (R59-T037)."""

import importlib.util
import pathlib
import subprocess
import sys
import unittest

MODULE_PATH = pathlib.Path(__file__).resolve().with_name("example.py")
SPEC = importlib.util.spec_from_file_location("r59_t037_example", MODULE_PATH)
assert SPEC is not None and SPEC.loader is not None
example = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(example)

TrainingOnlyMeanImputer = example.TrainingOnlyMeanImputer
run_worked_example = example.run_worked_example


class TestTrainingOnlyMeanImputer(unittest.TestCase):
    """Covers normal, boundary, and failure paths for fit/transform separation."""

    def test_canonical_worked_example_prevents_validation_leakage(self) -> None:
        train = [2, None, 4]
        validation = [100, None]

        imputer = TrainingOnlyMeanImputer()
        imputer.fit(train)

        self.assertEqual(imputer.mean_, 3.0)
        self.assertEqual(imputer.transform(train), [2, 3.0, 4])

        imputed_validation = imputer.transform(validation)
        self.assertEqual(imputed_validation, [100, 3.0])
        self.assertNotEqual(imputed_validation, [100, 100])
        # Inputs must not be mutated in place
        self.assertEqual(train, [2, None, 4])
        self.assertEqual(validation, [100, None])

    def test_run_worked_example_output(self) -> None:
        result = run_worked_example()
        self.assertEqual(result["fitted_mean"], 3.0)
        self.assertEqual(result["imputed_train"], [2, 3.0, 4])
        self.assertEqual(result["imputed_validation"], [100, 3.0])

    def test_cli_execution_in_fresh_process(self) -> None:
        proc = subprocess.run(
            [sys.executable, str(MODULE_PATH)],
            capture_output=True,
            text=True,
            check=True,
        )
        self.assertIn("fitted_mean=3.0", proc.stdout)
        self.assertIn("imputed_validation=[100, 3.0]", proc.stdout)

    def test_boundary_single_observed_and_repeated_transforms(self) -> None:
        imputer = TrainingOnlyMeanImputer()
        imputer.fit([None, 7, None])
        self.assertEqual(imputer.mean_, 7.0)
        self.assertEqual(imputer.transform([10, 20]), [10, 20])
        self.assertEqual(imputer.transform([]), [])
        # Re-transforming another batch does not refit
        self.assertEqual(imputer.transform([500, None]), [500, 7.0])
        self.assertEqual(imputer.mean_, 7.0)

    def test_boundary_negative_and_float_values(self) -> None:
        imputer = TrainingOnlyMeanImputer()
        imputed = imputer.fit_transform([-2.0, None, 6.0])
        self.assertEqual(imputer.mean_, 2.0)
        self.assertEqual(imputed, [-2.0, 2.0, 6.0])

    def test_failure_all_missing_training_input_rejected(self) -> None:
        imputer = TrainingOnlyMeanImputer()
        with self.assertRaises(ValueError):
            imputer.fit([None, None])

    def test_failure_empty_training_input_rejected(self) -> None:
        imputer = TrainingOnlyMeanImputer()
        with self.assertRaises(ValueError):
            imputer.fit([])

    def test_failure_transform_before_fit_rejected(self) -> None:
        imputer = TrainingOnlyMeanImputer()
        with self.assertRaises(RuntimeError):
            imputer.transform([100, None])


if __name__ == "__main__":
    unittest.main()
