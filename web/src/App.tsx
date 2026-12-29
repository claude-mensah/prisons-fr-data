import { useEffect, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { DispTypeCharts } from './components/DispTypeCharts';
import { EstablishmentsTable } from './components/EstablishmentsTable';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { KpiGrid } from './components/KpiGrid';
import { MonthlyChart } from './components/MonthlyChart';
import type {
  DashboardData,
  DispDensityRow,
  EstablishmentRow,
  LatestSummary,
  Metadata,
  MonthlyRecord,
  TypeDensityRow,
} from './types';

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`Échec du chargement de ${url} (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export function App() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        metadata,
        summary,
        monthly,
        dispDensity,
        typeDensity,
        establishments,
      ] = await Promise.all([
        fetchJson<Metadata>('./data/metadata.json'),
        fetchJson<LatestSummary>('./data/latest_summary.json'),
        fetchJson<MonthlyRecord[]>('./data/monthly_timeseries.json'),
        fetchJson<DispDensityRow[]>('./data/disp_density.json'),
        fetchJson<TypeDensityRow[]>('./data/type_density.json'),
        fetchJson<EstablishmentRow[]>('./data/establishments_latest.json'),
      ]);

      setData({
        metadata,
        summary,
        monthly,
        dispDensity,
        typeDensity,
        establishments,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les données du tableau de bord.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Header metadata={data?.metadata ?? null} />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {loading && <LoadingSkeleton />}

        {!loading && error && (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-4 rounded-lg border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <h2 className="text-sm font-semibold text-red-900">
                  Erreur de chargement des données
                </h2>
                <p className="mt-0.5 text-xs text-red-700">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Réessayer
            </button>
          </div>
        )}

        {!loading && !error && data && (
          <>
            <KpiGrid summary={data.summary} />
            <MonthlyChart data={data.monthly} />
            <DispTypeCharts
              dispData={data.dispDensity}
              typeData={data.typeDensity}
            />
            <EstablishmentsTable
              rows={data.establishments}
              situationDate={data.metadata.situation_date}
            />
          </>
        )}
      </main>

      <Footer metadata={data?.metadata ?? null} />
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Chargement des données">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-36 animate-pulse rounded-lg border border-slate-200 bg-white p-5"
          >
            <div className="h-3 w-28 rounded bg-slate-200" />
            <div className="mt-4 h-8 w-36 rounded bg-slate-200" />
            <div className="mt-3 h-3 w-44 rounded bg-slate-100" />
          </div>
        ))}
      </div>
      <div className="h-[380px] animate-pulse rounded-lg border border-slate-200 bg-white" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-[360px] animate-pulse rounded-lg border border-slate-200 bg-white" />
        <div className="h-[360px] animate-pulse rounded-lg border border-slate-200 bg-white" />
      </div>
    </div>
  );
}
export default App;
