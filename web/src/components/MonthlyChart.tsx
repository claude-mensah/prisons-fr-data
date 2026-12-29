import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MonthlyRecord } from '../types';
import {
  formatInt,
  formatPct,
  formatShortMonth,
  formatSignedPct,
  formatSituationDate,
} from '../utils/format';

interface MonthlyChartProps {
  data: MonthlyRecord[];
}

type ChartMode = 'breakdown' | 'total' | 'non_detenus';

interface NormalizedMonthly {
  date: string;
  label: string;
  prevenus: number | null;
  condamnes_prevenus: number | null;
  condamnes: number | null;
  detenus: number | null;
  non_detenus: number | null;
  ddse: number | null;
  penh: number | null;
  part_prevenus_pct: number | null;
  variation_mensuelle_pct: number | null;
}

export function MonthlyChart({ data }: MonthlyChartProps) {
  const [mode, setMode] = useState<ChartMode>('breakdown');

  const chartData = useMemo<NormalizedMonthly[]>(() => {
    return data.map((row) => ({
      date: row.date,
      label: formatShortMonth(row.date),
      prevenus: row.pr,
      condamnes_prevenus: row.cp,
      condamnes: row.co,
      detenus: row.ecroues_detenus,
      non_detenus: row.ecroues_non_detenus,
      ddse: row.total_ddse,
      penh: row.total_penh,
      part_prevenus_pct: row.pct_prevenus,
      variation_mensuelle_pct: row.variation_mensuelle_pct,
    }));
  }, [data]);

  const hasNonDetenus = useMemo(
    () =>
      chartData.some(
        (d) => d.non_detenus !== null || d.ddse !== null || d.penh !== null
      ),
    [chartData]
  );

  const tabs: Array<{ id: ChartMode; label: string }> = [
    { id: 'breakdown', label: 'Effectifs détenus (PR / CP / CO)' },
    { id: 'total', label: 'Total détenus' },
    ...(hasNonDetenus
      ? [{ id: 'non_detenus' as ChartMode, label: 'Non détenus / Aménagements' }]
      : []),
  ];

  return (
    <section
      aria-label="Évolution mensuelle de la population carcérale"
      className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6"
    >
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-serif text-xl font-bold text-slate-900">
            Évolution mensuelle
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            Dynamique mensuelle des personnes écrouées sur {chartData.length}{' '}
            relevés officiels.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Mode d'affichage de l'évolution mensuelle"
          className="inline-flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1"
        >
          {tabs.map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white text-[#1E3A5F] shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="flex h-72 items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500">
          Aucune série mensuelle disponible.
        </div>
      ) : (
        <div className="h-[340px] w-full sm:h-[380px]">
          <ResponsiveContainer width="100%" height="100%">
            {mode === 'breakdown' ? (
              <AreaChart
                data={chartData}
                margin={{ top: 8, right: 12, left: 4, bottom: 8 }}
              >
                <defs>
                  <linearGradient id="colorCO" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1E3A5F" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#1E3A5F" stopOpacity={0.08} />
                  </linearGradient>
                  <linearGradient id="colorCP" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#64748B" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#64748B" stopOpacity={0.1} />
                  </linearGradient>
                  <linearGradient id="colorPR" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D97706" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#D97706" stopOpacity={0.1} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={{ stroke: '#CBD5E1' }}
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)} k`}
                />
                <Tooltip content={<MonthlyTooltip />} />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
                />
                <Area
                  type="monotone"
                  dataKey="condamnes"
                  name="Condamnés (CO)"
                  stackId="1"
                  stroke="#1E3A5F"
                  strokeWidth={2}
                  fill="url(#colorCO)"
                />
                <Area
                  type="monotone"
                  dataKey="condamnes_prevenus"
                  name="Condamnés-prévenus (CP)"
                  stackId="1"
                  stroke="#64748B"
                  strokeWidth={1.5}
                  fill="url(#colorCP)"
                />
                <Area
                  type="monotone"
                  dataKey="prevenus"
                  name="Prévenus (PR)"
                  stackId="1"
                  stroke="#D97706"
                  strokeWidth={2}
                  fill="url(#colorPR)"
                />
              </AreaChart>
            ) : mode === 'total' ? (
              <LineChart
                data={chartData}
                margin={{ top: 8, right: 12, left: 4, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={{ stroke: '#CBD5E1' }}
                  minTickGap={24}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(v: number) => formatInt(v)}
                />
                <Tooltip content={<MonthlyTooltip />} />
                <Legend
                  iconType="plainline"
                  wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
                />
                <Line
                  type="monotone"
                  dataKey="detenus"
                  name="Total détenus"
                  stroke="#1E3A5F"
                  strokeWidth={2.5}
                  dot={{ r: 2.5, fill: '#1E3A5F' }}
                  activeDot={{ r: 5, fill: '#1E3A5F', stroke: '#fff', strokeWidth: 2 }}
                />
              </LineChart>
            ) : (
              <LineChart
                data={chartData}
                margin={{ top: 8, right: 12, left: 4, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={{ stroke: '#CBD5E1' }}
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)} k`}
                />
                <Tooltip content={<MonthlyTooltip />} />
                <Legend
                  iconType="plainline"
                  wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
                />
                <Line
                  type="monotone"
                  dataKey="non_detenus"
                  name="Écroués non détenus"
                  stroke="#1E3A5F"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="ddse"
                  name="DDSE (bracelet)"
                  stroke="#059669"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="penh"
                  name="Placement ext. non hébergé"
                  stroke="#D97706"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number | null;
  color?: string;
  payload?: NormalizedMonthly;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
}

function MonthlyTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="min-w-[225px] rounded-lg border border-slate-200 bg-white p-3 shadow-lg">
      <p className="mb-2 border-b border-slate-100 pb-1.5 text-xs font-semibold text-slate-900">
        {formatSituationDate(row.date)}
      </p>
      <div className="space-y-1.5 text-xs">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-slate-900 tabular-nums">
              {formatInt(entry.value)}
            </span>
          </div>
        ))}
        {row.detenus !== null && (
          <div className="mt-1.5 flex items-center justify-between border-t border-slate-100 pt-1.5 text-[11px] text-slate-500">
            <span>Total détenus</span>
            <span className="font-semibold text-slate-800 tabular-nums">
              {formatInt(row.detenus)}
            </span>
          </div>
        )}
        {row.variation_mensuelle_pct !== null && (
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Variation mensuelle</span>
            <span className="font-medium text-slate-700 tabular-nums">
              {formatSignedPct(row.variation_mensuelle_pct)}
            </span>
          </div>
        )}
        {row.part_prevenus_pct !== null && (
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Part des prévenus</span>
            <span className="font-medium text-slate-700 tabular-nums">
              {formatPct(row.part_prevenus_pct, 1)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
