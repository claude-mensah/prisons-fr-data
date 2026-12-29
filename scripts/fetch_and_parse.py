"""Fetch and parse French prison population statistics from data.gouv.fr.

Usage:
    python3 -m scripts.fetch_and_parse
    python3 -m scripts.fetch_and_parse --input-file /tmp/sample_092026.xlsx --no-sync-web
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import hashlib
import json
import math
import re
import shutil
import warnings
from pathlib import Path
from typing import Any

import openpyxl
import requests

DATASET_SLUG = "statistique-mensuelle-de-la-population-ecrouee-et-detenue-en-france"
DATASET_API_URL = f"https://www.data.gouv.fr/api/1/datasets/{DATASET_SLUG}/"
DATASET_PAGE_URL = f"https://www.data.gouv.fr/fr/datasets/{DATASET_SLUG}/"

DEFAULT_RAW_DIR = Path("data/raw")
DEFAULT_PROCESSED_DIR = Path("data/processed")
DEFAULT_WEB_DATA_DIR = Path("web/public/data")

FRENCH_MONTHS: dict[str, int] = {
    "janvier": 1,
    "février": 2,
    "fevrier": 2,
    "mars": 3,
    "avril": 4,
    "mai": 5,
    "juin": 6,
    "juillet": 7,
    "août": 8,
    "aout": 8,
    "septembre": 9,
    "octobre": 10,
    "novembre": 11,
    "décembre": 12,
    "decembre": 12,
}

DISP_NAME_MAP: dict[str, str] = {
    "bordeaux": "DISP BORDEAUX",
    "dijon": "DISP DIJON",
    "lille": "DISP LILLE",
    "lyon": "DISP LYON",
    "marseille": "DISP MARSEILLE",
    "paris": "DISP PARIS",
    "rennes": "DISP RENNES",
    "strasbourg": "DISP STRASBOURG",
    "toulouse": "DISP TOULOUSE",
    "outre-mer": "DSPOM",
    "outre mer": "DSPOM",
}


def parse_french_int(value: Any) -> int | None:
    """Parse an integer from Excel cells that may use French spaces or decimal floats."""
    if value is None:
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return int(round(value))
    text = str(value).strip()
    if not text or text.upper() in {"NC", "ND", "N/A", "--", "-"}:
        return None
    cleaned = (
        text.replace("\u202f", "")
        .replace("\xa0", "")
        .replace(" ", "")
        .replace(",", ".")
    )
    try:
        return int(round(float(cleaned)))
    except ValueError:
        return None


def parse_french_float(value: Any) -> float | None:
    """Parse a float or percentage string (e.g. '142,1 %', '0,8 %', '--') into a float."""
    if value is None:
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        val = float(value)
        return round(val, 2) if math.isfinite(val) else None
    text = str(value).strip()
    if not text or text.upper() in {"NC", "ND", "N/A", "--", "-", "INF", "-INF", "NAN"}:
        return None
    cleaned = (
        text.replace("%", "")
        .replace("\u202f", "")
        .replace("\xa0", "")
        .replace(" ", "")
        .replace(",", ".")
    )
    try:
        val = float(cleaned)
        return round(val, 2) if math.isfinite(val) else None
    except ValueError:
        return None


def parse_french_date(value: Any) -> str | None:
    """Parse a French date phrase or ISO date string into YYYY-MM-DD."""
    if value is None:
        return None
    if isinstance(value, (dt.datetime, dt.date)):
        return value.strftime("%Y-%m-%d")
    text = str(value).strip()
    if not text:
        return None

    iso_match = re.search(r"(\d{4})-(\d{2})-(\d{2})", text)
    if iso_match:
        return iso_match.group(0)

    fr_match = re.search(
        r"(?:au\s+)?(1er|\d{1,2})\s+([a-zéûîôàèê]+)\s+(\d{4})",
        text,
        flags=re.IGNORECASE,
    )
    if fr_match:
        day_raw, month_raw, year_raw = fr_match.groups()
        day = 1 if day_raw.lower() == "1er" else int(day_raw)
        month = FRENCH_MONTHS.get(month_raw.lower())
        if month is not None:
            return f"{int(year_raw):04d}-{month:02d}-{day:02d}"

    return None


def clean_label(value: Any) -> str:
    """Normalize whitespace in an Excel label."""
    if value is None:
        return ""
    return re.sub(r"\s+", " ", str(value)).strip()


def normalize_disp_name(title: str) -> str:
    """Extract a canonical DISP name from a Tab14..Tab23 title."""
    lower = title.lower()
    for key, canonical in DISP_NAME_MAP.items():
        if key in lower:
            return canonical
    # Fallback: take text after the last dash
    if "-" in title:
        return clean_label(title.split("-")[-1])
    return clean_label(title)


def compute_sha256(path: Path) -> str:
    """Return the SHA-256 hex digest of a file."""
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _extract_date_score_from_resource(resource: dict[str, Any]) -> tuple[int, int, str]:
    """Build a sortable tuple (year, month, last_modified) for selecting the latest XLSX."""
    url = str(resource.get("url") or "")
    title = str(resource.get("title") or "")
    last_modified = str(resource.get("last_modified") or "")

    # Try DDMMYYYY or YYYYMMDD in filename
    m_dmy = re.search(r"(\d{2})(\d{2})(20\d{2})", url)
    if m_dmy:
        _, month_s, year_s = m_dmy.groups()
        month, year = int(month_s), int(year_s)
        if 1 <= month <= 12:
            return (year, month, last_modified)

    # Try French month + year in title
    m_fr = re.search(r"([a-zéûîôàèê]+)\s+(20\d{2})", title, flags=re.IGNORECASE)
    if m_fr:
        month_s, year_s = m_fr.groups()
        month = FRENCH_MONTHS.get(month_s.lower(), 0)
        if month:
            return (int(year_s), month, last_modified)

    return (0, 0, last_modified)


def fetch_latest_resource(raw_dir: Path, timeout: int = 30) -> tuple[Path, dict[str, Any]]:
    """Query data.gouv.fr API and download the most recent XLSX resource."""
    resp = requests.get(DATASET_API_URL, timeout=timeout)
    resp.raise_for_status()
    dataset = resp.json()

    candidates: list[dict[str, Any]] = []
    for res in dataset.get("resources", []):
        fmt = str(res.get("format") or "").lower()
        url = str(res.get("url") or "")
        if fmt == "xlsx" or url.lower().endswith(".xlsx"):
            candidates.append(res)

    if not candidates:
        raise RuntimeError("No XLSX resource found in data.gouv.fr dataset.")

    # Prefer highest last_modified first, breaking ties with filename/title date score.
    # Because some resources have mismatched filename vs title dates, we inspect the
    # top few candidates by last_modified and pick the one with the latest internal date.
    top_candidates = sorted(
        candidates,
        key=lambda r: (str(r.get("last_modified") or ""), _extract_date_score_from_resource(r)),
        reverse=True,
    )[:5]

    raw_dir.mkdir(parents=True, exist_ok=True)
    best_path: Path | None = None
    best_meta: dict[str, Any] | None = None
    best_situation_date = ""

    for res in top_candidates:
        url = str(res["url"])
        filename = url.split("/")[-1].split("?")[0] or "latest.xlsx"
        dest = raw_dir / filename
        dl = requests.get(url, timeout=60)
        dl.raise_for_status()
        dest.write_bytes(dl.content)

        try:
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                wb = openpyxl.load_workbook(dest, data_only=True, read_only=True)
                situation_date = detect_situation_date(wb)
                wb.close()
        except Exception:
            continue

        if situation_date and situation_date > best_situation_date:
            best_situation_date = situation_date
            best_path = dest
            best_meta = {
                "dataset_id": dataset.get("id"),
                "dataset_url": DATASET_PAGE_URL,
                "resource_id": res.get("id"),
                "resource_title": res.get("title"),
                "resource_url": url,
                "resource_last_modified": res.get("last_modified"),
            }
            # Usually the very first candidate is the true latest.
            if res is top_candidates[0]:
                break

    if best_path is None or best_meta is None:
        raise RuntimeError("Failed to download and parse any valid XLSX candidate.")

    return best_path, best_meta


def detect_situation_date(wb: openpyxl.Workbook) -> str | None:
    """Detect the true situation date from inside the workbook."""
    for sheet_name in ("Chiffres_cles", "Tab1", "Tab2"):
        if sheet_name not in wb.sheetnames:
            continue
        ws = wb[sheet_name]
        for row_idx in range(1, 6):
            for col_idx in range(1, 4):
                try:
                    val = ws.cell(row_idx, col_idx).value
                except Exception:
                    continue
                parsed = parse_french_date(val)
                if parsed:
                    return parsed
    return None


def parse_chiffres_cles(wb: openpyxl.Workbook, situation_date: str | None) -> dict[str, Any]:
    """Parse key national KPIs from Chiffres_cles and Tab1."""
    ws = wb["Chiffres_cles"]

    def find_row_by_prefix(prefix: str, col: int = 1) -> tuple[Any, Any, Any] | None:
        prefix_l = prefix.lower()
        for r in range(1, ws.max_row + 1):
            label = clean_label(ws.cell(r, col).value).lower()
            if label == prefix_l or label.startswith(prefix_l):
                return (
                    ws.cell(r, col + 1).value,
                    ws.cell(r, col + 2).value,
                    ws.cell(r, col + 3).value,
                )
        return None

    def extract_kpi(label: str) -> dict[str, Any]:
        row = find_row_by_prefix(label)
        if row is None:
            return {"value": None, "previous_year": None, "yoy_pct": None}
        return {
            "value": parse_french_int(row[0]),
            "previous_year": parse_french_int(row[1]),
            "yoy_pct": parse_french_float(row[2]),
        }

    kpis = {
        "ecroues": extract_kpi("Ecroués"),
        "ecroues_non_detenus": extract_kpi("Ecroués non détenus"),
        "ddse": extract_kpi("dont condamnés en détention à domicile sous surveillance électronique"),
        "placement_exterieur_non_heberge": extract_kpi("dont condamnés en placement extérieur non hébergés"),
        "ecroues_detenus": extract_kpi("Ecroués détenus"),
        "prevenus": extract_kpi("dont prévenus"),
        "condamnes_prevenus": extract_kpi("dont condamnés-prévenus"),
        "condamnes_semi_liberte": extract_kpi("dont condamnés en semi-liberté"),
        "condamnes_placement_exterieur_heberge": extract_kpi("dont condamnés en placement extérieur hébergés"),
        "condamnes_hors_sl_pe": extract_kpi("dont condamnés hors semi-liberté et placement extérieur hébergé"),
        "places_operationnelles": extract_kpi("Places opérationnelles"),
        "matelas_au_sol": extract_kpi("Matelas au sol"),
    }

    detenus_val = kpis["ecroues_detenus"]["value"]
    places_val = kpis["places_operationnelles"]["value"]
    prevenus_val = kpis["prevenus"]["value"]

    densite_totale_pct = (
        round((detenus_val / places_val) * 100, 1)
        if detenus_val is not None and places_val
        else None
    )
    part_prevenus_pct = (
        round((prevenus_val / detenus_val) * 100, 1)
        if prevenus_val is not None and detenus_val
        else None
    )

    # Parse Tab1 geographic split (Métropole / Outre-Mer / Total France entière)
    repartition_geo: list[dict[str, Any]] = []
    if "Tab1" in wb.sheetnames:
        ws1 = wb["Tab1"]
        for r in range(6, ws1.max_row + 1):
            niveau = clean_label(ws1.cell(r, 1).value)
            if not niveau or niveau.lower() == "niveau":
                continue
            repartition_geo.append(
                {
                    "niveau": niveau,
                    "ecroues_detenus": parse_french_int(ws1.cell(r, 2).value),
                    "ecroues_non_detenus": parse_french_int(ws1.cell(r, 3).value),
                    "total_ecroues": parse_french_int(ws1.cell(r, 4).value),
                }
            )

    # Parse density distribution bullets from Chiffres_cles column F
    density_buckets: list[dict[str, Any]] = []
    for r in range(25, min(ws.max_row + 1, 40)):
        txt = clean_label(ws.cell(r, 6).value)
        if not txt:
            continue
        m = re.search(r"(\d+)\s+[éée]tablissements?", txt, flags=re.IGNORECASE)
        if m:
            density_buckets.append({"label": txt.lstrip("- ").rstrip(";."), "count": int(m.group(1))})

    return {
        "situation_date": situation_date,
        "densite_totale_pct": densite_totale_pct,
        "part_prevenus_pct": part_prevenus_pct,
        "ecart_places": (
            detenus_val - places_val
            if detenus_val is not None and places_val is not None
            else None
        ),
        "kpis": kpis,
        "repartition_geo": repartition_geo,
        "density_buckets": density_buckets,
    }


def parse_monthly_timeseries(wb: openpyxl.Workbook) -> list[dict[str, Any]]:
    """Merge Tab2 (detained evolution) and Tab4 (non-detained evolution) on ISO date."""
    by_date: dict[str, dict[str, Any]] = {}

    if "Tab2" in wb.sheetnames:
        ws2 = wb["Tab2"]
        for r in range(6, ws2.max_row + 1):
            date_iso = parse_french_date(ws2.cell(r, 1).value)
            if not date_iso:
                continue
            by_date[date_iso] = {
                "date": date_iso,
                "pr": parse_french_int(ws2.cell(r, 2).value),
                "cp": parse_french_int(ws2.cell(r, 3).value),
                "co": parse_french_int(ws2.cell(r, 4).value),
                "ecroues_detenus": parse_french_int(ws2.cell(r, 5).value),
                "variation_mensuelle_pct": parse_french_float(ws2.cell(r, 6).value),
                "pct_prevenus": parse_french_float(ws2.cell(r, 7).value),
                "ddse_ap": None,
                "ddse_lsc": None,
                "total_ddse": None,
                "penh_ap": None,
                "penh_lsc": None,
                "total_penh": None,
                "ecroues_non_detenus": None,
                "total_ecroues": None,
            }

    if "Tab4" in wb.sheetnames:
        ws4 = wb["Tab4"]
        for r in range(8, ws4.max_row + 1):
            date_iso = parse_french_date(ws4.cell(r, 1).value)
            if not date_iso:
                continue
            row = by_date.setdefault(
                date_iso,
                {
                    "date": date_iso,
                    "pr": None,
                    "cp": None,
                    "co": None,
                    "ecroues_detenus": None,
                    "variation_mensuelle_pct": None,
                    "pct_prevenus": None,
                },
            )
            ddse_ap = parse_french_int(ws4.cell(r, 2).value)
            ddse_lsc = parse_french_int(ws4.cell(r, 3).value)
            total_ddse = parse_french_int(ws4.cell(r, 4).value)
            penh_ap = parse_french_int(ws4.cell(r, 5).value)
            penh_lsc = parse_french_int(ws4.cell(r, 6).value)
            total_penh = parse_french_int(ws4.cell(r, 7).value)

            non_detenus = (
                total_ddse + total_penh
                if total_ddse is not None and total_penh is not None
                else None
            )
            detenus = row.get("ecroues_detenus")
            row.update(
                {
                    "ddse_ap": ddse_ap,
                    "ddse_lsc": ddse_lsc,
                    "total_ddse": total_ddse,
                    "penh_ap": penh_ap,
                    "penh_lsc": penh_lsc,
                    "total_penh": total_penh,
                    "ecroues_non_detenus": non_detenus,
                    "total_ecroues": (
                        detenus + non_detenus
                        if detenus is not None and non_detenus is not None
                        else None
                    ),
                }
            )

    return [by_date[d] for d in sorted(by_date)]


def parse_disp_density(wb: openpyxl.Workbook) -> list[dict[str, Any]]:
    """Parse prison density by DISP from Tab10."""
    ws = wb["Tab10"]
    rows: list[dict[str, Any]] = []
    for r in range(8, ws.max_row + 1):
        disp = clean_label(ws.cell(r, 1).value)
        if not disp or disp.startswith("("):
            continue
        rows.append(
            {
                "disp": disp,
                "ma_qma_pct": parse_french_float(ws.cell(r, 2).value),
                "epm_qm_pct": parse_french_float(ws.cell(r, 3).value),
                "etablissements_peine_pct": parse_french_float(ws.cell(r, 4).value),
                "densite_totale_pct": parse_french_float(ws.cell(r, 5).value),
            }
        )
    return rows


def parse_type_density(wb: openpyxl.Workbook) -> list[dict[str, Any]]:
    """Parse prison density by establishment/quarter type from Tab11."""
    ws = wb["Tab11"]
    rows: list[dict[str, Any]] = []
    for r in range(8, ws.max_row + 1):
        type_label = clean_label(ws.cell(r, 1).value)
        if not type_label or type_label.startswith("("):
            continue
        if type_label.lower().startswith(("capacité opérationnelle", "densité carcérale")):
            continue
        detenus = parse_french_int(ws.cell(r, 2).value)
        capacite = parse_french_int(ws.cell(r, 3).value)
        if detenus is None and capacite is None:
            continue
        rows.append(
            {
                "type_etablissement": type_label,
                "ecroues_detenus": detenus,
                "capacite_operationnelle": capacite,
                "densite_pct": parse_french_float(ws.cell(r, 4).value),
            }
        )
    return rows


def parse_establishments(wb: openpyxl.Workbook) -> list[dict[str, Any]]:
    """Parse all establishments across Tab14..Tab23."""
    records: list[dict[str, Any]] = []
    for tab_num in range(14, 24):
        sheet_name = f"Tab{tab_num}"
        if sheet_name not in wb.sheetnames:
            continue
        ws = wb[sheet_name]
        title = clean_label(ws.cell(1, 1).value)
        disp = normalize_disp_name(title)

        header_row = 7
        for r in range(header_row + 1, ws.max_row + 1):
            etab = clean_label(ws.cell(r, 1).value)
            quartier = clean_label(ws.cell(r, 2).value)

            if not etab:
                continue
            etab_l = etab.lower()
            if (
                etab_l == "total"
                or etab_l.startswith("total ")
                or etab_l.startswith("direction interrégionale")
                or etab_l.startswith("direction interregionale")
                or etab_l.startswith("(")
                or etab_l.startswith("capacité norme")
                or etab_l.startswith("capacité opérationnelle")
                or etab_l.startswith("densité carcérale")
                or quartier.lower() == "total"
            ):
                continue

            cap_circ = parse_french_int(ws.cell(r, 3).value)
            cap_op = parse_french_int(ws.cell(r, 4).value)
            detenus = parse_french_int(ws.cell(r, 5).value)
            densite_pct = parse_french_float(ws.cell(r, 6).value)

            ecart = (
                detenus - cap_op
                if detenus is not None and cap_op is not None
                else None
            )

            records.append(
                {
                    "disp": disp,
                    "etablissement": etab,
                    "quartier": quartier,
                    "capacite_circulaire": cap_circ,
                    "capacite_operationnelle": cap_op,
                    "detenus": detenus,
                    "densite_pct": densite_pct,
                    "ecart_places": ecart,
                }
            )
    return records


def parse_overcrowded_120(wb: openpyxl.Workbook) -> list[dict[str, Any]]:
    """Parse establishments/quarters with density >= 120% from Tab24."""
    ws = wb["Tab24"]
    rows: list[dict[str, Any]] = []
    for r in range(8, ws.max_row + 1):
        disp = clean_label(ws.cell(r, 1).value)
        etab = clean_label(ws.cell(r, 2).value)
        quartier = clean_label(ws.cell(r, 3).value)
        if not disp or not etab:
            continue
        if disp.lower().startswith(("total", "direction", "(", "capacité", "densité")):
            continue
        cap_circ = parse_french_int(ws.cell(r, 4).value)
        cap_op = parse_french_int(ws.cell(r, 5).value)
        detenus = parse_french_int(ws.cell(r, 6).value)
        densite_pct = parse_french_float(ws.cell(r, 7).value)
        rows.append(
            {
                "disp": disp,
                "etablissement": etab,
                "quartier": quartier,
                "capacite_circulaire": cap_circ,
                "capacite_operationnelle": cap_op,
                "detenus": detenus,
                "densite_pct": densite_pct,
                "ecart_places": (
                    detenus - cap_op
                    if detenus is not None and cap_op is not None
                    else None
                ),
            }
        )
    return rows


def write_json(path: Path, data: Any) -> None:
    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
        encoding="utf-8",
    )


def write_csv(path: Path, rows: list[dict[str, Any]]) -> None:
    if not rows:
        path.write_text("", encoding="utf-8")
        return
    fieldnames = list(rows[0].keys())
    with path.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        for row in rows:
            writer.writerow({k: "" if v is None else v for k, v in row.items()})


def sync_to_web(processed_dir: Path, web_dir: Path) -> int:
    """Copy all generated JSON and CSV files to web/public/data/."""
    web_dir.mkdir(parents=True, exist_ok=True)
    copied = 0
    for ext in ("*.json", "*.csv"):
        for src in sorted(processed_dir.glob(ext)):
            shutil.copy2(src, web_dir / src.name)
            copied += 1
    return copied


def run_pipeline(
    input_file: Path | None = None,
    processed_dir: Path = DEFAULT_PROCESSED_DIR,
    raw_dir: Path = DEFAULT_RAW_DIR,
    sync_web: bool = True,
    web_dir: Path = DEFAULT_WEB_DATA_DIR,
) -> dict[str, Any]:
    """Execute the full ETL pipeline and return the generated metadata."""
    if input_file is not None:
        xlsx_path = input_file.resolve()
        if not xlsx_path.exists():
            raise FileNotFoundError(f"Input file not found: {xlsx_path}")
        source_meta = {
            "dataset_id": None,
            "dataset_url": DATASET_PAGE_URL,
            "resource_title": xlsx_path.name,
            "resource_url": f"file://{xlsx_path}",
            "resource_last_modified": None,
        }
    else:
        xlsx_path, source_meta = fetch_latest_resource(raw_dir)

    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        wb = openpyxl.load_workbook(xlsx_path, data_only=True)

    situation_date = detect_situation_date(wb)
    if not situation_date:
        wb.close()
        raise ValueError(f"Could not detect situation date inside {xlsx_path}")

    summary = parse_chiffres_cles(wb, situation_date)
    timeseries = parse_monthly_timeseries(wb)
    disp_density = parse_disp_density(wb)
    type_density = parse_type_density(wb)
    establishments = parse_establishments(wb)
    overcrowded_120 = parse_overcrowded_120(wb)
    wb.close()

    processed_dir.mkdir(parents=True, exist_ok=True)

    write_json(processed_dir / "latest_summary.json", summary)

    write_json(processed_dir / "monthly_timeseries.json", timeseries)
    write_csv(processed_dir / "monthly_timeseries.csv", timeseries)

    write_json(processed_dir / "disp_density.json", disp_density)
    write_csv(processed_dir / "disp_density.csv", disp_density)

    write_json(processed_dir / "type_density.json", type_density)
    write_csv(processed_dir / "type_density.csv", type_density)

    write_json(processed_dir / "establishments_latest.json", establishments)
    write_csv(processed_dir / "establishments_latest.csv", establishments)

    write_json(processed_dir / "overcrowded_120.json", overcrowded_120)
    write_csv(processed_dir / "overcrowded_120.csv", overcrowded_120)

    metadata: dict[str, Any] = {
        "dataset_id": source_meta.get("dataset_id") or "5369a048a3a729239d206322",
        "dataset_url": source_meta["dataset_url"],
        "resource_title": source_meta["resource_title"],
        "resource_url": source_meta["resource_url"],
        "situation_date": situation_date,
        "sha256": compute_sha256(xlsx_path),
        "extracted_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "counts": {
            "monthly_timeseries": len(timeseries),
            "disp_density": len(disp_density),
            "type_density": len(type_density),
            "establishments_latest": len(establishments),
            "overcrowded_120": len(overcrowded_120),
        },
    }
    write_json(processed_dir / "metadata.json", metadata)

    if sync_web:
        sync_to_web(processed_dir, web_dir)

    return metadata


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Fetch and parse French prison population statistics (data.gouv.fr)."
    )
    parser.add_argument(
        "--input-file",
        type=Path,
        default=None,
        help="Path to a local XLSX file (offline mode). Defaults to live fetch from data.gouv.fr.",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=DEFAULT_PROCESSED_DIR,
        help="Directory to write processed JSON and CSV files.",
    )
    parser.add_argument(
        "--raw-dir",
        type=Path,
        default=DEFAULT_RAW_DIR,
        help="Directory to cache downloaded raw XLSX files.",
    )
    parser.add_argument(
        "--sync-web",
        dest="sync_web",
        action="store_true",
        default=True,
        help="Copy processed JSON and CSV files into web/public/data/ (default).",
    )
    parser.add_argument(
        "--no-sync-web",
        dest="sync_web",
        action="store_false",
        help="Do not copy processed files into web/public/data/.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    metadata = run_pipeline(
        input_file=args.input_file,
        processed_dir=args.output_dir,
        raw_dir=args.raw_dir,
        sync_web=args.sync_web,
    )
    print(f"Situation date: {metadata['situation_date']}")
    print(f"Source: {metadata['resource_title']}")
    print(f"SHA-256: {metadata['sha256']}")
    print(f"Counts: {json.dumps(metadata['counts'], ensure_ascii=False)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
