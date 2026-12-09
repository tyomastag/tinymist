import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, generateKeyPairSync, sign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { verifyLaunch, accountId, createSession, handleLogin } from '../supabase/functions/tinymist-telegram-auth/login.mjs';

const bot = '12345:unit-fixture';
const now = 1720000000000;
const identity = { telegramId: '37', botId: '12345', name: 'Лис' };
const keys = generateKeyPairSync('ed25519');
const publicHex = Buffer.from(keys.publicKey.export({ format: 'jwk' }).x, 'base64url').toString('hex');

function signedLaunch() {
  const fields = new URLSearchParams({ auth_date: String(now / 1000), user: JSON.stringify({ first_name: 'Лис', id: 37 }) });
  const lines = () => [...fields.entries()].sort().map(([k, v]) => k + '=' + v).join('\n');
  fields.set('signature', sign(null, Buffer.from('12345:WebAppData\n' + lines()), keys.privateKey).toString('base64url'));
  const key = createHmac('sha256', 'WebAppData').update(bot).digest();
  fields.set('hash', createHmac('sha256', key).update(lines()).digest('hex'));
  return fields;
}

test('launch verification binds data to Telegram, this bot, a single user and a fresh launch', async () => {
  const fields = signedLaunch();
  assert.deepEqual(await verifyLaunch(fields, bot, publicHex, now), identity);
  await assert.rejects(verifyLaunch(fields, bot, undefined, now)); // Fixture signer is not Telegram.
  await assert.rejects(verifyLaunch(fields, '12345:rotated', publicHex, now));
  await assert.rejects(verifyLaunch(fields, bot, publicHex, now + 301000));
  await assert.rejects(verifyLaunch(fields, bot, publicHex, now - 31000));
  fields.append('user', '{"id":42}');
  await assert.rejects(verifyLaunch(fields, bot, publicHex, now));
  fields.set('user', '{"id":42}');
  await assert.rejects(verifyLaunch(fields, bot, publicHex, now));
});

test('Auth reconciliation finds a concurrent first login, and never issues a session for a different account', async () => {
  const id = await accountId(identity);
  const user = { id, email: 'alias@telegram.invalid', app_metadata: { tinymist_telegram_id: '37', tinymist_name: 'Лис' } };
  let lists = 0, verifies = 0, takeover = false;
  const fetcher = async (url, opts) => {
    const path = new URL(url).pathname.replace('/auth/v1', '');
    const input = opts.body && JSON.parse(opts.body);
    assert.equal(opts.headers.apikey, path === '/verify' ? 'sb_publishable_test' : 'sb_secret_test');
    if (path === '/admin/users/' + id) {
      return lists++ ? Response.json(user) : Response.json({}, { status: 404 });
    }
    if (path === '/admin/users') {
      assert.equal(input.id, id);
      assert.equal(input.app_metadata.tinymist_telegram_id, '37');
      return Response.json({}, { status: 409 });
    }
    if (path === '/admin/generate_link') {
      assert.equal(input.email, user.email);
      return Response.json({ ...user, hashed_token: 'fixture', verification_type: 'magiclink' });
    }
    if (path === '/verify') {
      assert.equal(input.token_hash, 'fixture');
      if (!verifies++) return Response.json({ error_code: 'otp_expired' }, { status: 403 });
      return Response.json({ user: takeover ? { ...user, id: crypto.randomUUID() } : user,
        access_token: 'access', refresh_token: 'refresh', expires_in: 3600 });
    }
    assert.fail('Unexpected path ' + path);
  };
  const make = () => createSession(identity, 'https://test.invalid', 'sb_secret_test', 'sb_publishable_test', fetcher);
  assert.equal((await make()).user_id, id);
  user.email = 'changed@telegram.invalid';
  assert.equal((await make()).user_id, id);
  takeover = true;
  await assert.rejects(make(), /identity mismatch/);
  user.app_metadata.tinymist_telegram_id = '64';
  await assert.rejects(make(), /identity mismatch/);
});

test('public endpoint handles CORS, invalid launches and oversized bodies before Auth access', async () => {
  const issue = (method, body) => handleLogin(new Request('https://test.invalid', { method, body }), name =>
    name === 'TELEGRAM_BOT_TOKEN' ? bot : assert.fail('Invalid launch reached Auth'));
  assert.equal((await issue('OPTIONS')).status, 204);
  assert.equal((await issue('GET')).status, 405);
  const rejected = await issue('POST', 'invalid');
  assert.equal(rejected.status, 401);
  assert.equal(rejected.headers.get('Cache-Control'), 'no-store');
  assert.equal((await issue('POST', 'x'.repeat(17000))).status, 401);
});

const client = await readFile(new URL('../telegram-auth.js', import.meta.url), 'utf8');
test('browser reuses the same launch after reload, refreshes once across requests and isolates other launches', async () => {
  const store = new Map();
  let logins = 0, refreshes = 0, expired = false;
  const fetcher = async (url, { headers }) => {
    if (url.includes('/functions/')) {
      logins++;
      return Response.json({ user_id: 'u' + logins, publishable_key: 'pk', access_token: 'session' + logins, refresh_token: 'rt', expires_in: 3600 });
    }
    if (url.includes('/token?')) {
      refreshes++;
      return Response.json({ access_token: 'renewed', refresh_token: 'rt2', expires_in: 3600, user: { id: 'u1' } });
    }
    if (expired && headers.Authorization !== 'Bearer renewed') return Response.json({}, { status: 401 });
    if (url.includes('/refused')) return Response.json({ message: 'Отказ', code: '40001' }, { status: 500 });
    return Response.json({ ok: true });
  };
  const open = hash => {
    const window = { addEventListener() {} };
    vm.runInNewContext(client, { window, location: { hash }, URLSearchParams, TextEncoder, AbortController,
      crypto, document: { createElement: () => ({}), head: { appendChild() {} } },
      sessionStorage: { getItem: key => store.get(key) || null, setItem: (key, value) => store.set(key, value) },
      fetch: fetcher, setTimeout, clearTimeout });
    return window.TinymistTelegram.connect();
  };
  const launch = '#tgWebAppData=first';
  assert.equal(await open(''), null);
  await assert.rejects(open('#tgWebAppPlatform=android'), { status: 401 });
  const first = await open(launch);
  assert.equal(first.userId, 'u1');
  assert.equal((await open(launch)).userId, 'u1');
  assert.equal(logins, 1);
  expired = true;
  await Promise.all([first.rpc('read'), first.rpc('read')]);
  assert.equal(refreshes, 1);
  await assert.rejects(first.rpc('refused'), { status: 500, code: '40001' });
  assert.equal((await open('#tgWebAppData=second')).userId, 'u2');
  assert.equal(logins, 2);
});

test('Telegram bridge disables vertical dismissal where supported, including on SDK load', () => {
  for (const [supported, delayed] of [[true, false], [true, true], [false, false]]) {
    const calls = [];
    const webApp = {
      platform: 'ios',
      isVersionAtLeast: version => version === '7.7' && supported,
      disableVerticalSwipes: () => calls.push('disable'),
      ready: () => calls.push('ready'),
      expand: () => calls.push('expand')
    };
    const window = delayed ? {} : { Telegram: { WebApp: webApp } };
    vm.runInNewContext(client, {
      window, location: { hash: '#tgWebAppPlatform=ios' }, URLSearchParams,
      document: {
        readyState: 'complete',
        createElement: () => ({}),
        head: { appendChild(sdk) { window.Telegram = { WebApp: webApp }; sdk.onload(); } }
      }
    });
    assert.deepEqual(calls, supported ? ['disable', 'ready', 'expand'] : ['ready', 'expand']);
  }
});

test('private /start opens the production Mini App through a verified webhook', async () => {
  const { replyToBot } = await import('../supabase/functions/tinymist-bot/webhook.mjs');
  const issue = (chat, text, secret = 'fixture') => replyToBot(new Request('https://test.invalid', {
    method: 'POST', headers: { 'X-Telegram-Bot-Api-Secret-Token': secret },
    body: JSON.stringify({ message: { chat: { id: 33, type: chat }, text } })
  }), 'fixture');
  assert.equal((await issue('private', '/start', 'wrong')).status, 403);
  assert.equal((await issue('group', '/start')).status, 204);
  assert.equal((await issue('private', 'hello')).status, 204);
  const reply = await (await issue('private', '/start@tinymist_bot')).json();
  assert.equal(reply.chat_id, 33);
  assert.equal(reply.method, 'sendMessage');
  assert.equal(reply.reply_markup.inline_keyboard[0][0].web_app.url, 'https://tinymist.vercel.app/');
});
