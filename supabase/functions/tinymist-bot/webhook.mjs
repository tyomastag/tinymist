export async function replyToBot(request, secret) {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  if (!secret || request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== secret) {
    return new Response(null, { status: 403 });
  }
  let update;
  try { update = await request.json(); } catch { return new Response(null, { status: 400 }); }
  const msg = update?.message;
  if (msg?.chat?.type !== 'private' || msg.from?.is_bot || !Number.isSafeInteger(msg.chat.id) ||
      !/^\/start(?:@tinymist_bot)?(?:\s|$)/i.test(msg.text || '')) {
    return new Response(null, { status: 204 });
  }
  // Telegram executes this Bot API method as the webhook response.
  return Response.json({
    method: 'sendMessage', chat_id: msg.chat.id,
    text: 'Добро пожаловать в Сумеречный Дозор. Откройте игру, чтобы войти в общий мир.',
    reply_markup: { inline_keyboard: [[{
      text: 'Играть', web_app: { url: 'https://tinymist.vercel.app/' }
    }]] }
  });
}
