import { randomUUID } from 'node:crypto';
import { open, unlink } from 'node:fs/promises';

const origin = process.env.SPEKO_ROUTER_URL || 'https://router.speko.dev';
const key = process.env.SPEKO_API_KEY;
if (!key) throw new Error('Set SPEKO_API_KEY to a server-side execution key.');
const filename = process.argv[2] || 'pickup.wav';
const sampleRate = 24_000;

async function post(path, body, contentType) {
  const headers = {
    Authorization: 'Bearer ' + key,
    'Idempotency-Key': randomUUID(),
  };
  if (contentType) headers['Content-Type'] = contentType;
  const response = await fetch(new URL(path, origin), {
    method: 'POST', headers, body, redirect: 'error', signal: AbortSignal.timeout(90_000),
  });
  console.log(path, 'request ID:', response.headers.get('Speko-Request-ID') || 'unavailable');
  if (!response.ok) {
    const error = (await response.json().catch(() => ({}))).error;
    throw new Error([response.status, error?.code, error?.message, error?.hint, error?.request_id]
      .filter(Boolean).join(' '));
  }
  return response;
}

function makeWav(pcm) {
  if (!pcm.length || pcm.length % 2 !== 0) throw new Error('Expected whole 16-bit PCM samples.');
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(pcm.length + 36, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);          // PCM format chunk length
  header.writeUInt16LE(1, 20);           // Linear PCM
  header.writeUInt16LE(1, 22);           // Mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);           // Bytes per frame
  header.writeUInt16LE(16, 34);          // Bits per sample
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

const output = await open(filename, 'wx');
let wav;
try {
  const response = await post('/v1/tts/speech', JSON.stringify({
    input: 'Your book is ready for pickup.',
    language: 'en',
    routing: { mode: 'auto' },
    audio: { encoding: 'pcm_s16le', sample_rate_hz: sampleRate, channels: 1 },
  }), 'application/json');
  wav = makeWav(Buffer.from(await response.arrayBuffer()));
  await output.writeFile(wav);
  console.log('Saved', filename, 'using', response.headers.get('Speko-Model'),
    '· characters:', response.headers.get('Speko-Usage-Characters'));
} catch (error) {
  await unlink(filename);
  throw error;
} finally {
  await output.close();
}

const form = new FormData();
form.append('request', new Blob([JSON.stringify({ language: 'en', routing: { mode: 'auto' } })],
  { type: 'application/json' }), 'request.json');
form.append('audio', new Blob([wav], { type: 'application/octet-stream' }), 'pickup.wav');
const transcript = await (await post('/v1/stt/transcriptions', form)).json();
console.log(JSON.stringify({ text: transcript.text, route: transcript.route, usage: transcript.usage }, null, 2));
