import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { replyToBot } from '../supabase/functions/tinymist-bot/webhook.mjs';

const root = new URL('../', import.meta.url);
const source = path => readFileSync(new URL(path, root), 'utf8');
test('game and Telegram source ship English copy only', () => {
  const sources = readdirSync(root).filter(name => /\.(html|js|css|svg)$/.test(name));
  for (const dir of ['tinymist-bot', 'tinymist-telegram-auth']) {
    const prefix = 'supabase/functions/' + dir + '/';
    sources.push(...readdirSync(new URL(prefix, root)).map(f => prefix + f));
  }
  for (const name of sources) assert.doesNotMatch(source(name), /\p{Script=Cyrillic}/u, name);
  assert.match(source('dark_fantasy_vector_rpg_mmo.html'), /<html lang="en">/);
  assert.match(source('combat-panel.js'), /rock: \['Rock'/);
});
test('Telegram starts TinyMist with an English welcome and Play button', async () => {
  const req = new Request('https://example.test', {
    method: 'POST', headers: { 'X-Telegram-Bot-Api-Secret-Token': 'test' },
    body: JSON.stringify({ message: { chat: { id: 1, type: 'private' }, text: '/start' } })
  });
  const reply = await (await replyToBot(req, 'test')).json();
  assert.match(reply.text, /Duskwatch/);
  assert.equal(reply.reply_markup.inline_keyboard[0][0].text, 'Play');
});

test('older saves keep creature identity and render stored combat lines in English', async () => {
  await import('../legacy-copy.js');
  const current = globalThis.TinyMistLegacy;
  const legacy = String.fromCharCode(0x0416, 0x0430, 0x043b, 0x043e, 0x043c, 0x0443, 0x0445, 0x0430);
  assert.equal(current.mobId({ name: legacy }), 12);
  assert.equal(current.mobName({ species: 12, name: legacy }), 'Stingfly');
  const pattern = JSON.parse('"\\u0025s \\u043f\\u043e\\u043b\\u0443\\u0447\\u0430\\u0435\\u0442 %s \\u0443\\u0440\\u043e\\u043d\\u0430."');
  assert.equal(current.copy(pattern.replace('%s', legacy).replace('%s', '8')), 'Stingfly takes 8 damage.');
});
