"""Run with: uv run python -m evals.test_evals (no model or database calls)."""

from app.ai.schemas import Decision
from evals.run_evals import dataset


if __name__ == "__main__":
    expected = {case.inputs: case.expected_output for case in dataset.cases}
    assert len(expected) == 18

    def fake_pipeline(email: str) -> Decision:
        case = expected[email]
        return Decision(action=case["action"], section=case["section"], reply="test", reason="test")

    report = dataset.evaluate_sync(fake_pipeline, max_concurrency=4)
    assert len(report.cases) == 18
    assert all(all(result.value for result in case.assertions.values()) for case in report.cases)
    print("All 18 evaluation cases passed with mock decisions.")
