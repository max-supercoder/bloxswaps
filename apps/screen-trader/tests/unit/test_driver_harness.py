import numpy as np
import pytest

from screen_trader.driver import (
    SCREEN_SHAPE,
    Driver,
    DriverScreenshotError,
    ReplayExhausted,
    assert_screenshot_contract,
)
from tests.harness.fake_driver import FakeDriver
from tests.harness.scripted_driver import ScriptedDriver


def _frame(fill: int = 0) -> np.ndarray:
    return np.full(SCREEN_SHAPE, fill, dtype=np.uint8)


def test_assert_screenshot_contract_accepts_d1_shape() -> None:
    frame = _frame(7)
    out = assert_screenshot_contract(frame)
    assert out.shape == SCREEN_SHAPE
    assert out.dtype == np.uint8


def test_assert_screenshot_contract_rejects_wrong_shape() -> None:
    bad = np.zeros((100, 100, 3), dtype=np.uint8)
    with pytest.raises(DriverScreenshotError):
        assert_screenshot_contract(bad)


def test_fake_driver_satisfies_driver_protocol() -> None:
    driver = FakeDriver([_frame()])
    assert isinstance(driver, Driver)


def test_fake_driver_exhaust_raises_replay_exhausted_not_connection() -> None:
    driver = FakeDriver([_frame(1)])
    assert driver.screenshot().shape == SCREEN_SHAPE
    with pytest.raises(ReplayExhausted):
        driver.screenshot()


def test_scripted_driver_screenshot_repeats_until_tap() -> None:
    f0 = _frame(10)
    f1 = _frame(20)
    driver = ScriptedDriver([f0, f1])
    a = driver.screenshot()
    b = driver.screenshot()
    assert np.array_equal(a, b)
    assert a[0, 0, 0] == 10
    driver.tap(1, 2)
    c = driver.screenshot()
    assert c[0, 0, 0] == 20


def test_scripted_driver_exhaust_after_last_tap() -> None:
    driver = ScriptedDriver([_frame(1)])
    driver.tap(0, 0)
    with pytest.raises(ReplayExhausted):
        driver.screenshot()
