"""A dashboard that gets every number from the Ossie semantic model.

    pip install -e ".[dashboard]"
    streamlit run examples/coffee_chain/dashboard/app.py

This file draws charts; it never says what "revenue" is or how tables join. It asks the semantic
model for metrics by name (net_revenue, gross_margin_pct, ...) through `queries.py`, which hands the
request to ossie-duck. There is no SQL in this folder. The "How was this calculated?" boxes show
the model's own description of each metric and the SQL it generated.
"""

from __future__ import annotations

import sys
from pathlib import Path

import streamlit as st

sys.path.insert(0, str(Path(__file__).resolve().parent))  # so `streamlit run` finds queries.py

from queries import KPI_METRICS, PERSONAS, Dashboard, Filters, format_value, open_service  # noqa: E402
from ossie_duck import QueryError  # noqa: E402

st.set_page_config(page_title="Coffee chain dashboard", page_icon="☕", layout="wide")


@st.cache_resource(show_spinner="Opening the semantic model…")
def dashboard_for(persona: str) -> Dashboard:
    return Dashboard(open_service(persona))


def basis(dash: Dashboard, metrics, dimensions=(), filters=None, order_by=()) -> None:
    """The proof: what each metric means, and the SQL the model wrote."""
    with st.expander("How was this calculated?"):
        for m in metrics:
            st.markdown(f"**{m}**: {dash.description(m) or 'defined in the model'}")
        if dash.service.base_filters:
            st.caption("Always applied for this viewer: " + " and ".join(dash.service.base_filters))
        st.code(dash.sql(metrics, dimensions, filters, order_by), language="sql")


def chart_or_message(draw) -> None:
    try:
        draw()
    except QueryError as exc:
        st.error(str(exc))


# ----------------------------------------------------------------------------- sidebar

st.sidebar.header("View")
persona = st.sidebar.selectbox(
    "View as", list(PERSONAS), key="persona",
    help="Each viewer has a mandatory filter in the semantic model. They cannot see, or ask for, anything outside it.",
)
dash = dashboard_for(persona)

months = dash.values("calendar.month")
countries = dash.values("stores.country")
channels = dash.values("orders.channel")
categories = dash.values("products.category")

st.sidebar.header("Filter")
month_from, month_to = st.sidebar.select_slider("Months", options=months, value=(months[0], months[-1]), key="months")
picked_countries = st.sidebar.multiselect("Country", countries, key="countries", help="Empty means all.")
picked_channels = st.sidebar.multiselect("Channel", channels, key="channels", help="Empty means all.")
picked_categories = st.sidebar.multiselect("Product category", categories, key="categories", help="Empty means all.")

filters = Filters(
    countries=tuple(picked_countries),
    channels=tuple(picked_channels),
    categories=tuple(picked_categories),
    month_from=month_from if month_from != months[0] else None,
    month_to=month_to if month_to != months[-1] else None,
)

st.sidebar.caption(f"Model: **{dash.catalog['name']}** (Ossie spec {dash.catalog['spec_version']})")

# ----------------------------------------------------------------------------- page

st.title("☕ Coffee chain dashboard")
st.caption(
    f"Viewing as **{persona}**. Every number comes from the Ossie semantic model "
    f"`{dash.catalog['name']}`: this app contains no SQL."
)

overview, explore, definitions = st.tabs(["Overview", "Explore", "Definitions"])

with overview:
    kpis = dash.kpis(filters)
    labels = {
        "net_revenue": "Net revenue", "gross_margin_pct": "Gross margin", "average_order_value": "Average order",
        "cancellation_rate": "Cancelled orders", "active_customers": "Active customers",
    }
    for col, metric in zip(st.columns(len(KPI_METRICS)), KPI_METRICS):
        col.metric(labels[metric], format_value(metric, kpis[metric]), help=dash.description(metric))
    basis(dash, KPI_METRICS, filters=filters)

    left, right = st.columns(2)
    with left:
        st.subheader("Net revenue by month")
        chart_or_message(lambda: st.bar_chart(
            dash.frame(["net_revenue"], ["calendar.month"], filters, ["month"]), x="month", y="net_revenue"))
        basis(dash, ["net_revenue"], ["calendar.month"], filters, ["month"])
    with right:
        st.subheader("Running total")
        chart_or_message(lambda: st.line_chart(
            dash.frame(["cumulative_net_revenue"], ["calendar.month"], filters, ["month"]),
            x="month", y="cumulative_net_revenue"))
        basis(dash, ["cumulative_net_revenue"], ["calendar.month"], filters, ["month"])

    left, right = st.columns(2)
    with left:
        st.subheader("Net revenue by product category")
        chart_or_message(lambda: st.bar_chart(
            dash.frame(["net_revenue"], ["products.category"], filters, ["net_revenue:desc"]),
            x="category", y="net_revenue"))
        basis(dash, ["net_revenue"], ["products.category"], filters, ["net_revenue:desc"])
    with right:
        st.subheader("Gross margin by product category")
        chart_or_message(lambda: st.bar_chart(
            dash.frame(["gross_margin_pct"], ["products.category"], filters, ["gross_margin_pct:desc"]),
            x="category", y="gross_margin_pct"))
        basis(dash, ["gross_margin_pct"], ["products.category"], filters, ["gross_margin_pct:desc"])

    st.subheader("Stores")
    def stores_table():
        frame = dash.frame(["net_revenue", "average_order_value", "cancellation_rate"], ["stores.city"],
                           filters, ["net_revenue:desc"])
        st.dataframe(frame, hide_index=True, width="stretch", column_config={
            "net_revenue": st.column_config.NumberColumn("Net revenue", format="%.2f"),
            "average_order_value": st.column_config.NumberColumn("Average order", format="%.2f"),
            "cancellation_rate": st.column_config.ProgressColumn("Cancelled", format="percent", min_value=0, max_value=0.15),
        })
    chart_or_message(stores_table)
    basis(dash, ["net_revenue", "average_order_value", "cancellation_rate"], ["stores.city"], filters, ["net_revenue:desc"])

    st.subheader("Three kinds of revenue, defined once each")
    st.caption("All three are correct. They answer different questions, and the model says which one \"revenue\" means.")
    def three_revenues():
        frame = dash.frame(["gross_sales", "paid_revenue", "net_revenue"], filters=filters)
        st.bar_chart(frame.T.rename(columns={0: "amount"}))
    chart_or_message(three_revenues)
    basis(dash, ["gross_sales", "paid_revenue", "net_revenue"], filters=filters)

with explore:
    st.write("Ask the model any question: pick metrics and a way to slice them. The filters in the sidebar still apply.")
    metric_names = list(dash.metrics)
    dimension_names = [""] + list(dash.fields)
    picked_metrics = st.multiselect("Metrics", metric_names, default=["net_revenue"], key="explore_metrics")
    dimension = st.selectbox("Break down by", dimension_names, index=dimension_names.index("calendar.month"), key="explore_dimension")
    if not picked_metrics:
        st.info("Pick at least one metric.")
    else:
        dims = [dimension] if dimension else []
        def explore_result():
            frame = dash.frame(picked_metrics, dims, filters)
            st.dataframe(frame, hide_index=True, width="stretch")
            if dims and len(frame) > 1:
                st.bar_chart(frame, x=frame.columns[0], y=list(frame.columns[len(dims):]))
        chart_or_message(explore_result)
        for m in picked_metrics:
            st.caption(f"**{m}**: {dash.description(m)}")
        try:
            st.code(dash.sql(picked_metrics, dims, filters), language="sql")
        except QueryError:
            pass  # the error above already explains it

with definitions:
    st.write("What every metric means, straight from the semantic model. Anyone, or any AI assistant, using this model gets these same meanings.")
    st.dataframe(dash.definitions(), hide_index=True, width="stretch")
    if dash.catalog["instructions"]:
        st.subheader("Rules for using the model")
        st.write(dash.catalog["instructions"])
    if dash.catalog["examples"]:
        st.subheader("Example questions")
        for question in dash.catalog["examples"]:
            st.markdown(f"- {question}")
