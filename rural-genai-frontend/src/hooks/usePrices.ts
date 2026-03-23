import { useCallback, useEffect, useMemo, useState } from "react";
import { getCommodities, getCropPrices, getStates, refreshPrices } from "../utils/pricesApi";
import type { CropPrice, PriceFilters, PriceSortConfig } from "../types/prices";

const FRONTEND_CACHE_MS = 15 * 60 * 1000;

function normalizeSource(source: string): "enam" | "agmarknet" | "other" {
  const lowered = source.toLowerCase();
  if (lowered.includes("enam")) {
    return "enam";
  }
  if (lowered.includes("agmark")) {
    return "agmarknet";
  }
  return "other";
}

function compareValues(a: string | number | null, b: string | number | null): number {
  if (a === null && b === null) {
    return 0;
  }
  if (a === null) {
    return -1;
  }
  if (b === null) {
    return 1;
  }
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }
  return String(a).localeCompare(String(b), "en", { sensitivity: "base" });
}

function applyClientFilters(items: CropPrice[], filters: PriceFilters): CropPrice[] {
  return items.filter((item) => {
    const stateOk = !filters.state || item.state.toLowerCase() === filters.state.toLowerCase();
    const commodityOk = !filters.commodity || item.commodity.toLowerCase().includes(filters.commodity.toLowerCase());
    const sourceNormalized = normalizeSource(item.source);
    const sourceOk = filters.source === "all" || sourceNormalized === filters.source;
    return stateOk && commodityOk && sourceOk;
  });
}

function applyClientSort(items: CropPrice[], sortConfig: PriceSortConfig): CropPrice[] {
  const direction = sortConfig.direction === "asc" ? 1 : -1;
  return [...items].sort((left, right) => {
    const compared = compareValues(left[sortConfig.key], right[sortConfig.key]);
    return compared * direction;
  });
}

export interface UsePricesResult {
  prices: CropPrice[];
  isLoading: boolean;
  error: string;
  filters: PriceFilters;
  lastUpdated: string;
  tradingDate: string;
  totalCount: number;
  cached: boolean;
  states: string[];
  commodities: string[];
  sortConfig: PriceSortConfig;
  fetchPrices: (force?: boolean) => Promise<void>;
  applyFilter: (patch: Partial<PriceFilters>) => void;
  sortBy: (key: keyof CropPrice) => void;
  refreshData: () => Promise<void>;
}

export function usePrices(): UsePricesResult {
  const [rawPrices, setRawPrices] = useState<CropPrice[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [commodities, setCommodities] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [tradingDate, setTradingDate] = useState<string>("");
  const [cached, setCached] = useState<boolean>(false);
  const [lastFetchedAt, setLastFetchedAt] = useState<number>(0);
  const [filters, setFilters] = useState<PriceFilters>({
    state: "",
    commodity: "",
    source: "all",
    viewMode: "state",
  });
  const [sortConfig, setSortConfig] = useState<PriceSortConfig>({
    key: "modal_price",
    direction: "desc",
  });

  const fetchPrices = useCallback(async (force = false): Promise<void> => {
    const now = Date.now();
    const cacheValid = now - lastFetchedAt < FRONTEND_CACHE_MS;

    if (!force && rawPrices.length > 0 && cacheValid) {
      return;
    }

    setIsLoading(true);
    setError("");
    try {
      const [pricesResponse, statesResponse, commoditiesResponse] = await Promise.all([
        getCropPrices(),
        getStates(),
        getCommodities(),
      ]);

      setRawPrices(pricesResponse.data || []);
      setStates(statesResponse || []);
      setCommodities(commoditiesResponse || []);
      setTradingDate(pricesResponse.trading_date || "");
      setLastUpdated(pricesResponse.last_updated || new Date().toISOString());
      setCached(Boolean(pricesResponse.cached));
      setLastFetchedAt(Date.now());

      if (pricesResponse.error) {
        setError(pricesResponse.error);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to fetch crop prices";
      setError(message);
      setRawPrices([]);
    } finally {
      setIsLoading(false);
    }
  }, [lastFetchedAt, rawPrices.length]);

  const refreshData = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setError("");
    try {
      const response = await refreshPrices();
      setRawPrices(response.data || []);
      setTradingDate(response.trading_date || "");
      setLastUpdated(response.last_updated || new Date().toISOString());
      setCached(Boolean(response.cached));
      setLastFetchedAt(Date.now());

      const [statesResponse, commoditiesResponse] = await Promise.all([getStates(), getCommodities()]);
      setStates(statesResponse || []);
      setCommodities(commoditiesResponse || []);

      if (response.error) {
        setError(response.error);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to refresh crop prices";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const applyFilter = useCallback((patch: Partial<PriceFilters>): void => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const sortBy = useCallback((key: keyof CropPrice): void => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  }, []);

  const prices = useMemo(() => {
    const filtered = applyClientFilters(rawPrices, filters);
    return applyClientSort(filtered, sortConfig);
  }, [rawPrices, filters, sortConfig]);

  useEffect(() => {
    void fetchPrices();
  }, [fetchPrices]);

  return {
    prices,
    isLoading,
    error,
    filters,
    lastUpdated,
    tradingDate,
    totalCount: prices.length,
    cached,
    states,
    commodities,
    sortConfig,
    fetchPrices,
    applyFilter,
    sortBy,
    refreshData,
  };
}
