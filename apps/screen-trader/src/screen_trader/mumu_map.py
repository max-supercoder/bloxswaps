"""Map ADB serial/port → MuMu instance index.

Prefer MuMuManager ``info`` JSON (``adb_port`` / ``index``) when available.
Fall back to the stable 32-port block table used by fleet scripts:

  stable_port = 16384 + 32 * index
  any port in [stable_port, stable_port+31] → that index

Legacy shared listener ``7555`` maps to instance ``0``.
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any, Mapping

from screen_trader.provision import ProvisionError, find_mumu_manager

ADB_PORT_BASE = 16384
ADB_PORT_STRIDE = 32
MAX_INSTANCE_INDEX = 127
LEGACY_ADB_PORT = 7555


def parse_adb_port(serial_or_port: str | int) -> int:
    """Extract ADB TCP port from ``host:port``, bare port string, or int."""
    if isinstance(serial_or_port, int):
        if serial_or_port <= 0 or serial_or_port > 65535:
            raise ValueError(f"Not an ADB port: {serial_or_port}")
        return serial_or_port
    text = str(serial_or_port).strip()
    if not text:
        raise ValueError("Empty ADB serial/port")
    if ":" in text:
        host, _, port_s = text.rpartition(":")
        if not host or not port_s.isdigit():
            raise ValueError(f"Not an ADB serial (host:port): {serial_or_port!r}")
        port = int(port_s)
    elif text.isdigit():
        port = int(text)
    else:
        raise ValueError(f"Not an ADB serial/port: {serial_or_port!r}")
    if port <= 0 or port > 65535:
        raise ValueError(f"Not an ADB port: {port}")
    return port


def instance_id_from_port_table(port: int) -> str:
    """Derive instance index from the stable MuMu ADB port block table."""
    if port == LEGACY_ADB_PORT:
        return "0"
    offset = port - ADB_PORT_BASE
    span = ADB_PORT_STRIDE * (MAX_INSTANCE_INDEX + 1)
    if offset < 0 or offset >= span:
        raise ValueError(f"Not a MuMu ADB port: {port}")
    return str(offset // ADB_PORT_STRIDE)


def _instance_index_key(entry: Mapping[str, Any], fallback_key: str) -> str | None:
    raw = entry.get("index", fallback_key)
    if raw is None:
        return None
    text = str(raw).strip()
    return text if text else None


def resolve_instance_id_from_manager_info(
    serial_or_port: str | int,
    info: Mapping[str, Any],
) -> str | None:
    """Match ``adb_port`` in MuMuManager ``info -v all`` JSON. None if no hit."""
    port = parse_adb_port(serial_or_port)
    # Single-instance shape: object has ``name`` at top level.
    if "name" in info and "adb_port" in info:
        entries: list[tuple[str, Mapping[str, Any]]] = [
            (str(info.get("index", "0")), info)
        ]
    else:
        entries = [(str(k), v) for k, v in info.items() if isinstance(v, Mapping)]

    for key, entry in entries:
        adb = entry.get("adb_port")
        if adb is None:
            continue
        try:
            if int(adb) == port:
                idx = _instance_index_key(entry, key)
                if idx is not None:
                    return idx
        except (TypeError, ValueError):
            continue
    return None


def fetch_mumu_manager_info(
    manager: str | Path | None = None,
) -> dict[str, Any]:
    """Run ``MuMuManager info -v all`` and parse JSON."""
    exe = find_mumu_manager(manager)
    completed = subprocess.run(
        [str(exe), "info", "-v", "all"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    out = (completed.stdout or "").strip()
    if completed.returncode != 0 or not out:
        err = (completed.stderr or out or "").strip()
        raise ProvisionError(
            f"MuMuManager info failed ({completed.returncode}): {err}"
        )
    try:
        parsed: Any = json.loads(out)
    except json.JSONDecodeError as exc:
        raise ProvisionError(f"MuMuManager info not JSON: {exc}") from exc
    if not isinstance(parsed, dict):
        raise ProvisionError(f"MuMuManager info unexpected type: {type(parsed)}")
    return parsed


def resolve_instance_id(
    serial_or_port: str | int,
    *,
    manager_info: Mapping[str, Any] | None = None,
    fetch_manager: bool = False,
    manager: str | Path | None = None,
) -> str:
    """Resolve MuMu instance id from ADB serial/port.

    Order: Manager ``adb_port`` match (if info provided or ``fetch_manager``),
    then port-block table fallback.
    """
    info = manager_info
    if info is None and fetch_manager:
        try:
            info = fetch_mumu_manager_info(manager)
        except ProvisionError:
            info = None

    if info is not None:
        hit = resolve_instance_id_from_manager_info(serial_or_port, info)
        if hit is not None:
            return hit

    return instance_id_from_port_table(parse_adb_port(serial_or_port))
