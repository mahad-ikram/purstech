"use client";

import React, { useMemo, useState } from "react";

export interface DataColumn<T> {
  key: string;
  label: string;
  align?: "left" | "right" | "center";
  render: (row: T) => React.ReactNode;
}

type TableDateFilter = "all" | "today" | "7d" | "28d" | "3m" | "custom";

interface AdminDataTableProps<T> {
  title?: string;
  subtitle?: string;
  rows: T[];
  columns: DataColumn<T>[];
  searchKeys?: (row: T) => string;
  dateAccessor?: (row: T) => string | undefined | null;
  defaultPageSize?: number;
  emptyText?: string;
  headerRight?: React.ReactNode;
}

export default function AdminDataTable<T>({
  title,
  subtitle,
  rows,
  columns,
  searchKeys,
  dateAccessor,
  defaultPageSize = 10,
  emptyText = "No records found.",
  headerRight,
}: AdminDataTableProps<T>) {
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState<TableDateFilter>("all");
  const [customStart, setCustomStart] = useState(() => new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10));
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    let out = rows;
    if (dateAccessor && dateFilter !== "all") {
      const now = Date.now();
      const todayIso = new Date().toISOString().slice(0, 10);
      out = out.filter((r) => {
        const raw = dateAccessor(r);
        if (!raw) return false;
        const ts = new Date(raw).getTime();
        if (Number.isNaN(ts)) return false;
        if (dateFilter === "today") return raw.slice(0, 10) === todayIso || now - ts <= 86400_000;
        if (dateFilter === "7d") return now - ts <= 7 * 86400_000;
        if (dateFilter === "28d") return now - ts <= 28 * 86400_000;
        if (dateFilter === "3m") return now - ts <= 90 * 86400_000;
        if (dateFilter === "custom") {
          const dStr = new Date(ts).toISOString().slice(0, 10);
          return dStr >= customStart && dStr <= customEnd;
        }
        return true;
      });
    }
    const q = search.trim().toLowerCase();
    if (q && searchKeys) {
      out = out.filter((r) => searchKeys(r).toLowerCase().includes(q));
    }
    return out;
  }, [rows, search, searchKeys, dateAccessor, dateFilter, customStart, customEnd]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageRows = filtered.slice(startIdx, startIdx + pageSize);

  const rangeStart = filtered.length === 0 ? 0 : startIdx + 1;
  const rangeEnd = Math.min(filtered.length, startIdx + pageSize);

  return (
    <div className="bg-[#121426] border border-white/10 rounded-2xl overflow-hidden">
      {(title || searchKeys || dateAccessor || headerRight) && (
        <div className="px-5 py-4 border-b border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {title && <h3 className="text-sm font-bold tracking-wide text-white uppercase">{title}</h3>}
              {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {dateAccessor && (
                <div className="flex items-center gap-1 bg-[#0B0D18] p-1 rounded-lg border border-white/10">
                  {(
                    [
                      ["all", "All"],
                      ["today", "Today"],
                      ["7d", "7d"],
                      ["28d", "28d"],
                      ["3m", "3m"],
                      ["custom", "Custom"],
                    ] as [TableDateFilter, string][]
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setDateFilter(k);
                        setPage(1);
                      }}
                      className={`px-2 py-1 rounded text-[11px] font-semibold transition-all ${
                        dateFilter === k ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40" : "text-gray-400 hover:text-white"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              )}
              {searchKeys && (
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Filter rows..."
                  className="bg-[#0B0D18] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#6C3AFF] w-44"
                />
              )}
              {headerRight}
            </div>
          </div>

          {dateAccessor && dateFilter === "custom" && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-gray-300">
              <span>Date range:</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => {
                  setCustomStart(e.target.value);
                  setPage(1);
                }}
                className="bg-[#0B0D18] border border-white/10 rounded-lg px-2 py-1 text-white"
              />
              <span>to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => {
                  setCustomEnd(e.target.value);
                  setPage(1);
                }}
                className="bg-[#0B0D18] border border-white/10 rounded-lg px-2 py-1 text-white"
              />
            </div>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-gray-400 bg-white/[0.02]">
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={`px-4 py-3 font-semibold ${
                    c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left"
                  }`}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-xs">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-gray-500">
                  {emptyText}
                </td>
              </tr>
            ) : (
              pageRows.map((row, idx) => (
                <tr key={startIdx + idx} className="hover:bg-white/[0.03] transition-colors">
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={`px-4 py-3 text-gray-200 ${
                        c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left"
                      }`}
                    >
                      {c.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="px-5 py-3 border-t border-white/10 bg-white/[0.015] flex flex-wrap items-center justify-end gap-5 text-xs text-gray-400">
        <div className="flex items-center gap-2">
          <span>Rows per page:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="bg-[#0B0D18] border border-white/10 rounded-md px-2 py-1 text-white text-xs focus:outline-none focus:border-[#6C3AFF]"
          >
            {[10, 25, 50].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>

        <span className="tabular-nums text-gray-300">
          {rangeStart}–{rangeEnd} of {filtered.length}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-2.5 py-1 rounded-md border border-white/10 text-gray-300 hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed"
            aria-label="Previous page"
          >
            ‹
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-2.5 py-1 rounded-md border border-white/10 text-gray-300 hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed"
            aria-label="Next page"
          >
            ›
          </button>
        </div>
      </div>
    </div>
  );
}
