"""Run with: uv run python -m evals.test_classifier_reference (no network calls)."""

from unittest.mock import patch

from pydantic_ai.messages import ModelResponse, ToolCallPart
from pydantic_ai.models.function import FunctionModel

from app.ai.classifier import classifier, classify


def run(entries, expected):
    def model(messages, info):
        prompt = str(messages)
        assert expected in prompt
        assert "Customer message" in prompt
        return ModelResponse(parts=[ToolCallPart(info.output_tools[0].name, {
            "section": "shelving", "language": "English", "needs_human": False,
            "reason": "Covered", "acknowledgement": "A colleague will reply.",
        })])

    with patch("app.ai.classifier.db.get_section", return_value=entries), \
         classifier.override(model=FunctionModel(model)):
        assert classify("Customer message").section == "shelving"


if __name__ == "__main__":
    run([{"title": "Models and finishes", "content": "Example model: shelf"}], "Example model: shelf")
    run([], "Shelving product reference:")
    print("Classifier reference checks passed.")
