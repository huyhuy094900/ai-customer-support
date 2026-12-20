"""Run with: uv run python -m evals.test_reply_retry (no network calls)."""

from unittest.mock import patch

from pydantic_ai.exceptions import ModelAPIError
from pydantic_ai.messages import ModelResponse, ToolCallPart
from pydantic_ai.models.function import FunctionModel

from app.ai.agent import support_agent, write_reply
from app.ai.decide import decide
from app.ai.schemas import Classification


def check(flags: list[bool | None], expected_calls: int, expected_flag: bool) -> None:
    calls = []

    def model(messages, info):
        calls.append(messages)
        flag = flags[min(len(calls) - 1, len(flags) - 1)]
        if flag is None:
            raise ModelAPIError("test", "unavailable")
        return ModelResponse(parts=[ToolCallPart(info.output_tools[0].name, {
            "action": "reply", "reply": "Please send your order number.",
            "reasoning": "Details needed", "enough_information": True,
            "promises_an_action": flag, "issue": None,
        })])

    with support_agent.override(model=FunctionModel(model)):
        result = write_reply("Customer needs help", "shelving")
    assert len(calls) == expected_calls
    assert result.promises_an_action is expected_flag
    classification = Classification(section="shelving", language="English", needs_human=False,
                                    reason="Covered", acknowledgement="A colleague will respond.")
    with patch("app.ai.decide.classify", return_value=classification), \
         patch("app.ai.decide.write_reply", return_value=result):
        decision = decide("Customer needs help")
    assert decision.action == ("escalate" if expected_flag else "reply")
    if expected_calls == 2:
        assert any("Customer needs help" in str(message) for message in calls[1])


if __name__ == "__main__":
    check([False], 1, False)
    check([True, False], 2, False)
    check([True, True], 2, True)  # decide() still escalates unsafe drafts.
    check([True, None], 2, True)  # A failed rewrite preserves the flagged draft.
    print("Reply rewrite checks passed.")
