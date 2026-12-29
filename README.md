<div align="center">

# Observatoire Carcéral — `prisons-fr-data`

**Pipeline Open Data mensuel automatisé & tableau de bord interactif sur les prisons françaises**

[![CI](https://github.com/claude-mensah/prisons-fr-data/actions/workflows/ci.yml/badge.svg)](https://github.com/claude-mensah/prisons-fr-data/actions/workflows/ci.yml)
[![Monthly Data Update](https://github.com/claude-mensah/prisons-fr-data/actions/workflows/monthly-update.yml/badge.svg)](https://github.com/claude-mensah/prisons-fr-data/actions/workflows/monthly-update.yml)
[![GitHub Pages](https://github.com/claude-mensah/prisons-fr-data/actions/workflows/pages.yml/badge.svg)](https://claude-mensah.github.io/prisons-fr-data/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Source: data.gouv.fr](https://img.shields.io/badge/Open%20Data-data.gouv.fr-000091.svg)](https://www.data.gouv.fr/fr/datasets/statistique-mensuelle-de-la-population-ecrouee-et-detenue-en-france/)

**[Ouvrir le tableau de bord en ligne](https://claude-mensah.github.io/prisons-fr-data/)** · **[Annuaire pratique (sister project)](https://claude-mensah.github.io/annuaire-prisons-fr/)** · **[Dictionnaire des données](data/README.md)**

<br />

<img src="web/public/og-image.png" alt="Aperçu de l'Observatoire Carcéral — données officielles des prisons françaises" width="100%" />

</div>

---

## Sommaire

* [Pourquoi ce projet ?](#pourquoi-ce-projet-)
* [Chiffres clés (`2026-09-01`)](#chiffres-clés-2026-09-01)
* [Pour qui ?](#pour-qui-)
* [Jeux de données produits](#jeux-de-données-produits)
* [Architecture & automatisation mensuelle](#architecture--automatisation-mensuelle)
* [Lancer en local](#lancer-en-local)
* [Projets liés](#projets-liés)
* [Sources & Licence](#sources--licence)

---

## Pourquoi ce projet ?

Les statistiques mensuelles de la population écrouée et détenue publiées par le ministère de la Justice sur [data.gouv.fr](https://www.data.gouv.fr/fr/datasets/statistique-mensuelle-de-la-population-ecrouee-et-detenue-en-france/) sont diffusées sous forme de **classeurs Excel multi-onglets (50 feuilles)** et de PDF difficiles à réutiliser. Certains fichiers comportent même des décalages entre nom de fichier et titre, ou des valeurs non standard (`inf` lorsque la capacité opérationnelle vaut 0, `NC` en outre-mer).

`prisons-fr-data` automatise chaque mois :
1. La **détection fiable** de la dernière publication (date lue à l’intérieur du classeur Excel).
2. La **normalisation** en fichiers CSV et JSON stricts (RFC 8259, `allow_nan=False`).
3. La **validation qualité** (`validate_data.py` + `pytest`) et le **déploiement continu** du tableau de bord sur GitHub Pages.

---

## Chiffres clés (`2026-09-01`)

| Indicateur | Valeur | Évolution annuelle |
| :--- | ---: | ---: |
| **Personnes écrouées** | 107 700 | +6,2 % |
| **Écroués détenus** | 90 020 | +6,8 % |
| **Écroués non détenus** *(DDSE / placement extérieur)* | 17 680 | +3,4 % |
| **Places opérationnelles** | 63 348 | +1,2 % |
| **Densité carcérale globale** | **142,1 %** | *(écart : +26 672 places)* |
| **Matelas au sol** | **8 347** | **+51,8 %** |
| **Part des prévenus** | 27,3 % | +9,7 % |
| **Établissements / quartiers suivis** | 279 | 136 à ≥ 120 % |

*Source : Ministère de la Justice / DGAP-SDEX — GENESIS (situation au 1er septembre 2026).*

---

## Pour qui ?

* **Journalistes & data journalists** : graphiques clairs sur la surpopulation carcérale, exports CSV filtrés prêts à intégrer.
* **Chercheurs, avocats & associations** : séries temporelles propres (25 mois), comparaison par **DISP** et par type d’établissement (`MA/QMA`, `CD/QCD`, `MC/QMC`, `SAS`, `EPM/QM`).
* **Développeurs & civic tech** : pipeline ETL Python reproductible, validation de schéma automatisée, JSON statiques directement consommables sans backend.

---

## Jeux de données produits

Tous les fichiers sont versionnés dans [`data/processed/`](data/processed/) et documentés dans [`data/README.md`](data/README.md) :

| Fichier | Format | Contenu |
| :--- | :--- | :--- |
| `latest_summary.json` | JSON | KPIs nationaux clés et variations annuelles |
| `monthly_timeseries` | CSV / JSON | Évolution mensuelle sur 25 mois (`PR`, `CP`, `CO`, non détenus, DDSE) |
| `disp_density` | CSV / JSON | Densité carcérale par Direction Interrégionale (`DISP` + `DSPOM`) |
| `type_density` | CSV / JSON | Densité selon le type de structure (`MA/QMA`, `CD/QCD`, `MC/QMC`, `SAS`, `EPM/QM`…) |
| `establishments_latest` | CSV / JSON | 279 établissements/quartiers français (capacité, détenus, densité, écart) |
| `overcrowded_120` | CSV / JSON | Sous-ensemble des établissements/quartiers à densité **≥ 120 %** (136 lignes) |
| `metadata.json` | JSON | Traçabilité (URL source, date de situation, SHA-256, horodatage, compteurs) |

---

## Architecture & automatisation mensuelle

```mermaid
flowchart LR
    A["API data.gouv.fr<br/>(XLSX mensuel)"] --> B["scripts/fetch_and_parse.py<br/>Extraction & normalisation"]
    B --> C["data/processed/<br/>CSV & JSON propres"]
    B --> D["scripts/validate_data.py<br/>& pytest"]
    C --> E["GitHub Actions<br/>(cron le 15 du mois)"]
    C --> F["web/public/data/<br/>Dashboard React + Recharts"]
    F --> G["GitHub Pages"]
```

* [`.github/workflows/ci.yml`](.github/workflows/ci.yml) : validation des données, `pytest` et build Vite sur chaque push/PR.
* [`.github/workflows/monthly-update.yml`](.github/workflows/monthly-update.yml) : exécution planifiée **le 15 de chaque mois à 06:00 UTC** (et manuelle via `workflow_dispatch`) — commite et pousse uniquement si de nouvelles données officielles sont publiées.
* [`.github/workflows/pages.yml`](.github/workflows/pages.yml) : déploiement automatique sur GitHub Pages.

---

## Lancer en local

```bash
# 1. Pipeline ETL & tests qualité
pip install -r requirements.txt
python -m scripts.fetch_and_parse
python -m scripts.validate_data
pytest -v

# 2. Tableau de bord interactif
cd web
npm install
npm run dev
```

Build de production : `cd web && npm run build`

---

## Projets liés

* **[`annuaire-prisons-fr`](https://github.com/claude-mensah/annuaire-prisons-fr)** ([site live](https://claude-mensah.github.io/annuaire-prisons-fr/)) — annuaire civique rapide des 188 établissements pénitentiaires et des 10 DISP (téléphones, règles de virement/RIB, permis de visite, générateur local de libellé de virement et d’enveloppe courrier).

---

## Sources & Licence

* **Données sources** : *Statistique mensuelle de la population écrouée et détenue en France* — Ministère de la Justice / DGAP-SDEX (GENESIS), **Licence Ouverte / Open Licence 2.0** sur [data.gouv.fr](https://www.data.gouv.fr/fr/datasets/statistique-mensuelle-de-la-population-ecrouee-et-detenue-en-france/).
* **Code** : Licence [MIT](LICENSE).
