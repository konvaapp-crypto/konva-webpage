import React from 'react';
import { Search } from 'lucide-react';

export interface ColumnDef<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  rows: T[];
  columns: ColumnDef<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filterControls?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  loading = false,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search records...',
  filterControls,
  emptyTitle = 'No matching records',
  emptyDescription = 'Adjust your search query or filters to view matching items.',
}: DataTableProps<T>) {
  return (
    <div className="konva-panel rounded-xl overflow-hidden">
      {(onSearchChange || filterControls) && (
        <div className="p-4 border-b border-slate-400/15 flex flex-wrap items-center justify-between gap-3">
          {onSearchChange ? (
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchValue || ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-[#0D0D20] border border-slate-400/20 text-white placeholder:text-slate-500 focus:outline-none focus:border-[#20DDFB]"
              />
            </div>
          ) : (
            <div />
          )}
          {filterControls && <div className="flex flex-wrap items-center gap-2">{filterControls}</div>}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-400/15 bg-[#0D0D20]/60">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`py-3 px-4 text-xs font-semibold text-slate-400 whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-400/10 text-sm">
            {loading ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <tr key={idx}>
                  {columns.map((col) => (
                    <td key={col.key} className="py-3.5 px-4">
                      <div className="h-4 rounded bg-slate-700/40 animate-pulse w-3/4" />
                    </td>
                  ))}
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-12 px-6 text-center">
                  <div className="text-sm font-medium text-white">{emptyTitle}</div>
                  <div className="text-xs text-slate-400 mt-1">{emptyDescription}</div>
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={rowKey(row)} className="hover:bg-[#1A1C3D]/70 transition-colors">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`py-3 px-4 text-slate-200 align-middle ${
                        col.align === 'right' ? 'text-right tabular-nums' : 'text-left'
                      }`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
