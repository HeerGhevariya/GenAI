import asyncio
import httpx


async def test_chat_api():
    print("Testing /chat endpoint...")
    async with httpx.AsyncClient(follow_redirects=True) as c:
        r = await c.post(
            "http://localhost:8080/chat",
            json={
                "message": "Namaste mujhe kheti ke baare mein batao",
                "session_id": "wa_test_919924358593",
                "language": "hi",
                "location": "Surat",
                "whatsapp_mode": True,
            },
            timeout=60.0,
        )
        print(f"Status: {r.status_code}")
        if r.status_code == 200:
            data = r.json()
            print(f"Reply: {data.get('reply', 'NO REPLY KEY')[:100]}")
            print("✅ Chat API working!")
        else:
            print(f"❌ Error: {r.text[:200]}")


async def test_session():
    print("\nTesting session module...")
    from whatsapp.session import get_session, set_chat_state

    session = await get_session("+919924358593")
    print(f"Session: {session}")
    await set_chat_state("+919924358593", "active")
    print("✅ Session working!")


async def main():
    await test_chat_api()
    await test_session()


if __name__ == "__main__":
    asyncio.run(main())
