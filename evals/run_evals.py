import asyncio
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

from pydantic_evals import Case, Dataset
from pydantic_evals.evaluators import Evaluator, EvaluatorContext

from app.ai.decide import decide
from app.ai.schemas import Decision
from evals.golden_emails import GOLDEN_EMAILS


@dataclass
class SectionMatches(Evaluator):
    def evaluate(self, ctx: EvaluatorContext) -> bool:
        return ctx.output.section == ctx.expected_output["section"]


@dataclass
class ActionMatches(Evaluator):
    def evaluate(self, ctx: EvaluatorContext) -> bool:
        return ctx.output.action == ctx.expected_output["action"]


def run_pipeline(email: str) -> Decision:
    return decide(email)


dataset = Dataset(
    name="golden-emails",
    cases=[
        Case(
            name=case["name"],
            inputs=case["email"],
            expected_output={"section": case["section"], "action": case["action"]},
        )
        for case in GOLDEN_EMAILS
    ],
    evaluators=[SectionMatches(), ActionMatches()],
)


async def evaluate():
    # ponytail: One worker keeps shared async clients on one loop; use an async pipeline for parallelism.
    with ThreadPoolExecutor(max_workers=1) as executor:
        loop = asyncio.get_running_loop()

        async def run_on_worker(email: str) -> Decision:
            return await loop.run_in_executor(executor, run_pipeline, email)

        return await dataset.evaluate(run_on_worker, max_concurrency=1)


if __name__ == "__main__":
    report = asyncio.run(evaluate())
    report.print(include_input=False, include_output=True, include_durations=False, include_error_stacktrace=True)
    print(f"Completed: {len(report.cases)}/{len(dataset.cases)}; execution errors: {len(report.failures)}")
    if report.failures or report.report_evaluator_failures or any(
        case.evaluator_failures or not all(result.value for result in case.assertions.values())
        for case in report.cases
    ):
        raise SystemExit(1)
