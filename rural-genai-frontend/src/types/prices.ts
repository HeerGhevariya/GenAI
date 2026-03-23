export type PriceSource = "eNAM MANDI" | "AGMARKNET" | string;

export interface CropPrice {
  source: PriceSource;
  apmc_name: string;
  commodity: string;
  min_price: number | null;
  modal_price: number | null;
  max_price: number | null;
  trading_date: string;
  state: string;
}

export interface PriceResponse {
  data: CropPrice[];
  total: number;
  trading_date: string;
  last_updated: string;
  last_scraped?: string;
  cached: boolean;
  error?: string;
}

export interface PriceFilters {
  state: string;
  commodity: string;
  source: "all" | "enam" | "agmarknet";
  viewMode: "state" | "commodity";
}

export interface PriceSortConfig {
  key: keyof CropPrice;
  direction: "asc" | "desc";
}
