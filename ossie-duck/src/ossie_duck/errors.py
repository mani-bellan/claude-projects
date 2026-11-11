"""Error types shared across modules."""

from __future__ import annotations

from .model import OssieError


class QueryError(OssieError):
    """A semantic query could not be resolved or compiled."""


#: Appended to DuckDB's "must appear in the GROUP BY" error. Our generated queries only hit it when a
#: metric that works over time (OVER (...)) is asked for without the column it orders by.
GROUP_BY_HINT = (
    "Hint: a metric that works over time (a running total, or a change from the previous period) needs "
    "the column it orders by as a dimension. Read the metric's description and add that dimension "
    "(for example -d calendar.month)."
)


def needs_group_by_hint(message: str) -> bool:
    return "must appear in the GROUP BY" in message
