"""Inject .ROBLOSECURITY into MuMu Roblox WebView Cookies DB.

Mirrors apps/bot AdbService.injectCookie (force-stop → adb root → sqlite rewrite).

Usage (PowerShell):
  $env:ROBLOSECURITY = '<cookie>'   # or ROBLOX_COOKIE
  $env:ADB_PATH = 'C:\\Program Files\\Netease\\MuMuPlayer\\nx_main\\adb.exe'  # optional
  .\\.venv312\\Scripts\\python.exe scripts/phase0/inject_cookie.py
  # optional: --ip 127.0.0.1 --port 16384 --place-id 142823291 --link-code XXX
"""

from __future__ import annotations

import argparse
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

COOKIE_DB = "/data/data/com.roblox.client/app_webview/Default/Cookies"
DEFAULT_ADB = Path(r"C:\Program Files\Netease\MuMuPlayer\nx_main\adb.exe")


def adb_bin() -> str:
    env = os.environ.get("ADB_PATH")
    if env:
        return env
    if DEFAULT_ADB.is_file():
        return str(DEFAULT_ADB)
    return "adb"


def run_adb(serial: str, *args: str, check: bool = True) -> str:
    cmd = [adb_bin(), "-s", serial, *args]
    completed = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    if check and completed.returncode != 0:
        err = (completed.stderr or completed.stdout or "").strip()
        raise RuntimeError(f"adb failed ({completed.returncode}): {' '.join(cmd)} — {err}")
    return (completed.stdout or "").strip()


def chrome_filetime_now() -> int:
    # Chrome FILETIME: 100-ns intervals since 1601-01-01 UTC
    return int(time.time() * 10_000_000) + 11_644_473_600_000_000


def inject_cookie(ip: str, port: int, cookie: str) -> None:
    serial = f"{ip}:{port}"
    subprocess.run(
        [adb_bin(), "connect", serial],
        capture_output=True,
        text=True,
        check=False,
    )

    run_adb(serial, "shell", "am", "force-stop", "com.roblox.client")

    root = subprocess.run(
        [adb_bin(), "-s", serial, "root"],
        capture_output=True,
        text=True,
        check=False,
    )
    if root.returncode != 0:
        print("warn: adb root failed, continuing", file=sys.stderr)
    time.sleep(1.5)

    schema = run_adb(serial, "shell", "sqlite3", COOKIE_DB, ".schema")
    has_last_update = "last_update_utc" in schema

    now = chrome_filetime_now()
    expires = now + 31_536_000_000_000  # ~1y
    escaped = cookie.replace("'", "''")

    if has_last_update:
        cols = (
            "creation_utc,host_key,top_frame_site_key,name,value,encrypted_value,path,"
            "expires_utc,is_secure,is_httponly,last_access_utc,has_expires,is_persistent,"
            "priority,samesite,source_scheme,source_port,is_same_party,last_update_utc"
        )
        vals = (
            f"{now},'.roblox.com','','.ROBLOSECURITY','{escaped}',X'','/',{expires},"
            f"1,1,{now},1,1,1,-1,2,443,0,{now}"
        )
    else:
        cols = (
            "creation_utc,host_key,top_frame_site_key,name,value,encrypted_value,path,"
            "expires_utc,is_secure,is_httponly,last_access_utc,has_expires,is_persistent,"
            "priority,samesite,source_scheme,source_port,is_same_party"
        )
        vals = (
            f"{now},'.roblox.com','','.ROBLOSECURITY','{escaped}',X'','/',{expires},"
            f"1,1,{now},1,1,1,-1,2,443,0"
        )

    sql = (
        "DELETE FROM cookies WHERE name='.ROBLOSECURITY';\n"
        f"INSERT INTO cookies ({cols})\n"
        f"VALUES ({vals});\n"
    )
    sh = (
        "#!/bin/sh\n"
        f"sqlite3 '{COOKIE_DB}' < /sdcard/_inject.sql\n"
        f"chown $(stat -c %u:%g /data/data/com.roblox.client) '{COOKIE_DB}'\n"
        "rm -f /sdcard/_inject.sql /sdcard/_run.sh\n"
    )

    with tempfile.TemporaryDirectory() as tmp:
        sql_path = Path(tmp) / "_inject.sql"
        sh_path = Path(tmp) / "_run.sh"
        sql_path.write_text(sql, encoding="utf-8")
        sh_path.write_text(sh, encoding="utf-8", newline="\n")
        run_adb(serial, "push", str(sql_path), "/sdcard/_inject.sql")
        run_adb(serial, "push", str(sh_path), "/sdcard/_run.sh")

    run_adb(serial, "shell", "sh", "/sdcard/_run.sh")
    print(f"Cookie injected for {serial}")


def launch_roblox(ip: str, port: int, place_id: str, link_code: str) -> None:
    """VIP join — placeId + linkCode deep link into com.roblox.client.

    Inside double quotes use a bare ``&`` (not ``\\&``). A literal backslash
    before ``&`` is passed into the URI and breaks Android's linkCode parsing.
    Pass one remote-shell string so quotes protect ``&`` from shell splitting,
    and pin the package with ``-p com.roblox.client``.
    """
    if not link_code:
        raise RuntimeError("link_code required — refusing public/place-only launch")
    serial = f"{ip}:{port}"
    run_adb(serial, "shell", "am", "force-stop", "com.roblox.client")
    time.sleep(3)
    # Exact user-verified form: quoted -d with bare &, plus -p.
    remote = (
        f'am start -a android.intent.action.VIEW '
        f'-d "roblox://experiences/start?placeId={place_id}&linkCode={link_code}" '
        f"-p com.roblox.client"
    )
    cmd = [adb_bin(), "-s", serial, "shell", remote]
    completed = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    if completed.returncode != 0:
        err = (completed.stderr or completed.stdout or "").strip()
        raise RuntimeError(f"VIP launch failed: {err}")
    print(
        f"Launched VIP placeId={place_id} linkCode={link_code} "
        f"(-p com.roblox.client, bare & in quoted -d)"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ip", default=os.environ.get("MUMU_ADB_IP", "127.0.0.1"))
    parser.add_argument(
        "--port",
        type=int,
        default=int(os.environ.get("MUMU_ADB_PORT", "16416")),
    )
    parser.add_argument(
        "--place-id",
        default=os.environ.get("ROBLOX_PLACE_ID", "142823291"),
        help="MM2 default 142823291",
    )
    parser.add_argument(
        "--link-code",
        default=os.environ.get("ROBLOX_LINK_CODE", ""),
        help="VIP linkCode; omit to skip launch deep-link extras",
    )
    parser.add_argument(
        "--launch",
        action="store_true",
        help="After inject, launch Roblox into place (needs --link-code or ROBLOX_LINK_CODE)",
    )
    args = parser.parse_args()

    cookie = os.environ.get("ROBLOSECURITY") or os.environ.get("ROBLOX_COOKIE")
    if not cookie:
        print(
            "Set ROBLOSECURITY (or ROBLOX_COOKIE) to the .ROBLOSECURITY value, then re-run.",
            file=sys.stderr,
        )
        sys.exit(2)

    inject_cookie(args.ip, args.port, cookie.strip())
    if args.launch:
        if not args.link_code:
            print(
                "error: --launch requires --link-code / ROBLOX_LINK_CODE "
                "(refusing public matchmaking)",
                file=sys.stderr,
            )
            sys.exit(2)
        launch_roblox(args.ip, args.port, args.place_id, args.link_code)


if __name__ == "__main__":
    main()
