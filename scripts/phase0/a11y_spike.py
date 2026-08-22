"""Phase 0 accessibility spike via uiautomator2 dump_hierarchy."""

from __future__ import annotations

from pathlib import Path

import uiautomator2 as u2

OUT = Path(__file__).resolve().parents[2] / "tests" / "fixtures" / "phase0"


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    d = u2.connect("127.0.0.1:16384")
    xml = d.dump_hierarchy()
    path = OUT / "hierarchy.xml"
    path.write_text(xml, encoding="utf-8")
    # Heuristics for Roblox/MM2 text exposure
    lower = xml.lower()
    signals = {
        "has_roblox": "roblox" in lower,
        "has_text_nodes": 'text="' in xml and xml.count('text="') > xml.count('text=""'),
        "nonempty_text_attrs": sum(
            1
            for part in xml.split("text=")
            if part.startswith('"') and len(part) > 2 and part[1] != '"'
        ),
        "xml_bytes": len(xml.encode("utf-8")),
        "package_hint": d.app_current(),
    }
    report = OUT / "a11y_spike.txt"
    lines = [f"{k}={v}" for k, v in signals.items()]
    report.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(report.read_text(encoding="utf-8"))
    print(f"hierarchy_saved={path}")


if __name__ == "__main__":
    main()
