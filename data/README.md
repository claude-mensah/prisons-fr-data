# Dictionnaire des données — `prisons-fr-data`

Ce répertoire contient les données brutes (`raw/`) et traitées (`processed/`) issues de la publication mensuelle du ministère de la Justice sur `data.gouv.fr` :

- **Jeu de données** : [Statistique mensuelle de la population écrouée et détenue en France](https://www.data.gouv.fr/fr/datasets/statistique-mensuelle-de-la-population-ecrouee-et-detenue-en-france/)
- **Source** : Ministère de la Justice — GENESIS / IP Gide-GENESIS (traitement DGAP-SSER) et fichier des places opérationnelles (DGAP / EMS / EMS2).
- **Mise à jour** : générée par `python3 -m scripts.fetch_and_parse` et validée par `python3 -m scripts.validate_data`. Les fichiers JSON et CSV générés dans `data/processed/` sont également synchronisés vers `web/public/data/`.

---

## Fichiers générés (`data/processed/`)

### 1. `metadata.json`
Métadonnées de traçabilité de l'extraction.

| Champ | Type | Description |
| --- | --- | --- |
| `dataset_id` | string | Identifiant interne `data.gouv.fr` du jeu de données |
| `dataset_url` | string | URL publique du jeu de données |
| `resource_title` | string | Titre de la ressource XLSX sélectionnée |
| `resource_url` | string | URL de téléchargement du fichier source |
| `situation_date` | string (`YYYY-MM-DD`) | Date de situation réelle détectée **à l'intérieur du classeur** (`Chiffres_cles` / `Tab1` / `Tab2`) |
| `sha256` | string | Empreinte SHA-256 du fichier XLSX brut |
| `extracted_at` | string (ISO 8601 UTC) | Horodatage de l'extraction |
| `counts` | object | Nombre de lignes générées pour chaque jeu de données |

### 2. `latest_summary.json`
Indicateurs clés nationaux (`Chiffres_cles`) et répartition géographique (`Tab1`).

- `situation_date` : date de référence (`YYYY-MM-DD`).
- `densite_totale_pct` : densité carcérale globale calculée (`ecroues_detenus / places_operationnelles × 100`, en `%`).
- `part_prevenus_pct` : part des prévenus parmi les écroués détenus (`prevenus / ecroues_detenus × 100`, en `%`).
- `ecart_places` : différence `ecroues_detenus - places_operationnelles` (positif = surnombre).
- `kpis` : dictionnaire contenant pour chaque catégorie `value` (effectif entier), `previous_year` (effectif à N-1) et `yoy_pct` (évolution annuelle en `%`) :
  - `ecroues`, `ecroues_non_detenus`, `ddse` (bracelet électronique), `placement_exterieur_non_heberge`
  - `ecroues_detenus`, `prevenus`, `condamnes_prevenus`, `condamnes_semi_liberte`, `condamnes_placement_exterieur_heberge`, `condamnes_hors_sl_pe`
  - `places_operationnelles`, `matelas_au_sol`
- `repartition_geo` : effectifs par niveau (`Métropole`, `Outre-Mer`, `Total France entière`).
- `density_buckets` : répartition des établissements/quartiers par tranche de densité carcérale.

### 3. `monthly_timeseries.json` / `monthly_timeseries.csv`
Série temporelle mensuelle (25 derniers mois) fusionnant `Tab2` (écroués détenus) et `Tab4` (écroués non détenus) sur la colonne `date`.

| Colonne | Unité | Description |
| --- | --- | --- |
| `date` | `YYYY-MM-DD` | 1er du mois de situation |
| `pr` | personnes | Prévenus |
| `cp` | personnes | Condamnés-prévenus |
| `co` | personnes | Condamnés |
| `ecroues_detenus` | personnes | Total des personnes écrouées détenues |
| `variation_mensuelle_pct` | `%` | Variation mensuelle des écroués détenus |
| `pct_prevenus` | `%` | Part des prévenus parmi les détenus |
| `ddse_ap` | personnes | DDSE en aménagement de peine |
| `ddse_lsc` | personnes | DDSE en libération sous contrainte |
| `total_ddse` | personnes | Total détention à domicile sous surveillance électronique |
| `penh_ap` | personnes | Placement extérieur non hébergé en aménagement de peine |
| `penh_lsc` | personnes | Placement extérieur non hébergé en libération sous contrainte |
| `total_penh` | personnes | Total placement extérieur non hébergé |
| `ecroues_non_detenus` | personnes | Total écroués non détenus (`total_ddse + total_penh`) |
| `total_ecroues` | personnes | Total général des personnes écrouées |

### 4. `disp_density.json` / `disp_density.csv`
Densité carcérale par Direction Interrégionale des Services Pénitentiaires (`Tab10`), incluant `Total Métropole`, `DSPOM` et `Total France entière`.

| Colonne | Unité | Description |
| --- | --- | --- |
| `disp` | texte | Nom de la DISP / DSPOM ou total |
| `ma_qma_pct` | `%` | Densité en maison d'arrêt / quartier maison d'arrêt (hors places mineurs) |
| `epm_qm_pct` | `%` | Densité en EPM / quartier mineurs |
| `etablissements_peine_pct` | `%` | Densité en établissements pour peine |
| `densite_totale_pct` | `%` | Densité carcérale totale |

### 5. `type_density.json` / `type_density.csv`
Densité carcérale par type d'établissement ou quartier (`Tab11`).

| Colonne | Unité | Description |
| --- | --- | --- |
| `type_etablissement` | texte | `CD/QCD`, `CNE`, `CSL/QSL`, `EPM/QM`, `EPSN`, `MA/QMA (1)`, `MC/QMC`, `SAS`, `Total France entière` |
| `ecroues_detenus` | personnes | Nombre de personnes détenues |
| `capacite_operationnelle` | places | Nombre de places effectivement disponibles |
| `densite_pct` | `%` | Ratio `ecroues_detenus / capacite_operationnelle × 100` |

### 6. `establishments_latest.json` / `establishments_latest.csv`
Détail par établissement et par quartier administratif pour les 9 DISP et l'Outre-Mer (`Tab14` à `Tab23`). Les lignes de totaux, d'en-têtes et de notes de bas de page sont exclues.

| Colonne | Unité | Description |
| --- | --- | --- |
| `disp` | texte | Nom normalisé de la DISP (`DISP BORDEAUX` … `DISP TOULOUSE`, `DSPOM`) |
| `etablissement` | texte | Nom de l'établissement pénitentiaire |
| `quartier` | texte | Quartier administratif (`MA/QMA`, `CD/QCD`, `CSL/QSL`, `MC/QMC`, `SAS`, `CNE`, `EPM/QM`, `EPSN`) |
| `capacite_circulaire` | places | Capacité selon la norme circulaire AP 88.05G du 17 mai 1988 |
| `capacite_operationnelle` | places | Places effectivement disponibles |
| `detenus` | personnes | Personnes écrouées détenues (`null`/vide si `NC`) |
| `densite_pct` | `%` | Densité carcérale (`null`/vide si `NC` ou capacité nulle) |
| `ecart_places` | places | `detenus - capacite_operationnelle` (positif = surnombre) |

### 7. `overcrowded_120.json` / `overcrowded_120.csv`
Sous-ensemble des établissements ou quartiers affichant une densité carcérale supérieure ou égale à 120 % (`Tab24`), avec les mêmes colonnes que `establishments_latest`.

---

## Précautions et limites des sources (GENESIS / DGAP)

- **Décalages titre / nom de fichier sur `data.gouv.fr`** : certains fichiers mensuels publiés présentent une incohérence entre le nom du fichier et le mois indiqué dans le titre de la ressource. Le pipeline détecte systématiquement la vraie date de situation **à l'intérieur du classeur Excel**.
- **Valeurs `NC` (non communiqué)** : certains très petits établissements d'Outre-Mer (par ex. Saint-Pierre-et-Miquelon, Taiohae, Uturoa, Mata Utu) sont masqués (`NC`) dans le fichier source par confidentialité statistique. Ils sont convertis en `null` (JSON) / cellule vide (CSV). Par conséquent, la somme des détenus par ligne d'établissement peut être légèrement inférieure (d'une vingtaine de personnes) au total national consolidé de `Tab1`.
- **Capacité opérationnelle nulle** : lorsqu'un quartier affiche une capacité opérationnelle égale à `0` tout en accueillant des détenus (ex. `CP VENDIN LE VIEIL` — `MC/QMC`), Excel produit une valeur infinie (`inf`). Pour garantir un JSON strict (RFC 8259), `densite_pct` est alors converti en `null` tandis que `ecart_places` reste renseigné.
- **Quartiers administratifs uniquement** : les places femmes et mineurs sont comptabilisées dans les quartiers administratifs correspondants (`QMA`, `QCD`, `QSL`, `SAS`, `QMC`).
