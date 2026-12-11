import { randomUUID } from 'node:crypto';
import WebSocket from 'ws';

const key = process.env.SPEKO_API_KEY;
if (!key) throw new Error('Set SPEKO_API_KEY before opening a stream.');
const url = new URL('/v1/tts/stream', process.env.SPEKO_ROUTER_URL || 'https://router.speko.dev');
url.protocol = url.protocol === 'http:' ? 'ws:' : 'wss:';
const audio = { encoding: 'pcm_s16le', sample_rate_hz: 24000, channels: 1 };

function synthesize() {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url, {
      headers: { Authorization: 'Bearer ' + key, 'Idempotency-Key': randomUUID() },
      handshakeTimeout: 15_000,
    });
    const chunks = [];
    let sequence;
    let utteranceComplete = false;
    let bytes = 0;
    const timer = setTimeout(() => fail(new Error('Timed out waiting for the speech session.')), 60_000);
    const send = (frame) => socket.send(JSON.stringify(frame));
    function fail(error) {
      clearTimeout(timer);
      reject(error);
      socket.terminate();
    }

    socket.on('error', fail);
    socket.on('close', () => {
      clearTimeout(timer);
      reject(new Error('Connection closed before session.closed.'));
    });
    socket.on('open', () => send({
      type: 'session.configure', routing: { mode: 'auto' }, language: 'en', audio,
    }));
    socket.on('message', (data, isBinary) => {
      try {
        if (isBinary) {
          bytes += data.length;
          if (bytes > 5 * 1024 * 1024) throw new Error('Audio exceeds this short example’s buffer.');
          chunks.push(data);
          return;
        }
        const event = JSON.parse(data.toString());
        switch (event.type) {
          case 'session.ready':
            console.error('Request ID:', event.request_id);
            if (event.audio.encoding !== audio.encoding ||
                event.audio.sample_rate_hz !== audio.sample_rate_hz || event.audio.channels !== audio.channels) {
              throw new Error('The negotiated audio format differs from the expected playback format.');
            }
            send({ type: 'input.append', text: 'Your book is ' });
            send({ type: 'input.append', text: 'ready for pickup.' });
            send({ type: 'input.commit' });
            break;
          case 'utterance.started':
            sequence = event.sequence;
            break;
          case 'utterance.done':
            if (sequence === undefined || event.sequence !== sequence) throw new Error('Unexpected utterance sequence.');
            utteranceComplete = true;
            send({ type: 'session.close' });
            break;
          case 'session.closed':
            if (!utteranceComplete || !bytes || bytes % 2) throw new Error('Incomplete PCM utterance.');
            console.error('Usage:', JSON.stringify(event.usage));
            clearTimeout(timer);
            resolve(Buffer.concat(chunks));
            socket.close();
            break;
          case 'error':
            throw new Error([event.error.code, event.error.hint, event.error.request_id].filter(Boolean).join(' '));
        }
      } catch (error) {
        fail(error);
      }
    });
  });
}

// Keep stdout binary so callers can pipe the finished utterance to a player.
process.stdout.write(await synthesize());
