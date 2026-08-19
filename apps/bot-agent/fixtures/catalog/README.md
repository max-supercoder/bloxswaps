Drop ItemDetails PNGs here so the Windows agent can hash-match trade/inventory slots.

The agent already uses this folder plus Nest bootstrap `catalog` and optional `BOT_CATALOG_PATH` (JSON file **or** another PNG folder). Do not invent a second catalog.

Name files (no hardcoded list):

| File | Becomes |
|---|---|
| `Nova.png` | in-game name `Nova` |
| `Default Knife.png` | in-game name `Default Knife` |
| `Default Knife__Weapons.png` | name + `type` (use when two items share a display name) |
| `clxyz....png` | ItemDetails id (cuid) |

Same display name, different look: drop both images with distinct `__type` or id names. Search still types the Nest in-game name; the click only lands if the visible slot hash matches that catalog image.

Tests do not require real assets. PNG files are optional.
