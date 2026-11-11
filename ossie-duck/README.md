# ossie-duck

**Define your business numbers once. Use them everywhere.**

ossie-duck reads one file that says what your business terms mean ("revenue", "active customers", "average order value") and answers questions from it: from a terminal, from a dashboard, from a Python script, or from an AI assistant such as Claude. Everyone gets the same number, because everyone is using the same definition.

> **Status:** an independent learning project, not affiliated with or endorsed by the Apache Software Foundation. It implements the **draft** Apache Ossie spec version `0.2.0.dev0`, which may still change. For production use, look at the official tooling first (see [Limitations](#limitations-and-honest-caveats)).

## Contents

- [What is this? (plain English)](#what-is-this-plain-english)
- [Quickstart: 5 minutes, nothing else to install](#quickstart-5-minutes-nothing-else-to-install)
- [Hands-on: a coffee shop](#hands-on-a-coffee-shop)
- [See your model as a graph](#see-your-model-as-a-graph) (Mermaid diagram or interactive page)
- [A bigger example: the coffee chain](#a-bigger-example-the-coffee-chain)
- [A dashboard on the semantic model](#a-dashboard-on-the-semantic-model) (Streamlit, no SQL in the app)
- [Three ways to use it](#three-ways-to-use-it): [command line](#1-the-command-line), [REST API](#2-rest-api-for-dashboards-and-apps), [AI assistants](#3-ai-assistants-mcp), [Python](#4-from-python)
- [How it works (for the technically curious)](#how-it-works-for-the-technically-curious)
- [Writing your own model](#writing-your-own-model)
- [Reference](#reference) / [Troubleshooting](#troubleshooting) / [Glossary](#glossary)

---

## What is this? (plain English)

Picture three colleagues who are each asked for "last quarter's revenue". One includes tax. One leaves out refunds. One counts only paid orders. They come back with three different numbers, and the next meeting is spent arguing about which one is right.

A **semantic model** fixes this by writing the definition down once, in a file, in a standard format. Every tool then asks that file what "revenue" means instead of inventing its own answer.

```mermaid
flowchart TB
  subgraph before["BEFORE: every tool has its own idea of 'revenue'"]
    direction LR
    b1["Dashboard"] --> bx["Three tools,<br/>three different numbers"]
    b2["Spreadsheet"] --> bx
    b3["AI assistant"] --> bx
  end
  subgraph after["AFTER: one definition, used by all"]
    direction LR
    m[["Model file<br/>revenue = quantity x unit price"]]
    m --> a1["Dashboard"] --> ax["One agreed number"]
    m --> a2["Spreadsheet or script"] --> ax
    m --> a3["AI assistant"] --> ax
  end
  before ~~~ after
  classDef bad fill:#fde8e8,stroke:#c53030,color:#4a1010
  classDef good fill:#e6f6ec,stroke:#2f855a,color:#12361f
  classDef tool fill:#eef2f7,stroke:#64748b,color:#1e293b
  class bx bad
  class ax,m good
  class b1,b2,b3,a1,a2,a3 tool
  style before fill:#fff5f5,stroke:#e2b4b4,color:#4a1010
  style after fill:#f2faf5,stroke:#a7d4b8,color:#12361f
```

*In words: without a shared definition, a dashboard, a spreadsheet and an AI assistant each calculate "revenue" their own way and disagree. With one model file, all three use the same formula and agree.*

The standard format is [Apache Ossie](https://ossie.apache.org) (formerly *Open Semantic Interchange*), an open specification backed by a number of data and BI vendors. **ossie-duck** is a small engine that reads an Ossie model and answers questions with it, using [DuckDB](https://duckdb.org), a fast database that runs on a laptop with nothing to install.

**Do I need to know SQL?** No. You name what you want (`revenue`, by `country`) and the tool works out the tables, the joins and the SQL.

### Who is this for?

| If you are... | You want to... | Start with |
|---|---|---|
| A business analyst | get numbers by name, with no SQL | [Quickstart](#quickstart-5-minutes-nothing-else-to-install), then [the command line](#1-the-command-line) |
| Building a dashboard or app | fetch numbers over HTTP | [REST API](#2-rest-api-for-dashboards-and-apps) |
| Using an AI assistant | ask in plain English and get answers based on your own definitions | [AI assistants](#3-ai-assistants-mcp) |
| A data engineer | keep definitions in git, validate them, use them from Python | [Writing your own model](#writing-your-own-model), [Python](#4-from-python) |

---

## Quickstart: 5 minutes, nothing else to install

**You need:** a terminal, `git`, and Python 3.10 or newer (check with `python --version`; on some systems the command is `python3`).

**1. Get the code**

```bash
git clone https://github.com/mani-bellan/claude-projects.git
cd claude-projects/ossie-duck
```

**2. Create an isolated Python environment and install**

```bash
python -m venv .venv
source .venv/bin/activate          # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -e ".[all]"
```

You will see `(.venv)` at the start of your prompt while the environment is active. (Windows: I have not tested on Windows; the commands above are the standard ones.)

**3. Run the demo**

```bash
ossie-duck demo
```

It runs three sample questions on a made-up retail store and prints the answers. The first one looks like this:

```
== Sales and profit by year
d_year  total_sales  total_profit
------  -----------  ------------
  2023   850,126.76    101,730.52
  2024   850,793.24    101,132.29
(2 rows)
```

The demo uses small **synthetic** data generated on the spot, so no real data is touched.

**4. Ask your own question**

```bash
ossie-duck list examples/tpcds_semantic_model.yaml        # what can I ask for?

ossie-duck query examples/tpcds_semantic_model.yaml --demo-data \
    -m total_sales -d item.i_category --order total_sales:desc --limit 3
```

```
i_category   total_sales
-----------  -----------
Electronics   351,716.62
Home          345,760.80
Music         340,106.74
(3 rows)
```

Read that command as: *"show me **m**etric `total_sales`, broken down by **d**imension `item.i_category`, biggest first, top 3."* Nothing else is needed.

---

## Hands-on: a coffee shop

The demo is a made-up store. Now try something you can read end to end: 24 orders from a small online coffee shop, in two CSV files. The business definitions live in one model file, [`examples/coffee_shop/coffee_shop_model.yaml`](examples/coffee_shop/coffee_shop_model.yaml).

A model is built from four kinds of thing:

```mermaid
flowchart TB
  model["<b>MODEL FILE</b><br/>coffee_shop"]
  model --> d1["<b>Dataset: orders</b><br/>a table of data"]
  model --> d2["<b>Dataset: customers</b><br/>a table of data"]
  model --> rel["<b>Relationship</b><br/>many orders belong to<br/>one customer"]
  model --> mm["<b>Metrics</b><br/>the business formulas"]
  d1 --> f1["<b>Fields</b><br/>things to group or filter by<br/>order_id, product, order_date,<br/>order_month, line_total"]
  d1 --> m1["<b>Its own metric</b><br/>order_count"]
  d2 --> f2["<b>Fields</b><br/>customer_id, customer_name,<br/>country"]
  mm --> m2["revenue<br/>average_order_value<br/>active_customers"]
  classDef root fill:#fff4d6,stroke:#b7791f,color:#3d2a05
  classDef ds fill:#e8f1ff,stroke:#2f6fdd,color:#0b2a5b
  classDef fld fill:#eef2f7,stroke:#64748b,color:#1e293b
  classDef met fill:#e6f6ec,stroke:#2f855a,color:#12361f
  class model root
  class d1,d2,rel ds
  class f1,f2 fld
  class mm,m1,m2 met
```

*In words: a model file holds **datasets** (tables), **relationships** (how tables connect), and **metrics** (the business formulas). Each dataset lists its **fields**, the things you can group or filter by.*

Go to the example folder (all the commands below run from here):

```bash
cd examples/coffee_shop
```

**1. Build the little database from the CSV files**

```bash
python build_db.py
```

```
built .../examples/coffee_shop/coffee_shop.duckdb
```

**2. Check that the model is valid and can see the data**

```bash
ossie-duck validate coffee_shop_model.yaml --db coffee_shop.duckdb --rebind shop.public=main
```

```
coffee_shop_model.yaml: OK - model 'coffee_shop', 2 datasets, 1 relationships, 4 metrics
all dataset sources are readable
```

> **What is `--rebind shop.public=main`?** The model calls its tables `shop.public.orders` and `shop.public.customers`, a label that does not depend on where the data lives. `--rebind` tells the tool that in *your* database those tables are simply `main.orders` and `main.customers`. You will add it to every command.

**3. Ask questions**

```bash
ossie-duck query coffee_shop_model.yaml --db coffee_shop.duckdb --rebind shop.public=main \
    -m revenue -d customers.country --order revenue:desc
```

```
country  revenue
-------  -------
India     231.25
UK        184.75
USA       172.25
Germany   100.00
(4 rows)
```

Revenue lives in the `orders` table and country lives in the `customers` table. You never said how to connect them; the model's relationship told the tool.

```bash
ossie-duck query coffee_shop_model.yaml --db coffee_shop.duckdb --rebind shop.public=main \
    -m revenue,average_order_value -d orders.order_month
```

```
order_month  revenue  average_order_value
-----------  -------  -------------------
2026-01       217.75              27.2188
2026-02       212.75              26.5938
2026-03       257.75              32.2188
(3 rows)
```

```bash
ossie-duck query coffee_shop_model.yaml --db coffee_shop.duckdb --rebind shop.public=main \
    -m revenue,orders.order_count -d orders.product -f "customers.country = 'India'" \
    --order revenue:desc --limit 3
```

```
product         revenue  order_count
--------------  -------  -----------
Espresso Beans   129.50            4
Cold Brew Kit     48.00            2
Green Tea         29.25            1
(3 rows)
```

**4. Change a definition and watch every answer change**

This is the point of the whole project. Suppose the owner decides revenue should **not count mugs**. Open `coffee_shop_model.yaml` in any text editor and find the `revenue` metric:

```yaml
  - name: revenue
    expression: { sql: SUM(orders.line_total) }
```

Replace the second line with:

```yaml
    expression: { sql: "SUM(CASE WHEN orders.product <> 'Ceramic Mug' THEN orders.line_total ELSE 0 END)" }
```

Save, and run the first query again:

```
country  revenue
-------  -------
India     219.25
UK        172.75
USA       124.25
Germany    64.00
(4 rows)
```

Every number dropped by exactly the mug sales, and that one edit is the only change. The REST API and MCP server read the model when they start, so restart a running one to pick it up; after that they give the new numbers too. To undo the edit: `git checkout coffee_shop_model.yaml`.

---

## See your model as a graph

An Ossie model is really a **map of your business**: the tables, how they connect, the numbers built from them, and the other names people use for things. `ossie-duck graph` draws that map. Use it to check a model at a glance, to explain it to a colleague, or to put an up-to-date picture in your documentation.

| On the picture | In the Ossie model | The question it answers |
|---|---|---|
| Green **can** (cylinder) | a **dataset** with its key | "What tables are there?" |
| Thick arrow, "many to one" | a **relationship** | "How do they connect?" |
| Yellow **hexagon** | a **metric** | "What business numbers are defined?" |
| Dashed arrow "uses" | the fields a metric's formula reads | "What is this number built from?" |
| Purple **pill** | an `ai_context` **synonym** | "What other names does it answer to?" |
| Grey **box** (with `--fields`) | a **field** | "What columns and computed values exist?" |

### Option 1: a diagram for documents (Mermaid)

```bash
cd examples/coffee_shop
ossie-duck graph coffee_shop_model.yaml                  # prints Mermaid text
ossie-duck graph coffee_shop_model.yaml -o graph.md      # a file with the diagram, ready to paste
```

[Mermaid](https://mermaid.js.org) is a text format that GitHub, GitLab, Notion, Obsidian and many other tools draw as a picture. This is the real output for the coffee-shop model, drawn by GitHub:

```mermaid
flowchart LR
  n0[("orders  (key: order_id)")]
  n1[("customers  (key: customer_id)")]
  n2{{"revenue"}}
  n3(["sales"])
  n4(["income"])
  n5(["turnover"])
  n6{{"average_order_value"}}
  n7(["AOV"])
  n8(["basket size"])
  n9(["average basket"])
  n10{{"active_customers"}}
  n11{{"orders.order_count"}}
  n0 -->|"many to one: customer_id = customer_id"| n1
  n3 ---|also called| n2
  n4 ---|also called| n2
  n5 ---|also called| n2
  n2 -.->|uses| n0
  n7 ---|also called| n6
  n8 ---|also called| n6
  n9 ---|also called| n6
  n6 -.->|uses| n0
  n10 -.->|uses| n1
  n11 -.->|belongs to| n0
  classDef dataset fill:#e6f6ec,stroke:#2f855a,color:#12361f
  classDef metric fill:#fff3d6,stroke:#b7791f,color:#3b2a06
  classDef field fill:#eef2f7,stroke:#64748b,color:#1e293b
  classDef synonym fill:#f3e8ff,stroke:#805ad5,color:#3b1f66
  class n0,n1 dataset
  class n2,n6,n10,n11 metric
  class n3,n4,n5,n7,n8,n9 synonym
```

Add `--fields` to also show every field, grouped inside its dataset, and which fields each metric reads:

```mermaid
flowchart LR
  subgraph n0["orders  (key: order_id)"]
    n1("order_id")
    n2("customer_id")
    n3("product")
    n6("order_date (time)")
    n7("order_month (time)")
    n8("line_total")
  end
  n4(["item"])
  n5(["what they bought"])
  subgraph n9["customers  (key: customer_id)"]
    n10("customer_id")
    n11("customer_name")
    n12("country")
  end
  n13(["market"])
  n14(["region"])
  n15(["location"])
  n16{{"revenue"}}
  n17(["sales"])
  n18(["income"])
  n19(["turnover"])
  n20{{"average_order_value"}}
  n21(["AOV"])
  n22(["basket size"])
  n23(["average basket"])
  n24{{"active_customers"}}
  n25{{"orders.order_count"}}
  n4 ---|also called| n3
  n5 ---|also called| n3
  n13 ---|also called| n12
  n14 ---|also called| n12
  n15 ---|also called| n12
  n0 -->|"many to one: customer_id = customer_id"| n9
  n17 ---|also called| n16
  n18 ---|also called| n16
  n19 ---|also called| n16
  n16 -.->|uses| n8
  n21 ---|also called| n20
  n22 ---|also called| n20
  n23 ---|also called| n20
  n20 -.->|uses| n8
  n20 -.->|uses| n1
  n24 -.->|uses| n10
  n25 -.->|belongs to| n0
  n25 -.->|uses| n1
  classDef dataset fill:#e6f6ec,stroke:#2f855a,color:#12361f
  classDef metric fill:#fff3d6,stroke:#b7791f,color:#3b2a06
  classDef field fill:#eef2f7,stroke:#64748b,color:#1e293b
  classDef synonym fill:#f3e8ff,stroke:#805ad5,color:#3b1f66
  class n16,n20,n24,n25 metric
  class n1,n2,n3,n6,n7,n8,n10,n11,n12 field
  class n4,n5,n13,n14,n15,n17,n18,n19,n21,n22,n23 synonym
  style n0 fill:#f2faf5,stroke:#2f855a,color:#12361f
  style n9 fill:#f2faf5,stroke:#2f855a,color:#12361f
```

### Option 2: an interactive page (HTML)

```bash
ossie-duck graph coffee_shop_model.yaml -o graph.html
```

Then **double-click `graph.html`** to open it in your browser. It is one self-contained file: it works offline, and you can email it or attach it to a ticket.

![The interactive graph, with the orders dataset selected](docs/graph-interactive-coffee-shop.png)

*Clicking a node dims everything that is not connected to it and explains it in the panel on the right: what it means, its table and key, what it joins to, and which metrics use it.*

- **Drag** a node to move it, **scroll** to zoom, drag the background to pan.
- **Click** a node for its description, formula, type and connections.
- **Search** ("Find a name") highlights matches, including synonyms, so you can see what a word like "turnover" maps to.
- **Untick "Metrics"** to see only the tables and how they connect. **Tick "Fields"** to see every column and which metric reads it:

![The same graph with fields shown](docs/graph-interactive-fields.png)

- It follows your light or dark theme and works on a phone screen.

Try it without running anything: download [`docs/coffee_shop_graph.html`](docs/coffee_shop_graph.html) (on GitHub use the "Download raw file" button, then open it from your downloads), or its larger sibling [`docs/tpcds_graph.html`](docs/tpcds_graph.html).

### Bigger models, other formats

The bundled TPC-DS model has 5 datasets and 9 metrics, each with several synonyms. For a model that size the page starts with synonyms switched off to stay readable; tick **Synonyms** to add them. For Mermaid, add `--no-synonyms` to get the same result.

![The TPC-DS model in the interactive page](docs/graph-interactive-tpcds.png)

| Command | You get | Best for |
|---|---|---|
| `ossie-duck graph MODEL` | Mermaid text on screen | quick look, piping to other tools |
| `... -o graph.md` | a Markdown file with a ```` ```mermaid ```` block | README files, wikis, pull requests |
| `... -o graph.mmd` or `--format mermaid` | plain Mermaid text | Mermaid editors and renderers |
| `... -o graph.html` | the interactive page | exploring, presenting, sharing by email |
| `... -o graph.json` | nodes and edges as JSON | feeding other tools, or drawing it your own way |
| `--fields` / `--no-synonyms` / `--no-metrics` | more or less detail (Mermaid) | small models / big models; `--no-metrics --no-synonyms` draws just the tables and their joins |

How it is built, for the curious: the graph is read straight from the model file, with no database needed. A metric's "uses" arrows come from the field names found in its formula (so `SUM(orders.line_total)` points at `orders.line_total`). Mermaid drawings of very large models get hard to read, so for those use the HTML page. The page includes your table names and formulas, so treat it like the model file itself when sharing.

---

## A bigger example: the coffee chain

The coffee shop has two tables and a handful of metrics, which is right for learning. Real businesses are messier. `examples/coffee_chain` models a **six-store chain** with a year of orders: six tables, fifteen metrics, window functions, several SQL dialects, and a server that shows each manager only their own country.

The data is **made up and generated on your machine** (650 orders, 1,162 order lines). A small built-in random number generator is used, so you get exactly the same data and the same numbers as everyone else, on any computer.

| What it adds | Where to see it |
|---|---|
| **Six tables joined in a chain** (lines belong to orders, orders to customers, stores and days) | the diagram below; questions 2 to 5 |
| **Three different "revenue" numbers**, each defined once with a clear name | question 1 |
| **Margins, rates and per-customer metrics** | questions 2, 3 and 5 |
| **Time-series metrics** (running total, change from last month) built on window functions | question 4 |
| **Dialects**: the same field written for DuckDB and for Snowflake | question 6 |
| **AI context**: instructions, example questions and synonyms such as "takings" | question 7 |
| **A server limited to one country**, using a mandatory base filter | question 8 |
| **Vendor notes** (`custom_extensions`) that Ossie carries and this engine ignores | `coffee_chain_model.yaml` |

This is the shape of the model. `order_items` is the "many" side: every row is one product on one order. Everything else is reached by following the arrows, and you never write a join:

```mermaid
flowchart LR
  n0[("order_items  (key: item_id)")]
  n1[("orders  (key: order_id)")]
  n2[("products  (key: product_id)")]
  n3[("customers  (key: customer_id)")]
  n4[("stores  (key: store_id)")]
  n5[("calendar  (key: date_key)")]
  n0 -->|"many to one: order_id = order_id"| n1
  n0 -->|"many to one: product_id = product_id"| n2
  n1 -->|"many to one: customer_id = customer_id"| n3
  n1 -->|"many to one: store_id = store_id"| n4
  n1 -->|"many to one: order_date = date_key"| n5
  classDef dataset fill:#e6f6ec,stroke:#2f855a,color:#12361f
  classDef metric fill:#fff3d6,stroke:#b7791f,color:#3b2a06
  classDef field fill:#eef2f7,stroke:#64748b,color:#1e293b
  classDef synonym fill:#f3e8ff,stroke:#805ad5,color:#3b1f66
  class n0,n1,n2,n3,n4,n5 dataset
```

**Set it up** (with the environment active; this is the same idea as the coffee shop):

```bash
cd examples/coffee_chain
python build_db.py
```

```
built .../examples/coffee_chain/coffee_chain.duckdb
```

Then check the model:

```bash
ossie-duck validate coffee_chain_model.yaml
```

```
WARNING: datasets[5] (calendar).fields[7] (iso_week_snowflake): no expression this tool can run (declared dialects: ['SNOWFLAKE'])
coffee_chain_model.yaml: OK - model 'coffee_chain', 6 datasets, 5 relationships, 15 metrics
```

The model is valid. The warning is on purpose: one calendar field is written for Snowflake only, and this engine tells you it cannot run it (question 6).

### 1. "What was revenue?" Three answers, one definition each

```bash
ossie-duck query coffee_chain_model.yaml --db coffee_chain.duckdb --rebind chain.public=main \
    -m gross_sales,paid_revenue,net_revenue
```

```
gross_sales  paid_revenue  net_revenue
-----------  ------------  -----------
   7,048.62      6,494.68     6,170.62
(1 row)
```

All three are correct, and they answer different questions. **Gross sales** is everything rung up at full price, cancelled and refunded orders included. **Paid revenue** drops cancelled orders and applies discounts. **Net revenue** also drops refunded orders: it is the money the business kept. The model says that **"revenue" means net revenue** (see the synonyms in `coffee_chain_model.yaml` and its `ai_context`), so a person or an AI assistant that asks for "revenue" gets 6,170.62, not one of the others by accident.

### 2. Which kind of product earns the most margin?

```bash
ossie-duck query coffee_chain_model.yaml --db coffee_chain.duckdb --rebind chain.public=main \
    -m net_revenue,gross_margin,gross_margin_pct -d products.category --order gross_margin_pct:desc
```

```
category     net_revenue  gross_margin  gross_margin_pct
-----------  -----------  ------------  ----------------
Tea               533.96        438.76            0.8217
Coffee          3,508.46      2,768.86            0.7892
Food            1,059.40        675.70            0.6378
Merchandise     1,068.80        572.30            0.5355
(4 rows)
```

Merchandise brings in more than food, but keeps the least of each sale. The cost of each product lives in the `products` table: the engine found it by following `order_items` to `products` by itself.

### 3. Where do orders get cancelled?

```bash
ossie-duck query coffee_chain_model.yaml --db coffee_chain.duckdb --rebind chain.public=main \
    -m net_revenue,cancellation_rate -d stores.city --order cancellation_rate:desc
```

```
city        net_revenue  cancellation_rate
----------  -----------  -----------------
Austin         1,120.25             0.1008
Mumbai         1,358.70             0.0809
Bengaluru        829.72             0.0707
London         1,384.40             0.0638
Seattle          761.57             0.0568
Manchester       715.98             0.0299
(6 rows)
```

Austin cancels more than one order in ten; Manchester fewer than one in thirty. Here the engine followed `order_items` to `orders` to `stores`: a chain of two joins.

### 4. The year as a trend: running total and change from last month

```bash
ossie-duck query coffee_chain_model.yaml --db coffee_chain.duckdb --rebind chain.public=main \
    -m net_revenue,cumulative_net_revenue,revenue_vs_previous_month -d calendar.month
```

```
month    net_revenue  cumulative_net_revenue  revenue_vs_previous_month
-------  -----------  ----------------------  -------------------------
2025-01       330.72                  330.72                       NULL
2025-02       388.96                  719.68                      58.24
2025-03       393.98                1,113.66                       5.02
2025-04       528.70                1,642.36                     134.72
2025-05       532.93                2,175.29                       4.23
2025-06       281.86                2,457.15                    -251.07
2025-07       450.03                2,907.18                     168.17
2025-08       580.12                3,487.30                     130.09
2025-09       589.20                4,076.50                       9.08
2025-10       701.17                4,777.67                     111.97
2025-11       684.66                5,462.33                     -16.51
2025-12       708.29                6,170.62                      23.63
(12 rows)
```

June dipped by 251.07 and December was the best month. The running total ends at 6,170.62, the same net revenue as in question 1. January's change is `NULL` because there is no earlier month to compare with.

These two metrics use window functions, so they only make sense **grouped by month**. If you forget, you get a hint, not a crash:

```bash
ossie-duck query coffee_chain_model.yaml --db coffee_chain.duckdb --rebind chain.public=main \
    -m cumulative_net_revenue -d stores.country
```

```
error: DuckDB rejected the generated SQL: Binder Error: column "month" must appear in the GROUP BY clause or must be part of an aggregate function.

Hint: a metric that works over time (a running total, or a change from the previous period) needs the column it orders by as a dimension. Read the metric's description and add that dimension (for example -d calendar.month).
```

(The generated SQL follows the hint on screen.) The metric's description and the model's AI instructions both say "group by calendar.month", so an AI assistant is told too.

### 5. Orders with no customer

```bash
ossie-duck query coffee_chain_model.yaml --db coffee_chain.duckdb --rebind chain.public=main \
    -m net_revenue,average_order_value -d customers.country --order net_revenue:desc
```

```
country  net_revenue  average_order_value
-------  -----------  -------------------
India       1,717.20              10.4073
UK          1,542.68              11.0191
USA         1,511.96              10.4273
NULL        1,398.78              11.4654
(4 rows)
```

The `NULL` row is the **walk-in guests**: orders with no customer on file, so no country. Their money is real, so it stays in revenue, and the four rows add up to 6,170.62. Customer metrics such as `active_customers` and `revenue_per_customer` leave guests out on purpose, and their descriptions say so. The engine joins towards the customer table with a LEFT JOIN, which is why guest orders are not silently dropped.

### 6. One model, several databases (dialects)

Ossie lets a field carry a SQL expression for each database. In `coffee_chain_model.yaml` the month is written twice:

```yaml
      - name: month
        expression:
          dialects:
            - dialect: DUCKDB
              expression: "strftime(date_key, '%Y-%m')"
            - dialect: SNOWFLAKE
              expression: "TO_CHAR(date_key, 'YYYY-MM')"
```

This engine runs the DuckDB version; a Snowflake tool would run the other, from the same file. The last calendar field, `iso_week_snowflake`, has **only** a Snowflake version. Asking for it gives a clear answer rather than a guess:

```bash
ossie-duck query coffee_chain_model.yaml --db coffee_chain.duckdb --rebind chain.public=main \
    -m net_revenue -d calendar.iso_week_snowflake
```

```
error: field calendar.iso_week_snowflake has no expression this engine can run
```

### 7. Helping AI assistants find the right thing

Three parts of the Ossie `ai_context` are in use, and all of them reach an assistant through the catalog (`GET /catalog`, or the `describe_model` tool over MCP):

| In the model | What the assistant sees | Example |
|---|---|---|
| `instructions` | rules for using the model | "Revenue means net_revenue"; "group trends by calendar.month" |
| `examples` | sample questions | "Show cumulative revenue by month." |
| `synonyms` | other names, on tables, fields and metrics | "takings" and "sales" point to `net_revenue`; "outlets" to `stores`; "AOV" to `average_order_value` |

Run `ossie-duck list coffee_chain_model.yaml` to see every metric with its synonyms.

### 8. A server that only shows one country

A regional manager should see their own numbers and nothing else. A **base filter** is added to every question, and callers cannot remove it. Start a server for the UK manager (from `examples/coffee_chain`; the second terminal is only for the `curl` commands):

```bash
export OSSIE_DUCK_API_KEYS="uk-manager-key-12345"          # Windows PowerShell: $env:OSSIE_DUCK_API_KEYS="uk-manager-key-12345"
ossie-duck serve coffee_chain_model.yaml --db coffee_chain.duckdb --rebind chain.public=main \
    --base-filter "stores.country = 'UK'" --port 8001
```

```bash
curl -H "Authorization: Bearer uk-manager-key-12345" \
     "http://127.0.0.1:8001/query?metric=net_revenue&metric=orders.order_count&dimension=stores.country"
```

```
{"columns":["country","net_revenue","order_count"],"rows":[["UK",2100.38,208]],"row_count":1,"truncated":false,"max_rows":1000,"warnings":[]}
```

Only the UK comes back. Without the filter the same question returns India 2,188.42, UK 2,100.38 and USA 1,881.82. Trying to ask for another country does not get around the filter:

```bash
curl -H "Authorization: Bearer uk-manager-key-12345" -H "Content-Type: application/json" \
     http://127.0.0.1:8001/query -d '{"metrics": ["net_revenue"], "filters": ["stores.country = '"'"'India'"'"'"]}'
```

```
{"columns":["net_revenue"],"rows":[[null]],"row_count":1,"truncated":false,"max_rows":1000,"warnings":[]}
```

The question was "India's revenue, within the UK", which has no rows. `ossie-duck mcp` takes the same `--base-filter` option, so an AI assistant connected to it is limited in the same way. A base filter is checked against the model when the server starts, so a typo fails immediately.

### What this example cannot do (yet)

A question that combines **two fact tables** (say sales and stock) is refused with a clear message, and a metric cannot be built from another metric. That is why ratios such as `gross_margin_pct` repeat their formula instead of dividing two named metrics. The first is a limit of this engine; the second is not part of the Ossie version it implements. Both are listed under [Limitations](#limitations-and-honest-caveats).

### See the whole model at once

```bash
ossie-duck graph coffee_chain_model.yaml -o graph.html
```

![The coffee-chain model in the interactive page, with the net_revenue metric selected](docs/graph-interactive-coffee-chain.png)

Click `net_revenue` to read its meaning, formula and synonyms. Untick **Metrics** to leave just the tables and how they join:

![The same page with metrics hidden](docs/graph-interactive-coffee-chain-shape.png)

You can open [`docs/coffee_chain_graph.html`](docs/coffee_chain_graph.html) without running anything (download it, then open it in a browser).

---

## A dashboard on the semantic model

The same coffee-chain model can drive a point-and-click dashboard, built with [Streamlit](https://streamlit.io) (open source, Python). The point is what is *missing* from the code: it has no SQL, no join logic and no definition of "revenue". It asks the model for `net_revenue` or `gross_margin_pct` by name, and the model decides what that means.

```bash
pip install -e ".[dashboard]"
streamlit run examples/coffee_chain/dashboard/app.py
```

The first run builds the example database for you. Then open the address Streamlit prints (usually http://localhost:8501).

![The dashboard, viewing as head office](docs/dashboard-head-office.png)

- **Overview** has five headline numbers, monthly and running revenue, margin by category, a store table, and the three kinds of revenue side by side. Hover the `?` icons to read the model's own definition of each number.
- **How was this calculated?** under every chart shows the metric descriptions and the SQL the model generated, so anyone can check it.
- **View as** switches between head office and a manager for each country. A manager's mandatory filter lives in the semantic model layer, so they cannot see or ask for anything outside their country.

![The same dashboard, viewing as the UK manager](docs/dashboard-uk-manager.png)

- **Explore** lets you pick any metrics and any way to slice them, straight from the model's catalog. **Definitions** lists every metric with its meaning, plus the model's rules and example questions.

The code is two files: [`queries.py`](examples/coffee_chain/dashboard/queries.py) (talks to the model, no Streamlit) and [`app.py`](examples/coffee_chain/dashboard/app.py) (draws the page). A test fails if either one ever contains SQL.

---

## Three ways to use it

All of them read the same model file and give the same answers. Pick the one that fits who is asking.

| | Best for | Command |
|---|---|---|
| [1. Command line](#1-the-command-line) | analysts, quick checks, scripts | `ossie-duck query ...` |
| [2. REST API](#2-rest-api-for-dashboards-and-apps) | dashboards, apps, anything that speaks HTTP | `ossie-duck serve ...` |
| [3. AI assistants (MCP)](#3-ai-assistants-mcp) | asking questions in plain English | `ossie-duck mcp ...` |
| [4. Python](#4-from-python) | notebooks, scheduled jobs | `import ossie_duck` |

### 1. The command line

You have already used it. The commands:

| Command | What it does |
|---|---|
| `ossie-duck list MODEL` | show every metric and field you can ask for |
| `ossie-duck validate MODEL` | check a model file for mistakes |
| `ossie-duck query MODEL -m ... -d ... -f ...` | run a question and print the answer (add `--format csv` or `json`, and `--show-sql` to see the SQL) |
| `ossie-duck sql MODEL -m ... -d ...` | show the SQL without running it |
| `ossie-duck graph MODEL [-o FILE]` | draw the model as a graph: Mermaid, an interactive HTML page, or JSON ([details](#see-your-model-as-a-graph)) |

### 2. REST API for dashboards and apps

A REST API lets other programs ask questions over HTTP, which is how most dashboards and web apps talk to a data service.

Open **two terminals** in `examples/coffee_shop` (with the environment active).

**Terminal 1: start the server**

```bash
export OSSIE_DUCK_API_KEYS="my-secret-key-12345"          # Windows PowerShell: $env:OSSIE_DUCK_API_KEYS="my-secret-key-12345"
ossie-duck serve coffee_shop_model.yaml --db coffee_shop.duckdb --rebind shop.public=main
```

```
REST API (docs at /docs) for model 'coffee_shop' on http://127.0.0.1:8000 - API key required (1 configured); max 1000 rows, 30s timeout
```

The key is a password for the API. Use a long random one for anything real: `python -c "import secrets; print(secrets.token_urlsafe(32))"`. It must be at least 16 characters.

**Terminal 2: ask it things** (on Windows PowerShell use `curl.exe`, because plain `curl` is a different command there)

```bash
# What can I ask for?
curl -H "Authorization: Bearer my-secret-key-12345" http://127.0.0.1:8000/catalog

# Revenue by country
curl -H "Authorization: Bearer my-secret-key-12345" -H "Content-Type: application/json" \
     http://127.0.0.1:8000/query \
     -d '{"metrics": ["revenue"], "dimensions": ["customers.country"], "order_by": ["revenue:desc"]}'
```

```json
{"columns":["country","revenue"],"rows":[["India",231.25],["UK",184.75],["USA",172.25],["Germany",100.0]],"row_count":4,"truncated":false,"max_rows":1000,"warnings":[]}
```

Spreadsheets and BI tools that import by URL can use the CSV form (the tool must be able to send the key as a header; ones that cannot only work against a server run without a key on your own machine):

```bash
curl -H "Authorization: Bearer my-secret-key-12345" \
     "http://127.0.0.1:8000/query?metric=revenue&metric=average_order_value&dimension=orders.order_month&format=csv"
```

```
order_month,revenue,average_order_value
2026-01,217.75,27.21875
2026-02,212.75,26.59375
2026-03,257.75,32.21875
```

Without the key you get `401`; with a typo you get a helpful `400`:

```
{"error": "missing or invalid API key"}
{"error":"unknown metric 'revenu'. Did you mean: revenue?"}
```

**Want to click around instead?** Stop the server, start it again *without* setting `OSSIE_DUCK_API_KEYS`, and open <http://127.0.0.1:8000/docs> in a browser for an interactive page. Without a key the server only accepts connections from your own computer, which is why this is allowed. (A browser cannot send the key header, so the page does not work with a key set.)

<details>
<summary>All endpoints and options</summary>

| Endpoint | Purpose |
|---|---|
| `GET /health` | is it running? (the only endpoint without a key) |
| `GET /catalog` | metrics, fields (type, time flag, description, synonyms), relationships, limits |
| `POST /query` | JSON body `{metrics, dimensions, filters, order_by, limit, include_sql}`; add `?format=csv` for CSV |
| `GET /query` | the same through URL parameters `metric`, `dimension`, `filter`, `order` (repeat them), `limit`, `format`, `include_sql` |
| `POST /sql` | compile only; returns the SQL |
| `GET /docs` | interactive OpenAPI page |

Server options: `--host` (default `127.0.0.1`), `--port` (default 8000), `--max-rows`, `--timeout`, `--base-filter`, `--cors-origin`. Keys are accepted as `Authorization: Bearer KEY` or `X-API-Key: KEY`, never in the URL. DECIMAL values come back as floats, so very large or very precise decimals can lose precision.

</details>

### 3. AI assistants (MCP)

**MCP** (Model Context Protocol) is a standard "plug" that lets AI assistants such as Claude use outside tools. ossie-duck offers three read-only tools to the assistant:

| Tool | What the assistant uses it for |
|---|---|
| `describe_model` | learn which metrics and fields exist, and what they mean |
| `semantic_query` | compute metrics, grouped and filtered |
| `explain_query` | show the SQL without running it |

The assistant never writes SQL. It picks names from your model, so "revenue" always means *your* revenue. If it picks a wrong name, it gets back "Did you mean: revenue?" and tries again.

**Connect Claude Desktop.** Add this to `claude_desktop_config.json`, replacing the paths with the **absolute** paths on your machine (run `pwd` in the project folder to see it; on Windows the command is `...\.venv\Scripts\ossie-duck.exe`):

```json
{
  "mcpServers": {
    "coffee-shop": {
      "command": "/ABSOLUTE/PATH/TO/ossie-duck/.venv/bin/ossie-duck",
      "args": [
        "mcp",
        "/ABSOLUTE/PATH/TO/ossie-duck/examples/coffee_shop/coffee_shop_model.yaml",
        "--db", "/ABSOLUTE/PATH/TO/ossie-duck/examples/coffee_shop/coffee_shop.duckdb",
        "--rebind", "shop.public=main"
      ]
    }
  }
}
```

**Connect Claude Code** with one command:

```bash
claude mcp add coffee-shop -- /ABSOLUTE/PATH/TO/ossie-duck/.venv/bin/ossie-duck mcp \
    /ABSOLUTE/PATH/TO/ossie-duck/examples/coffee_shop/coffee_shop_model.yaml \
    --db /ABSOLUTE/PATH/TO/ossie-duck/examples/coffee_shop/coffee_shop.duckdb --rebind shop.public=main
```

Then ask in plain English: *"What was revenue by country?"*, *"Which product sells best in India?"*, *"Show me monthly revenue and average order value."*

> **Honest note:** I tested the MCP server with the MCP SDK's own client (over stdio and over HTTP, as real separate processes). I have **not** tested these exact configurations inside Claude Desktop or Claude Code, so if a setting differs in your version, the client's MCP documentation is the authority on the config format.

**Is it safe to point an AI at my data?** The assistant can only run read-only questions built from your model's metrics and fields; it cannot send SQL, change data, or return more than the row cap. But it can read anything your model exposes, so model only what you are comfortable sharing. See [guardrails](#guardrails).

There is also an HTTP version for remote use: `ossie-duck mcp MODEL --transport http --port 8001`. It requires `OSSIE_DUCK_API_KEYS` unless it listens on your own machine only.

### 4. From Python

```python
import duckdb
from ossie_duck import SemanticService, load_model

model = load_model("coffee_shop_model.yaml")
service = SemanticService(
    model,
    duckdb.connect("coffee_shop.duckdb", read_only=True),
    rebind={"shop.public": "main"},
)

result = service.query({
    "metrics": ["revenue"],
    "dimensions": ["customers.country"],
    "order_by": ["revenue:desc"],
})
print(result["rows"])   # [['India', 231.25], ['UK', 184.75], ['USA', 172.25], ['Germany', 100.0]]
```

`SemanticService` applies the same limits and filters as the REST API and MCP server. For raw access, `Engine` and `compile_query` are also exported.

---

## How it works (for the technically curious)

### The big picture

```mermaid
flowchart TB
  subgraph who["WHO ASKS"]
    p1["Analyst<br/>at a terminal"]
    p2["Dashboard, app<br/>or script"]
    p3["AI assistant<br/>such as Claude"]
    p4["Python notebook<br/>or scheduled job"]
  end
  subgraph doors["FRONT DOORS"]
    cli["Command line<br/><b>ossie-duck query</b>"]
    rest["REST API<br/><b>ossie-duck serve</b>"]
    mcp["MCP server<br/><b>ossie-duck mcp</b>"]
    lib["Python library<br/><b>import ossie_duck</b>"]
  end
  svc["<b>SERVICE LAYER</b><br/>the guardrails: API keys, row cap,<br/>timeout, mandatory filters"]
  comp["<b>QUERY COMPILER</b><br/>turns metric and field names into SQL"]
  model[("<b>MODEL FILE</b><br/>model.yaml, Apache Ossie format<br/>the single source of truth")]
  db[("DuckDB<br/>your data")]

  p1 --> cli
  p2 --> rest
  p3 --> mcp
  p4 --> lib
  rest --> svc
  mcp --> svc
  lib --> svc
  cli -. "local use, no guardrails" .-> comp
  svc --> comp
  model -- "loaded and validated" --> comp
  comp -- "SQL" --> db

  classDef person fill:#eef2f7,stroke:#64748b,color:#1e293b
  classDef door fill:#e8f1ff,stroke:#2f6fdd,color:#0b2a5b
  classDef core fill:#fff4d6,stroke:#b7791f,color:#3d2a05
  classDef store fill:#e6f6ec,stroke:#2f855a,color:#12361f
  class p1,p2,p3,p4 person
  class cli,rest,mcp,lib door
  class svc,comp core
  class model,db store
  style who fill:#f8fafc,stroke:#cbd5e1,color:#334155
  style doors fill:#f4f8ff,stroke:#b7cdf5,color:#1e3a8a
```

*In words: people and programs come in through one of four front doors. The REST API, MCP server and Python library all pass through one **service layer** that enforces the guardrails (the command line is for local use and skips it). The service layer hands the request to the **query compiler**, which reads the **model file** and writes SQL. DuckDB runs the SQL on your data.*

| Layer | File | Job |
|---|---|---|
| Model loader | `model.py` | read the YAML/JSON, validate it against the Ossie JSON Schema, then check the rules a schema cannot express (unique names, relationship targets, metric scoping) |
| Query compiler | `compiler.py` | turn metric, dimension and filter names into SQL |
| Engine | `engine.py` | run compiled SQL on DuckDB (used by the command line) |
| Service layer | `service.py` | the guardrails, plus JSON-safe results and the catalog (used by REST, MCP and Python) |
| REST API | `rest.py` | FastAPI app |
| MCP server | `mcp_server.py` | tools and a catalog resource for AI agents |
| Auth | `auth.py` | API-key middleware shared by REST and MCP-over-HTTP |
| Natural language | `ask.py` | optional: a model picks metrics and fields from a question (it never writes SQL) |

### Life of one request

```mermaid
sequenceDiagram
  autonumber
  actor U as Person or app
  participant A as REST API
  participant S as Service layer
  participant C as Compiler
  participant D as DuckDB

  U->>A: POST /query, revenue by country
  Note over A: Checks the API key
  A->>S: Passes the request on
  Note over S: Adds the mandatory filters
  S->>C: Metrics, dimensions, filters
  Note over C: Checks every name against the model,<br/>plans the join, builds the SQL
  C-->>S: The SQL
  S->>D: Runs it, cancelled after the timeout
  D-->>S: Rows
  Note over S: Caps the rows, makes values JSON-safe
  S-->>A: The result
  A-->>U: 200 with JSON, or CSV
  Note over U,A: A mistake comes back as a 400 with a hint
```

*In words: a request arrives, the key is checked, mandatory filters are added, the compiler validates every name and writes the SQL, DuckDB runs it with a time limit, and the service caps the rows and returns JSON. A mistake at any point comes back as a clear error.*

### From a question to SQL

```mermaid
flowchart TB
  r["1. The request<br/>revenue, by customers.country,<br/>only where country = 'India'"]
  n["2. Look up every name in the model<br/>unknown name: stop, suggest the closest"]
  e["3. Expand the metric<br/>revenue becomes SUM(orders.line_total)"]
  j["4. Find the join<br/>orders to customers, using the relationship"]
  c["5. One small query per table<br/>(only the columns this question needs)"]
  a["6. Assemble the final query<br/>SELECT, JOIN, WHERE, GROUP BY, ORDER BY"]
  s["7. SQL, ready for DuckDB"]
  r --> n --> e --> j --> c --> a --> s
  classDef step fill:#e8f1ff,stroke:#2f6fdd,color:#0b2a5b
  classDef end1 fill:#e6f6ec,stroke:#2f855a,color:#12361f
  class r,n,e,j,c,a step
  class s end1
```

*In words: look up each name in the model, expand the metric into its formula, find how the tables connect, build one small query per table, then assemble the final query.*

For `revenue` by `customers.country`, filtered to India, the compiler produces:

```sql
WITH
  "__orders" AS (
    SELECT
      customer_id AS "customer_id",
      quantity * unit_price AS "line_total"
    FROM "main"."orders"
  ),
  "__customers" AS (
    SELECT
      customer_id AS "customer_id",
      country AS "country"
    FROM "main"."customers"
  )
SELECT
  "customers"."country" AS "country",
  SUM("orders"."line_total") AS "revenue"
FROM "__orders" AS "orders"
LEFT JOIN "__customers" AS "customers" ON "orders"."customer_id" = "customers"."customer_id"
WHERE ("customers"."country" = 'India')
GROUP BY 1
ORDER BY 1
```

Why it is built this way:

- **Fields are a dataset's public interface.** The Ossie spec says metrics reference *fields*, not raw columns. So each dataset becomes a small query (a CTE) that exposes only the fields this question needs, and the metric formula `SUM(orders.line_total)` runs unchanged on top.
- **Joins start at the "many" side.** A relationship says "many orders, one customer", so the compiler picks a root table that can reach every other table needed and joins toward the "one" side. That way joins never multiply rows.
- **`LEFT JOIN`**, so facts with no matching dimension row still count (they appear under `NULL`).
- **Warnings instead of silent wrong answers.** If a metric adds up a field from the "one" side (for example summing store employees across sales rows), it would be counted once per sale, so the tool warns that it may be overcounted.

### Guardrails

```mermaid
flowchart TB
  req["Incoming request"] --> g1["1. Is the API key valid?"]
  g1 --> g2["2. Only known fields and sensible sizes?"]
  g2 --> g3["3. Add the server's mandatory filters<br/>a caller cannot widen them"]
  g3 --> g4["4. Do all metric and field names<br/>exist in the model?"]
  g4 --> g5["5. Do filters use only allowed operators?"]
  g5 --> g6["6. The compiler builds the SQL<br/>callers never send SQL"]
  g6 --> g7["7. Run it on the database<br/>read-only, with a timeout"]
  g7 --> g8["8. Cap the rows and return the result"]
  g1 -. fails .-> err
  g2 -. fails .-> err
  g4 -. fails .-> err
  g5 -. fails .-> err
  err["Refused with a clear message<br/>401 or 400, often with a hint"]
  classDef check fill:#fff4d6,stroke:#b7791f,color:#3d2a05
  classDef step fill:#e8f1ff,stroke:#2f6fdd,color:#0b2a5b
  classDef bad fill:#fde8e8,stroke:#c53030,color:#4a1010
  class g1,g2,g4,g5 check
  class req,g3,g6,g7,g8 step
  class err bad
```

*In words: every request passes a series of checks before any SQL runs, and a failure at any check ends in a clear message.*

| | |
|---|---|
| **No SQL from callers** | requests name metrics and fields; the compiler builds the query. Filters may use only comparisons, `IN`, `BETWEEN`, `LIKE`, `IS NULL`, `AND`/`OR`/`NOT` and literal values. Unknown request fields are refused. |
| `--max-rows N` (default 1000) | rows beyond the cap are not returned; the response says `truncated: true` and adds a warning |
| `--timeout S` (default 30) | a running query is cancelled after S seconds |
| `--base-filter F` (repeatable) | a condition added to **every** query, so a server can be scoped, for example to one region. A caller's own `OR` cannot widen it. Validated at startup. |
| API keys | in `OSSIE_DUCK_API_KEYS` (comma-separated, 16+ characters each); checked in constant time; never read from the command line or the URL |
| Network binding | listening on anything but `127.0.0.1` is refused unless keys are set |
| Read-only data | a database passed with `--db` is opened read-only |
| CSV safety | text cells starting with `=`, `+`, `-` or `@` get a leading `'` so spreadsheets will not run them as formulas |
| Errors | callers see only errors they can act on; internal failures return a generic message and are logged on the server |

**What this does not give you:** all keys have the same access (run one server per audience if scopes differ); there is no TLS (put it behind a reverse proxy if it leaves your machine); there is no rate limiting.

---

## Writing your own model

Copy [`examples/coffee_shop/coffee_shop_model.yaml`](examples/coffee_shop/coffee_shop_model.yaml) and edit it. The pieces, in the order you will write them:

1. **`version`** must be `"0.2.0.dev0"`, and **`name`** is your model's name. `ai_context.instructions` is free text that AI assistants are shown.
2. **`datasets`**: one per table. Give each a `source` (the table name, like `shop.public.orders`) and a list of **`fields`**. A field is a column or a computed value (`quantity * unit_price`). Add `description` and `ai_context.synonyms` (other words people use); assistants rely on them to pick the right name.
3. **`relationships`**: for each foreign key, `from` the "many" dataset `to` the "one" dataset, with `from_columns` and `to_columns` (these are *field* names, not raw column names).
4. **`metrics`**: your business formulas, written with aggregates. Two kinds:
   - **model-level** (the top-level `metrics:` list) refer to fields as `dataset.field`, and may combine several datasets: `SUM(orders.line_total) / COUNT(DISTINCT orders.order_id)`
   - **dataset-level** (inside a dataset) refer to that dataset's own fields as plain names and are asked for as `dataset.metric`: `COUNT(order_id)`
5. Run **`ossie-duck validate your_model.yaml`** after every change. It tells you what is wrong.

Common validation messages:

| Message | What it means |
|---|---|
| `metric revenue: 'line_totl' is not a declared field of dataset 'orders'` | a typo, or the field is missing from that dataset's `fields` |
| `dataset-scoped metric references customers.customer_id; a metric that spans datasets belongs in the model-root metrics` | a metric inside one dataset used another dataset's field; move it to the top-level `metrics:` |
| `version: document declares version '0.1.1'; this tool implements '0.2.0.dev0'` | the file is written for a different version of the spec |

The model format is defined by the open spec: [`core-spec/spec.md`](https://github.com/apache/ossie/blob/main/core-spec/spec.md) in the Apache Ossie repository.

---

## Reference

<details>
<summary>Every command</summary>

| Command | What it does |
|---|---|
| `validate MODEL [--db F \| --demo-data] [--rebind P=T]` | schema and semantic checks; with `--db`, also checks every dataset's table is readable |
| `list MODEL` | metrics, fields (type, time flag, description) and relationships |
| `sql MODEL -m ... -d ... -f ...` | compile only |
| `query MODEL ... [--db F \| --demo-data] [--format table\|csv\|json] [--show-sql]` | compile and run |
| `serve MODEL [--host H] [--port P] [--max-rows N] [--timeout S] [--base-filter F] [--cors-origin O]` | REST API |
| `mcp MODEL [--transport stdio\|http] [--host H] [--port P]` plus the limits above | MCP server |
| `ask MODEL "question"` | plain-English question (needs the `ai` extra and `ANTHROPIC_API_KEY`) |
| `demo [MODEL] [--tpcds-extension]` | sample queries; `--tpcds-extension` uses DuckDB's own TPC-DS generator (needs the internet once) |

`-m`, `-d` and `-f` can be repeated or comma-separated. Metrics are written `metric` (model-level) or `dataset.metric`; dimensions are `dataset.field` (a bare field name works when only one dataset has it). `--order COLUMN[:desc]` sorts and `--limit N` trims.

Install extras: `".[serve]"` (REST), `".[mcp]"` (MCP, needs the `mcp` 2.x SDK), `".[ai]"` (the `ask` command), `".[all]"` (all three), `".[dev]"` (everything the tests need).

`ask` sends the model's catalog (names, descriptions, synonyms) to Claude and lets it choose metrics and fields. The choice goes through the same validation as any query. Set `OSSIE_DUCK_MODEL` to change the Claude model. Credentials live in your environment (see `.env.example`), never in this repository.

</details>

## Troubleshooting

| You see | Why, and what to do |
|---|---|
| `command not found: ossie-duck` | the environment is not active. Run `source .venv/bin/activate` (Windows: `.venv\Scripts\Activate.ps1`) from the `ossie-duck` folder |
| `error: database file not found: coffee_shop.duckdb` | you have not built it yet, or you are in the wrong folder. Run `python build_db.py` inside `examples/coffee_shop` |
| `Catalog Error: Table with name "shop.public.orders" does not exist` | add `--rebind shop.public=main` (the error prints this hint for your model) |
| `unknown metric 'revenu'. Did you mean: revenue?` | a typo. Run `ossie-duck list MODEL` to see every valid name |
| `warning: metric '...' aggregates fields of ... and may be overcounted` | the metric adds up a value from the "one" side of a join once per row on the "many" side. Group by that table's own fields, or define the metric on that table |
| `error: this command needs fastapi: pip install 'ossie-duck[serve]'` | install the extra: `pip install -e ".[all]"` |
| `refusing to listen on 0.0.0.0 without authentication` | set `OSSIE_DUCK_API_KEYS`, or use `--host 127.0.0.1` |
| `401 missing or invalid API key` | send `Authorization: Bearer YOUR_KEY` or `X-API-Key: YOUR_KEY`, with the same key the server was started with |
| `Address already in use` | another program is using the port. Choose another with `--port 8010` |
| `the result was cut off at 1000 rows` | add filters or `limit`, or raise `--max-rows` |

## Glossary

| Term | Plain meaning |
|---|---|
| **Semantic model** | a file that defines your business terms and how your data fits together |
| **Metric** | a business number, defined by a formula: a total, a count, a ratio (`revenue`) |
| **Dimension / field** | something you can group or filter by (`country`, `product`, `order_month`) |
| **Dataset** | one table of data in the model (`orders`) |
| **Relationship** | how two datasets connect (each order belongs to one customer) |
| **Filter** | a condition that limits the data (`country = 'India'`) |
| **Apache Ossie** | the open standard format for semantic models (formerly Open Semantic Interchange) |
| **DuckDB** | a fast database that runs inside your program, with no server to set up |
| **SQL** | the standard language for asking databases questions; this tool writes it for you |
| **REST API** | a way for programs to ask another program questions over HTTP |
| **API key** | a password that a program sends to prove it is allowed in |
| **MCP** | Model Context Protocol: a standard plug that lets AI assistants use tools |

## Limitations and honest caveats

- **One fact table per question.** Questions that combine several fact tables, and ambiguous join paths (two relationships between the same datasets), give a clear error rather than a guess.
- **Time-series metrics need their time column.** A metric that uses a window function (a running total, a change from last month) works only when the question is grouped by the column it orders by, such as `calendar.month`. Otherwise you get a hint saying so.
- **Learning-sized.** It has 267 automated tests that compare results with hand-written SQL, and the servers were checked as real processes, but it is not load-tested. For production, look at the official Apache Ossie tooling and DuckDB's community `ossie` extension (`INSTALL ossie FROM community`).
- **Draft spec.** It implements `0.2.0.dev0` only and rejects other versions with a clear message.
- **Dialects.** Expressions in `OSSIE_SQL_2026`, `ANSI_SQL` and `DUCKDB` run as-is on DuckDB. A field or metric that only has another dialect (such as `SNOWFLAKE`) is reported and skipped, and only fails if a question uses it.
- **Not supported by the spec version yet:** fields that refer to other fields, metrics that refer to other metrics, datasets built from other datasets. `custom_extensions` are carried but not interpreted.
- **Trusted model files.** A dataset `source` that is a SQL query is inserted as written, so only load models you trust.

## Development

```bash
pip install -e ".[dev]"
pytest
```

The tests compare engine output with hand-written SQL on synthetic data, recompute every number in the coffee-shop walkthrough from the raw CSV files, drive the REST API and the MCP server through their real protocols, and run the `ask` loop with a fake client, so no network or API key is needed.

## Project layout

```
ossie-duck/
  src/ossie_duck/
    model.py       load, validate and index a model
    compiler.py    metric/dimension/filter names to DuckDB SQL
    engine.py      run compiled queries
    service.py     guardrails, catalog, JSON-safe results
    rest.py        REST API (FastAPI)
    mcp_server.py  MCP server
    auth.py        API-key middleware
    ask.py         optional natural-language layer
    graph.py       draw a model as Mermaid, interactive HTML or JSON
    cli.py         the ossie-duck command
    sample_data.py synthetic TPC-DS tables, TPC-DS extension loader
    schema/        ossie-schema.json (from apache/ossie, spec 0.2.0.dev0)
  examples/
    coffee_shop/   the walkthrough: CSVs, build_db.py, coffee_shop_model.yaml
    coffee_chain/  the bigger example: generated data, build_db.py, coffee_chain_model.yaml,
                   dashboard/ (Streamlit app: app.py draws, queries.py asks the model)
    tpcds_semantic_model.yaml   official Apache Ossie example
  docs/            sample graph pages (HTML) and the images used in this README and the blog
  tests/
```

## License and credits

Apache License 2.0 (see `LICENSE`). `NOTICE` lists the two files taken unmodified from [Apache Ossie](https://github.com/apache/ossie): the JSON schema and the TPC-DS example model. Apache Ossie is a project of the Apache Software Foundation (incubating); this project is independent of it.
