import React, { useMemo } from "react";
import { AutoSizer } from "react-virtualized-auto-sizer";
import { List, RowComponentProps } from "react-window";
import { createColumnHelper, flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { usePrices } from "../hooks/usePrices";
import type { CropPrice } from "../types/prices";
import { cn } from "../utils/cn";

interface PricesDashboardProps {
  onClose: () => void;
}

const columnHelper = createColumnHelper<CropPrice>();

const columns = [
  columnHelper.accessor("source", {
    id: "source",
    header: "eNAM / AGMARKNET",
    cell: (info) => info.getValue(),
  }),
  columnHelper.accessor("apmc_name", {
    id: "apmc_name",
    header: "APMC's",
    cell: (info) => info.getValue(),
  }),
  columnHelper.accessor("commodity", {
    id: "commodity",
    header: "Commodity / फसल",
    cell: (info) => info.getValue(),
  }),
  columnHelper.accessor("min_price", {
    id: "min_price",
    header: "Min Price (Rs.)",
    cell: (info) => info.getValue(),
  }),
  columnHelper.accessor("modal_price", {
    id: "modal_price",
    header: "Modal Price (Rs.)",
    cell: (info) => info.getValue(),
  }),
  columnHelper.accessor("max_price", {
    id: "max_price",
    header: "Max Price (Rs.)",
    cell: (info) => info.getValue(),
  }),
];

const gridTemplate = "1.25fr 1.8fr 1.6fr 1fr 1fr 1fr";

type VirtualRowProps = {
  rows: Array<ReturnType<typeof useReactTable<CropPrice>>["getRowModel"] extends (...args: never[]) => infer T
    ? T extends { rows: infer R }
      ? R extends Array<infer Item>
        ? Item
        : never
      : never
    : never>;
};

function formatINR(value: number | null): string {
  if (value === null || Number.isNaN(value)) {
    return "-";
  }
  return new Intl.NumberFormat("en-IN").format(value);
}

function getMinutesAgo(lastUpdated: string): string {
  if (!lastUpdated) {
    return "Just now / अभी";
  }
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(lastUpdated).getTime()) / 60000));
  if (minutes === 0) {
    return "Just now / अभी";
  }
  return `${minutes} min ago / ${minutes} मिनट पहले`;
}

const PricesDashboard: React.FC<PricesDashboardProps> = ({ onClose }) => {
  const {
    prices,
    isLoading,
    error,
    filters,
    lastUpdated,
    tradingDate,
    totalCount,
    states,
    commodities,
    sortConfig,
    applyFilter,
    sortBy,
    refreshData,
  } = usePrices();

  const table = useReactTable({
    data: prices,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const enamCount = useMemo(
    () => prices.filter((row) => row.source.toLowerCase().includes("enam")).length,
    [prices]
  );
  const agmarknetCount = useMemo(
    () => prices.filter((row) => row.source.toLowerCase().includes("agmark")).length,
    [prices]
  );
  const commodityCount = useMemo(
    () => new Set(prices.map((row) => row.commodity).filter(Boolean)).size,
    [prices]
  );

  const rows = table.getRowModel().rows;

  const VirtualRow = ({ index, style, rows: virtualRows }: RowComponentProps<VirtualRowProps>) => {
    const row = virtualRows[index];
    const source = row.original.source.toLowerCase();
    const sourceBg = source.includes("enam") ? "bg-[#c8e6c9]" : "bg-[#bbdefb]";
    const altShade = index % 2 === 0 ? "bg-opacity-95" : "bg-opacity-80";

    return (
      <div
        style={style}
        className={cn("border-b border-slate-200", sourceBg, altShade)}
      >
        <div className="grid h-full items-center px-2" style={{ gridTemplateColumns: gridTemplate }}>
          {row.getVisibleCells().map((cell) => {
            const value = cell.getValue();
            const isNumberColumn = ["min_price", "modal_price", "max_price"].includes(cell.column.id);
            const isModalColumn = cell.column.id === "modal_price";

            return (
              <div
                key={cell.id}
                className={cn(
                  "px-2 text-sm text-slate-800 truncate",
                  isNumberColumn ? "text-right font-semibold tabular-nums" : "text-left",
                  isModalColumn ? "text-[#7b1e3b]" : ""
                )}
                title={String(value ?? "")}
              >
                {isNumberColumn ? formatINR((value as number | null) ?? null) : flexRender(cell.column.columnDef.cell, cell.getContext())}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col bg-white">
      <div className="px-5 pt-4 pb-3 border-b border-slate-200 bg-gradient-to-r from-[#f8fbff] to-[#edf5ff]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#7b1e1e]">eNAM vs AGMARKNET Price Dashboard</h2>
            <p className="text-sm text-slate-600 mt-1">Trading detail on: {tradingDate || "--"}</p>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-3 text-xs font-medium">
              <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-[#66bb6a]" />eNAM</span>
              <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-[#64b5f6]" />AGMARKNET</span>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white border border-slate-300 hover:bg-slate-50 text-slate-700"
              aria-label="Close prices dashboard"
            >
              X
            </button>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-5 text-sm">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="price-view-mode"
              checked={filters.viewMode === "state"}
              onChange={() => applyFilter({ viewMode: "state" })}
            />
            <span>State Wise / राज्य अनुसार</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="price-view-mode"
              checked={filters.viewMode === "commodity"}
              onChange={() => applyFilter({ viewMode: "commodity" })}
            />
            <span>Commodity Wise / फसल अनुसार</span>
          </label>
        </div>
      </div>

      <div className="px-5 py-3 border-b border-slate-200 bg-white flex flex-wrap items-center gap-3">
        <select
          value={filters.state}
          onChange={(event) => applyFilter({ state: event.target.value })}
          className="h-10 rounded-lg border border-slate-300 px-3 text-sm"
        >
          <option value="">-- All -- / सभी राज्य</option>
          {states.map((state) => (
            <option key={state} value={state}>
              {state}
            </option>
          ))}
        </select>

        {filters.viewMode === "commodity" && (
          <input
            type="search"
            value={filters.commodity}
            onChange={(event) => applyFilter({ commodity: event.target.value })}
            placeholder="Commodity search / फसल खोजें"
            className="h-10 min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 text-sm"
          />
        )}

        <select
          value={filters.source}
          onChange={(event) => applyFilter({ source: event.target.value as "all" | "enam" | "agmarknet" })}
          className="h-10 rounded-lg border border-slate-300 px-3 text-sm"
        >
          <option value="all">All Sources / सभी</option>
          <option value="enam">eNAM</option>
          <option value="agmarknet">AGMARKNET</option>
        </select>

        <button
          onClick={() => {
            void refreshData();
          }}
          className="h-10 px-4 rounded-lg bg-[#1f6d3c] text-white text-sm font-semibold inline-flex items-center gap-2"
        >
          {isLoading ? <span className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin" /> : null}
          Refresh / रीफ्रेश
        </button>

        <p className="text-xs text-slate-500 ml-auto">Last updated: {getMinutesAgo(lastUpdated)}</p>
      </div>

      <div className="px-5 py-3 grid grid-cols-2 md:grid-cols-4 gap-3 border-b border-slate-200 bg-[#f9fcff]">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-xs text-slate-500">Total Records / कुल रिकॉर्ड</p>
          <p className="text-xl font-bold text-slate-800">{totalCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-xs text-slate-500">eNAM Records / ईनाम रिकॉर्ड</p>
          <p className="text-xl font-bold text-[#1f6d3c]">{enamCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-xs text-slate-500">AGMARKNET / एगमार्कनेट</p>
          <p className="text-xl font-bold text-[#1f5fa5]">{agmarknetCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-xs text-slate-500">Commodities Listed / फसलें</p>
          <p className="text-xl font-bold text-[#9a6a00]">{commodityCount || commodities.length}</p>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        {isLoading && prices.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <div className="mx-auto w-12 h-12 border-4 border-green-200 border-t-green-600 rounded-full animate-spin" />
              <p className="mt-3 text-green-700 font-medium">बाजार भाव लोड हो रहे हैं... / Market prices are loading...</p>
            </div>
          </div>
        ) : error && prices.length === 0 ? (
          <div className="h-full flex items-center justify-center px-6">
            <div className="max-w-xl text-center">
              <p className="text-red-700 font-semibold text-lg">बाजार भाव अभी उपलब्ध नहीं है। Market prices temporarily unavailable.</p>
              <p className="text-slate-600 mt-2">कृपया बाद में कोशिश करें। Please try later.</p>
              <button
                onClick={() => {
                  void refreshData();
                }}
                className="mt-4 h-10 px-4 rounded-lg bg-slate-800 text-white"
              >
                Retry / फिर से प्रयास करें
              </button>
            </div>
          </div>
        ) : prices.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-600 font-medium">
            कोई डेटा नहीं मिला / No data found
          </div>
        ) : (
          <div className="h-full flex flex-col">
            <div className="sticky top-0 z-10 bg-[#607d8b] text-white border-b border-slate-600">
              <div className="grid h-11 items-center px-2 text-sm font-semibold" style={{ gridTemplateColumns: gridTemplate }}>
                {table.getHeaderGroups()[0]?.headers.map((header) => {
                  const id = header.column.id as keyof CropPrice;
                  const sorted = sortConfig.key === id ? (sortConfig.direction === "asc" ? " ▲" : " ▼") : "";
                  const alignClass = ["min_price", "modal_price", "max_price"].includes(header.column.id)
                    ? "text-right"
                    : "text-left";

                  return (
                    <button
                      key={header.id}
                      className={cn("px-2 truncate", alignClass)}
                      onClick={() => sortBy(id)}
                      type="button"
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {sorted}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 min-h-0">
              <AutoSizer
                renderProp={({ height, width }: { height: number | undefined; width: number | undefined }) => (
                  <List
                    rowComponent={VirtualRow}
                    rowCount={rows.length}
                    rowHeight={44}
                    rowProps={{ rows }}
                    style={{ height: height ?? 0, width: width ?? 0 }}
                    className="overflow-auto"
                  />
                )}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PricesDashboard;
