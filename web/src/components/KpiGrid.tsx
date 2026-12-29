import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { LatestSummary } from '../types';
import {
  formatInt,
  formatPct,
  formatSignedPct,
  formatSignedPts,
  getDensityTheme,
} from '../utils/format';

interface KpiGridProps {
  summary: LatestSummary;
}

interface VariationBadgeProps {
  value: number | null | undefined;
  type: 'pct' | 'pts';
  invertTone?: boolean;
  suffix?: string;
}

function VariationBadge({
  value,
  type,
  invertTone = false,
  suffix = 'sur 1 an',
}: VariationBadgeProps) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
        Variation annuelle non renseignée
      </span>
    );
  }

  const isZero = Math.abs(value) < 0.05;
  const isPositive = value > 0;
  let pillClass = 'bg-slate-100 text-slate-600 border-slate-200';
  if (!isZero) {
    const unfavorable = invertTone ? !isPositive : isPositive;
    pillClass = unfavorable
      ? 'bg-red-50 text-red-700 border-red-200'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }

  const formatted =
    type === 'pct' ? formatSignedPct(value) : formatSignedPts(value);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${pillClass}`}
      >
        {isZero ? (
          <Minus className="h-3 w-3" aria-hidden="true" />
        ) : isPositive ? (
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        ) : (
          <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
        )}
        {formatted}
      </span>
      <span className="text-[11px] text-slate-500">{suffix}</span>
    </div>
  );
}

export function KpiGrid({ summary }: KpiGridProps) {
  const { kpis } = summary;

  const detenus = kpis.ecroues_detenus?.value ?? null;
  const detenusPrev = kpis.ecroues_detenus?.previous_year ?? null;
  const ecroues = kpis.ecroues?.value ?? null;

  const capaciteOp = kpis.places_operationnelles?.value ?? null;
  const capacitePrev = kpis.places_operationnelles?.previous_year ?? null;

  const densite = summary.densite_totale_pct;
  const densitePrev =
    detenusPrev !== null && capacitePrev
      ? (detenusPrev / capacitePrev) * 100
      : null;
  const varDensitePts =
    densite !== null && densitePrev !== null ? densite - densitePrev : null;

  const matelas = kpis.matelas_au_sol?.value ?? null;
  const nonDetenus = kpis.ecroues_non_detenus?.value ?? null;
  const ddse = kpis.ddse?.value ?? null;

  const partPrevenus = summary.part_prevenus_pct;
  const prevenus = kpis.prevenus?.value ?? null;
  const prevenusPrev = kpis.prevenus?.previous_year ?? null;
  const cp = kpis.condamnes_prevenus?.value ?? null;
  const partPrevenusPrev =
    prevenusPrev !== null && detenusPrev
      ? (prevenusPrev / detenusPrev) * 100
      : null;
  const varPartPrevenusPts =
    partPrevenus !== null && partPrevenusPrev !== null
      ? partPrevenus - partPrevenusPrev
      : null;

  const ecart =
    summary.ecart_places ??
    (detenus !== null && capaciteOp !== null ? detenus - capaciteOp : null);

  const densityTheme = getDensityTheme(densite);

  const cards = [
    {
      id: 'kpi-detenus',
      label: 'Écroués détenus',
      value: formatInt(detenus),
      detail:
        ecroues !== null
          ? `Sur ${formatInt(ecroues)} personnes écrouées au total`
          : 'Personnes incarcérées en établissement',
      badge: <VariationBadge value={kpis.ecroues_detenus?.yoy_pct} type="pct" />,
    },
    {
      id: 'kpi-capacite',
      label: 'Capacité opérationnelle',
      value: formatInt(capaciteOp),
      detail:
        ecart !== null
          ? ecart > 0
            ? `Déficit net de ${formatInt(ecart)} places`
            : `Marge de ${formatInt(Math.abs(ecart))} places`
          : 'Places utilisables (hors cellules fermées)',
      badge: (
        <VariationBadge
          value={kpis.places_operationnelles?.yoy_pct}
          type="pct"
          invertTone
        />
      ),
    },
    {
      id: 'kpi-densite',
      label: 'Densité carcérale globale',
      value: formatPct(densite, 1),
      valueClass: densityTheme.textClass,
      pill: (
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${densityTheme.badgeClass}`}
        >
          {densityTheme.label}
        </span>
      ),
      detail:
        densitePrev !== null
          ? `Contre ${formatPct(densitePrev, 1)} un an plus tôt`
          : 'Ratio détenus / capacité opérationnelle',
      badge: <VariationBadge value={varDensitePts} type="pts" />,
    },
    {
      id: 'kpi-matelas',
      label: 'Matelas au sol',
      value: formatInt(matelas),
      detail:
        matelas !== null && detenus
          ? `${formatPct((matelas / detenus) * 100, 1)} des personnes détenues`
          : 'Détenus contraints de dormir au sol',
      badge: <VariationBadge value={kpis.matelas_au_sol?.yoy_pct} type="pct" />,
    },
    {
      id: 'kpi-non-detenus',
      label: 'Écroués non détenus',
      value: formatInt(nonDetenus),
      detail:
        ddse !== null
          ? `Dont ${formatInt(ddse)} sous bracelet (DDSE)`
          : 'Détention à domicile (DDSE) / placement ext.',
      badge: (
        <VariationBadge
          value={kpis.ecroues_non_detenus?.yoy_pct}
          type="pct"
          invertTone
        />
      ),
    },
    {
      id: 'kpi-prevenus',
      label: 'Part des prévenus',
      value: formatPct(partPrevenus, 1),
      detail:
        prevenus !== null
          ? `${formatInt(prevenus)} prévenus${cp !== null ? ` · ${formatInt(cp)} cond.-prévenus` : ''}`
          : 'En attente de jugement définitif',
      badge: <VariationBadge value={varPartPrevenusPts} type="pts" />,
    },
  ];

  return (
    <section aria-label="Indicateurs clés nationaux">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <article
            key={card.id}
            id={card.id}
            className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-slate-300"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                  {card.label}
                </h2>
                {card.pill}
              </div>
              <p
                className={`mt-2.5 text-3xl font-bold tracking-tight tabular-nums ${
                  card.valueClass || 'text-slate-900'
                }`}
              >
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{card.detail}</p>
            </div>
            <div className="mt-4 border-t border-slate-100 pt-3">{card.badge}</div>
          </article>
        ))}
      </div>
    </section>
  );
}
