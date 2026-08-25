"""Regenerate `schema.py` from whatever is currently in pricing.duckdb.

    uv run python gen_schema.py

The database is the only source of truth for the data's shape, and it only tells you
that shape at runtime — which is no help while you are writing the query. This writes
the shape out as a Python file so the editor can read it with no kernel running.

Run it after `load.sql`. If a column you can see in DBeaver doesn't autocomplete, this
is the thing that's stale.
"""

import keyword
from pathlib import Path

from panel import DB_PATH, db

OUT = Path(__file__).parent / "schema.py"

HEADER = '''"""Column names for every table in pricing.duckdb. GENERATED — do not edit.

Regenerate with `uv run python gen_schema.py` after rebuilding the database.

Static autocompletion for a shape that otherwise only exists at runtime. Import a table
and its columns complete as you type, with the SQL type on hover:

    from schema import flow_daily_scored as F

    F.matched_qty                      # -> "matched_qty", completes in the editor
    db().sql(f"SELECT {F.matched_qty} FROM {F.__tablename__}")
    df[F.matched_qty]

What it cannot do is make `df.matched_qty` complete — pandas DataFrames carry no static
column types, so that only ever works against a live kernel. Prose descriptions of what
the columns *mean* live in DATA.md; this file is names and types only.
"""

from typing import Final
'''


def main() -> None:
    conn = db()
    tables = conn.sql("SHOW TABLES").df()["name"].tolist()
    blocks = []

    for t in tables:
        cols = conn.sql(f'DESCRIBE "{t}"').df()
        n = conn.sql(f'SELECT count(*) AS n FROM "{t}"').df()["n"][0]
        lines = [
            f"class {t}:",
            f'    """{n:,} rows · {len(cols)} columns."""',
            "",
            f'    __tablename__: Final = "{t}"',
        ]
        for name, dtype in zip(cols.column_name, cols.column_type, strict=True):
            # A column that isn't a Python identifier can't be an attribute. None exist
            # today; if one appears, it stays reachable as a plain string in SQL.
            if not name.isidentifier() or keyword.iskeyword(name):
                lines.append(f'    # {name!r} ({dtype}) — not a valid Python name')
                continue
            lines.append(f'    {name}: Final = "{name}"  # {dtype}')
        blocks.append("\n".join(lines))

    OUT.write_text(HEADER + "\n\n" + "\n\n\n".join(blocks) + "\n")
    print(f"wrote {OUT.name}: {len(tables)} tables from {DB_PATH.name}")


if __name__ == "__main__":
    main()
