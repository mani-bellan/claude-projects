"""Build coffee_chain.duckdb: a year of made-up orders for a six-store coffee chain.

    python examples/coffee_chain/build_db.py [output.duckdb]

The data is generated, not downloaded, and it is the same every time: a tiny built-in random
number generator (not Python's `random`) is seeded with a fixed number, so the README's
numbers hold on every machine and Python version. `generate()` returns plain Python rows;
the tests recompute every documented number from them without touching SQL.

Tables (all made up):

    stores       6 stores in 3 countries
    products     12 products in 4 categories, with a cost and a list price
    customers    60 loyalty-programme members
    calendar     every day of 2025
    orders       about 650 orders; some cancelled, some refunded, some by guests with no customer
    order_items  one row per product on an order (the "fact" table: the many side)
"""

from __future__ import annotations

import datetime as dt
import sys
from pathlib import Path
from typing import Any

import duckdb

HERE = Path(__file__).resolve().parent
YEAR = 2025
SEED = 20251


class Rng:
    """A small linear congruential generator: identical output everywhere, forever."""

    def __init__(self, seed: int):
        self.state = seed % 2**32

    def random(self) -> float:
        self.state = (self.state * 1664525 + 1013904223) % 2**32
        return self.state / 2**32

    def randint(self, low: int, high: int) -> int:
        return low + int(self.random() * (high - low + 1))

    def weighted(self, items: list[Any], weights: list[float]) -> Any:
        point = self.random() * sum(weights)
        running = 0.0
        for item, weight in zip(items, weights):
            running += weight
            if point < running:
                return item
        return items[-1]


STORES = [
    (1, "Mumbai Central", "Mumbai", "India", "Asha Rao", "2019-03-01"),
    (2, "Indiranagar", "Bengaluru", "India", "Vikram Shah", "2020-08-15"),
    (3, "Soho", "London", "UK", "Priya Nair", "2018-05-20"),
    (4, "Northern Quarter", "Manchester", "UK", "Tom Briggs", "2021-02-10"),
    (5, "Downtown", "Austin", "USA", "Jordan Lee", "2022-09-05"),
    (6, "Pike Place", "Seattle", "USA", "Maya Ortiz", "2023-04-18"),
]
STORE_WEIGHTS = [20, 14, 22, 12, 18, 14]

PRODUCTS = [  # id, name, category, list price, unit cost
    (1, "Espresso", "Coffee", 3.00, 0.60),
    (2, "Americano", "Coffee", 3.50, 0.70),
    (3, "Cappuccino", "Coffee", 4.50, 1.00),
    (4, "Latte", "Coffee", 4.75, 1.10),
    (5, "Cold Brew", "Coffee", 5.00, 1.00),
    (6, "Masala Chai", "Tea", 3.75, 0.70),
    (7, "Green Tea", "Tea", 3.25, 0.55),
    (8, "Croissant", "Food", 3.50, 1.20),
    (9, "Blueberry Muffin", "Food", 3.75, 1.30),
    (10, "Avocado Toast", "Food", 8.50, 3.20),
    (11, "Ceramic Mug", "Merchandise", 12.00, 4.50),
    (12, "Coffee Beans 250g", "Merchandise", 14.00, 7.50),
]
PRODUCT_WEIGHTS = [14, 12, 14, 16, 9, 7, 4, 9, 6, 4, 2, 3]
PRICE_RISE_DATE = dt.date(YEAR, 7, 1)  # coffee and tea went up 5% on 1 July

FIRST_NAMES = [
    "Aarav", "Ben", "Chloe", "Diya", "Ethan", "Fatima", "Grace", "Hiro", "Isha", "Jack",
    "Kavya", "Liam", "Mia", "Noah", "Olivia", "Priya", "Quinn", "Rohan", "Sara", "Tara",
]
MONTH_WEIGHTS = [8, 8, 9, 9, 10, 10, 9, 9, 10, 11, 12, 14]  # busier towards the holidays
WEEKDAY_WEIGHTS = [8, 8, 8, 9, 11, 14, 13]  # Monday .. Sunday
HOLIDAYS = {dt.date(YEAR, 1, 1), dt.date(YEAR, 12, 25), dt.date(YEAR, 12, 26)}


def generate() -> dict[str, list[dict[str, Any]]]:
    rng = Rng(SEED)
    stores = [
        {"store_id": i, "store_name": n, "city": c, "country": k, "manager": m, "opened_date": dt.date.fromisoformat(o)}
        for i, n, c, k, m, o in STORES
    ]
    products = [
        {"product_id": i, "product_name": n, "category": c, "list_price": p, "unit_cost": k}
        for i, n, c, p, k in PRODUCTS
    ]

    customers = []
    for cid in range(1, 61):
        country = rng.weighted(["India", "UK", "USA"], [30, 34, 32])
        customers.append(
            {
                "customer_id": cid,
                "name": f"{rng.weighted(FIRST_NAMES, [1] * len(FIRST_NAMES))} {chr(65 + rng.randint(0, 25))}.",
                "country": country,
                "signup_date": dt.date(2024, 1, 1) + dt.timedelta(days=rng.randint(0, 700)),
                "loyalty_tier": rng.weighted([None, "Silver", "Gold"], [50, 30, 20]),
            }
        )
    by_country: dict[str, list[int]] = {}
    for c in customers:
        by_country.setdefault(c["country"], []).append(c["customer_id"])

    days = [dt.date(YEAR, 1, 1) + dt.timedelta(days=i) for i in range(365)]
    calendar = [{"date_key": d, "is_holiday": d in HOLIDAYS} for d in days]
    day_weights = [MONTH_WEIGHTS[d.month - 1] * WEEKDAY_WEIGHTS[d.weekday()] for d in days]

    drafts = []
    for _ in range(650):
        day = rng.weighted(days, day_weights)
        store = rng.weighted(stores, STORE_WEIGHTS)
        guest = rng.random() < 0.22
        status = rng.weighted(["completed", "cancelled", "refunded"], [89, 6, 5])
        channel = rng.weighted(["in_store", "app", "delivery"], [60, 25, 15])
        customer_id = None if guest else rng.weighted(by_country[store["country"]], [1] * len(by_country[store["country"]]))
        lines = []
        for _ in range(rng.weighted([1, 2, 3, 4], [45, 35, 15, 5])):
            product = rng.weighted(products, PRODUCT_WEIGHTS)
            price = product["list_price"]
            if day >= PRICE_RISE_DATE and product["category"] in ("Coffee", "Tea"):
                price = round(price * 1.05, 2)
            quantity = rng.weighted([1, 2, 3], [78, 17, 5])
            discount = round(0.10 * quantity * price, 2) if rng.random() < 0.15 else 0.0
            lines.append((product["product_id"], quantity, price, discount))
        drafts.append((day, store["store_id"], customer_id, status, channel, lines))

    drafts.sort(key=lambda d: d[0])  # ids rise with time
    orders, items = [], []
    for order_id, (day, store_id, customer_id, status, channel, lines) in enumerate(drafts, start=1):
        orders.append(
            {"order_id": order_id, "customer_id": customer_id, "store_id": store_id, "order_date": day,
             "status": status, "channel": channel}
        )
        for product_id, quantity, price, discount in lines:
            items.append(
                {"item_id": len(items) + 1, "order_id": order_id, "product_id": product_id,
                 "quantity": quantity, "unit_price": price, "discount": discount}
            )
    return {
        "stores": stores, "products": products, "customers": customers,
        "calendar": calendar, "orders": orders, "order_items": items,
    }


SCHEMAS = {
    "stores": "store_id INTEGER, store_name VARCHAR, city VARCHAR, country VARCHAR, manager VARCHAR, opened_date DATE",
    "products": "product_id INTEGER, product_name VARCHAR, category VARCHAR, list_price DECIMAL(8,2), unit_cost DECIMAL(8,2)",
    "customers": "customer_id INTEGER, name VARCHAR, country VARCHAR, signup_date DATE, loyalty_tier VARCHAR",
    "calendar": "date_key DATE, is_holiday BOOLEAN",
    "orders": "order_id INTEGER, customer_id INTEGER, store_id INTEGER, order_date DATE, status VARCHAR, channel VARCHAR",
    "order_items": (
        "item_id INTEGER, order_id INTEGER, product_id INTEGER, quantity INTEGER, "
        "unit_price DECIMAL(8,2), discount DECIMAL(8,2)"
    ),
}


def build(db_path: str | Path | None = None) -> Path:
    db_path = Path(db_path) if db_path else HERE / "coffee_chain.duckdb"
    db_path.parent.mkdir(parents=True, exist_ok=True)
    data = generate()
    con = duckdb.connect(str(db_path))
    try:
        for table, schema in SCHEMAS.items():
            con.execute(f"CREATE OR REPLACE TABLE {table} ({schema})")
            columns = list(data[table][0])
            con.executemany(
                f"INSERT INTO {table} VALUES ({', '.join('?' * len(columns))})",
                [[row[c] for c in columns] for row in data[table]],
            )
    finally:
        con.close()
    return db_path


if __name__ == "__main__":
    path = build(sys.argv[1] if len(sys.argv) > 1 else None)
    print(f"built {path}")
