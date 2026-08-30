

def test_a_plan_is_walked_in_the_grid_s_own_order() -> None:
    """The grid runs defaults first, then rarity tier, then alphabetically. A
    plan walked in any other order scrolls back for an item it already passed,
    and the walk only ever scrolls forward."""
    from screen_trader.trade_plan import PlanItem, plan_order

    plan = [
        PlanItem("Sakura", 1, "GODLY"),
        PlanItem("Bones", 1, "UNCOMMON"),
        PlanItem("Bauble", 1, "GODLY"),
        PlanItem("Nova", 1, "RARE"),
    ]

    assert [i.display_name for i in plan_order(plan)] == [
        "Bones",   # UNCOMMON
        "Nova",    # RARE
        "Bauble",  # GODLY, alphabetically before Sakura
        "Sakura",
    ]


def test_an_unknown_rarity_sorts_last_so_it_is_never_skipped() -> None:
    """A plan line with no rarity could sit anywhere in the grid, so it must not
    let the walk stop early."""
    from screen_trader.trade_plan import PlanItem, plan_order, rarity_index

    plan = [PlanItem("Mystery", 1), PlanItem("Bones", 1, "UNCOMMON")]

    assert [i.display_name for i in plan_order(plan)] == ["Bones", "Mystery"]
    assert rarity_index(None) > rarity_index("CHRISTMAS")


def test_a_pet_is_looked_for_on_the_pets_tab() -> None:
    """Measured live: a leg for `Dogey` never filled its offer at all. The grid
    stayed on weapons, the walk met every card without meeting the pet, and the
    trade died on the backend timeout with the bot's side still empty."""
    from screen_trader.inventory_grid import tab_for

    assert tab_for("Pet") == "pets"
    assert tab_for("Gun") == "weapons"
    assert tab_for("Knife") == "weapons"
    # Misc is filed with the weapons, and an unknown type must not invent a tab.
    assert tab_for("Misc") == "weapons"
    assert tab_for("") == "weapons"


def test_a_leg_holding_both_a_weapon_and_a_pet_visits_both_tabs() -> None:
    """One pass per tab. A single pass on whichever tab was selected last
    silently leaves half the offer unfilled."""
    from screen_trader.inventory_grid import tab_for
    from screen_trader.trade_plan import PlanItem

    plan = [
        PlanItem("Luger", 1, category="Gun"),
        PlanItem("Dogey", 1, category="Pet"),
    ]

    assert {tab_for(item.category) for item in plan} == {"weapons", "pets"}
