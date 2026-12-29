import { ExternalLink, ShieldCheck } from 'lucide-react';
import type { Metadata } from '../types';
import { formatTimestamp } from '../utils/format';

interface FooterProps {
  metadata: Metadata | null;
}

export function Footer({ metadata }: FooterProps) {
  const datasetUrl =
    metadata?.dataset_url ||
    'https://www.data.gouv.fr/fr/datasets/series-statistiques-mensuelles-des-personnes-placees-sous-main-de-justice/';
  const resourceUrl = metadata?.resource_url;
  const shaPrefix = metadata?.sha256 ? metadata.sha256.slice(0, 12) : null;

  return (
    <footer className="mt-12 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-2xl space-y-2 text-xs leading-relaxed text-slate-600">
            <p className="font-semibold text-slate-900">
              Source et méthodologie
            </p>
            <p>
              Données produites par la Direction générale de l’administration pénitentiaire (DGAP)
              via l’application GENESIS et publiées en Open Data par le ministère de la Justice sur{' '}
              <a
                href={datasetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-medium text-[#1E3A5F] underline decoration-slate-300 underline-offset-2 hover:decoration-[#1E3A5F]"
              >
                data.gouv.fr
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              .
              {metadata?.resource_title && (
                <>
                  {' '}
                  Fichier source :{' '}
                  {resourceUrl ? (
                    <a
                      href={resourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-slate-800 underline decoration-slate-300 underline-offset-2 hover:decoration-slate-600"
                    >
                      {metadata.resource_title}
                    </a>
                  ) : (
                    <span className="font-medium text-slate-800">
                      {metadata.resource_title}
                    </span>
                  )}
                  .
                </>
              )}
            </p>
            <p className="text-slate-500">
              La densité opérationnelle correspond au rapport entre le nombre de personnes détenues
              et le nombre de places opérationnelles (hors places indisponibles pour travaux,
              fermeture ou maintenance).
            </p>
          </div>

          <div className="shrink-0 space-y-1.5 text-xs text-slate-500 md:text-right">
            {metadata?.extracted_at && (
              <p>
                Dernière extraction :{' '}
                <span className="font-medium text-slate-700 tabular-nums">
                  {formatTimestamp(metadata.extracted_at)}
                </span>
              </p>
            )}
            {shaPrefix && (
              <p className="inline-flex items-center gap-1 md:justify-end">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                SHA-256 :{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                  {shaPrefix}…
                </code>
              </p>
            )}
            <p>
              Code sous licence <span className="font-medium text-slate-700">MIT</span> · Données
              sous <span className="font-medium text-slate-700">Licence Ouverte v2.0</span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
