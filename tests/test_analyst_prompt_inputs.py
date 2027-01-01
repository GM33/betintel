"""Offline checks for the analyst inputs. The SQL test needs TEST_DATABASE_URL."""
import os
import pathlib
import re

import psycopg2
import pytest

SRC = (pathlib.Path(__file__).resolve().parents[1] / "mlb/analyst/analyst_agent.py").read_text()


@pytest.mark.skipif(not os.environ.get("TEST_DATABASE_URL"), reason="needs a throwaway Postgres")
def test_away_slg_delta_is_away_minus_home():
    expr = re.search(r"^\s*(.+?) AS away_slg_delta,", SRC, re.M).group(1)
    with psycopg2.connect(os.environ["TEST_DATABASE_URL"]) as conn, conn.cursor() as cur:
        cur.execute(f"SELECT {expr} FROM (VALUES (0.400)) grdh(team_slg_last_10), "
                    "(VALUES (0.450)) grda(team_slg_last_10)")
        assert float(cur.fetchone()[0]) == pytest.approx(0.05)


def test_park_rule_direction_matches_park_type():
    assert "under if park_adj_total < open_total for suppressor parks" in SRC
    assert "over if park_adj_total > open_total for hitter parks" in SRC
