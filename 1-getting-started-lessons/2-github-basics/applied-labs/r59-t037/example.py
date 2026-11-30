"""Training-only mean imputation worked example (R59-T037).

Demonstrates strict fit/transform separation on a small local numeric fixture
using only the Python 3 standard library, preventing validation data leakage.
"""

from __future__ import annotations

from typing import Sequence


class TrainingOnlyMeanImputer:
    """Imputes missing (None) values using only the mean fitted on training data."""

    def __init__(self) -> None:
        self.mean_: float | None = None

    def fit(self, values: Sequence[float | None]) -> "TrainingOnlyMeanImputer":
        """Compute and store the mean from non-missing training observations."""
        observed = [v for v in values if v is not None]
        if not observed:
            raise ValueError(
                "Training input must contain at least one non-missing observation."
            )
        self.mean_ = sum(observed) / len(observed)
        return self

    def transform(self, values: Sequence[float | None]) -> list[float]:
        """Replace None values using the stored training mean without refitting."""
        if self.mean_ is None:
            raise RuntimeError(
                "Imputer must be fitted on training data before calling transform()."
            )
        return [self.mean_ if v is None else v for v in values]

    def fit_transform(self, values: Sequence[float | None]) -> list[float]:
        """Fit on training values and transform those same training values."""
        return self.fit(values).transform(values)


def run_worked_example() -> dict[str, object]:
    """Execute the canonical R59-T037 worked example on local fixtures."""
    train = [2, None, 4]
    validation = [100, None]

    imputer = TrainingOnlyMeanImputer()
    imputer.fit(train)
    imputed_train = imputer.transform(train)
    imputed_validation = imputer.transform(validation)

    return {
        "train_input": train,
        "fitted_mean": imputer.mean_,
        "imputed_train": imputed_train,
        "validation_input": validation,
        "imputed_validation": imputed_validation,
    }


if __name__ == "__main__":
    result = run_worked_example()
    print(f"train_input={result['train_input']}")
    print(f"fitted_mean={result['fitted_mean']}")
    print(f"imputed_train={result['imputed_train']}")
    print(f"validation_input={result['validation_input']}")
    print(f"imputed_validation={result['imputed_validation']}")
