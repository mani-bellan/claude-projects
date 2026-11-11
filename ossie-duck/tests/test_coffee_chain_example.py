"""The coffee-chain example: every number is recomputed from the generated rows in plain Python.

The model is joined in a chain (order_items -> orders -> customers/stores/calendar, order_items ->
products), has window metrics, dialect fields and base filters. None of that is trusted: each
result is compared with straightforward arithmetic over the same rows.
"""

from __future__ import annotations

import datetime as dt
import importlib.util
from collections import defaultdict
from decimal import Decimal
from pathlib import Path

import duckdb
import pytest

from ossie_duck import QueryError, QueryRequest, SemanticService, load_model, parse_model
from ossie_duck.cli import main
from ossie_duck.graph import build_graph, to_mermaid

EXAMPLE_DIR = Path(__file__).resolve().parents[1] / "examples" / "coffee_chain"
MODEL = EXAMPLE_DIR / "coffee_chain_model.yaml"
REBIND = {"chain.public": "main"}


def _load_builder():
    spec = importlib.util.spec_from_file_location("coffee_chain_build_db", EXAMPLE_DIR / "build_db.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


builder = _load_builder()
D = lambda x: Decimal(str(x))  # noqa: E731  (rows hold floats rounded to 2 places)


@pytest.fixture(scope="module")
def data():
    return builder.generate()


@pytest.fixture(scope="module")
def db_path(tmp_path_factory) -> Path:
    return builder.build(tmp_path_factory.mktemp("chain") / "coffee_chain.duckdb")


@pytest.fixture(scope="module")
def service(db_path):
    con = duckdb.connect(str(db_path), read_only=True)
    yield SemanticService(load_model(MODEL), con, REBIND)
    con.close()


@pytest.fixture(scope="module")
def lines(data):
    """Every order line with its order, product, store, customer and calendar day attached."""
    orders = {o["order_id"]: o for o in data["orders"]}
    products = {p["product_id"]: p for p in data["products"]}
    stores = {s["store_id"]: s for s in data["stores"]}
    customers = {c["customer_id"]: c for c in data["customers"]}
    out = []
    for it in data["order_items"]:
        o = orders[it["order_id"]]
        out.append(
            {
                **it,
                "order": o,
                "product": products[it["product_id"]],
                "store": stores[o["store_id"]],
                "customer": customers.get(o["customer_id"]),
                "gross": D(it["quantity"]) * D(it["unit_price"]),
                "total": D(it["quantity"]) * D(it["unit_price"]) - D(it["discount"]),
                "cost": D(it["quantity"]) * D(products[it["product_id"]]["unit_cost"]),
            }
        )
    return out


def run(service, **request):
    return service.query(QueryRequest(**request))


def as_dict(result, key_cols=1):
    return {tuple(r[:key_cols]) if key_cols > 1 else r[0]: r[key_cols:] for r in result["rows"]}


def completed(lines):
    return [x for x in lines if x["order"]["status"] == "completed"]


# ------------------------------------------------------------------ the data itself


def test_the_data_is_the_same_every_time(data):
    again = builder.generate()
    assert again == data
    assert {k: len(v) for k, v in data.items()} == {
        "stores": 6, "products": 12, "customers": 60, "calendar": 365, "orders": 650, "order_items": 1162,
    }


def test_the_data_has_the_awkward_cases_the_walkthrough_relies_on(data):
    statuses = {o["status"] for o in data["orders"]}
    assert statuses == {"completed", "cancelled", "refunded"}
    assert any(o["customer_id"] is None for o in data["orders"])  # walk-in guests
    assert any(c["loyalty_tier"] is None for c in data["customers"])
    assert any(i["discount"] > 0 for i in data["order_items"])
    ids = [o["order_id"] for o in data["orders"]]
    assert ids == sorted(ids) and [o["order_date"] for o in data["orders"]] == sorted(o["order_date"] for o in data["orders"])


def test_keys_are_unique_and_every_reference_resolves(data):
    for table, key in [("order_items", "item_id"), ("orders", "order_id"), ("products", "product_id"),
                       ("customers", "customer_id"), ("stores", "store_id"), ("calendar", "date_key")]:
        keys = [r[key] for r in data[table]]
        assert len(keys) == len(set(keys)), table
    orders = {o["order_id"] for o in data["orders"]}
    days = {c["date_key"] for c in data["calendar"]}
    assert all(i["order_id"] in orders for i in data["order_items"])
    assert all(o["order_date"] in days for o in data["orders"])


def test_the_july_price_rise_is_in_the_data(data):
    espresso = {i["unit_price"] for i in data["order_items"] if i["product_id"] == 1}
    assert espresso == {3.0, 3.15}
    mug = {i["unit_price"] for i in data["order_items"] if i["product_id"] == 11}
    assert mug == {12.0}


# ------------------------------------------------------------------ the model itself


def test_the_model_validates_with_exactly_one_expected_warning():
    model = load_model(MODEL)
    assert len(model.datasets) == 6 and len(model.relationships) == 5 and len(model.all_metrics()) == 15
    warnings = [i for i in model.issues if i.level == "warning"]
    assert len(warnings) == 1 and "iso_week_snowflake" in warnings[0].where
    assert not [i for i in model.issues if i.level == "error"]


def test_the_cli_validate_succeeds_despite_the_snowflake_only_field(capsys):
    assert main(["validate", str(MODEL)]) == 0
    out = capsys.readouterr()
    assert "OK" in out.out and "iso_week_snowflake" in out.err + out.out


def test_every_source_table_exists_in_the_generated_database(db_path):
    from ossie_duck import Engine

    con = duckdb.connect(str(db_path), read_only=True)
    try:
        assert Engine(load_model(MODEL), con, REBIND).check_sources() == []
    finally:
        con.close()


def test_the_catalog_shares_synonyms_and_example_questions_but_not_table_names(service):
    cat = service.catalog()
    assert len(cat["examples"]) == 5 and "cumulative revenue" in cat["examples"][3]
    refs = {m["ref"]: m for m in cat["metrics"]}
    assert "revenue" in refs["net_revenue"]["synonyms"] and "AOV" in refs["average_order_value"]["synonyms"]
    assert "orders.order_count" in refs
    datasets = {d["name"]: d for d in cat["datasets"]}
    assert "outlets" in datasets["stores"]["synonyms"] and "menu" in datasets["products"]["synonyms"]
    assert "chain.public" not in str(cat)
    assert "net_revenue" in cat["instructions"]


def test_custom_extensions_are_in_the_file_and_do_not_get_in_the_way(service):
    import yaml

    doc = yaml.safe_load(MODEL.read_text())
    carriers = [d["name"] for d in doc["datasets"] if "custom_extensions" in d]
    carriers += [m["name"] for m in doc["metrics"] if "custom_extensions" in m]
    assert carriers == ["orders", "net_revenue"]
    assert run(service, metrics=["net_revenue"], dimensions=["orders.channel"])["row_count"] == 3  # still queries normally


# ------------------------------------------------------------ three kinds of "revenue"


def test_gross_paid_and_net_revenue_all_match_hand_arithmetic(service, lines):
    r = run(service, metrics=["gross_sales", "paid_revenue", "net_revenue", "discounts_given"])
    gross = sum(x["gross"] for x in lines)
    paid = sum(x["total"] for x in lines if x["order"]["status"] != "cancelled")
    net = sum(x["total"] for x in completed(lines))
    discounts = sum(D(x["discount"]) for x in lines)
    assert r["rows"][0] == pytest.approx([float(gross), float(paid), float(net), float(discounts)])
    assert gross > paid > net  # the three differ, which is the point of defining them side by side


def test_net_revenue_is_what_the_walkthrough_prints(service):
    r = run(service, metrics=["gross_sales", "paid_revenue", "net_revenue"])
    assert r["rows"][0] == pytest.approx([7048.62, 6494.68, 6170.62])


def test_revenue_by_status_adds_up_to_gross_less_discounts(service, lines):
    r = run(service, metrics=["gross_sales", "discounts_given"], dimensions=["orders.status"])
    by_status = defaultdict(lambda: [Decimal(0), Decimal(0)])
    for x in lines:
        by_status[x["order"]["status"]][0] += x["gross"]
        by_status[x["order"]["status"]][1] += D(x["discount"])
    got = as_dict(r)
    assert set(got) == set(by_status)
    for status, (gross, disc) in by_status.items():
        assert got[status] == pytest.approx([float(gross), float(disc)])


# ------------------------------------------------------------- margin and ratios


def test_margin_metrics_use_the_products_table_through_the_chain(service, lines):
    r = run(service, metrics=["cost_of_goods", "gross_margin", "gross_margin_pct"], dimensions=["products.category"])
    expected = defaultdict(lambda: [Decimal(0), Decimal(0)])
    for x in completed(lines):
        cat = x["product"]["category"]
        expected[cat][0] += x["cost"]
        expected[cat][1] += x["total"]
    got = as_dict(r)
    assert set(got) == set(expected)
    for cat, (cost, net) in expected.items():
        assert got[cat] == pytest.approx([float(cost), float(net - cost), float((net - cost) / net)])


def test_ratios_are_computed_from_totals_not_averaged(service, lines):
    r = run(service, metrics=["discount_rate", "average_order_value", "cancellation_rate"])
    gross = sum(x["gross"] for x in lines)
    disc = sum(D(x["discount"]) for x in lines)
    net = sum(x["total"] for x in completed(lines))
    done = {x["order"]["order_id"] for x in completed(lines)}
    cancelled = {x["order"]["order_id"] for x in lines if x["order"]["status"] == "cancelled"}
    all_orders = {x["order"]["order_id"] for x in lines}
    assert r["rows"][0] == pytest.approx([float(disc / gross), float(net / len(done)), len(cancelled) / len(all_orders)])


def test_per_group_ratios_match_hand_arithmetic(service, lines):
    r = run(service, metrics=["cancellation_rate", "average_order_value"], dimensions=["stores.city"])
    got = as_dict(r)
    for city in {x["store"]["city"] for x in lines}:
        mine = [x for x in lines if x["store"]["city"] == city]
        orders = {x["order"]["order_id"] for x in mine}
        cancelled = {x["order"]["order_id"] for x in mine if x["order"]["status"] == "cancelled"}
        done = {x["order"]["order_id"] for x in mine if x["order"]["status"] == "completed"}
        net = sum(x["total"] for x in mine if x["order"]["status"] == "completed")
        assert got[city] == pytest.approx([len(cancelled) / len(orders), float(net / len(done))]), city


def test_order_count_counts_orders_not_lines_even_next_to_product_questions(service, data, lines):
    assert run(service, metrics=["orders.order_count"])["rows"] == [[650]]  # not 1162 lines
    r = run(service, metrics=["orders.order_count", "net_revenue"], dimensions=["products.category"])
    per_cat = defaultdict(set)
    for x in lines:
        per_cat[x["product"]["category"]].add(x["order"]["order_id"])
    for cat, count, _ in r["rows"]:
        assert count == len(per_cat[cat]), cat


def test_the_dataset_metric_gives_no_overcount_warning_in_a_chain(service):
    r = run(service, metrics=["orders.order_count", "net_revenue"], dimensions=["stores.city"])
    assert r["warnings"] == []


# ---------------------------------------------------------------------- customers


def test_walk_in_guests_appear_as_an_empty_group_and_everything_adds_up(service, lines):
    r = run(service, metrics=["net_revenue"], dimensions=["customers.country"])
    got = {row[0]: row[1] for row in r["rows"]}
    assert None in got  # guests have no customer, so no country: the LEFT JOIN keeps their revenue
    expected = defaultdict(Decimal)
    for x in completed(lines):
        key = x["customer"]["country"] if x["customer"] else None
        expected[key] += x["total"]
    assert got == pytest.approx({k: float(v) for k, v in expected.items()})
    assert sum(got.values()) == pytest.approx(6170.62)


def test_customer_metrics_leave_guests_out(service, lines):
    r = run(service, metrics=["active_customers", "revenue_per_customer"])
    done = completed(lines)
    known = [x for x in done if x["customer"]]
    people = {x["customer"]["customer_id"] for x in done if x["customer"]}
    assert r["rows"][0] == pytest.approx([len(people), float(sum(x["total"] for x in known) / len(people))])
    assert len(known) < len(done)  # guests exist, so excluding them matters


def test_loyalty_tier_turns_missing_values_into_none(service, data):
    r = run(service, metrics=["active_customers"], dimensions=["customers.loyalty_tier"])
    # "None" is a real tier (members who never chose one); the empty group is the walk-in guests
    assert {row[0] for row in r["rows"]} == {"Gold", "Silver", "None", None}


# ------------------------------------------------------------- time and dialects


def test_calendar_fields_computed_from_the_date_match_python(service, lines):
    r = run(service, metrics=["net_revenue"], dimensions=["calendar.quarter"])
    expected = defaultdict(Decimal)
    for x in completed(lines):
        expected[f"Q{(x['order']['order_date'].month - 1) // 3 + 1}"] += x["total"]
    assert {row[0]: row[1] for row in r["rows"]} == pytest.approx({k: float(v) for k, v in expected.items()})

    r = run(service, metrics=["net_revenue"], dimensions=["calendar.is_weekend"])
    weekend = sum(x["total"] for x in completed(lines) if x["order"]["order_date"].weekday() >= 5)
    assert {row[0]: row[1] for row in r["rows"]}[True] == pytest.approx(float(weekend))

    r = run(service, metrics=["net_revenue"], dimensions=["calendar.weekday"])
    assert {row[0] for row in r["rows"]} == {"Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"}


def test_the_holiday_column_passes_straight_through(service, lines):
    r = run(service, metrics=["orders.order_count"], dimensions=["calendar.is_holiday"])
    holiday_orders = {x["order"]["order_id"] for x in lines if x["order"]["order_date"] in builder.HOLIDAYS}
    assert {row[0]: row[1] for row in r["rows"]}.get(True, 0) == len(holiday_orders)


def test_the_duckdb_expression_is_chosen_over_the_snowflake_one(service):
    sql = service.explain(QueryRequest(metrics=["net_revenue"], dimensions=["calendar.month"]))["sql"]
    assert "strftime" in sql.lower() and "to_char" not in sql.lower()


def test_a_snowflake_only_field_is_reported_clearly_not_guessed(service):
    with pytest.raises(QueryError, match="iso_week_snowflake has no expression this engine can run"):
        run(service, metrics=["net_revenue"], dimensions=["calendar.iso_week_snowflake"])


def test_monthly_running_total_and_change_match_hand_arithmetic(service, lines):
    r = run(service, metrics=["net_revenue", "cumulative_net_revenue", "revenue_vs_previous_month"], dimensions=["calendar.month"])
    monthly = defaultdict(Decimal)
    for x in completed(lines):
        monthly[x["order"]["order_date"].strftime("%Y-%m")] += x["total"]
    months = sorted(monthly)
    assert [row[0] for row in r["rows"]] == months and len(months) == 12
    running, previous = Decimal(0), None
    for row in r["rows"]:
        running += monthly[row[0]]
        assert row[1] == pytest.approx(float(monthly[row[0]]))
        assert row[2] == pytest.approx(float(running))
        if previous is None:
            assert row[3] is None  # nothing to compare the first month with
        else:
            assert row[3] == pytest.approx(float(monthly[row[0]] - previous))
        previous = monthly[row[0]]
    assert r["rows"][-1][2] == pytest.approx(6170.62)  # the running total ends at the year's total


def test_a_time_series_metric_without_its_month_dimension_gets_a_helpful_error(service):
    with pytest.raises(QueryError, match=r"must appear in the GROUP BY.*Hint: .*calendar\.month"):
        run(service, metrics=["cumulative_net_revenue"], dimensions=["stores.country"])


def test_the_cli_shows_the_same_hint(db_path, capsys):
    code = main(["query", str(MODEL), "--db", str(db_path), "--rebind", "chain.public=main",
                 "-m", "revenue_vs_previous_month", "-d", "stores.country"])
    assert code == 1
    assert "Hint: a metric that works over time" in capsys.readouterr().err


# ------------------------------------------------------- names, synonyms and filters


def test_filters_work_across_the_chain(service, lines):
    r = run(service, metrics=["net_revenue"], filters=["stores.country = 'UK'", "products.category = 'Coffee'"])
    expected = sum(x["total"] for x in completed(lines) if x["store"]["country"] == "UK" and x["product"]["category"] == "Coffee")
    assert r["rows"][0][0] == pytest.approx(float(expected))


def test_a_mandatory_base_filter_limits_every_question_to_one_country(db_path, lines):
    con = duckdb.connect(str(db_path), read_only=True)
    try:
        uk = SemanticService(load_model(MODEL), con, REBIND, base_filters=["stores.country = 'UK'"])
        everything = uk.query(QueryRequest(metrics=["net_revenue", "orders.order_count"]))
        expected_net = sum(x["total"] for x in completed(lines) if x["store"]["country"] == "UK")
        expected_orders = len({x["order"]["order_id"] for x in lines if x["store"]["country"] == "UK"})
        assert everything["rows"][0] == pytest.approx([float(expected_net), expected_orders])
        by_country = uk.query(QueryRequest(metrics=["net_revenue"], dimensions=["stores.country"]))
        assert [r[0] for r in by_country["rows"]] == ["UK"]  # the caller cannot see the other countries
        # even a question that never mentions stores gets the filter
        assert "stores" in uk.explain(QueryRequest(metrics=["gross_sales"]))["datasets"]
        # and a caller cannot widen it with their own filter
        widened = uk.query(QueryRequest(metrics=["net_revenue"], filters=["stores.country = 'India'"]))
        assert widened["rows"][0][0] is None or widened["rows"][0][0] == 0
    finally:
        con.close()


def test_a_base_filter_is_checked_against_the_model_before_the_server_starts():
    from ossie_duck.compiler import validate_filter

    validate_filter(load_model(MODEL), "stores.country = 'UK'")
    with pytest.raises(QueryError):
        validate_filter(load_model(MODEL), "stores.nonsense = 'UK'")


def test_a_mistyped_metric_gets_a_suggestion(service):
    with pytest.raises(QueryError, match="net_revenue"):
        run(service, metrics=["net_revenu"])


# ------------------------------------------------------------------------- the graph


def test_the_graph_shows_the_chain_and_all_six_datasets():
    g = build_graph(parse_model(MODEL.read_text()))
    text = to_mermaid(g)
    for name in ("order_items", "orders", "products", "customers", "stores", "calendar"):
        assert name in text
    assert text.count("many to one") == 5
    assert text.count("-.->|uses|") >= 10
    full = to_mermaid(g, fields=True)
    assert full.count("subgraph") == 6 and "(time)" in full
