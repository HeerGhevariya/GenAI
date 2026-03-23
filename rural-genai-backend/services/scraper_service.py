"""
Crop price scraping service for eNAM vs AGMARKNET dashboard.
"""

from __future__ import annotations

import asyncio
import json
import re
import threading
from datetime import datetime, timezone
from typing import Any

from bs4 import BeautifulSoup
from cachetools import TTLCache
from selenium import webdriver
from selenium.common.exceptions import TimeoutException, WebDriverException
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait
from webdriver_manager.chrome import ChromeDriverManager

ENAM_URL = "https://enam.gov.in/web/dashboard/Agm_Enam_ctrl"
CACHE_KEY = "crop_prices_all"
CACHE_TTL_SECONDS = 30 * 60

_cache: TTLCache[str, dict[str, Any]] = TTLCache(maxsize=4, ttl=CACHE_TTL_SECONDS)
_cache_lock = threading.Lock()
_last_scraped_iso: str | None = None


def _to_iso_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _clean_text(value: str | None) -> str:
    if not value:
        return ""
    return " ".join(value.replace("\xa0", " ").strip().split())


def _parse_price(value: str) -> int | None:
    digits = re.sub(r"[^0-9]", "", value)
    return int(digits) if digits else None


def _extract_filter_options(soup: BeautifulSoup, keywords: tuple[str, ...]) -> list[str]:
    seen: set[str] = set()
    collected: list[str] = []

    for select in soup.find_all("select"):
        select_id = _clean_text(select.get("id", "")).lower()
        select_name = _clean_text(select.get("name", "")).lower()
        marker = f"{select_id} {select_name}"
        if not any(keyword in marker for keyword in keywords):
            continue

        for option in select.find_all("option"):
            text = _clean_text(option.get_text(" "))
            if not text or text.startswith("--"):
                continue
            lowered = text.lower()
            if lowered in {"all", "select", "all state", "all commodity"}:
                continue
            if text not in seen:
                seen.add(text)
                collected.append(text)

    return sorted(collected)


def _extract_rows(soup: BeautifulSoup) -> tuple[list[dict[str, Any]], str]:
    rows: list[dict[str, Any]] = []
    trading_date = ""

    date_match = re.search(r"(\d{2}[-/]\d{2}[-/]\d{4})", soup.get_text(" ", strip=True))
    if date_match:
        trading_date = date_match.group(1).replace("/", "-")

    table_rows = soup.select("table tbody tr")
    print(f"[prices] Table rows discovered: {len(table_rows)}")

    for row in table_rows:
        cells = [_clean_text(cell.get_text(" ")) for cell in row.find_all(["td", "th"])]
        cells = [cell for cell in cells if cell]
        if len(cells) < 6:
            continue

        source_raw = cells[0]
        source = "eNAM MANDI" if "enam" in source_raw.lower() else (
            "AGMARKNET" if "agmark" in source_raw.lower() else source_raw
        )

        apmc_name = cells[1] if len(cells) > 1 else ""
        commodity = cells[2] if len(cells) > 2 else ""
        min_price_text = cells[3] if len(cells) > 3 else ""
        modal_price_text = cells[4] if len(cells) > 4 else ""
        max_price_text = cells[5] if len(cells) > 5 else ""

        state_guess = ""
        date_guess = ""

        if len(cells) > 6:
            for value in cells[6:]:
                if re.fullmatch(r"\d{2}[-/]\d{2}[-/]\d{4}", value):
                    date_guess = value.replace("/", "-")
                elif not state_guess:
                    state_guess = value

        row_date = date_guess or trading_date

        rows.append(
            {
                "source": source,
                "apmc_name": apmc_name,
                "commodity": commodity,
                "min_price": _parse_price(min_price_text),
                "modal_price": _parse_price(modal_price_text),
                "max_price": _parse_price(max_price_text),
                "trading_date": row_date,
                "state": state_guess,
            }
        )

    return rows, trading_date


def _normalize_source(value: str) -> str:
    lowered = (value or "").strip().lower()
    if "enam" in lowered:
        return "eNAM MANDI"
    if "agmark" in lowered:
        return "AGMARKNET"
    return value or ""


def _to_row(item: dict[str, Any], trading_date: str) -> dict[str, Any]:
    min_price = int(item.get("ndtd_Min_Price") or 0)
    modal_price = int(item.get("ndtd_Modal_Price") or 0)
    max_price = int(item.get("ndtd_Max_Price") or 0)

    row_date = trading_date
    raw_date = str(item.get("ndtd_trn_date") or "")
    date_match = re.search(r"(\d{4})-(\d{2})-(\d{2})", raw_date)
    if date_match:
        row_date = f"{date_match.group(3)}-{date_match.group(2)}-{date_match.group(1)}"

    return {
        "source": _normalize_source(str(item.get("ndtd_Mandi_type_desc") or item.get("ndtd_Mandi_type") or "")),
        "apmc_name": str(item.get("ndtd_Mandi") or "").strip(),
        "commodity": str(item.get("ndtd_Commodity") or "").strip(),
        "min_price": min_price or None,
        "modal_price": modal_price or None,
        "max_price": max_price or None,
        "trading_date": row_date,
        "state": str(item.get("ndtd_State") or "").strip(),
    }


def _fetch_json_via_browser(driver: webdriver.Chrome, endpoint: str, payload: dict[str, str]) -> dict[str, Any]:
    script = """
const callback = arguments[arguments.length - 1];
const endpoint = arguments[0];
const payload = arguments[1];
const body = new URLSearchParams(payload).toString();

fetch(endpoint, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
    'X-Requested-With': 'XMLHttpRequest',
    'Accept': 'application/json, text/javascript, */*; q=0.01'
  },
  body
})
  .then((res) => res.text())
  .then((text) => callback({ ok: true, text }))
  .catch((err) => callback({ ok: false, error: String(err) }));
"""
    response = driver.execute_async_script(script, endpoint, payload)
    if not isinstance(response, dict):
        return {"status": 500, "data": []}

    if not response.get("ok"):
        print(f"[prices] Browser fetch error for {endpoint}: {response.get('error', 'unknown')}" )
        return {"status": 500, "data": []}

    text = str(response.get("text") or "")
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        print(f"[prices] Non-JSON response from {endpoint}: {text[:140]}")
        return {"status": 500, "data": []}


def _extract_via_dashboard_endpoints(driver: webdriver.Chrome) -> tuple[list[dict[str, Any]], list[str], list[str], str]:
    base_url = str(driver.execute_script("return (document.getElementById('base_url') || {}).value || '';"))
    from_date = str(driver.execute_script("return (document.getElementById('previous_date') || {}).value || '';"))
    to_date = str(driver.execute_script("return (document.getElementById('previous_date') || {}).value || '';"))
    trading_date = str(driver.execute_script("return (document.getElementById('table_mandi_from_date') || {}).textContent || '';"))

    if not base_url:
        raise RuntimeError("Dashboard base URL not found")

    print(f"[prices] Using endpoint mode. base_url={base_url}, from={from_date}, to={to_date}")

    states_json = _fetch_json_via_browser(
        driver,
        f"{base_url}Agm_Enam_ctrl/states_name_live",
        {"fromDate": from_date, "toDate": to_date},
    )
    commodities_json = _fetch_json_via_browser(
        driver,
        f"{base_url}Agm_Enam_ctrl/commodity_names",
        {"fromDate": from_date, "toDate": to_date},
    )

    rows_state_json = _fetch_json_via_browser(
        driver,
        f"{base_url}Agm_Enam_ctrl/trade_data_list",
        {
            "language": "en",
            "stateName": "-- All --",
            "fromDate": from_date,
            "toDate": to_date,
        },
    )
    rows_commodity_json = _fetch_json_via_browser(
        driver,
        f"{base_url}Agm_Enam_ctrl/trade_data_list_1",
        {
            "language": "en",
            "commodity": "-- All --",
            "fromDate": from_date,
            "toDate": to_date,
        },
    )

    state_items = states_json.get("data") or []
    commodity_items = commodities_json.get("data") or []
    rows_state_items = rows_state_json.get("data") or []
    rows_commodity_items = rows_commodity_json.get("data") or []

    states = sorted(
        {
            str(item.get("ndtd_State") or "").strip()
            for item in state_items
            if int(item.get("ndtd_Min_Price") or 0) and int(item.get("ndtd_Max_Price") or 0) and int(item.get("ndtd_Modal_Price") or 0)
        }
    )
    commodities = sorted(
        {
            str(item.get("ndtd_Commodity") or "").strip()
            for item in commodity_items
            if int(item.get("ndtd_Min_Price") or 0) and int(item.get("ndtd_Max_Price") or 0) and int(item.get("ndtd_Modal_Price") or 0)
        }
    )

    merged: list[dict[str, Any]] = []
    seen: set[tuple[str, str, str, int | None, int | None, int | None]] = set()
    for item in rows_commodity_items + rows_state_items:
        row = _to_row(item, trading_date)
        if not row["apmc_name"] or not row["commodity"]:
            continue
        if not row["min_price"] or not row["modal_price"] or not row["max_price"]:
            continue
        key = (
            str(row["source"]),
            str(row["state"]),
            str(row["apmc_name"]),
            row["min_price"],
            row["modal_price"],
            row["max_price"],
        )
        if key in seen:
            continue
        seen.add(key)
        merged.append(row)

    print(
        "[prices] Endpoint mode fetched "
        f"state_rows={len(rows_state_items)}, commodity_rows={len(rows_commodity_items)}, merged={len(merged)}"
    )

    return merged, states, commodities, trading_date


def _scrape_crop_prices() -> dict[str, Any]:
    print("[prices] Starting Selenium scrape...")

    options = Options()
    options.add_argument("--headless")
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    options.add_argument("--window-size=1920,1080")

    driver = None
    try:
        service = Service(ChromeDriverManager().install())
        driver = webdriver.Chrome(service=service, options=options)
        driver.set_page_load_timeout(90)
        driver.get(ENAM_URL)

        wait = WebDriverWait(driver, 30)
        wait.until(EC.presence_of_element_located((By.TAG_NAME, "table")))
        wait.until(lambda d: len(d.find_elements(By.CSS_SELECTOR, "table tbody tr")) > 0)

        # Primary strategy: use the same AJAX endpoints as the page scripts.
        data, states, commodities, trading_date = _extract_via_dashboard_endpoints(driver)

        # Fallback: parse whatever is in DOM if endpoint strategy yields no rows.
        if not data:
            print("[prices] Endpoint mode returned no rows; attempting DOM fallback.")
            html = driver.page_source
            soup = BeautifulSoup(html, "lxml")

            data, trading_date = _extract_rows(soup)
            if not states:
                states = _extract_filter_options(soup, ("state",))
            if not commodities:
                commodities = _extract_filter_options(soup, ("commodity", "commod"))

            if not states:
                states = sorted({item.get("state", "").strip() for item in data if item.get("state")})

            if not commodities:
                commodities = sorted({item.get("commodity", "").strip() for item in data if item.get("commodity")})

        print(f"[prices] Scrape complete. Rows={len(data)}, states={len(states)}, commodities={len(commodities)}")
        return {
            "data": data,
            "states": states,
            "commodities": commodities,
            "trading_date": trading_date,
            "error": "",
        }
    except TimeoutException:
        print("[prices] Timeout while waiting for table.")
        return {
            "data": [],
            "states": [],
            "commodities": [],
            "trading_date": "",
            "error": "Scraping timed out while waiting for the price table.",
        }
    except WebDriverException as exc:
        message = str(exc)
        print(f"[prices] WebDriver error: {message}")
        if "cannot find chrome binary" in message.lower() or "chrome not reachable" in message.lower():
            message = "ChromeDriver not found. Please install Chrome browser on the server."
        return {
            "data": [],
            "states": [],
            "commodities": [],
            "trading_date": "",
            "error": message,
        }
    except Exception as exc:
        message = str(exc)
        print(f"[prices] Unexpected scraping error: {message}")
        return {
            "data": [],
            "states": [],
            "commodities": [],
            "trading_date": "",
            "error": message,
        }
    finally:
        if driver is not None:
            driver.quit()


async def get_crop_prices_payload(force_refresh: bool = False) -> dict[str, Any]:
    """
    Get crop prices with 30-minute TTL cache.
    """
    global _last_scraped_iso

    with _cache_lock:
        cached_payload = _cache.get(CACHE_KEY)

    if cached_payload and not force_refresh:
        print("[prices] Cache hit.")
        return {
            **cached_payload,
            "cached": True,
            "last_updated": _to_iso_now(),
            "last_scraped": _last_scraped_iso or cached_payload.get("last_scraped", ""),
        }

    print("[prices] Cache miss. Fetching fresh data...")
    scraped = await asyncio.to_thread(_scrape_crop_prices)
    now_iso = _to_iso_now()

    payload = {
        "data": scraped.get("data", []),
        "states": scraped.get("states", []),
        "commodities": scraped.get("commodities", []),
        "trading_date": scraped.get("trading_date", ""),
        "error": scraped.get("error", ""),
        "last_scraped": now_iso,
    }

    with _cache_lock:
        _cache[CACHE_KEY] = payload

    _last_scraped_iso = now_iso

    return {
        **payload,
        "cached": False,
        "last_updated": now_iso,
    }


def clear_prices_cache() -> None:
    with _cache_lock:
        _cache.pop(CACHE_KEY, None)
