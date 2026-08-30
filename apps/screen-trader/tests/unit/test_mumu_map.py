from __future__ import annotations

import pytest

from screen_trader.mumu_map import (
    instance_id_from_port_table,
    parse_adb_port,
    resolve_instance_id,
    resolve_instance_id_from_manager_info,
)


def test_parse_adb_port_from_serial() -> None:
    assert parse_adb_port("127.0.0.1:16416") == 16416
    assert parse_adb_port("16416") == 16416
    assert parse_adb_port(16416) == 16416


def test_parse_adb_port_rejects_bad_input() -> None:
    with pytest.raises(ValueError):
        parse_adb_port("emulator-5554")
    with pytest.raises(ValueError):
        parse_adb_port("127.0.0.1")


def test_port_table_known_blocks() -> None:
    # Stable ports + drift inside the 32-port block
    assert instance_id_from_port_table(16384) == "0"
    assert instance_id_from_port_table(16385) == "0"
    assert instance_id_from_port_table(16415) == "0"
    assert instance_id_from_port_table(16416) == "1"
    assert instance_id_from_port_table(16447) == "1"
    assert instance_id_from_port_table(16448) == "2"
    # Legacy shared listener (instance 0)
    assert instance_id_from_port_table(7555) == "0"


def test_port_table_rejects_out_of_range() -> None:
    with pytest.raises(ValueError):
        instance_id_from_port_table(1234)
    with pytest.raises(ValueError):
        instance_id_from_port_table(16384 + 32 * 128)


def test_resolve_from_manager_info_prefers_live_adb_port() -> None:
    info = {
        "0": {
            "index": "0",
            "name": "Android Device",
            "is_android_started": False,
        },
        "1": {
            "index": "1",
            "name": "adb1",
            "adb_host_ip": "127.0.0.1",
            "adb_port": 16416,
            "is_android_started": False,
        },
    }
    assert resolve_instance_id_from_manager_info(16416, info) == "1"
    assert resolve_instance_id_from_manager_info("127.0.0.1:16416", info) == "1"
    # Port in block but not exact Manager adb_port → None (caller falls back to table)
    assert resolve_instance_id_from_manager_info(16417, info) is None


def test_resolve_instance_id_manager_then_table() -> None:
    info = {
        "1": {"index": "1", "adb_port": 16416, "name": "adb1"},
    }
    assert resolve_instance_id("127.0.0.1:16416", manager_info=info) == "1"
    # Drifted port: Manager miss → table
    assert resolve_instance_id(16417, manager_info=info) == "1"
    # No manager payload → table only
    assert resolve_instance_id("127.0.0.1:16384", manager_info=None) == "0"
