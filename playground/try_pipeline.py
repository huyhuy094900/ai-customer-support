import sys
from pathlib import Path

import nest_asyncio

sys.path.append(str(Path(__file__).resolve().parents[1]))
nest_asyncio.apply()

from app.ai.decide import decide

question = "Panel HP-S3-04 is cracked. My order number is 112-4839201-5528341."
decision = decide(question)
print(decision.model_dump_json(indent=2))
