"""The Streamlit dashboard must get its numbers from the semantic model, and only from it."""

import os
import re
import sys
from pathlib import Path

import pytest

pytest.importorskip("pandas")
pytest.importorskip("streamlit")

ROOT = Path(__file__).resolve().parent.parent
EX = ROOT / "examples" / "coffee_chain"
DASH = EX / "dashboard"
sys.path.insert(0, str(EX))
sys.path.insert(0, str(DASH))

import build_db  # noqa: E402
import queries as q  # noqa: E402


@pytest.fixture(scope="module")
def db(tmp_path_factory):
    path = tmp_path_factory.mktemp("dash") / "chain.duckdb"
    build_db.build(str(path))
    return str(path)


@pytest.fixture(scope="module")
def data(db):
    return build_db.generate()


def dash(db, persona="Head office (all stores)"):
    return q.Dashboard(q.open_service(persona, db))


def test_kpis_match_the_model_numbers(db):
    k = dash(db).kpis(q.Filters())
    assert k["net_revenue"] == pytest.approx(6170.62)
    assert k["active_customers"] == 60
    assert 0.07 < k["cancellation_rate"] < 0.0712


def test_filter_options_come_from_the_model(db):
    d = dash(db)
    assert d.values("stores.country") == ["India", "UK", "USA"]
    assert d.values("products.category") == ["Coffee", "Food", "Merchandise", "Tea"]
    assert d.values("calendar.month")[0] == "2025-01" and len(d.values("calendar.month")) == 12


def test_filtered_numbers_add_up(db):
    d = dash(db)
    by_country = d.frame(["net_revenue"], ["stores.country"])
    total = sum(d.kpis(q.Filters(countries=(c,)))["net_revenue"] for c in by_country["country"])
    assert total == pytest.approx(6170.62)
    assert d.kpis(q.Filters(countries=("UK",)))["net_revenue"] == pytest.approx(2100.38)


def test_month_range_filter(db):
    d = dash(db)
    h1 = d.kpis(q.Filters(month_to="2025-06"))["net_revenue"]
    h2 = d.kpis(q.Filters(month_from="2025-07"))["net_revenue"]
    assert h1 + h2 == pytest.approx(6170.62)


def test_quotes_are_escaped_not_injected():
    f = q.Filters(countries=("O'Brien",), channels=("x') OR ('1'='1",))
    clauses = f.clauses()
    assert "stores.country IN ('O''Brien')" in clauses
    assert q.literal("a'b") == "'a''b'"


def test_persona_cannot_leave_their_scope(db):
    uk = dash(db, "UK manager")
    assert uk.values("stores.country") == ["UK"]
    assert uk.kpis(q.Filters())["net_revenue"] == pytest.approx(2100.38)
    asking_for_india = uk.kpis(q.Filters(countries=("India",)))
    assert asking_for_india["net_revenue"] is None  # empty, not India's 2,188.42


def test_every_kpi_has_a_model_description(db):
    d = dash(db)
    for m in q.KPI_METRICS:
        assert d.description(m), m


def test_sql_comes_from_the_model(db):
    sql = dash(db).sql(["net_revenue"], ["products.category"])
    assert "WITH" in sql.upper() and "net_revenue" in sql


def test_formatting():
    assert q.format_value("gross_margin_pct", 0.72207) == "72.2%"
    assert q.format_value("active_customers", 60.0) == "60"
    assert q.format_value("net_revenue", 6170.62) == "6,170.62"
    assert q.format_value("net_revenue", None) == "–"


@pytest.mark.parametrize("name", ["app.py", "queries.py"])
def test_no_sql_in_the_dashboard_code(name):
    src = (DASH / name).read_text()
    code = "\n".join(l for l in src.splitlines() if not l.lstrip().startswith(("#", '"""')))
    for word in (r"\bSELECT\b", r"\bJOIN\b", r"\bWHERE\b", r"\bGROUP BY\b", r"\.execute\(", r"\.cursor\("):
        assert not re.search(word, code), f"{name} contains {word}"


def test_app_smoke(db, monkeypatch):
    from streamlit.testing.v1 import AppTest

    monkeypatch.setenv("OSSIE_CHAIN_DB", db)
    at = AppTest.from_file(str(DASH / "app.py"), default_timeout=60).run()
    assert not at.exception
    values = {m.label: m.value for m in at.metric}
    assert values["Net revenue"] == "6,170.62" and len(values) == 5

    at.selectbox(key="persona").select("UK manager").run()
    assert not at.exception
    assert {m.label: m.value for m in at.metric}["Net revenue"] == "2,100.38"
