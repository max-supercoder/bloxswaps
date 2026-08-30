from screen_trader.clock import FakeClock


def test_fake_clock_sleep_advances_now_without_wall_wait() -> None:
    clock = FakeClock()
    assert clock.now() == 0.0
    clock.sleep(1.5)
    assert clock.now() == 1.5
    assert clock.sleeps == [1.5]


def test_fake_clock_rejects_negative_sleep() -> None:
    clock = FakeClock()
    try:
        clock.sleep(-0.1)
    except ValueError:
        return
    raise AssertionError("expected ValueError")
