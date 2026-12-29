"""Validate generated JSON and CSV datasets for consistency and integrity.

Usage:
    python3 -m scripts.validate_data
    python3 -m scripts.validate_data --data-dir data/processed
"""

from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path
from typing import Any

DEFAULT_PROCESSED_DIR = Path("data/processed")

REQUIRED_JSON_FILES = (
    "latest_summary.json",
    "monthly_timeseries.json",
    "disp_density.json",
    "type_density.json",
    "establishments_latest.json",
    "overcrowded_120.json",
    "metadata.json",
)

REQUIRED_CSV_FILES = (
    "monthly_timeseries.csv",
    "disp_density.csv",
    "type_density.csv",
    "establishments_latest.csv",
    "overcrowded_120.csv",
)

REQUIRED_METADATA_KEYS = {
    "dataset_id",
    "dataset_url",
    "resource_title",
    "resource_url",
    "situation_date",
    "sha256",
    "extracted_at",
    "counts",
}

REQUIRED_ESTABLISHMENT_KEYS = {
    "disp",
    "etablissement",
    "quartier",
    "capacite_circulaire",
    "capacite_operationnelle",
    "detenus",
    "densite_pct",
    "ecart_places",
}


def validate_data_dir(data_dir: Path = DEFAULT_PROCESSED_DIR) -> list[str]:
    """Run all validation checks against data_dir and return a list of errors."""
    errors: list[str] = []

    if not data_dir.exists():
        return [f"Data directory does not exist: {data_dir}"]

    for fname in (*REQUIRED_JSON_FILES, *REQUIRED_CSV_FILES):
        fpath = data_dir / fname
        if not fpath.exists():
            errors.append(f"Missing required file: {fpath}")
        elif fpath.stat().st_size == 0:
            errors.append(f"Empty required file: {fpath}")

    if errors:
        return errors

    def load_json(name: str) -> Any:
        return json.loads((data_dir / name).read_text(encoding="utf-8"))

    metadata = load_json("metadata.json")
    summary = load_json("latest_summary.json")
    timeseries = load_json("monthly_timeseries.json")
    disp_density = load_json("disp_density.json")
    type_density = load_json("type_density.json")
    establishments = load_json("establishments_latest.json")
    overcrowded = load_json("overcrowded_120.json")

    # 1. Metadata keys
    missing_meta = REQUIRED_METADATA_KEYS - set(metadata.keys())
    if missing_meta:
        errors.append(f"metadata.json missing keys: {sorted(missing_meta)}")

    # 2. Summary KPIs and computed ratios
    kpis = summary.get("kpis", {})
    for key in (
        "ecroues",
        "ecroues_non_detenus",
        "ddse",
        "ecroues_detenus",
        "prevenus",
        "places_operationnelles",
        "matelas_au_sol",
    ):
        val = kpis.get(key, {}).get("value")
        if val is None or not isinstance(val, int) or val < 0:
            errors.append(f"Invalid KPI value for {key}: {val!r}")

    densite_tot = summary.get("densite_totale_pct")
    if densite_tot is None or not (50.0 <= densite_tot <= 300.0):
        errors.append(f"Out-of-range densite_totale_pct: {densite_tot!r}")

    part_prev = summary.get("part_prevenus_pct")
    if part_prev is None or not (5.0 <= part_prev <= 60.0):
        errors.append(f"Out-of-range part_prevenus_pct: {part_prev!r}")

    national_detenus = kpis.get("ecroues_detenus", {}).get("value")
    national_cap = kpis.get("places_operationnelles", {}).get("value")

    # 3. Monthly timeseries
    if not timeseries:
        errors.append("monthly_timeseries.json is empty")
    else:
        dates = [row.get("date") for row in timeseries]
        if any(not d for d in dates):
            errors.append("monthly_timeseries contains empty date")
        elif dates != sorted(dates):
            errors.append("monthly_timeseries is not strictly sorted chronologically")
        if len(dates) != len(set(dates)):
            errors.append("monthly_timeseries contains duplicate dates")

    # 4. DISP density & Type density
    if len(disp_density) < 10:
        errors.append(f"Expected >= 10 rows in disp_density, got {len(disp_density)}")
    if len(type_density) < 8:
        errors.append(f"Expected >= 8 rows in type_density, got {len(type_density)}")

    # 5. Establishments integrity, duplicates, numeric ranges, totals reconciliation
    if not establishments:
        errors.append("establishments_latest.json is empty")
    seen_keys: set[tuple[str, str, str]] = set()
    sum_detenus = 0
    sum_cap = 0

    for idx, row in enumerate(establishments):
        missing = REQUIRED_ESTABLISHMENT_KEYS - set(row.keys())
        if missing:
            errors.append(f"establishments_latest[{idx}] missing keys: {sorted(missing)}")
            continue

        key = (row["disp"], row["etablissement"], row["quartier"])
        if key in seen_keys:
            errors.append(f"Duplicate establishment key: {key}")
        seen_keys.add(key)

        det = row["detenus"]
        cap = row["capacite_operationnelle"]
        dens = row["densite_pct"]

        if det is not None:
            if det < 0:
                errors.append(f"Negative detainees for {key}: {det}")
            sum_detenus += det
        if cap is not None:
            if cap < 0:
                errors.append(f"Negative capacity for {key}: {cap}")
            sum_cap += cap
        if dens is not None and not (0.0 <= dens <= 600.0):
            errors.append(f"Out-of-range density for {key}: {dens}")

    if national_detenus is not None:
        # Tiny overseas establishments are marked 'NC' (statistical confidentiality),
        # so allow a small difference (up to 100 detainees).
        diff_det = abs(sum_detenus - national_detenus)
        if diff_det > 100:
            errors.append(
                f"Establishments detainees sum ({sum_detenus}) differs from national total "
                f"({national_detenus}) by {diff_det} (> 100 tolerance)"
            )

    if national_cap is not None:
        diff_cap = abs(sum_cap - national_cap)
        if diff_cap > 10:
            errors.append(
                f"Establishments operational capacity sum ({sum_cap}) differs from national total "
                f"({national_cap}) by {diff_cap} (> 10 tolerance)"
            )

    # 6. Overcrowded >= 120%
    if not overcrowded:
        errors.append("overcrowded_120.json is empty")
    for idx, row in enumerate(overcrowded):
        dens = row.get("densite_pct")
        if dens is None or dens < 120.0:
            errors.append(
                f"overcrowded_120[{idx}] has density < 120%: {row.get('etablissement')}={dens!r}"
            )

    # 7. CSV parity check
    csv_pairs = [
        ("monthly_timeseries.csv", len(timeseries)),
        ("disp_density.csv", len(disp_density)),
        ("type_density.csv", len(type_density)),
        ("establishments_latest.csv", len(establishments)),
        ("overcrowded_120.csv", len(overcrowded)),
    ]
    for csv_name, expected_count in csv_pairs:
        with (data_dir / csv_name).open("r", encoding="utf-8", newline="") as fh:
            reader = list(csv.DictReader(fh))
        if len(reader) != expected_count:
            errors.append(
                f"{csv_name} row count ({len(reader)}) != JSON count ({expected_count})"
            )

    return errors


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Validate processed prison statistics data.")
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=DEFAULT_PROCESSED_DIR,
        help="Directory containing processed JSON and CSV files.",
    )
    args = parser.parse_args(argv)

    errors = validate_data_dir(args.data_dir)
    if errors:
        print(f"VALIDATION FAILED ({len(errors)} error(s)):")
        for err in errors:
            print(f"  - {err}")
        return 1

    print(f"VALIDATION PASSED for {args.data_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
