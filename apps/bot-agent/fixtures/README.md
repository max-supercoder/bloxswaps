# Vision fixtures

Offline regression pack for the Windows vision agent. **Do not** treat a live Roblox login as a unit-test success.

## Layout

```
fixtures/
  schema.json          # expected.json shape
  ui-layout.json       # normalized click + crop map (last-resort aim)
  templates/           # live NCC crops (Accept / Decline / Lobby / Server)
  catalog/             # optional ItemDetails.image files for hashing
  scenes/
    <scene>/
      expected.json    # required
      placeholder.png  # tiny stand-in until a real MM2 capture exists
      frame.png        # optional real capture (preferred when present)
```

`expected.json` is always required. Real MM2 PNGs may stay empty placeholders.

## Collecting real frames

1. Run the agent with `BOT_SKIP_LAUNCH=false` against a lab bot.
2. On icon vs OCR disagree, annotated PNGs land in `debug/frames/`.
3. Copy a representative lobby / empty trade / filled slots / disconnect / inventory capture into the matching `scenes/` folder as `frame.png`.
4. Fill `expected.json` slot names from what you see.

Placeholder frames are skipped for pixel classification (width or height &lt; 32). Schema tests still run.

## Catalog

`ItemDetails.image` hashes are built at runtime from bootstrap catalog JSON or `BOT_CATALOG_PATH`. Put downloaded icons under `catalog/` only if you have rights to store them; tests otherwise hash in-memory solids.
