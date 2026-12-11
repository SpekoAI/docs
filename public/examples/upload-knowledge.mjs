import { readFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const origin = process.env.SPEKO_BASE_URL || 'https://api.speko.com';
const key = process.env.SPEKO_API_KEY;
const agentId = process.env.AGENT_ID;
const filename = process.argv[2];
if (!key || !agentId || !filename) {
  throw new Error('Set SPEKO_API_KEY and AGENT_ID, then run: node upload-knowledge.mjs file.md');
}
const types = { '.md': 'text/markdown', '.markdown': 'text/markdown', '.txt': 'text/plain' };
const contentType = types[extname(filename).toLowerCase()];
if (!contentType) throw new Error('Choose a UTF-8 .md, .markdown or .txt file.');
const bytes = await readFile(filename);
if (!bytes.length || bytes.length > 50 * 1024 * 1024) throw new Error('Choose a nonempty file up to 50 MiB.');
new TextDecoder('utf-8', { fatal: true }).decode(bytes);

async function api(path, method = 'GET', body) {
  const headers = { Authorization: 'Bearer ' + key };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(new URL(path, origin), {
    method, headers, body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(method + ' ' + path + ': HTTP ' + res.status + ' ' + await res.text());
  return res.json();
}

const base = await api('/v1/knowledge-bases/default', 'POST', { agentId });
const documents = '/v1/knowledge-bases/' + encodeURIComponent(base.id) + '/documents';
const { document, upload } = await api(documents, 'POST', {
  filename: basename(filename), contentType, sizeBytes: bytes.byteLength,
});
const path = documents + '/' + encodeURIComponent(document.id);
console.log('Knowledge base:', base.id, 'document:', document.id, 'status URL:', new URL(path, origin).href);

// The upload URL has its own authorization. Send exactly its returned headers.
const uploaded = await fetch(upload.url, {
  method: upload.method, headers: upload.headers, body: bytes,
  redirect: 'error', signal: AbortSignal.timeout(90_000),
});
if (!uploaded.ok) throw new Error('File upload returned HTTP ' + uploaded.status);

let state = await api(path + '/finalize', 'POST');
const deadline = Date.now() + 120_000;
while (state.status === 'pending' || state.status === 'processing') {
  if (Date.now() >= deadline) throw new Error('Still processing. Check the status URL above.');
  await wait(2_000);
  state = await api(path);
}
if (state.status !== 'ready') throw new Error(state.errorMessage || ('Document ended with status ' + state.status));
console.log('Ready:', state.id, 'chunks:', state.chunkCount);
