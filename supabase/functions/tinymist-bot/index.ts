import { replyToBot } from './webhook.mjs';

Deno.serve((request: Request) => replyToBot(request, Deno.env.get('TELEGRAM_WEBHOOK_SECRET')));
