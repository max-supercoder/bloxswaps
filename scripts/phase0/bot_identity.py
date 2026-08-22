"""Resolve Bot fleet identity from Prisma (via resolve_bot_from_db.js).

Python live scripts take ``--name`` / ``--bot-id`` instead of a hardcoded ADB
serial. Cookie is not loaded here — use ``inject_from_db.js`` for that.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

_PHASE0 = Path(__file__).resolve().parent
_RESOLVE_JS = _PHASE0 / "resolve_bot_from_db.js"
_REPO_ROOT = _PHASE0.parents[1]


@dataclass(frozen=True)
class BotIdentity:
    id: str
    name: str
    ip: str
    adb_port: int
    place_id: str
    link_code: str
    serial: str


def resolve_bot(*, name: str | None = None, bot_id: str | None = None) -> BotIdentity:
    if bool(name) == bool(bot_id):
        raise ValueError("Pass exactly one of name= or bot_id=")
    if not _RESOLVE_JS.is_file():
        raise FileNotFoundError(f"Missing resolver: {_RESOLVE_JS}")

    args = ["node", str(_RESOLVE_JS)]
    if name:
        args.extend(["--name", name])
    else:
        args.append(bot_id)  # type: ignore[arg-type]

    completed = subprocess.run(
        args,
        cwd=str(_REPO_ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    if completed.returncode != 0:
        err = (completed.stderr or completed.stdout or "").strip()
        raise RuntimeError(err or f"resolve_bot_from_db.js exited {completed.returncode}")

    raw = (completed.stdout or "").strip()
    if not raw:
        raise RuntimeError("resolve_bot_from_db.js printed no JSON")
    data = json.loads(raw)
    for key in ("id", "name", "ip", "adbPort", "placeId", "linkCode", "serial"):
        if data.get(key) in (None, ""):
            raise RuntimeError(f"Bot identity missing {key}: {data!r}")

    return BotIdentity(
        id=str(data["id"]),
        name=str(data["name"]),
        ip=str(data["ip"]),
        adb_port=int(data["adbPort"]),
        place_id=str(data["placeId"]),
        link_code=str(data["linkCode"]),
        serial=str(data["serial"]),
    )


def add_bot_identity_args(parser: argparse.ArgumentParser, *, default_name: str = "opbloxbm") -> None:
    g = parser.add_mutually_exclusive_group()
    g.add_argument(
        "--name",
        default=None,
        help=f"Bot.name in DB (default {default_name!r} if neither --name nor --bot-id)",
    )
    g.add_argument("--bot-id", dest="bot_id", default=None, help="Bot.id in DB")
    parser.set_defaults(_bot_default_name=default_name)


def bot_identity_from_args(args: argparse.Namespace) -> BotIdentity:
    name = getattr(args, "name", None)
    bot_id = getattr(args, "bot_id", None)
    if name:
        return resolve_bot(name=name)
    if bot_id:
        return resolve_bot(bot_id=bot_id)
    default = getattr(args, "_bot_default_name", "opbloxbm")
    return resolve_bot(name=default)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    add_bot_identity_args(parser)
    args = parser.parse_args(argv)
    try:
        bot = bot_identity_from_args(args)
    except (RuntimeError, ValueError, FileNotFoundError, json.JSONDecodeError) as exc:
        print(str(exc), file=sys.stderr)
        return 1
    print(
        json.dumps(
            {
                "id": bot.id,
                "name": bot.name,
                "ip": bot.ip,
                "adbPort": bot.adb_port,
                "placeId": bot.place_id,
                "linkCode": bot.link_code,
                "serial": bot.serial,
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
