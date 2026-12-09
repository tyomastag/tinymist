const encoder = new TextEncoder();
const telegramPublicKey = 'e7bf03a2fa4602af4580703d88dda5bb59f32ed8b02a56c187fe7d34caed242d';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store'
};
const hexBytes = hex => Uint8Array.from(hex.match(/../g), byte => parseInt(byte, 16));
const hmacKey = (raw, usage) => crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, [usage]);

class InvalidLaunch extends Error {}

// Telegram signs the HMAC with the bot token and the independent Ed25519
// signature with its production private key. Both cover this same launch.
export async function verifyLaunch(raw, botToken, publicKey = telegramPublicKey, now = Date.now()) {
  const params = new URLSearchParams(raw);
  const fields = [...params.keys()].sort();
  if (fields.some(key => !/^[a-zA-Z0-9_]+$/.test(key) || /[\r\n]/.test(params.get(key)))) throw new InvalidLaunch();
  const hash = params.get('hash') || '';
  const signature = params.get('signature') || '';
  if (new Set(fields).size !== fields.length || !/^[a-f0-9]{64}$/.test(hash) ||
      !/^[A-Za-z0-9_-]{86}(==)?$/.test(signature)) throw new InvalidLaunch();

  const authDate = params.get('auth_date') || '';
  const age = Math.floor(now / 1000) - Number(authDate);
  if (!/^\d{1,12}$/.test(authDate) || age < -30 || age > 300) throw new InvalidLaunch();

  const signedFields = fields.filter(key => key !== 'hash');
  const data = keys => keys.map(key => key + '=' + params.get(key)).join('\n');
  const root = await hmacKey(encoder.encode('WebAppData'), 'sign');
  const secret = await crypto.subtle.sign('HMAC', root, encoder.encode(botToken));
  const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret, 'verify'),
    hexBytes(hash), encoder.encode(data(signedFields)));
  if (!ok) throw new InvalidLaunch();

  const botId = botToken.split(':')[0];
  const proof = Uint8Array.from(atob(signature.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', hexBytes(publicKey), 'Ed25519', false, ['verify']);
  const message = botId + ':WebAppData\n' + data(signedFields.filter(field => field !== 'signature'));
  if (!await crypto.subtle.verify('Ed25519', key, proof, encoder.encode(message))) throw new InvalidLaunch();

  let user;
  try { user = JSON.parse(params.get('user')); } catch { throw new InvalidLaunch(); }
  if (!Number.isSafeInteger(user?.id) || user.id <= 0 || user.is_bot) throw new InvalidLaunch();
  const name = [user.first_name, user.last_name].filter(x => typeof x === 'string').join(' ')
    .replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 48);
  return { telegramId: String(user.id), botId, name: name || 'Призрак' };
}

// A stable primary key lets the same Telegram identity reopen its Auth user
// even when its email or display name changes or the bot token rotates.
export async function accountId({ botId, telegramId }) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',
    encoder.encode('tinymist.telegram.v1/' + botId + '/' + telegramId)));
  bytes[6] = (bytes[6] & 15) | 128; // UUIDv8 (application-defined SHA-256)
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = [...bytes.slice(0, 16)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

class AuthError extends Error {
  constructor(status, code) { super('Supabase Auth request failed'); this.status = status; this.code = code; }
}

export async function createSession(identity, url, adminKey, publicKey, fetcher = fetch) {
  async function auth(path, key, body, method = body ? 'POST' : 'GET') {
    const headers = { apikey: key, 'Content-Type': 'application/json' };
    if (!key.startsWith('sb_')) headers.Authorization = 'Bearer ' + key; // Legacy JWT keys
    const response = await fetcher(url + '/auth/v1' + path, { method, headers, body: body && JSON.stringify(body) });
    const data = await response.json();
    if (!response.ok) throw new AuthError(response.status, data.error_code || data.code);
    return data;
  }

  const id = await accountId(identity);
  const path = '/admin/users/' + id;
  const metadata = { tinymist_telegram_id: identity.telegramId, tinymist_name: identity.name };
  function assertIdentity(user) {
    if (user?.id !== id || user.app_metadata?.tinymist_telegram_id !== identity.telegramId)
      throw new Error('Telegram identity mismatch');
  }

  let user;
  try {
    user = await auth(path, adminKey);
  } catch (error) {
    if (error.status !== 404) throw error;
    try {
      // A random undeliverable alias cannot be claimed in advance by email signup.
      user = await auth('/admin/users', adminKey, {
        id, email: crypto.randomUUID() + '@telegram.invalid', email_confirm: true, app_metadata: metadata
      });
    } catch (createError) {
      // A concurrent login can win the UUID constraint; a lost response can
      // also follow a successful create. Reconcile by the same primary key.
      user = await auth(path, adminKey).catch(() => { throw createError; });
    }
  }
  assertIdentity(user);
  if (user.app_metadata.tinymist_name !== identity.name) {
    user = await auth(path, adminKey, { app_metadata: metadata }, 'PUT');
    assertIdentity(user);
  }
  for (let attempt = 0; ; attempt++) {
    const link = await auth('/admin/generate_link', adminKey, { email: user.email, type: 'magiclink' });
    assertIdentity(link);
    if (!link.hashed_token || link.verification_type !== 'magiclink') throw new Error('Invalid magic link');
    try {
      const session = await auth('/verify', publicKey, { type: 'magiclink', token_hash: link.hashed_token });
      assertIdentity(session.user);
      if (!session.access_token || !session.refresh_token || !(session.expires_in > 0)) throw new Error('Invalid session');
      return { user_id: id, access_token: session.access_token, refresh_token: session.refresh_token, expires_in: session.expires_in };
    } catch (error) {
      // GoTrue only keeps one outstanding link per identity. Another device
      // can replace it between generation and verification.
      if (attempt >= 2 || error.code !== 'otp_expired') throw error;
      await new Promise(resolve => setTimeout(resolve, 50 + Math.random() * 200));
    }
  }
}

async function launchBody(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new InvalidLaunch();
  const decoder = new TextDecoder();
  let bytes = 0, text = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return text + decoder.decode();
    bytes += value.byteLength;
    if (bytes > 16384) { await reader.cancel(); throw new InvalidLaunch(); }
    text += decoder.decode(value, { stream: true });
  }
}

export async function handleLogin(request, env) {
  const reply = (data, status) => Response.json(data, { status, headers: cors });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return reply({ error: 'Требуется POST.' }, 405);
  try {
    const token = env('TELEGRAM_BOT_TOKEN');
    if (!token) throw new Error('Missing configuration');
    const identity = await verifyLaunch(await launchBody(request), token);
    const key = (name, legacy) => JSON.parse(env(name) || '{}').default || env(legacy);
    const publicKey = key('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
    const adminKey = key('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
    const url = env('SUPABASE_URL');
    if (!adminKey || !url || !publicKey || publicKey === adminKey) throw new Error('Missing Auth configuration');
    const session = await createSession(identity, url, adminKey, publicKey);
    return reply({ ...session, publishable_key: publicKey }, 200);
  } catch (error) {
    if (error instanceof InvalidLaunch) return reply({ error: 'Данные входа устарели или недействительны. Откройте игру заново из Telegram.' }, 401);
    // Keep launch proofs, keys, OTPs, tokens, aliases and provider bodies out of logs.
    console.error('tinymist-telegram-auth failed', error instanceof AuthError ? error.status : 'server_error');
    return reply({ error: 'Сервис входа временно недоступен.' }, 503);
  }
}
