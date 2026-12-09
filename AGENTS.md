# Project rules

## English only

TinyMist ships in English only. Write all first-party copy in natural English: menus, tooltips, accessibility labels, item and creature names, lore, combat and world events, server errors, Telegram bot messages and profiles, and project documentation. Do not introduce Russian strings, a Russian locale, or Russian fallback copy.

Keep action labels short and clear. Give names and lore a restrained dark-fantasy voice: Duskwatch, Mossling, Shroudwight, Flintfang. Use established terms such as HP, XP, Rock / Paper / Scissors, blueprint, and loot. Adapt the meaning rather than translating word for word. Player names and messages are user content; preserve them verbatim. Keep stable IDs, save data, and previously applied migrations intact.

Run `node --test tests/*.test.mjs` before shipping. Follow [DESIGN.md](DESIGN.md) when changing the interface.

## Publishing

Publish completed, verified changes to `origin/main` and check that the commit is on the remote. If the owner requests another branch or asks to hold publication, follow that direction. Apply and verify any production database changes the client depends on before release.
