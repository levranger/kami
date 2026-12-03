import test from 'node:test';
import assert from 'node:assert/strict';
import { submitBotoxRequest, type BotoxRequestInput } from '../src/google-ads-flows/botox/lib/bookingApi';

test('Botox form only confirms an explicitly accepted request', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ success: true }), { status: 200 });
    assert.match((await submitBotoxRequest({} as BotoxRequestInput)).requestId, /^btxreq_/);
    for (const [status, body] of [[503, { success: false }], [200, { success: false }], [200, {}]] as const) {
      globalThis.fetch = async () => new Response(JSON.stringify(body), { status });
      await assert.rejects(submitBotoxRequest({} as BotoxRequestInput));
    }
    globalThis.fetch = async () => new Response('invalid', { status: 200 });
    await assert.rejects(submitBotoxRequest({} as BotoxRequestInput));
  } finally { globalThis.fetch = original; }
});
