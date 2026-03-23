import axios from "axios";
import i18next from "i18next";
import { API_BASE_URL } from "../config";
import type { PriceFilters, PriceResponse } from "../types/prices";

const pricesClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 90000,
});

function handleApiError(error: unknown): never {
  if (axios.isAxiosError(error)) {
    const message =
      (error.response?.data as Record<string, string> | undefined)?.detail ??
      error.message ??
      i18next.t("error.serverDown");
    throw new Error(message);
  }
  throw new Error(i18next.t("error.unknown"));
}

export async function getCropPrices(filters?: Partial<PriceFilters>): Promise<PriceResponse> {
  try {
    const response = await pricesClient.get<PriceResponse>("/prices/crops", {
      params: {
        state: filters?.state || undefined,
        commodity: filters?.commodity || undefined,
        source: filters?.source && filters.source !== "all" ? filters.source : undefined,
      },
    });
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}

export async function getStates(): Promise<string[]> {
  try {
    const response = await pricesClient.get<{ data: string[] }>("/prices/states");
    return response.data.data || [];
  } catch (error) {
    handleApiError(error);
  }
}

export async function getCommodities(): Promise<string[]> {
  try {
    const response = await pricesClient.get<{ data: string[] }>("/prices/commodities");
    return response.data.data || [];
  } catch (error) {
    handleApiError(error);
  }
}

export async function refreshPrices(): Promise<PriceResponse> {
  try {
    const response = await pricesClient.get<PriceResponse>("/prices/refresh", {
      timeout: 120000,
    });
    return response.data;
  } catch (error) {
    handleApiError(error);
  }
}
