# Observatoire Carcéral — `prisons-fr-data`

[![CI](https://github.com/claude-mensah/prisons-fr-data/actions/workflows/ci.yml/badge.svg)](https://github.com/claude-mensah/prisons-fr-data/actions/workflows/ci.yml)
[![Monthly Data Update](https://github.com/claude-mensah/prisons-fr-data/actions/workflows/monthly-update.yml/badge.svg)](https://github.com/claude-mensah/prisons-fr-data/actions/workflows/monthly-update.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Pipeline **Open Data automatisé** et **tableau de bord interactif** sur la population écrouée et détenue dans les établissements pénitentiaires français, à partir des publications officielles mensuelles du ministère de la Justice (`data.gouv.fr`).

> **Tableau de bord en ligne** : [claude-mensah.github.io/prisons-fr-data](https://claude-mensah.github.io/prisons-fr-data/)  
> *(activer GitHub Pages → Source : **GitHub Actions** dans les paramètres du dépôt si ce n’est pas encore fait)*

---

## Pourquoi ce projet ?

Les statistiques mensuelles de la population écrouée et détenue publiées sur [data.gouv.fr](https://www.data.gouv.fr/fr/datasets/statistique-mensuelle-de-la-population-ecrouee-et-detenue-en-france/) sont des fichiers **Excel multi-onglets (50 feuilles)** et des PDF difficiles à réutiliser directement. Certains fichiers présentent également des anomalies de nommage (ex. nom de fichier décalé d’un mois par rapport au titre) ou des valeurs non standard (`inf` lorsque la capacité opérationnelle vaut 0, `NC` sur de petits établissements d’outre-mer).

`prisons-fr-data` transforme automatiquement chaque mois la dernière publication officielle en **jeux de données propres (CSV / JSON)**, validés par une suite de tests automatisés, puis les affiche dans une interface web accessible et filtrable.

---

## Aperçu des derniers chiffres (`2026-09-01`)

| Indicateur | Valeur | Évolution annuelle |
| :--- | ---: | ---: |
| **Personnes écrouées** | 107 700 | +6,2 % |
| **Écroués détenus** | 90 020 | +6,8 % |
| **Écroués non détenus** *(bracelet / placement ext.)* | 17 680 | +3,4 % |
| **Places opérationnelles** | 63 348 | +1,2 % |
| **Densité carcérale globale** | **142,1 %** | *(écart : +26 672 places)* |
| **Matelas au sol** | **8 347** | **+51,8 %** |
| **Part des prévenus** | 27,3 % | +9,7 % |
| **Établissements / quartiers suivis** | 279 | 136 à ≥ 120 % |

*Source : Ministère de la Justice / DGAP-SDEX — GENESIS (situation au 1er septembre 2026).*

---

## Architecture

```mermaid
flowchart LR
    A["API data.gouv.fr<br/>(XLSX mensuel)"] --> B["scripts/fetch_and_parse.py<br/>Extraction & normalisation"]
    B --> C["data/processed/<br/>CSV & JSON propres"]
    B --> D["scripts/validate_data.py<br/>& pytest"]
    C --> E["GitHub Actions<br/>(cron le 15 du mois)"]
    C --> F["web/public/data/<br/>Tableau de bord React + Recharts"]
    F --> G["GitHub Pages"]
```

### Structure du dépôt

```text
prisons-fr-data/
├── .github/workflows/
│   ├── ci.yml                # Tests Python, validation qualité et build Vite
│   ├── monthly-update.yml    # Cron mensuel -> ETL -> commit si nouvelles données
│   └── pages.yml             # Déploiement continu sur GitHub Pages
├── data/
│   ├── processed/            # Sorties propres CSV / JSON + metadata.json
│   └── README.md             # Dictionnaire complet des données
├── scripts/
│   ├── fetch_and_parse.py    # Pipeline ETL typé (live API ou --input-file)
│   └── validate_data.py      # Contrôles d'intégrité, bornes et réconciliation
├── tests/
│   └── test_pipeline.py      # Tests unitaires et d'intégration (pytest)
├── web/                      # Dashboard React + Vite + TypeScript + Tailwind + Recharts
└── requirements.txt
```

---

## Jeux de données produits

Chaque fichier est disponible dans [`data/processed/`](data/processed/) (détail des colonnes dans [`data/README.md`](data/README.md)) :

| Fichier | Format | Description |
| :--- | :--- | :--- |
| `latest_summary.json` | JSON | Indicateurs nationaux clés et variations annuelles |
| `monthly_timeseries` | CSV / JSON | Historique mensuel sur 25 mois (prévenus, condamnés, non détenus, DDSE) |
| `disp_density` | CSV / JSON | Densité carcérale par Direction Interrégionale (DISP + DSPOM) |
| `type_density` | CSV / JSON | Densité par type de structure (`MA/QMA`, `CD/QCD`, `MC/QMC`, `SAS`, `EPM/QM`…) |
| `establishments_latest` | CSV / JSON | Tous les établissements et quartiers français (capacité, détenus, densité, écart) |
| `overcrowded_120` | CSV / JSON | Établissements / quartiers à densité ≥ 120 % |
| `metadata.json` | JSON | Traçabilité (URL source, date de situation, SHA-256, horodatage, compteurs) |

---

## Lancer en local

### 1. Pipeline ETL & tests Python

```bash
pip install -r requirements.txt

# Télécharge la dernière publication data.gouv.fr, génère CSV/JSON et synchronise web/public/data/
python -m scripts.fetch_and_parse

# Vérifie la cohérence et les sommes nationales
python -m scripts.validate_data

# Lance les tests
pytest -v
```

### 2. Tableau de bord interactif

```bash
cd web
npm install
npm run dev
```

Build de production :

```bash
npm run build
```

---

## Mise à jour mensuelle automatique

Le workflow [`.github/workflows/monthly-update.yml`](.github/workflows/monthly-update.yml) s’exécute automatiquement **le 15 de chaque mois à 06:00 UTC** (et peut être déclenché manuellement via `workflow_dispatch`) :

1. Interroge l’API `data.gouv.fr` et vérifie la **date de situation réelle à l’intérieur du classeur** (pour éviter les pièges de nommage).
2. Exécute le parsing, les contrôles d’intégrité et `pytest`.
3. Si de nouvelles données sont détectées, commite et pousse `data/processed/` et `web/public/data/`, ce qui redéploie automatiquement GitHub Pages.

---

## Sources & Licence

* **Données sources** : *Statistique mensuelle de la population écrouée et détenue en France* — Ministère de la Justice / DGAP-SDEX (GENESIS), publiée sous **Licence Ouverte / Open Licence 2.0** sur [data.gouv.fr](https://www.data.gouv.fr/fr/datasets/statistique-mensuelle-de-la-population-ecrouee-et-detenue-en-france/).
* **Code** : Licence [MIT](LICENSE).
