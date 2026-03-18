"""
Weather service using the OpenWeatherMap free API.
Returns current weather for a given location string.
"""

import os
from typing import Optional

import httpx
from dotenv import load_dotenv

load_dotenv()

OPENWEATHER_API_KEY = os.getenv("OPENWEATHER_API_KEY", "")
OPENWEATHER_URL = "https://api.openweathermap.org/data/2.5/weather"


async def get_weather(location: str) -> Optional[dict]:
    """
    Fetch current weather for *location* from OpenWeatherMap.

    Returns a dict like::

        {"temp": 32, "humidity": 80, "description": "partly cloudy", "city": "Valsad"}

    Returns ``None`` silently on any failure (missing key, network error, etc.).
    """
    if not location or not location.strip():
        return None

    if not OPENWEATHER_API_KEY:
        print("⚠️  OPENWEATHER_API_KEY not set – skipping weather lookup.")
        return None

    try:
        params = {
            "q": location.strip(),
            "appid": OPENWEATHER_API_KEY,
            "units": "metric",
            "lang": "en",
        }
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(OPENWEATHER_URL, params=params)
            response.raise_for_status()
            data = response.json()

        weather_info = {
            "temp": round(data["main"]["temp"]),
            "humidity": data["main"]["humidity"],
            "description": data["weather"][0]["description"] if data.get("weather") else "N/A",
            "city": data.get("name", location),
        }
        return weather_info

    except Exception as exc:
        print(f"⚠️  Weather API error for '{location}': {exc}")
        return None
