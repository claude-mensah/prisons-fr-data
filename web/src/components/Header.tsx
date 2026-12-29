import { Calendar, Download, ExternalLink, Github, Scale } from 'lucide-react';
import type { Metadata } from '../types';
import { formatSituationDate } from '../utils/format';

interface HeaderProps {
  metadata: Metadata | null;
}

const GITHUB_REPO_URL = 'https://github.com/claude-mensah/prisons-fr-data';

export function Header({ metadata }: HeaderProps) {
  const situationDate = metadata?.situation_date
    ? formatSituationDate(metadata.situation_date)
    : null;
  const datasetUrl =
    metadata?.dataset_url ||
    'https://www.data.gouv.fr/fr/datasets/series-statistiques-mensuelles-des-personnes-placees-sous-main-de-justice/';

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#1E3A5F] text-white">
                <Scale className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1E3A5F]">
                Données publiques · Justice
              </span>
              {situationDate && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  <Calendar className="h-3 w-3 text-[#1E3A5F]" aria-hidden="true" />
                  Situation au {situationDate}
                </span>
              )}
            </div>

            <h1 className="font-serif text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Observatoire Carcéral
            </h1>
            <p className="max-w-2xl text-sm text-slate-600 sm:text-[15px]">
              Données officielles mensuelles du ministère de la Justice (Open Data) — effectifs
              écroués, capacités opérationnelles et densité par DISP et établissement.
            </p>
          </div>

          <nav
            aria-label="Liens et téléchargements"
            className="flex flex-wrap items-center gap-2"
          >
            <a
              href="./data/establishments_latest.csv"
              download
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1E3A5F] bg-[#1E3A5F] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#152A45]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Établissements (CSV)
            </a>
            <a
              href="./data/monthly_timeseries.csv"
              download
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              Série mensuelle (CSV)
            </a>
            <a
              href={datasetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              data.gouv.fr
            </a>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
            >
              <Github className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              GitHub
            </a>
          </nav>
        </div>
      </div>
    </header>
  );
}
