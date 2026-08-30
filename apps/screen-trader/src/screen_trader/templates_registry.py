"""Scene template registry — MuMu shared-folder captures (§24)."""

from __future__ import annotations

import json
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Any

# Prefer live MuMu shared folder; fall back to synced copy under screen_trader/templates/.
DEFAULT_MUMU_TEMPLATE_ROOT = (
    Path.home() / "Documents" / "MuMuSharedFolder" / "Screenshots" / "emu frames"
)
REPO_TEMPLATE_ROOT = Path(__file__).resolve().parent / "templates"
MANIFEST_NAME = "manifest.json"

ACCEPT_COOLDOWN_S = 5.0


@dataclass(frozen=True)
class TemplateSpec:
    id: str
    path: Path
    kind: str
    scene: str | None = None
    anchor: bool = False
    transient: bool = False
    accept_ready: bool | None = None
    meta: dict[str, Any] | None = None
    # Resolution this template was captured at. Matching resizes from here, so a
    # template captured at the resolution the bot actually renders needs no
    # resize at all — no fidelity lost, no scale searched.
    reference: tuple[int, int] = (1600, 900)
    # Where this crop was taken from, in reference coordinates. UI elements do
    # not wander, so a match only has to be looked for near here; scanning the
    # whole frame for something whose position is known is most of a tick.
    origin: tuple[int, int] | None = None


def parse_point(value: Any) -> tuple[int, int] | None:
    """Read an ``[x, y]`` origin; None when the manifest does not give one."""
    if not isinstance(value, (list, tuple)) or len(value) != 2:
        return None
    try:
        return (int(value[0]), int(value[1]))
    except (TypeError, ValueError):
        return None


def parse_resolution(value: Any, fallback: tuple[int, int]) -> tuple[int, int]:
    """Read a ``"1600x900"`` string; fall back when absent or malformed."""
    if not isinstance(value, str) or "x" not in value:
        return fallback
    width, _, height = value.partition("x")
    try:
        return (int(width), int(height))
    except ValueError:
        return fallback


def resolve_template_root(explicit: str | Path | None = None) -> Path:
    if explicit is not None:
        root = Path(explicit)
        if not root.is_dir():
            raise FileNotFoundError(f"template root not a directory: {root}")
        return root
    env = os.environ.get("AGENT_TEMPLATE_ROOT")
    if env:
        root = Path(env)
        if not root.is_dir():
            raise FileNotFoundError(f"AGENT_TEMPLATE_ROOT not a directory: {root}")
        return root
    if DEFAULT_MUMU_TEMPLATE_ROOT.is_dir():
        return DEFAULT_MUMU_TEMPLATE_ROOT
    if REPO_TEMPLATE_ROOT.is_dir():
        return REPO_TEMPLATE_ROOT
    raise FileNotFoundError(
        "No template root found; set AGENT_TEMPLATE_ROOT or sync MuMu captures"
    )


def load_manifest(root: Path | None = None) -> dict[str, Any]:
    """Load manifest.json from repo templates/ (IDs + relative paths)."""
    manifest_path = REPO_TEMPLATE_ROOT / MANIFEST_NAME
    if not manifest_path.is_file():
        raise FileNotFoundError(f"missing template manifest: {manifest_path}")
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    if root is not None:
        data = dict(data)
        data["_resolved_root"] = str(root)
    return data


# Parsed manifests, keyed by root and mtime. Every detector calls this through
# its own _specs() helper, so a single lobby tick re-read and re-parsed the
# manifest and rebuilt 75 TemplateSpec objects 8-10 times.
_parsed: dict[tuple[str, int], dict[str, TemplateSpec]] = {}


def list_templates(root: Path | None = None) -> dict[str, TemplateSpec]:
    base = resolve_template_root(root)
    try:
        key = (str(base), (base / "manifest.json").stat().st_mtime_ns)
    except OSError:
        key = None
    if key is not None:
        hit = _parsed.get(key)
        if hit is not None:
            return hit

    manifest = load_manifest(base)
    default_reference = parse_resolution(
        (manifest.get("environment") or {}).get("resolution"), (1600, 900)
    )
    out: dict[str, TemplateSpec] = {}
    for tid, entry in (manifest.get("templates") or {}).items():
        rel = entry["path"].replace("/", os.sep)
        path = base / rel
        out[tid] = TemplateSpec(
            id=tid,
            path=path,
            kind=str(entry.get("kind", "full_frame")),
            scene=entry.get("scene"),
            anchor=bool(entry.get("anchor", False)),
            transient=bool(entry.get("transient", False)),
            accept_ready=entry.get("accept_ready"),
            reference=parse_resolution(entry.get("resolution"), default_reference),
            origin=parse_point(entry.get("at")),
            meta={k: v for k, v in entry.items() if k not in {
                "path", "kind", "scene", "anchor", "transient", "accept_ready",
                "resolution", "at",
            }},
        )
    if key is not None:
        _parsed[key] = out
    return out


def require_templates(
    ids: list[str],
    root: Path | None = None,
) -> dict[str, TemplateSpec]:
    specs = list_templates(root)
    missing = [i for i in ids if i not in specs or not specs[i].path.is_file()]
    if missing:
        raise FileNotFoundError(f"missing templates: {missing}")
    return {i: specs[i] for i in ids}
