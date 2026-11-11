"""Everything the dashboard asks of the semantic model. There is no SQL in this folder.

Each function builds a *request* (metric names, dimension names, filters) and hands it to
`SemanticService`, which compiles it with the Ossie model and runs it. "Revenue" is therefore
whatever the model says it is: change the model file and every chart changes.

This module does not import Streamlit, so it can be tested on its own.
"""

from __future__ import annotations

import importlib.util
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Sequence

import duckdb
import pandas as pd

from ossie_duck import QueryError, QueryRequest, SemanticService, load_model

EXAMPLE_DIR = Path(__file__).resolve().parents[1]
MODEL_PATH = EXAMPLE_DIR / "coffee_chain_model.yaml"
REBIND = {"chain.public": "main"}  # the model says chain.public.orders; the database calls it main.orders

#: "View as": each person sees only what their mandatory base filter allows.
PERSONAS: dict[str, tuple[str, ...]] = {
    "Head office (all stores)": (),
    "UK manager": ("stores.country = 'UK'",),
    "India manager": ("stores.country = 'India'",),
    "USA manager": ("stores.country = 'USA'",),
}

#: Metrics that are fractions: shown as percentages.
PERCENT = {"gross_margin_pct", "cancellation_rate", "discount_rate"}

COUNTS = {"active_customers", "order_count"}
KPI_METRICS = ["net_revenue", "gross_margin_pct", "average_order_value", "cancellation_rate", "active_customers"]


def database_path() -> Path:
    return Path(os.environ.get("OSSIE_CHAIN_DB") or EXAMPLE_DIR / "coffee_chain.duckdb")


def ensure_database(path: Path) -> Path:
    """Create the example database the first time (it is generated, not downloaded)."""
    path = Path(path)
    if not path.exists():
        spec = importlib.util.spec_from_file_location("coffee_chain_build_db", EXAMPLE_DIR / "build_db.py")
        builder = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(builder)
        builder.build(path)
    return path


def open_service(persona: str, db: Path | None = None) -> SemanticService:
    """A service for one kind of viewer. The persona's base filter is added to every question."""
    path = ensure_database(db or database_path())
    con = duckdb.connect(str(path), read_only=True)
    return SemanticService(load_model(MODEL_PATH), con, REBIND, base_filters=PERSONAS[persona])


def literal(value: str) -> str:
    """A string as a filter literal. Quotes are doubled, so a value like O'Brien stays one string."""
    return "'" + str(value).replace("'", "''") + "'"


@dataclass(frozen=True)
class Filters:
    """What the sidebar has selected. Empty means "no restriction"."""

    countries: tuple[str, ...] = ()
    channels: tuple[str, ...] = ()
    categories: tuple[str, ...] = ()
    month_from: str | None = None
    month_to: str | None = None

    def clauses(self) -> list[str]:
        out = []
        for field, values in (
            ("stores.country", self.countries),
            ("orders.channel", self.channels),
            ("products.category", self.categories),
        ):
            if values:
                out.append(f"{field} IN ({', '.join(literal(v) for v in values)})")
        if self.month_from:
            out.append(f"calendar.month >= {literal(self.month_from)}")
        if self.month_to:
            out.append(f"calendar.month <= {literal(self.month_to)}")
        return out


def _unique_columns(columns: Sequence[str]) -> list[str]:
    seen: dict[str, int] = {}
    out = []
    for name in columns:
        seen[name] = seen.get(name, 0) + 1
        out.append(name if seen[name] == 1 else f"{name}_{seen[name]}")
    return out


class Dashboard:
    """The questions the dashboard asks, all answered by the semantic model."""

    def __init__(self, service: SemanticService):
        self.service = service
        catalog = service.catalog()
        self.catalog = catalog
        self.metrics = {m["ref"]: m for m in catalog["metrics"]}
        self.fields = {f["ref"]: f for d in catalog["datasets"] for f in d["fields"]}

    # ------------------------------------------------------------------ requests

    def request(
        self,
        metrics: Sequence[str],
        dimensions: Sequence[str] = (),
        filters: Filters | None = None,
        order_by: Sequence[str] = (),
        limit: int | None = None,
    ) -> QueryRequest:
        payload: dict[str, Any] = {
            "metrics": list(metrics),
            "dimensions": list(dimensions),
            "filters": (filters or Filters()).clauses(),
            "order_by": list(order_by),
        }
        if limit:
            payload["limit"] = limit
        return QueryRequest.from_dict(payload)

    def frame(self, metrics, dimensions=(), filters=None, order_by=(), limit=None) -> pd.DataFrame:
        result = self.service.query(self.request(metrics, dimensions, filters, order_by, limit))
        return pd.DataFrame(result["rows"], columns=_unique_columns(result["columns"]))

    def sql(self, metrics, dimensions=(), filters=None, order_by=(), limit=None) -> str:
        """The SQL the model produced for this question (shown to people who ask "where did this come from?")."""
        return self.service.explain(self.request(metrics, dimensions, filters, order_by, limit))["sql"]

    # ------------------------------------------------------------------ what the page shows

    def values(self, dimension: str) -> list[str]:
        """The values a dimension takes (for the sidebar). Respects the viewer's base filter."""
        order_by = [f"{dimension.split('.')[1]}:asc"]
        try:  # orders can reach stores, customers and the calendar; line items are needed for products
            frame = self.frame(["orders.order_count"], [dimension], order_by=order_by)
        except QueryError:
            frame = self.frame(["gross_sales"], [dimension], order_by=order_by)
        return [v for v in frame.iloc[:, 0].tolist() if v is not None]

    def kpis(self, filters: Filters) -> dict[str, float | None]:
        frame = self.frame(KPI_METRICS, filters=filters)
        row = frame.iloc[0].tolist() if len(frame) else [None] * len(KPI_METRICS)
        return dict(zip(KPI_METRICS, [None if pd.isna(v) else v for v in row]))

    def description(self, metric: str) -> str:
        return self.metrics.get(metric, {}).get("description", "")

    def definitions(self) -> pd.DataFrame:
        return pd.DataFrame(
            [
                {
                    "metric": m["ref"],
                    "what it means": m["description"],
                    "also called": ", ".join(m["synonyms"]),
                }
                for m in self.catalog["metrics"]
            ]
        )


def format_value(metric: str, value: Any) -> str:
    if value is None or (isinstance(value, float) and value != value):
        return "–"
    if metric in PERCENT:
        return f"{value:.1%}"
    if metric in COUNTS or isinstance(value, int):
        return f"{round(value):,}"
    return f"{value:,.2f}"
