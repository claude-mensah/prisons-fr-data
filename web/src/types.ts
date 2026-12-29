export interface Metadata {
  dataset_id: string;
  dataset_url: string;
  resource_title: string;
  resource_url: string;
  situation_date: string;
  sha256: string;
  extracted_at: string;
  counts: {
    monthly_timeseries: number;
    disp_density: number;
    type_density: number;
    establishments_latest: number;
    overcrowded_120: number;
  };
}

export interface KpiEntry {
  value: number | null;
  previous_year: number | null;
  yoy_pct: number | null;
}

export interface LatestSummary {
  situation_date: string;
  densite_totale_pct: number | null;
  part_prevenus_pct: number | null;
  ecart_places: number | null;
  kpis: {
    ecroues?: KpiEntry;
    ecroues_non_detenus?: KpiEntry;
    ddse?: KpiEntry;
    placement_exterieur_non_heberge?: KpiEntry;
    ecroues_detenus?: KpiEntry;
    prevenus?: KpiEntry;
    condamnes_prevenus?: KpiEntry;
    condamnes_semi_liberte?: KpiEntry;
    condamnes_placement_exterieur_heberge?: KpiEntry;
    condamnes_hors_sl_pe?: KpiEntry;
    places_operationnelles?: KpiEntry;
    matelas_au_sol?: KpiEntry;
  };
  repartition_geo?: Array<{
    niveau: string;
    ecroues_detenus: number | null;
    ecroues_non_detenus: number | null;
    total_ecroues: number | null;
  }>;
  density_buckets?: Array<{
    label: string;
    count: number;
  }>;
}

export interface MonthlyRecord {
  date: string;
  pr: number | null;
  cp: number | null;
  co: number | null;
  ecroues_detenus: number | null;
  variation_mensuelle_pct: number | null;
  pct_prevenus: number | null;
  ddse_ap: number | null;
  ddse_lsc: number | null;
  total_ddse: number | null;
  penh_ap: number | null;
  penh_lsc: number | null;
  total_penh: number | null;
  ecroues_non_detenus: number | null;
  total_ecroues: number | null;
}

export interface DispDensityRow {
  disp: string;
  ma_qma_pct: number | null;
  epm_qm_pct: number | null;
  etablissements_peine_pct: number | null;
  densite_totale_pct: number | null;
}

export interface TypeDensityRow {
  type_etablissement: string;
  ecroues_detenus: number | null;
  capacite_operationnelle: number | null;
  densite_pct: number | null;
}

export interface EstablishmentRow {
  disp: string;
  etablissement: string;
  quartier: string;
  capacite_circulaire: number | null;
  capacite_operationnelle: number | null;
  detenus: number | null;
  densite_pct: number | null;
  ecart_places: number | null;
  [key: string]: unknown;
}

export interface DashboardData {
  metadata: Metadata;
  summary: LatestSummary;
  monthly: MonthlyRecord[];
  dispDensity: DispDensityRow[];
  typeDensity: TypeDensityRow[];
  establishments: EstablishmentRow[];
}
