(() => {
  'use strict';
  const base = 'https://zwinytfcaerbqrolatem.supabase.co';
  const storageKey = 'tinymist.telegram.session.v1';
  const launch = new URLSearchParams(location.hash.slice(1));
  const app = window.Telegram?.WebApp;
  const initData = launch.get('tgWebAppData') || app?.initData;
  const inTelegram = !!(initData || launch.has('tgWebAppVersion') || launch.has('tgWebAppPlatform') ||
    window.TelegramWebviewProxy || (app?.platform && app.platform !== 'unknown'));

  if (inTelegram) {
    const ready = () => {
      const webApp = window.Telegram?.WebApp;
      if (!webApp) return;
      if (webApp.isVersionAtLeast?.('7.7') !== false) webApp.disableVerticalSwipes?.();
      webApp.ready();
      webApp.expand();
    };
    if (app) ready();
    else {
      const sdk = document.createElement('script');
      sdk.src = 'https://telegram.org/js/telegram-web-app.js';
      sdk.onload = ready;
      // Game startup uses window.load. A slow external SDK must not delay the
      // launch exchange, which already has Telegram's signed URL parameter.
      const loadSdk = () => document.head.appendChild(sdk);
      if (document.readyState === 'complete') loadSdk();
      else window.addEventListener('load', loadSdk, { once: true });
    }
  }

  function failure(status, message, code) {
    return Object.assign(new Error(message), { status, code });
  }

  async function post(path, headers, body) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(base + path, { method: 'POST', headers, body, signal: controller.signal, cache: 'no-store' });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw failure(response.status, result?.message || result?.error_description || result?.error || 'The game service is unavailable.', result?.code);
      return result;
    } catch (error) {
      if (typeof error.status === 'number') throw error;
      throw failure(0, 'Could not reach the game server.');
    } finally { clearTimeout(timeout); }
  }

  async function connect() {
    if (!inTelegram) return null;
    if (!initData) throw failure(401, 'Use the Play button in the Telegram bot to open TinyMist.');
    // Use this tab's session only when it was issued for this exact launch.
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(initData)));
    const launchId = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
    let session, renewing;
    function remember(value) {
      session = value;
      try { sessionStorage.setItem(storageKey, JSON.stringify(value)); } catch {}
    }
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey));
      if (saved?.launchId === launchId && saved.user_id && saved.publishable_key && saved.refresh_token) session = saved;
    } catch {}

    async function exchange() {
      const data = await post('/functions/v1/tinymist-telegram-auth', { 'Content-Type': 'text/plain;charset=UTF-8' }, initData);
      if (!data?.user_id || !data.publishable_key || !data.access_token || !data.refresh_token || !(data.expires_in > 0))
        throw failure(503, 'Sign-in returned an incomplete session.');
      if (session && data.user_id !== session.user_id) throw failure(401, 'Reopen TinyMist from Telegram.');
      remember({ ...data, launchId, expiresAt: Date.now() + data.expires_in * 1000 });
    }
    async function refresh() {
      let data;
      try {
        data = await post('/auth/v1/token?grant_type=refresh_token',
          { apikey: session.publishable_key, 'Content-Type': 'application/json' },
          JSON.stringify({ refresh_token: session.refresh_token }));
      } catch (error) {
        if (error.status !== 400 && error.status !== 401 && error.status !== 403) throw error;
        await exchange();
        return;
      }
      if (!data?.access_token || !data.refresh_token || !(data.expires_in > 0) || data.user?.id !== session.user_id)
        throw failure(401, 'Reopen TinyMist from Telegram.');
      remember({ ...session, access_token: data.access_token, refresh_token: data.refresh_token,
        expiresAt: Date.now() + data.expires_in * 1000 });
    }
    async function validSession(force = false) {
      if (!force && session && session.expiresAt > Date.now() + 45000) return;
      if (!renewing) renewing = (session ? refresh() : exchange()).finally(() => { renewing = null; });
      await renewing;
    }
    await validSession();
    return {
      userId: session.user_id,
      async rpc(name, args = {}) {
        await validSession();
        const token = session.access_token;
        const request = () => post('/rest/v1/rpc/' + encodeURIComponent(name), {
          apikey: session.publishable_key, Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json'
        }, JSON.stringify(args));
        try { return await request(); }
        catch (error) {
          if (error.status !== 401) throw error;
          if (token === session.access_token) await validSession(true);
          return await request();
        }
      }
    };
  }
  window.TinymistTelegram = { connect };
})();
