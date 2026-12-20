"""Run with: uv run python -m evals.test_evals (no model or database calls)."""

import asyncio
import threading
from unittest.mock import patch

import httpx2
from pydantic_ai import Agent
from pydantic_ai.exceptions import ModelConnectionError, ModelHTTPError
from pydantic_ai.models.openai import OpenAIChatModel
from pydantic_ai.models.test import TestModel
from pydantic_ai.providers.openai import OpenAIProvider

from app.ai.schemas import Decision
from evals.run_evals import dataset, evaluate


if __name__ == "__main__":
    expected = {case.inputs: case.expected_output for case in dataset.cases}
    assert len(expected) == 18

    def fake_pipeline(email: str) -> Decision:
        case = expected[email]
        return Decision(action=case["action"], section=case["section"], reply="test", reason="test")

    report = dataset.evaluate_sync(fake_pipeline, max_concurrency=4)
    assert len(report.cases) == 18
    assert all(all(result.value for result in case.assertions.values()) for case in report.cases)
    worker_ids = set()
    loops = set()
    test_agent = Agent(TestModel())

    def fake_worker(email: str) -> Decision:
        worker_ids.add(threading.get_ident())
        test_agent.run_sync("test")
        loops.add(asyncio.get_event_loop())
        return fake_pipeline(email)

    with patch("evals.run_evals.run_pipeline", fake_worker):
        report = asyncio.run(evaluate())
    assert not report.failures and len(report.cases) == 18
    assert len(worker_ids) == len(loops) == 1
    assert all(all(result.value for result in case.assertions.values()) for case in report.cases)

    async def check_api_retries(status: int | None, expected_attempts: int):
        attempts = []

        async def fail(request):
            attempts.append(request)
            if status is None:
                raise httpx2.ConnectError("connection refused", request=request)
            return httpx2.Response(status, json={"error": {"message": "unavailable"}})

        async with httpx2.AsyncClient(transport=httpx2.MockTransport(fail)) as client:
            agent = Agent(OpenAIChatModel("test", provider=OpenAIProvider(
                base_url="https://example.com/v1", api_key="test", http_client=client
            )))
            try:
                await agent.run("test")
            except ModelHTTPError as error:
                assert error.status_code == status
            except ModelConnectionError:
                assert status is None
            else:
                raise AssertionError(f"Expected an error for {status}")
        assert len(attempts) == expected_attempts

    asyncio.run(check_api_retries(503, 3))
    asyncio.run(check_api_retries(None, 3))
    asyncio.run(check_api_retries(401, 1))
    print("Eval harness and SDK retry checks passed.")
