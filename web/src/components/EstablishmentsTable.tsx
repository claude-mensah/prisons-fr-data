import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  RotateCcw,
  Search,
} from 'lucide-react';
import type { EstablishmentRow } from '../types';
import {
  exportEstablishmentsCsv,
  formatInt,
  formatPct,
  formatSignedInt,
  getDensityTheme,
} from '../utils/format';

interface EstablishmentsTableProps {
  rows: EstablishmentRow[];
  situationDate?: string;
}

type SortKey =
  | 'etablissement'
  | 'disp'
  | 'quartier'
  | 'capacite_operationnelle'
  | 'detenus'
  | 'ecart_places'
  | 'densite_pct';

type SortDir = 'asc' | 'desc';

const THRESHOLD_OPTIONS = [
  { label: 'Tous', value: 0 },
  { label: '≥ 100 %', value: 100 },
  { label: '≥ 120 %', value: 120 },
  { label: '≥ 150 %', value: 150 },
  { label: '≥ 200 %', value: 200 },
];

export function EstablishmentsTable({
  rows,
  situationDate,
}: EstablishmentsTableProps) {
  const [search, setSearch] = useState('');
  const [selectedDisp, setSelectedDisp] = useState('');
  const [selectedQuartier, setSelectedQuartier] = useState('');
  const [minDensity, setMinDensity] = useState(0);
  const [sortKey, setSortKey] = useState<SortKey>('densite_pct');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const dispOptions = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      if (r.disp) set.add(r.disp);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [rows]);

  const quartierOptions = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      if (r.quartier) set.add(r.quartier);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [rows]);

  const filteredAndSorted = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('fr');

    const filtered = rows.filter((row) => {
      if (selectedDisp && row.disp !== selectedDisp) return false;
      if (selectedQuartier && row.quartier !== selectedQuartier) return false;
      if (minDensity > 0) {
        if (row.densite_pct === null || row.densite_pct < minDensity) {
          return false;
        }
      }
      if (query) {
        const hay = `${row.etablissement} ${row.disp} ${row.quartier}`.toLocaleLowerCase('fr');
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;

      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }

      const cmp = String(av).localeCompare(String(bv), 'fr', {
        numeric: true,
        sensitivity: 'base',
      });
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return sorted;
  }, [rows, search, selectedDisp, selectedQuartier, minDensity, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(
        key === 'etablissement' || key === 'disp' || key === 'quartier'
          ? 'asc'
          : 'desc'
      );
    }
  };

  const hasFilters = Boolean(
    search || selectedDisp || selectedQuartier || minDensity > 0
  );

  const resetFilters = () => {
    setSearch('');
    setSelectedDisp('');
    setSelectedQuartier('');
    setMinDensity(0);
  };

  const handleExport = () => {
    const suffix = situationDate ? `_${situationDate.slice(0, 7)}` : '';
    exportEstablishmentsCsv(
      filteredAndSorted,
      `etablissements_selection${suffix}.csv`
    );
  };

  return (
    <section
      aria-label="Explorateur des établissements pénitentiaires"
      className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6"
    >
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-serif text-xl font-bold text-slate-900">
            Explorateur des établissements
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            Filtrez et triez l’ensemble des établissements et quartiers
            pénitentiaires français.
          </p>
        </div>

        <button
          id="btn-export-selection"
          type="button"
          onClick={handleExport}
          disabled={filteredAndSorted.length === 0}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-[#1E3A5F] bg-[#1E3A5F] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#152A45] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Exporter la sélection (CSV)
        </button>
      </div>

      {/* Filters bar */}
      <div className="mb-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="filter-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un établissement (ex. Fleury, Fresnes, Lyon…)"
              className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/15"
            />
          </div>

          <div className="md:col-span-4">
            <select
              id="filter-disp"
              aria-label="Filtrer par DISP"
              value={selectedDisp}
              onChange={(e) => setSelectedDisp(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/15"
            >
              <option value="">Toutes les DISP</option>
              {dispOptions.map((disp) => (
                <option key={disp} value={disp}>
                  {disp}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              id="filter-quartier"
              aria-label="Filtrer par type de quartier"
              value={selectedQuartier}
              onChange={(e) => setSelectedQuartier(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/15"
            >
              <option value="">Tous les quartiers</option>
              {quartierOptions.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-slate-500">
              Seuil de densité :
            </span>
            {THRESHOLD_OPTIONS.map((opt) => {
              const active = minDensity === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setMinDensity(opt.value)}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="tabular-nums">
              <strong className="font-semibold text-slate-900">
                {formatInt(filteredAndSorted.length)}
              </strong>{' '}
              sur {formatInt(rows.length)} lignes
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-medium text-[#1E3A5F] hover:underline"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Réinitialiser
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="table-scroll max-h-[560px] overflow-auto rounded-lg border border-slate-200">
        <table className="w-full min-w-[780px] border-collapse text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            <tr>
              <SortableTh
                label="Établissement"
                column="etablissement"
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <SortableTh
                label="DISP"
                column="disp"
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <SortableTh
                label="Quartier"
                column="quartier"
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <SortableTh
                label="Capacité op."
                column="capacite_operationnelle"
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
                align="right"
              />
              <SortableTh
                label="Détenus"
                column="detenus"
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
                align="right"
              />
              <SortableTh
                label="Écart"
                column="ecart_places"
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
                align="right"
              />
              <SortableTh
                label="Densité %"
                column="densite_pct"
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
                align="right"
              />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-12 text-center text-sm text-slate-500"
                >
                  Aucun établissement ne correspond aux critères sélectionnés.
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((row, idx) => {
                const theme = getDensityTheme(row.densite_pct);
                const barWidth =
                  row.densite_pct !== null
                    ? Math.min(100, (row.densite_pct / 250) * 100)
                    : 0;
                const ecart =
                  row.ecart_places !== null
                    ? row.ecart_places
                    : row.detenus !== null && row.capacite_operationnelle !== null
                      ? row.detenus - row.capacite_operationnelle
                      : null;

                return (
                  <tr
                    key={`${row.disp}-${row.etablissement}-${row.quartier}-${idx}`}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {row.etablissement}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-600">
                      {row.disp.replace(/^DISP\s+/i, '')}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span className="inline-flex rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {row.quartier}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-slate-700">
                      {formatInt(row.capacite_operationnelle)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-medium tabular-nums text-slate-900">
                      {formatInt(row.detenus)}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-2.5 text-right text-xs font-medium tabular-nums ${
                        ecart === null
                          ? 'text-slate-400'
                          : ecart > 0
                            ? 'text-red-700'
                            : 'text-emerald-700'
                      }`}
                    >
                      {formatSignedInt(ecart)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <div className="flex items-center justify-end gap-2.5">
                        <div
                          className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-slate-100 sm:block"
                          aria-hidden="true"
                        >
                          <div
                            className={`h-full rounded-full ${theme.barClass}`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                        <span
                          className={`inline-flex min-w-[62px] justify-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${theme.badgeClass}`}
                        >
                          {formatPct(row.densite_pct, 1)}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

interface SortableThProps {
  label: string;
  column: SortKey;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (key: SortKey) => void;
  align?: 'left' | 'right';
}

function SortableTh({
  label,
  column,
  sortKey,
  sortDir,
  onSort,
  align = 'left',
}: SortableThProps) {
  const active = sortKey === column;
  return (
    <th
      scope="col"
      className={`whitespace-nowrap px-4 py-3 ${
        align === 'right' ? 'text-right' : 'text-left'
      }`}
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        className={`inline-flex items-center gap-1 uppercase tracking-wider transition-colors hover:text-slate-900 ${
          active ? 'text-[#1E3A5F]' : ''
        } ${align === 'right' ? 'flex-row-reverse' : ''}`}
      >
        <span>{label}</span>
        {active ? (
          sortDir === 'asc' ? (
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 text-slate-400" aria-hidden="true" />
        )}
      </button>
    </th>
  );
}
