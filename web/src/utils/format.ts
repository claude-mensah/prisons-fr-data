import type { EstablishmentRow } from '../types';

const numberFormatter = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 0,
});

const decimalFormatter1 = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const monthShortFormatter = new Intl.DateTimeFormat('fr-FR', {
  month: 'short',
  year: '2-digit',
});

const dateTimeFormatter = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatInt(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return numberFormatter.format(Math.round(value));
}

export function formatSignedInt(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const rounded = Math.round(value);
  if (rounded > 0) return `+${numberFormatter.format(rounded)}`;
  return numberFormatter.format(rounded);
}

export function formatPct(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (digits === 0) return `${numberFormatter.format(Math.round(value))} %`;
  return `${decimalFormatter1.format(value)} %`;
}

export function formatSignedPct(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${decimalFormatter1.format(value)} %`;
}

export function formatSignedPts(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${decimalFormatter1.format(value)} pt${Math.abs(value) >= 2 ? 's' : ''}`;
}

export function formatSituationDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const parsed = parseFlexibleDate(isoDate);
  if (!parsed) return isoDate;
  return dateFormatter.format(parsed);
}

export function formatShortMonth(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const parsed = parseFlexibleDate(isoDate);
  if (!parsed) return isoDate;
  return monthShortFormatter.format(parsed);
}

export function formatTimestamp(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return dateTimeFormatter.format(parsed);
}

function parseFlexibleDate(value: string): Date | null {
  const isoMatch = value.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = isoMatch[3] ? Number(isoMatch[3]) : 1;
    return new Date(year, month, day);
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export interface DensityTheme {
  label: string;
  hex: string;
  barClass: string;
  badgeClass: string;
  textClass: string;
}

export function getDensityTheme(density: number | null | undefined): DensityTheme {
  if (density === null || density === undefined || Number.isNaN(density)) {
    return {
      label: 'N/A',
      hex: '#94A3B8',
      barClass: 'bg-slate-300',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
      textClass: 'text-slate-600',
    };
  }
  if (density >= 200) {
    return {
      label: 'Saturé',
      hex: '#7F1D1D',
      barClass: 'bg-red-950',
      badgeClass: 'bg-red-950 text-red-50 border-red-900',
      textClass: 'text-red-900',
    };
  }
  if (density >= 150) {
    return {
      label: 'Très critique',
      hex: '#DC2626',
      barClass: 'bg-red-600',
      badgeClass: 'bg-red-50 text-red-800 border-red-200',
      textClass: 'text-red-700',
    };
  }
  if (density >= 120) {
    return {
      label: 'Critique',
      hex: '#EA580C',
      barClass: 'bg-orange-500',
      badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
      textClass: 'text-orange-700',
    };
  }
  if (density >= 100) {
    return {
      label: 'Surpopulation',
      hex: '#D97706',
      barClass: 'bg-amber-500',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      textClass: 'text-amber-700',
    };
  }
  return {
    label: 'Sous capacité',
    hex: '#059669',
    barClass: 'bg-emerald-600',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    textClass: 'text-emerald-700',
  };
}

export function firstNumber(
  obj: Record<string, unknown>,
  keys: string[]
): number | null {
  for (const k of keys) {
    const val = obj[k];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
    if (typeof val === 'string' && val.trim() !== '') {
      const parsed = Number(val.replace(',', '.'));
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

export function exportEstablishmentsCsv(
  rows: EstablishmentRow[],
  filename: string
): void {
  const headers = [
    'disp',
    'etablissement',
    'quartier',
    'capacite_circulaire',
    'capacite_operationnelle',
    'detenus',
    'ecart_places',
    'densite_pct',
  ];

  const escapeCsv = (value: unknown): string => {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.join(';'),
    ...rows.map((r) =>
      headers
        .map((h) => {
          const v = r[h];
          return escapeCsv(v);
        })
        .join(';')
    ),
  ];

  // UTF-8 BOM for proper French accent display in Excel
  const blob = new Blob(['\uFEFF' + lines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
