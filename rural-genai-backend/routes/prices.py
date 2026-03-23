from __future__ import annotations

from fastapi import APIRouter, Query

from services.scraper_service import clear_prices_cache, get_crop_prices_payload

router = APIRouter()


def _normalize_source(value: str) -> str:
    lowered = value.strip().lower()
    if lowered in {"enam", "enam mandi", "e-nam", "e nam"}:
        return "enam"
    if lowered in {"agmarknet", "agmark"}:
        return "agmarknet"
    return lowered


def _apply_filters(
    data: list[dict],
    state: str | None,
    commodity: str | None,
    source: str | None,
) -> list[dict]:
    filtered = data

    if state:
        state_match = state.strip().lower()
        filtered = [row for row in filtered if (row.get("state") or "").strip().lower() == state_match]

    if commodity:
        commodity_match = commodity.strip().lower()
        filtered = [row for row in filtered if commodity_match in (row.get("commodity") or "").strip().lower()]

    if source:
        source_match = _normalize_source(source)

        def match_source(row: dict) -> bool:
            source_value = _normalize_source(str(row.get("source") or ""))
            if source_match == "enam":
                return "enam" in source_value
            if source_match == "agmarknet":
                return "agmark" in source_value
            return source_match in source_value

        filtered = [row for row in filtered if match_source(row)]

    return filtered


@router.get("/crops")
async def get_crop_prices(
    state: str | None = Query(default=None),
    commodity: str | None = Query(default=None),
    source: str | None = Query(default=None),
):
    payload = await get_crop_prices_payload(force_refresh=False)
    data = payload.get("data", [])
    filtered = _apply_filters(data, state=state, commodity=commodity, source=source)

    return {
        "data": filtered,
        "total": len(filtered),
        "trading_date": payload.get("trading_date", ""),
        "last_updated": payload.get("last_updated", ""),
        "last_scraped": payload.get("last_scraped", ""),
        "cached": payload.get("cached", False),
        "error": payload.get("error", ""),
    }


@router.get("/states")
async def get_states():
    payload = await get_crop_prices_payload(force_refresh=False)
    states = payload.get("states", [])
    if not states:
        states = sorted({(row.get("state") or "").strip() for row in payload.get("data", []) if row.get("state")})

    return {
        "data": states,
        "total": len(states),
        "cached": payload.get("cached", False),
        "last_updated": payload.get("last_updated", ""),
        "error": payload.get("error", ""),
    }


@router.get("/commodities")
async def get_commodities():
    payload = await get_crop_prices_payload(force_refresh=False)
    commodities = payload.get("commodities", [])
    if not commodities:
        commodities = sorted(
            {(row.get("commodity") or "").strip() for row in payload.get("data", []) if row.get("commodity")}
        )

    return {
        "data": commodities,
        "total": len(commodities),
        "cached": payload.get("cached", False),
        "last_updated": payload.get("last_updated", ""),
        "error": payload.get("error", ""),
    }


@router.get("/refresh")
async def refresh_prices():
    clear_prices_cache()
    payload = await get_crop_prices_payload(force_refresh=True)

    return {
        "data": payload.get("data", []),
        "total": len(payload.get("data", [])),
        "trading_date": payload.get("trading_date", ""),
        "last_updated": payload.get("last_updated", ""),
        "last_scraped": payload.get("last_scraped", ""),
        "cached": payload.get("cached", False),
        "error": payload.get("error", ""),
    }


@router.get("/test")
async def test_prices_scraping():
    payload = await get_crop_prices_payload(force_refresh=False)
    data = payload.get("data", [])

    return {
        "status": "ok" if data else "warning",
        "message": "Scraping working" if data else "No rows returned from scraper",
        "sample": data[:5],
        "total": len(data),
        "trading_date": payload.get("trading_date", ""),
        "cached": payload.get("cached", False),
        "last_updated": payload.get("last_updated", ""),
        "error": payload.get("error", ""),
    }
