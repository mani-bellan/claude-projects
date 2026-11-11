"""Generate the synthetic "coffee chain" data (six CSV files) used by the coffee_chain example.

    python examples/coffee_chain/generate_data.py [output_dir]

The output is fully determined by the seed, and the CSVs are committed so that the README's numbers
never depend on the Python version that happens to run this script. Everything here is made up: the
stores, products, customers and orders are not real.

What is deliberately in the data, because real data has it:

* some orders are **cancelled** or **refunded**, so "revenue" can mean several things;
* **guest** orders have no customer (customer_id is empty);
* loyalty customers get **discounts**, and October has a festive offer for everyone;
* list prices for coffee and tea went **up 5% in July**, so an order line's price can differ from
  the product's current price;
* weekends are busier and the business grows through the year.
"""

from __future__ import annotations

import csv
import datetime as dt
import random
import sys
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
SEED = 2025
YEAR = 2025
PRICE_RISE_DATE = dt.date(YEAR, 7, 1)
CENT = Decimal("0.01")

# store_id, name, city, region, opened, how busy it is
STORES = [
    (1, "Indiranagar", "Bengaluru", "South", "2019-03-15", 1.4),
    (2, "Koramangala", "Bengaluru", "South", "2021-08-01", 1.2),
    (3, "Bandra", "Mumbai", "West", "2020-01-20", 1.5),
    (4, "Koregaon Park", "Pune", "West", "2022-06-10", 0.8),
    (5, "Connaught Place", "Delhi", "North", "2018-11-05", 1.3),
    (6, "Hauz Khas", "Delhi", "North", "2023-02-14", 0.9),
]

# product_id, name, category, list price now (INR), unit cost (INR), how often it is ordered
PRODUCTS = [
    (1, "Espresso", "Coffee", 126, 35, 10),
    (2, "Cappuccino", "Coffee", 168, 50, 12),
    (3, "Latte", "Coffee", 189, 55, 14),
    (4, "Cold Brew", "Coffee", 210, 60, 9),
    (5, "Filter Coffee", "Coffee", 95, 25, 8),
    (6, "Masala Chai", "Tea", 84, 20, 9),
    (7, "Green Tea", "Tea", 116, 30, 4),
    (8, "Croissant", "Bakery", 140, 55, 9),
    (9, "Blueberry Muffin", "Bakery", 130, 50, 8),
    (10, "Brownie", "Bakery", 150, 60, 7),
    (11, "Ceramic Mug", "Merchandise", 450, 220, 2),
    (12, "Coffee Beans 1kg", "Merchandise", 1200, 700, 2),
]
RISES = {"Coffee", "Tea"}  # these categories were 5% cheaper before July

FIRST = ["Aarav", "Diya", "Kabir", "Meera", "Rohan", "Isha", "Vikram", "Ananya", "Arjun", "Naina",
         "Sameer", "Tara", "Dev", "Riya", "Neel", "Sana", "Karan", "Pooja", "Yash", "Leela"]
LAST = ["Sharma", "Iyer", "Reddy", "Nair", "Mehta", "Kapoor", "Rao", "Bose", "Menon", "Joshi"]
TIER_DISCOUNT = {"gold": Decimal("0.15"), "silver": Decimal("0.08"), "none": Decimal("0")}
FESTIVE_MONTH, FESTIVE_DISCOUNT = 10, Decimal("0.10")


def _money(value: Decimal) -> str:
    return str(value.quantize(CENT, ROUND_HALF_UP))


def _pick(rng: random.Random, weights: list[float]) -> int:
    """Index chosen with the given weights, using one random number."""
    x = rng.random() * sum(weights)
    for i, w in enumerate(weights):
        x -= w
        if x < 0:
            return i
    return len(weights) - 1


def generate(out_dir: str | Path | None = None, seed: int = SEED) -> dict[str, int]:
    out = Path(out_dir) if out_dir else HERE
    out.mkdir(parents=True, exist_ok=True)
    rng = random.Random(seed)

    # ---- customers: 80 people, some with loyalty tiers
    customers = []
    for cid in range(1, 81):
        city = STORES[rng.randrange(len(STORES))][2]
        tier = ("none", "silver", "gold")[_pick(rng, [50, 30, 20])]
        signup = dt.date(2024, 1, 1) + dt.timedelta(days=rng.randrange(0, 700))
        name = f"{FIRST[(cid * 7) % len(FIRST)]} {LAST[(cid * 3 + cid // 10) % len(LAST)]}"
        customers.append((cid, name, city, signup.isoformat(), tier))

    # ---- calendar
    calendar = []
    day = dt.date(YEAR, 1, 1)
    while day.year == YEAR:
        calendar.append((
            day.isoformat(), day.year, (day.month - 1) // 3 + 1, day.month, day.strftime("%B"),
            f"{day.year}-{day.month:02d}", day.strftime("%A"), str(day.weekday() >= 5).lower(),
        ))
        day += dt.timedelta(days=1)

    # ---- orders and their lines
    orders, items = [], []
    order_id = item_id = 0
    by_city: dict[str, list[int]] = {}
    for c in customers:
        by_city.setdefault(c[2], []).append(c[0])
    tier_of = {c[0]: c[4] for c in customers}
    store_weights = [s[5] for s in STORES]
    product_weights = [p[5] for p in PRODUCTS]

    for row in calendar:
        day = dt.date.fromisoformat(row[0])
        growth = 1 + 0.025 * (day.month - 1)
        weekend = 1.35 if day.weekday() >= 5 else 1.0
        n_orders = max(0, round(rng.gauss(1.8 * growth * weekend, 0.9)))
        for _ in range(n_orders):
            order_id += 1
            store = STORES[_pick(rng, store_weights)]
            customer_id = ""
            if rng.random() > 0.35:  # 35% of orders are guests
                local = by_city.get(store[2]) or [c[0] for c in customers]
                pool = local if rng.random() < 0.7 else [c[0] for c in customers]
                customer_id = pool[rng.randrange(len(pool))]
            status = ("completed", "cancelled", "refunded")[_pick(rng, [91, 5, 4])]
            channel = "online" if rng.random() < 0.15 else "in_store"
            payment = ("card", "upi", "cash")[_pick(rng, [35, 40, 25])]
            orders.append((order_id, customer_id, store[0], day.isoformat(), status, channel, payment))

            rate = TIER_DISCOUNT[tier_of[customer_id]] if customer_id else Decimal("0")
            if day.month == FESTIVE_MONTH:
                rate += FESTIVE_DISCOUNT
            chosen: list[int] = []
            for _ in range((1, 2, 3, 4)[_pick(rng, [45, 30, 18, 7])]):
                idx = _pick(rng, product_weights)
                if idx not in chosen:
                    chosen.append(idx)
            for idx in chosen:
                pid, _name, category, price_now, cost, _w = PRODUCTS[idx]
                price = Decimal(price_now)
                if category in RISES and day < PRICE_RISE_DATE:
                    price = (price / Decimal("1.05")).quantize(Decimal("1"), ROUND_HALF_UP)
                qty = 1 if category == "Merchandise" else (1, 2, 3)[_pick(rng, [60, 30, 10])]
                discount = (price * qty * rate).quantize(CENT, ROUND_HALF_UP)
                item_id += 1
                items.append((item_id, order_id, pid, qty, _money(price), _money(Decimal(cost)), _money(discount)))

    tables = {
        "stores": (["store_id", "store_name", "city", "region", "opened_date"], [s[:5] for s in STORES]),
        "products": (["product_id", "product_name", "category", "unit_price", "unit_cost"],
                     [(p[0], p[1], p[2], _money(Decimal(p[3])), _money(Decimal(p[4]))) for p in PRODUCTS]),
        "customers": (["customer_id", "name", "city", "signup_date", "loyalty_tier"], customers),
        "calendar": (["calendar_date", "year", "quarter", "month_number", "month_name", "year_month",
                      "weekday_name", "is_weekend"], calendar),
        "orders": (["order_id", "customer_id", "store_id", "order_date", "status", "channel", "payment_method"], orders),
        "order_items": (["item_id", "order_id", "product_id", "quantity", "unit_price", "unit_cost", "discount"], items),
    }
    for name, (header, rows) in tables.items():
        with open(out / f"{name}.csv", "w", newline="", encoding="utf-8") as fh:
            writer = csv.writer(fh, lineterminator="\n")
            writer.writerow(header)
            writer.writerows(rows)
    return {name: len(rows) for name, (_, rows) in tables.items()}


if __name__ == "__main__":
    counts = generate(sys.argv[1] if len(sys.argv) > 1 else None)
    print(", ".join(f"{n}: {c}" for n, c in counts.items()))
