import asyncio
import os
import traceback

import httpx
from dotenv import load_dotenv

from whatsapp.session import get_session
from whatsapp.handler import handle_incoming_message
from database.db import init_db, close_db


load_dotenv(override=True)


async def test_database_connection() -> None:
    session_doc = await get_session("+919924358593")
    assert session_doc is not None
    print("✅ Database: PASS")


async def test_chat_api_call() -> None:
    async with httpx.AsyncClient(follow_redirects=True, timeout=60.0) as client:
        response = await client.post(
            "http://localhost:8080/chat",
            json={
                "message": "Namaste mujhe kheti ke baare mein batao",
                "session_id": "wa_919924358593",
                "language": "hi",
                "location": "Surat",
            },
        )

    assert response.status_code == 200, f"status={response.status_code}, body={response.text[:200]}"
    payload = response.json()
    assert "reply" in payload, f"missing reply key, keys={list(payload.keys())}"
    print("✅ Chat API: PASS")
    print("Reply preview:", payload["reply"][:100])


def test_whatsapp_token_loaded() -> None:
    token = os.getenv("WHATSAPP_TOKEN")
    assert token and len(token) > 20
    print("✅ Token: PASS")


async def test_simulated_webhook_message() -> None:
    payload = {
        "entry": [
            {
                "changes": [
                    {
                        "value": {
                            "messages": [
                                {
                                    "from": "919924358593",
                                    "type": "text",
                                    "text": {"body": "Namaste"},
                                }
                            ]
                        }
                    }
                ]
            }
        ]
    }

    await handle_incoming_message(payload)
    print("✅ Webhook handler: PASS")


async def main() -> None:
    await init_db()

    tests = [
        ("Database", test_database_connection),
        ("Chat API", test_chat_api_call),
        ("Token", test_whatsapp_token_loaded),
        ("Webhook handler", test_simulated_webhook_message),
    ]

    failures = []
    for name, fn in tests:
        try:
            result = fn()
            if asyncio.iscoroutine(result):
                await result
        except Exception as exc:
            print(f"❌ {name}: FAIL")
            print(f"   {type(exc).__name__}: {exc}")
            traceback.print_exc()
            failures.append(name)

    if failures:
        print("\nSummary: FAIL")
        print("Failed tests:", ", ".join(failures))
        await close_db()
        raise SystemExit(1)

    print("\nSummary: PASS")
    await close_db()


if __name__ == "__main__":
    asyncio.run(main())
