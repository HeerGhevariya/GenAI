import os
from typing import Any

from dotenv import load_dotenv
from openai import AsyncOpenAI

load_dotenv(override=True)

NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY", "").strip()
NVIDIA_BASE_URL = os.getenv("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1").strip()
NVIDIA_MODEL = (
    os.getenv("NVIDIA_MODEL", "moonshotai/kimi-k2.5").strip()
    or "moonshotai/kimi-k2.5"
)

if not NVIDIA_API_KEY:
    print("CRITICAL: NVIDIA_API_KEY not found in .env file")
else:
    print(f"NVIDIA API key loaded: {NVIDIA_API_KEY[:12]}...")
    print(f"NVIDIA model: {NVIDIA_MODEL}")

client = AsyncOpenAI(api_key=NVIDIA_API_KEY, base_url=NVIDIA_BASE_URL)


async def nvidia_chat_completion(
    messages: list[dict[str, Any]],
    *,
    max_tokens: int,
    temperature: float,
    top_p: float,
    timeout: float,
    model: str | None = None,
    stream: bool = False,
    include_thinking: bool = True,
    extra_body: dict[str, Any] | None = None,
) -> Any:
    request_extra: dict[str, Any] = extra_body.copy() if extra_body else {}
    if include_thinking and "chat_template_kwargs" not in request_extra:
        request_extra["chat_template_kwargs"] = {"thinking": True}

    return await client.chat.completions.create(
        model=model or NVIDIA_MODEL,
        messages=messages,
        max_tokens=max_tokens,
        temperature=temperature,
        top_p=top_p,
        stream=stream,
        timeout=timeout,
        extra_body=request_extra or None,
    )
