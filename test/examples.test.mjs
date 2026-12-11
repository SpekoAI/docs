import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buffer } from 'node:stream/consumers';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { WebSocketServer } from 'ws';

const execute = promisify(execFile);
const apiKey = 'fixture-workspace-key';
const pcm = Buffer.from([0, 0, 255, 127, 0, 128, 0, 0]);

function runExample(name, env, args = []) {
  const file = fileURLToPath(new URL('../public/examples/' + name + '.mjs', import.meta.url));
  return execute(process.execPath, [file, ...args], {
    env: { ...process.env, SPEKO_API_KEY: apiKey, ...env },
    timeout: 10_000, encoding: 'buffer',
  });
}

async function directory(t) {
  const path = await mkdtemp(join(tmpdir(), 'speko-example-'));
  t.after(() => rm(path, { recursive: true, force: true }));
  return path;
}

async function http(t, handler) {
  const server = createServer((req, res) => {
    handler(req, res).catch((error) => {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end(error.message);
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return 'http://127.0.0.1:' + server.address().port;
}

function json(res, value, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(value));
}

test('round trip wraps actual PCM as a WAV and transcribes those same bytes', async (t) => {
  const filename = join(await directory(t), 'test.wav');
  const keys = [];
  let uploaded;
  const origin = await http(t, async (req, res) => {
    assert.equal(req.method, 'POST');
    assert.equal(req.headers.authorization, 'Bearer ' + apiKey);
    keys.push(req.headers['idempotency-key']);
    const body = await buffer(req);
    if (req.url === '/v1/tts/speech') {
      const speech = JSON.parse(body);
      assert.deepEqual(speech.audio, { encoding: 'pcm_s16le', sample_rate_hz: 24000, channels: 1 });
      assert.equal(speech.input, 'Your book is ready for pickup.');
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Speko-Request-ID': 'req_speech',
        'Speko-Model': 'test-voice', 'Speko-Usage-Characters': '29' });
      res.end(pcm);
      return;
    }
    assert.equal(req.url, '/v1/stt/transcriptions');
    const form = await new Response(body, { headers: { 'Content-Type': req.headers['content-type'] } }).formData();
    assert.deepEqual([...form.keys()], ['request', 'audio']);
    assert.equal(form.get('request').type, 'application/json');
    assert.deepEqual(JSON.parse(await form.get('request').text()), { language: 'en', routing: { mode: 'auto' } });
    uploaded = Buffer.from(await form.get('audio').arrayBuffer());
    res.setHeader('Speko-Request-ID', 'req_transcribe');
    json(res, { text: 'Your book is ready for pickup.', route: { model: 'test-stt' }, usage: { duration_ms: 10 } });
  });
  const env = { SPEKO_ROUTER_URL: origin };
  const { stdout } = await runExample('router-round-trip', env, [filename]);
  assert(keys.every(Boolean));
  assert.equal(new Set(keys).size, 2);
  assert.match(stdout.toString(), /req_speech[\s\S]+req_transcribe[\s\S]+duration_ms/);
  const wav = await readFile(filename);
  assert.deepEqual(wav, uploaded);
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.readUInt32LE(4), wav.length - 8);
  assert.equal(wav.readUInt16LE(22), 1);
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.readUInt16LE(34), 16);
  assert.equal(wav.readUInt32LE(40), pcm.length);
  assert.deepEqual(wav.subarray(44), pcm);
  await assert.rejects(runExample('router-round-trip', env, [filename]), /EEXIST/);
  assert.equal(keys.length, 2);
});

test('round trip surfaces Router failures without leaving an empty audio file', async (t) => {
  const filename = join(await directory(t), 'failed.wav');
  const origin = await http(t, async (_req, res) => {
    json(res, { error: { code: 'insufficient_credit', request_id: 'req_failed' } }, 402);
  });
  await assert.rejects(runExample('router-round-trip', { SPEKO_ROUTER_URL: origin }, [filename]),
    /insufficient_credit req_failed/);
  await assert.rejects(readFile(filename), { code: 'ENOENT' });
});

test('knowledge upload uses exact bytes and upload headers, then follows the same document', async (t) => {
  const filename = join(await directory(t), 'policy.md');
  const contents = Buffer.from('## Saturday\nBring your café pickup number.\n');
  await writeFile(filename, contents);
  const calls = [];
  const store = await http(t, async (req, res) => {
    calls.push('upload');
    assert.equal(req.method, 'PUT');
    assert.equal(req.headers.authorization, undefined);
    assert.equal(req.headers['if-none-match'], '*');
    assert.equal(req.headers['content-type'], 'text/markdown');
    assert.deepEqual(await buffer(req), contents);
    res.end();
  });
  const path = '/v1/knowledge-bases/kb-example/documents';
  const origin = await http(t, async (req, res) => {
    calls.push(req.method + ' ' + req.url);
    assert.equal(req.headers.authorization, 'Bearer ' + apiKey);
    if (req.url === '/v1/knowledge-bases/default') {
      assert.deepEqual(JSON.parse(await buffer(req)), { agentId: 'agent-example' });
      return json(res, { id: 'kb-example' });
    }
    if (req.url === path) {
      assert.deepEqual(JSON.parse(await buffer(req)), {
        filename: 'policy.md', contentType: 'text/markdown', sizeBytes: contents.length,
      });
      return json(res, { document: { id: 'doc-example' }, upload: { method: 'PUT', url: store + '/once',
        headers: { 'Content-Type': 'text/markdown', 'If-None-Match': '*' } } }, 201);
    }
    if (req.url === path + '/doc-example/finalize') return json(res, { status: 'processing' }, 202);
    assert.equal(req.url, path + '/doc-example');
    json(res, { id: 'doc-example', status: 'ready', chunkCount: 1 });
  });
  const { stdout } = await runExample('upload-knowledge', { SPEKO_BASE_URL: origin, AGENT_ID: 'agent-example' }, [filename]);
  assert.match(stdout.toString(), /Ready: doc-example chunks: 1/);
  assert.deepEqual(calls, ['POST /v1/knowledge-bases/default', 'POST ' + path, 'upload',
    'POST ' + path + '/doc-example/finalize', 'GET ' + path + '/doc-example']);
});

async function speechSocket(t, responder) {
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const sent = [];
  server.on('connection', (socket, req) => {
    sent.push([req.url, req.headers.authorization, req.headers['idempotency-key']]);
    socket.on('message', data => {
      const frame = JSON.parse(data.toString());
      sent.push(frame);
      responder(socket, frame);
    });
  });
  return { origin: 'http://127.0.0.1:' + server.address().port, sent };
}

test('streaming speech separates binary from control frames and closes after the utterance', async (t) => {
  const { origin, sent } = await speechSocket(t, (socket, frame) => {
    const send = event => socket.send(JSON.stringify(event));
    if (frame.type === 'session.configure') {
      send({ type: 'session.ready', request_id: 'req_stream', audio: frame.audio });
    } else if (frame.type === 'input.commit') {
      send({ type: 'utterance.started', sequence: 1 });
      socket.send(pcm.subarray(0, 4));
      send({ type: 'usage.updated', usage: { characters: 29 } });
      socket.send(pcm.subarray(4));
      send({ type: 'utterance.done', sequence: 1 });
    } else if (frame.type === 'session.close') {
      send({ type: 'session.closed', usage: { characters: 29 } });
    }
  });
  const { stdout, stderr } = await runExample('stream-speech', { SPEKO_ROUTER_URL: origin });
  assert.deepEqual(stdout, pcm);
  assert.match(stderr.toString(), /req_stream[\s\S]+characters/);
  assert.equal(sent[0][0], '/v1/tts/stream');
  assert.equal(sent[0][1], 'Bearer ' + apiKey);
  assert(sent[0][2]);
  assert.deepEqual(sent.slice(1).map(x => x.type), [
    'session.configure', 'input.append', 'input.append', 'input.commit', 'session.close',
  ]);
});

test('streaming speech rejects a premature close instead of emitting partial audio', async (t) => {
  const { origin } = await speechSocket(t, (socket, frame) => {
    if (frame.type === 'session.configure') {
      socket.send(JSON.stringify({ type: 'session.ready', request_id: 'req_interrupted', audio: frame.audio }));
    } else if (frame.type === 'input.commit') {
      socket.send(pcm);
      socket.close();
    }
  });
  await assert.rejects(runExample('stream-speech', { SPEKO_ROUTER_URL: origin }), (error) => {
    assert.equal(error.stdout.length, 0);
    return /before session.closed/.test(error.message);
  });
});
