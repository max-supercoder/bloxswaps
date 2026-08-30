from pathlib import Path
import re

xml = (
    Path(__file__).resolve().parents[2] / "tests" / "fixtures" / "phase0" / "hierarchy.xml"
).read_text(encoding="utf-8")
texts = re.findall(r'text="([^"]*)"', xml)
nonempty = [t for t in texts if t.strip()]
print("nonempty_count", len(nonempty))
print("sample", nonempty[:40])
cds = [c for c in re.findall(r'content-desc="([^"]*)"', xml) if c.strip()]
print("content_desc", cds[:40])
