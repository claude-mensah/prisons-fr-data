"""Unit and integration tests for the prisons-fr-data ETL and validation pipeline."""

from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

import pytest

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from scripts.fetch_and_parse import (
    normalize_disp_name,
    parse_french_date,
    parse_french_float,
    parse_french_int,
    run_pipeline,
)
from scripts.validate_data import validate_data_dir

SAMPLE_XLSX = Path("/tmp/sample_092026.xlsx")


class TestFrenchParsers:
    def test_parse_french_int(self) -> None:
        assert parse_french_int(90020.0) == 90020
        assert parse_french_int("18 691") == 18691
        assert parse_french_int("5\u202f491") == 5491
        assert parse_french_int("1\xa0234") == 1234
        assert parse_french_int("NC") is None
        assert parse_french_int("--") is None
        assert parse_french_int("") is None
        assert parse_french_int(None) is None

    def test_parse_french_float(self) -> None:
        assert parse_french_float("142,1 %") == 142.1
        assert parse_french_float("-4,5 %") == -4.5
        assert parse_french_float("0,8 %") == 0.8
        assert parse_french_float(26.44) == 26.44
        assert parse_french_float("--") is None
        assert parse_french_float("NC") is None
        assert parse_french_float("inf") is None
        assert parse_french_float(float("inf")) is None
        assert parse_french_float(float("nan")) is None
        assert parse_french_float(None) is None

    def test_parse_french_date(self) -> None:
        assert parse_french_date("Effectifs actualisés au 1er septembre 2026") == "2026-09-01"
        assert parse_french_date("Les chiffres au 1er septembre 2026") == "2026-09-01"
        assert parse_french_date("15 février 2025") == "2025-02-15"
        assert parse_french_date("2026-09-01") == "2026-09-01"
        assert parse_french_date(dt.date(2026, 8, 1)) == "2026-08-01"
        assert parse_french_date("aucune date ici") is None
        assert parse_french_date(None) is None

    def test_normalize_disp_name(self) -> None:
        assert (
            normalize_disp_name(
                "Tableau 14 : Répartition des personnes détenues par établissement - Direction Interrégionale de Bordeaux"
            )
            == "DISP BORDEAUX"
        )
        assert (
            normalize_disp_name(
                "Tableau 20 : Répartition - Direction Interrégionale de Rennes (personnes détenues hors QLCO)"
            )
            == "DISP RENNES"
        )
        assert (
            normalize_disp_name(
                "Tableau 23 : Répartition - Direction d'Outre-Mer"
            )
            == "DSPOM"
        )


@pytest.mark.skipif(not SAMPLE_XLSX.exists(), reason="Sample XLSX not available locally")
class TestWorkbookPipeline:
    def test_end_to_end_parse_and_validate(self, tmp_path: Path) -> None:
        out_dir = tmp_path / "processed"
        web_dir = tmp_path / "web_data"
        meta = run_pipeline(
            input_file=SAMPLE_XLSX,
            processed_dir=out_dir,
            sync_web=True,
            web_dir=web_dir,
        )

        assert meta["situation_date"] == "2026-09-01"
        assert meta["counts"]["monthly_timeseries"] >= 24
        assert meta["counts"]["disp_density"] >= 10
        assert meta["counts"]["establishments_latest"] > 200
        assert meta["counts"]["overcrowded_120"] > 50

        errors = validate_data_dir(out_dir)
        assert errors == [], f"Unexpected validation errors: {errors}"

        # Verify web sync copied the same files
        assert (web_dir / "latest_summary.json").exists()
        assert (web_dir / "establishments_latest.csv").exists()

        summary = json.loads((out_dir / "latest_summary.json").read_text(encoding="utf-8"))
        assert summary["kpis"]["ecroues_detenus"]["value"] == 90020
        assert summary["kpis"]["places_operationnelles"]["value"] == 63348
        assert summary["densite_totale_pct"] == 142.1

    def test_validate_catches_duplicate_key(self, tmp_path: Path) -> None:
        out_dir = tmp_path / "processed"
        run_pipeline(
            input_file=SAMPLE_XLSX,
            processed_dir=out_dir,
            sync_web=False,
        )
        est_path = out_dir / "establishments_latest.json"
        data = json.loads(est_path.read_text(encoding="utf-8"))
        data.append(data[0])
        est_path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")

        errors = validate_data_dir(out_dir)
        assert any("Duplicate establishment key" in e for e in errors)

    def test_validate_missing_dir(self, tmp_path: Path) -> None:
        errors = validate_data_dir(tmp_path / "does_not_exist")
        assert len(errors) == 1
        assert "does not exist" in errors[0]
