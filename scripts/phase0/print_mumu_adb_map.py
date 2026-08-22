"""Print ADB serial → MuMu instance id mapping for connected devices."""

from __future__ import annotations

import os
import subprocess
import sys

from agent.mumu_map import (
    fetch_mumu_manager_info,
    resolve_instance_id,
    resolve_instance_id_from_manager_info,
)


def _adb_bin() -> str:
    return os.environ.get(
        "ADB_PATH",
        r"C:\Program Files\Netease\MuMuPlayer\nx_main\adb.exe",
    )


def list_adb_serials() -> list[str]:
    completed = subprocess.run(
        [_adb_bin(), "devices"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    serials: list[str] = []
    for line in (completed.stdout or "").splitlines():
        line = line.strip()
        if not line or line.startswith("List of devices"):
            continue
        parts = line.split()
        if len(parts) >= 2 and parts[1] == "device":
            serials.append(parts[0])
    return serials


def main() -> int:
    try:
        info = fetch_mumu_manager_info()
    except Exception as exc:  # noqa: BLE001
        print(f"manager_info: unavailable ({exc})", file=sys.stderr)
        info = None

    serials = list_adb_serials()
    if not serials:
        print("No adb devices online.")
        return 1

    print("serial\tinstance_id\tsource")
    for serial in serials:
        if ":" not in serial:
            print(f"{serial}\t?\tskip_non_tcp")
            continue
        if info is not None:
            hit = resolve_instance_id_from_manager_info(serial, info)
            source = "manager" if hit is not None else "table"
            instance = resolve_instance_id(serial, manager_info=info)
        else:
            source = "table"
            instance = resolve_instance_id(serial)
        print(f"{serial}\t{instance}\t{source}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
