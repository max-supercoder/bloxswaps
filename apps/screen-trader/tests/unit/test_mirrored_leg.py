"""A leg naming the same item on BOTH sides must still identify it.

The allocator hands the user's items to whichever bot already owed one, so a
swap routinely produces a leg where one item appears on both sides. Read
naively that item is listed twice, and two entries for one item is not two
candidates: the ranker sees a field whose top two share a render, calls them the
same picture, and refuses.

MEASURED live: a slot holding `Skully` resolved cleanly against one candidate
and returned None against the same item twice. Every mirrored row in the trade
matrix failed on it.
"""

import numpy as np

from screen_trader.trade_driver import candidates_for, resolve
from screen_trader.trade_session import ExpectedItem, TradeSession

CROP = np.zeros((78, 78, 3), dtype=np.uint8)

SKULLY = ExpectedItem(
    "Skull2021",
    1,
    display_name="Skully",
    rarity="LEGENDARY",
    item_details_id="skull-2021",
    image="http://example.invalid/skully.png",
)
CLOWNFISH = ExpectedItem(
    "Clownfish_G_2024",
    2,
    display_name="Clownfish",
    rarity="COMMON",
    item_details_id="clownfish-2024",
    image="http://example.invalid/clownfish.png",
)


def test_the_same_item_on_both_sides_is_one_candidate() -> None:
    session = TradeSession(
        target_username="opbloxbm",
        app_items=(SKULLY, CLOWNFISH),
        user_items=(SKULLY,),
    )

    got = candidates_for(session)

    assert [item.in_game_name for item in got] == ["Skull2021", "Clownfish_G_2024"]


def test_distinct_items_are_all_kept() -> None:
    session = TradeSession(
        target_username="opbloxbm",
        app_items=(SKULLY,),
        user_items=(CLOWNFISH,),
    )

    assert len(candidates_for(session)) == 2


def test_a_duplicated_candidate_used_to_refuse_the_slot(monkeypatch) -> None:
    """The failure this guards against, stated directly.

    Listed once the item resolves; listed twice the two entries share a render
    and the ranker cannot separate them, so nothing is named.

    The picture is stubbed to agree, because what is under test is the FIELD -
    one entry or two - and a synthetic all-black crop would refuse either way,
    which would make this pass for a reason that has nothing to do with the bug.
    """
    import screen_trader.artwork

    monkeypatch.setattr(
        screen_trader.artwork,
        "forced_choice",
        # One candidate: the picture agrees. More than one, all drawn from the
        # same render: the twin gate, exactly as the real ranker behaves here.
        lambda crop, candidates, *a, **k: (
            (candidates[0], 1.0, None)
            if len(candidates) == 1
            else (None, 0.0, "same_picture")
        ),
    )

    once = resolve(
        "Skully", rarity="LEGENDARY", chroma=False, expected=(SKULLY,), crop=CROP
    )
    twice = resolve(
        "Skully",
        rarity="LEGENDARY",
        chroma=False,
        expected=(SKULLY, SKULLY),
        crop=CROP,
    )

    assert once is SKULLY
    assert twice is None

    session = TradeSession(
        target_username="opbloxbm", app_items=(SKULLY,), user_items=(SKULLY,)
    )
    assert (
        resolve(
            "Skully",
            rarity="LEGENDARY",
            chroma=False,
            expected=candidates_for(session),
            crop=CROP,
        )
        is SKULLY
    )
