"""compute_edges against a throwaway Postgres. Set TEST_DATABASE_URL to run.

The public schema is DROPPED. Never point this at a real database.
Weather is stubbed, so no network calls are made.
"""
import os

import pytest

URL = os.environ.get("TEST_DATABASE_URL")
if not URL:
    pytest.skip("TEST_DATABASE_URL not set", allow_module_level=True)
os.environ["DATABASE_URL"] = URL

import psycopg2

from mlb import migrate
from mlb.models import compute_edges as ce


@pytest.fixture
def db(monkeypatch):
    conn = psycopg2.connect(URL)
    conn.autocommit = True
    cur = conn.cursor()
    # A test that failed mid-transaction can leave a connection holding locks.
    cur.execute("SELECT pg_terminate_backend(pid) FROM pg_stat_activity"
                " WHERE datname = current_database() AND pid <> pg_backend_pid()")
    cur.execute("DROP SCHEMA public CASCADE; CREATE SCHEMA public")
    migrate.run_migrations()
    # Columns the ingestion jobs write (mlb/db/schema.sql) that migrate.py lacks.
    cur.execute("ALTER TABLE game_context ADD home_sp_id INT, ADD away_sp_id INT")
    cur.execute("ALTER TABLE market_snapshots ADD player_name VARCHAR")
    cur.execute("INSERT INTO teams (team_id, team_code) VALUES (1,'HOM'),(2,'AWY')")
    monkeypatch.setattr(ce, "get_db", lambda: psycopg2.connect(URL))
    monkeypatch.setattr(ce, "get_weather_adjustment", lambda *a, **k: (1.0, False, {}))
    yield cur
    conn.close()


def _game(cur, mu_home, mu_away, line, over, under, home_ml=-110, away_ml=-110):
    cur.execute("INSERT INTO game_context (game_id, home_team_id, away_team_id) VALUES ('g',1,2)")
    cur.execute("INSERT INTO model_predictions (game_id, market_type, model_mean_home, model_mean_away)"
                " VALUES ('g','game',%s,%s)", (mu_home, mu_away))
    cur.execute("INSERT INTO market_snapshots (game_id, market_type, home_odds, away_odds)"
                " VALUES ('g','h2h',%s,%s)", (home_ml, away_ml))
    cur.execute("INSERT INTO market_snapshots (game_id, market_type, line, over_odds, under_odds)"
                " VALUES ('g','totals',%s,%s,%s)", (line, over, under))


def _result(cur):
    cur.execute("SELECT card_decision, staking_pct, edge_over, edge_under, line, high_variance"
                " FROM model_predictions WHERE market_type='game'")
    return cur.fetchone()


def test_total_edges_are_written_and_can_make_a_candidate(db):
    # Moneyline priced about fair (no ML edge), total line far too low.
    _game(db, 5.2, 3.8, 6.5, -110, -110, home_ml=-215, away_ml=-215)
    ce.compute_run_edges()
    decision, stake, edge_over, edge_under, line, high_variance = _result(db)
    assert edge_over > ce.CANDIDATE_EDGE_FLOOR and edge_under < 0
    assert (decision, line, high_variance) == ("CANDIDATE", 6.5, False)
    assert stake > 0


def test_high_variance_caps_stake_and_does_not_demote(db):
    # Model total 8.5 is within HIGH_VARIANCE_BAND of the 8.5 line.
    _game(db, 5.5, 3.0, 8.5, -110, -110)
    ce.compute_run_edges()
    decision, stake, *_, high_variance = _result(db)
    assert (decision, stake, high_variance) == ("CANDIDATE", 0.005, True)


def test_momentum_lookups_are_valid_sql(db):
    db.execute("INSERT INTO team_momentum VALUES (1,'2000-01-01',1,2),(1,'2000-01-02',3,4)")
    assert ce._fetch_momentum_delta(db, 1, "2000-01-03") == 3.0
    assert ce._fetch_road_momentum(db, 1, "2000-01-03") == 4.0


def test_k_over_gate_uses_the_pitchers_team(db):
    db.execute("INSERT INTO game_context (game_id, home_team_id, away_team_id, home_sp_id, away_sp_id)"
               " VALUES ('g',1,2,10,20)")
    db.execute("INSERT INTO model_predictions (game_id, market_type, p_home, p_away)"
               " VALUES ('g','game',0.75,0.25)")
    db.execute("INSERT INTO model_predictions (game_id, player_id, market_type, model_mean)"
               " VALUES ('g',20,'player_prop',9)")
    db.execute("INSERT INTO market_snapshots (game_id, player_id, market_type, prop_type, line, over_odds, under_odds)"
               " VALUES ('g',20,'player_prop','k_strikeouts',5.5,-110,-110)")
    ce.compute_k_edges()
    db.execute("SELECT card_decision FROM model_predictions WHERE player_id=20")
    assert db.fetchone()[0] == "LEAN"  # away starter, away win prob 0.25
