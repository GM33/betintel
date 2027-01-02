"""Runs build_game_features against schema.sql on a THROWAWAY Postgres (TEST_DATABASE_URL).

Drops the public schema first. Never point this at a real database.
"""
import os
import pathlib

import psycopg2
import pytest

URL = os.environ.get("TEST_DATABASE_URL")
SCHEMA = (pathlib.Path(__file__).resolve().parents[1] / "mlb/db/schema.sql").read_text()


@pytest.mark.skipif(not URL, reason="needs a throwaway Postgres")
def test_update_leaves_generated_columns_to_postgres(monkeypatch):
    from mlb.features import build_game_features as bgf

    monkeypatch.setattr(bgf, "DATABASE_URL", URL)
    with psycopg2.connect(URL) as conn, conn.cursor() as cur:
        cur.execute("DROP SCHEMA public CASCADE; CREATE SCHEMA public")
        cur.execute(SCHEMA)
        cur.execute("INSERT INTO game_context (game_id, home_team_id, away_team_id, home_sp_id, away_sp_id) "
                    "VALUES ('g', 1, 2, 10, 20)")
        cur.execute("INSERT INTO game_run_data (game_id, team_id, is_home, date, park_runs_factor) "
                    "VALUES ('g', 2, 0, '2027-01-01', 0.89)")
        cur.execute("INSERT INTO pitcher_stats (pitcher_id, era, xfip, last_updated) VALUES (10, 2.0, 4.0, NOW())")

    bgf.build_game_features_for_date("2027-01-01")

    with psycopg2.connect(URL) as conn, conn.cursor() as cur:
        cur.execute("SELECT sp_era_gap, park_total_adjustment, underdog_confidence_flag FROM game_run_data")
        gap, park, flag = cur.fetchone()
    assert (round(gap, 2), round(park, 2), flag) == (2.0, -0.11, 1)
