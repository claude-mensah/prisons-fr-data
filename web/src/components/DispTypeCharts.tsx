import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DispDensityRow, TypeDensityRow } from '../types';
import { formatInt, formatPct, getDensityTheme } from '../utils/format';

interface DispTypeChartsProps {
  dispData: DispDensityRow[];
  typeData: TypeDensityRow[];
}

export function DispTypeCharts({ dispData, typeData }: DispTypeChartsProps) {
  const { normalizedDisp, nationalDispPct } = useMemo(() => {
    const totalRow = dispData.find((r) => /total france/i.test(r.disp));
    const filtered = dispData
      .filter((r) => !/^total\s/i.test(r.disp))
      .map((row) => ({
        disp: row.disp.replace(/^DISP\s+/i, ''),
        fullName: row.disp,
        densite: row.densite_totale_pct ?? 0,
        ma_qma_pct: row.ma_qma_pct,
        epm_qm_pct: row.epm_qm_pct,
        etablissements_peine_pct: row.etablissements_peine_pct,
      }))
      .sort((a, b) => b.densite - a.densite);

    return {
      normalizedDisp: filtered,
      nationalDispPct: totalRow?.densite_totale_pct ?? null,
    };
  }, [dispData]);

  const normalizedType = useMemo(() => {
    return typeData
      .filter((r) => !/^total\s/i.test(r.type_etablissement))
      .map((row) => ({
        type: row.type_etablissement.replace(/\s*\(\d+\)\s*$/, ''),
        fullType: row.type_etablissement,
        densite: row.densite_pct ?? 0,
        detenus: row.ecroues_detenus,
        capacite_operationnelle: row.capacite_operationnelle,
      }))
      .sort((a, b) => b.densite - a.densite);
  }, [typeData]);

  const dispMax = useMemo(() => {
    const peak = Math.max(140, ...normalizedDisp.map((d) => d.densite));
    return Math.ceil(peak / 20) * 20;
  }, [normalizedDisp]);

  const typeMax = useMemo(() => {
    const peak = Math.max(140, ...normalizedType.map((t) => t.densite));
    return Math.ceil(peak / 20) * 20;
  }, [normalizedType]);

  return (
    <section
      aria-label="Analyse territoriale par DISP et par type d'établissement"
      className="grid grid-cols-1 gap-6 lg:grid-cols-2"
    >
      {/* DISP horizontal bar chart */}
      <article className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
        <div className="mb-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-xl font-bold text-slate-900">
              Densité par DISP
            </h2>
            {nationalDispPct !== null && (
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                Moyenne France :{' '}
                <strong className="text-slate-800">
                  {formatPct(nationalDispPct, 1)}
                </strong>
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Direction interrégionale des services pénitentiaires — seuils à
            100 % (capacité) et 120 % (critique).
          </p>
        </div>

        <div className="h-[340px] w-full flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={normalizedDisp}
              layout="vertical"
              margin={{ top: 20, right: 24, left: 8, bottom: 8 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E2E8F0"
                horizontal={false}
              />
              <XAxis
                type="number"
                domain={[0, dispMax]}
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={{ stroke: '#CBD5E1' }}
                tickFormatter={(v: number) => `${v} %`}
              />
              <YAxis
                type="category"
                dataKey="disp"
                width={94}
                tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                cursor={{ fill: '#F8FAFC' }}
                content={<DispTooltip />}
              />
              <ReferenceLine
                x={100}
                stroke="#475569"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: 'Capacité',
                  position: 'top',
                  fill: '#475569',
                  fontSize: 10,
                  fontWeight: 600,
                }}
              />
              <ReferenceLine
                x={120}
                stroke="#EA580C"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: '120 %',
                  position: 'top',
                  fill: '#EA580C',
                  fontSize: 10,
                  fontWeight: 600,
                }}
              />
              <Bar dataKey="densite" radius={[0, 4, 4, 0]} maxBarSize={22}>
                {normalizedDisp.map((entry, idx) => (
                  <Cell
                    key={`disp-${idx}`}
                    fill={getDensityTheme(entry.densite).hex}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <DensityLegend />
      </article>

      {/* Establishment type bar chart */}
      <article className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
        <div className="mb-4">
          <h2 className="font-serif text-xl font-bold text-slate-900">
            Densité par type d’établissement
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Contraste structurel entre maisons d’arrêt (MA/QMA), centres de
            détention (CD/QCD), maisons centrales (MC/QMC) et SAS.
          </p>
        </div>

        <div className="h-[340px] w-full flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={normalizedType}
              margin={{ top: 20, right: 16, left: 4, bottom: 24 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E2E8F0"
                vertical={false}
              />
              <XAxis
                dataKey="type"
                tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                tickLine={false}
                axisLine={{ stroke: '#CBD5E1' }}
                interval={0}
                angle={normalizedType.length > 6 ? -22 : 0}
                textAnchor={normalizedType.length > 6 ? 'end' : 'middle'}
              />
              <YAxis
                domain={[0, typeMax]}
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
                width={48}
                tickFormatter={(v: number) => `${v} %`}
              />
              <Tooltip
                cursor={{ fill: '#F8FAFC' }}
                content={<TypeTooltip />}
              />
              <ReferenceLine
                y={100}
                stroke="#475569"
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />
              <ReferenceLine
                y={120}
                stroke="#EA580C"
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />
              <Bar dataKey="densite" radius={[4, 4, 0, 0]} maxBarSize={44}>
                {normalizedType.map((entry, idx) => (
                  <Cell
                    key={`type-${idx}`}
                    fill={getDensityTheme(entry.densite).hex}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <DensityLegend />
      </article>
    </section>
  );
}

function DensityLegend() {
  const items = [
    { label: '< 100 %', color: '#059669' },
    { label: '100–120 %', color: '#D97706' },
    { label: '120–150 %', color: '#EA580C' },
    { label: '150–200 %', color: '#DC2626' },
    { label: '≥ 200 %', color: '#7F1D1D' },
  ];

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ backgroundColor: item.color }}
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}

interface DispTooltipPayload {
  payload?: {
    fullName: string;
    densite: number;
    ma_qma_pct: number | null;
    epm_qm_pct: number | null;
    etablissements_peine_pct: number | null;
  };
}

function DispTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: DispTooltipPayload[];
}) {
  if (!active || !payload?.[0]?.payload) return null;
  const d = payload[0].payload;
  const theme = getDensityTheme(d.densite);

  return (
    <div className="min-w-[205px] rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
        <span className="font-semibold text-slate-900">{d.fullName}</span>
        <span
          className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${theme.badgeClass}`}
        >
          {formatPct(d.densite, 1)}
        </span>
      </div>
      <div className="space-y-1 text-slate-600">
        {d.ma_qma_pct !== null && (
          <div className="flex justify-between gap-4">
            <span>MA / QMA</span>
            <span className="font-medium text-slate-900 tabular-nums">
              {formatPct(d.ma_qma_pct, 1)}
            </span>
          </div>
        )}
        {d.etablissements_peine_pct !== null && (
          <div className="flex justify-between gap-4">
            <span>Étab. pour peine</span>
            <span className="font-medium text-slate-900 tabular-nums">
              {formatPct(d.etablissements_peine_pct, 1)}
            </span>
          </div>
        )}
        {d.epm_qm_pct !== null && (
          <div className="flex justify-between gap-4">
            <span>EPM / QM</span>
            <span className="font-medium text-slate-900 tabular-nums">
              {formatPct(d.epm_qm_pct, 1)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

interface TypeTooltipPayload {
  payload?: {
    fullType: string;
    densite: number;
    detenus: number | null;
    capacite_operationnelle: number | null;
  };
}

function TypeTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TypeTooltipPayload[];
}) {
  if (!active || !payload?.[0]?.payload) return null;
  const d = payload[0].payload;
  const theme = getDensityTheme(d.densite);

  return (
    <div className="min-w-[195px] rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
        <span className="font-semibold text-slate-900">{d.fullType}</span>
        <span
          className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${theme.badgeClass}`}
        >
          {formatPct(d.densite, 1)}
        </span>
      </div>
      <div className="space-y-1 text-slate-600">
        {d.detenus !== null && (
          <div className="flex justify-between gap-4">
            <span>Détenus</span>
            <span className="font-semibold text-slate-900 tabular-nums">
              {formatInt(d.detenus)}
            </span>
          </div>
        )}
        {d.capacite_operationnelle !== null && (
          <div className="flex justify-between gap-4">
            <span>Capacité op.</span>
            <span className="font-medium text-slate-900 tabular-nums">
              {formatInt(d.capacite_operationnelle)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
