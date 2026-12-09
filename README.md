# TinyMist

Venture beyond Duskwatch. Explore a shared world, gather materials, carve into the terrain, and build what the wilds won't give you. Open [@tinymist_bot](https://t.me/tinymist_bot) in Telegram, send `/start`, and choose **Play**. The [browser version](https://tinymist.vercel.app) runs a solo world with a local save.

## Your first expedition

1. Open **Craft** and make a Stone Pickaxe from your starting wood and stone.
2. Follow a road out of Duskwatch. Beyond the protected approaches, select a nearby tile and choose **Dig**. A pit beside water can flood.
3. Pick another nearby tile, choose a building material, and select **Place**. Better tools let you mine deeper. Exposed dry earth grows grass after about three minutes.

Tap a tile to inspect it. Double-tap it, select **Fly here**, or use the arrow keys or WASD to move. Drag to pan and pinch or scroll to zoom. The roads and the four tiles nearest Duskwatch's walls are protected from digging and building, but you can gather from existing resource nodes.

## The shared world

- Select a player to inspect their gear, trade, message, nudge, or attack. You can pass through another player, including at the gates. Trade, nudging, and attacking require you to move next to the player. Ongoing conversations can continue at a distance.
- Both players must confirm a trade. Changing the offer clears both confirmations. Unequip gear before offering it.
- Duskwatch protects you from PvP. Outside the walls, fights use Rock, Paper, and Scissors with a ten-second turn timer. Miss the timer and the game chooses a move for you. In a duel, both moves are revealed together.
- If you fall, you reawaken in Duskwatch and your gear stays where you fell. An attacker who wins a duel gets the **Murder** mark for 30 minutes. Hostile creatures can spot a marked player from farther away.
- Your Telegram account keeps your position, explored map, stats, bag, and gear when you switch devices.

## Run and deploy

Run `python3 -m http.server 8000 --bind 127.0.0.1` from the repository root, then open [the local game](http://127.0.0.1:8000/dark_fantasy_vector_rpg_mmo.html). Vercel deploys from `main`.

Supabase project: `zwinytfcaerbqrolatem`. The client sends game actions to `tm_world`; the database validates them and returns the current world state. The `tinymist-telegram-auth` Edge Function verifies signed Mini App launch data and creates or reopens the same Telegram-linked session. The `tinymist-bot` webhook handles `/start` in private chats. Its `TELEGRAM_WEBHOOK_SECRET` must match the webhook registration, and the auth function uses `TELEGRAM_BOT_TOKEN`. Set both through the [Edge Function secrets page](https://supabase.com/dashboard/project/zwinytfcaerbqrolatem/functions/secrets).

Apply required migrations and verify them before publishing a dependent client:

```sh
supabase link --project-ref zwinytfcaerbqrolatem
supabase db push --dry-run
supabase db push
supabase functions deploy tinymist-telegram-auth --project-ref zwinytfcaerbqrolatem --use-api
supabase functions deploy tinymist-bot --project-ref zwinytfcaerbqrolatem --use-api
```

Run browser module tests with `node --test tests/*.test.mjs`. Run the rolled-back SQL scenarios in `supabase/tests/world.sql` and `tests/*.sql` against a test database after applying migrations. See [AGENTS.md](AGENTS.md) for the English-only rule and [DESIGN.md](DESIGN.md) for the UI.
