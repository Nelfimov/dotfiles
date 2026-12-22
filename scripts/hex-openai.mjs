#!/usr/bin/env node
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

const exec = promisify(execFile);
const limit = 25 * 1024 * 1024;
const formats = ['json', 'text'];
const extensions = ['.wav', '.m4a', '.mp4', '.mov', '.caf', '.aiff', '.aif', '.mp3', '.flac', '.ogg', '.webm'];

function sendJson(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(data));
}

function error(res, status, message) {
  sendJson(res, status, { error: { message, type: 'invalid_request_error' } });
}

export function createAdapter(
  run = async (...args) => (await exec('hex', args, { timeout: 300_000, maxBuffer: 1_024 * 1_024 })).stdout,
) {
  // Cache briefly: hex model list spawns a subprocess per request.
  let catalogCache = null;
  const catalog = () => {
    const now = Date.now();
    if (catalogCache && now - catalogCache.at < 5_000) return catalogCache.promise;
    const promise = (async () => {
      const data = JSON.parse(await run('model', 'list', '--json'));
      if (!Array.isArray(data.models)) throw new Error('Invalid catalog');
      return data.models.filter((model) => model.installed);
    })();
    catalogCache = { at: now, promise };
    promise.catch(() => { if (catalogCache?.promise === promise) catalogCache = null; });
    return promise;
  };

  const handleHealth = (_req, res) => {
    res.writeHead(200);
    res.end();
  };

  const handleModels = async (_req, res) => {
    const models = await catalog();
    sendJson(res, 200, {
      object: 'list',
      data: models.map(({ id }) => ({ id, object: 'model', created: 0, owned_by: 'hex' })),
    });
  };

  const handleTranscribe = async (req, res) => {
    if (!req.headers['content-type']?.toLowerCase().startsWith('multipart/form-data;'))
      return error(res, 400, 'Expected multipart/form-data');
    const chunks = [];
    let size = 0;
    let tooBig = false;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit) { tooBig = true; break; }
      chunks.push(chunk);
    }
    if (tooBig) return error(res, 413, 'Request exceeds 25 MiB');
    let form;
    try {
      form = await new Request('http://localhost', {
        method: 'POST',
        headers: { 'content-type': req.headers['content-type'] },
        body: Buffer.concat(chunks),
      }).formData();
    } catch {
      return error(res, 400, 'Invalid multipart body');
    }
    const allowed = new Set(['file', 'model', 'language', 'context', 'response_format']);
    for (const [key, value] of form) {
      if (!allowed.has(key) || (key !== 'file' && typeof value !== 'string') || form.getAll(key).length !== 1)
        return error(res, 400, `Unsupported or repeated field: ${key}`);
    }
    const file = form.get('file');
    const model = form.get('model');
    const language = form.get('language');
    const format = form.get('response_format') || 'json';
    if (
      !(file instanceof File) || !file.size ||
      (model !== null && !model) ||
      (language !== null && !/^[a-z]{2,3}$/.test(language))
    )
      return error(res, 400, 'A nonempty file and valid model and language are required');
    if (!formats.includes(format)) return error(res, 400, 'Supported response formats: json, text');
    const extension = extname(file.name).toLowerCase();
    if (!extensions.includes(extension)) return error(res, 400, 'Unsupported audio file extension');
    if (model && !(await catalog()).some((item) => item.id === model))
      return error(res, 400, 'Model is not installed');
    const dir = await mkdtemp(join(tmpdir(), 'hex-adapter-'));
    try {
      const filePath = join(dir, `audio${extension}`);
      await writeFile(filePath, Buffer.from(await file.arrayBuffer()), { mode: 0o600 });
      const args = ['transcribe', filePath, '--json'];
      if (model) args.push('--model', model);
      if (language) args.push('--language', language);
      const text = await transcribe(run, args);
      if (format === 'text') {
        res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
        return res.end(text);
      }
      return sendJson(res, 200, { text });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  };

  return http.createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    const started = Date.now();
    res.on('finish', () =>
      console.log(`hex-adapter ${req.method} ${path} ${res.statusCode} ${Date.now() - started}ms`),
    );
    try {
      if (req.method === 'GET' && path === '/health') return handleHealth(req, res);
      if (req.method === 'GET' && path === '/v1/models') return await handleModels(req, res);
      if (req.method === 'POST' && path === '/v1/audio/transcriptions')
        return await handleTranscribe(req, res);
      return error(res, 404, 'Not found');
    } catch (err) {
      console.error(`hex-adapter exception: ${err.name}`);
      if (!res.headersSent) error(res, 502, 'Hex unavailable or transcription failed');
      else res.destroy();
    }
  });
}

async function transcribe(run, args) {
  let data;
  try {
    data = JSON.parse(await run(...args));
  } catch (err) {
    // Hex reports silent recordings as an error with a dedicated code.
    let code;
    try { code = JSON.parse(err.stdout).code; } catch {}
    if (code !== 'no-speech') throw err;
    data = { status: 'transcript', text: '' };
  }
  if (data.status !== 'transcript' || typeof data.text !== 'string')
    throw new Error('Invalid transcription');
  return data.text;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createAdapter().listen(8979, '0.0.0.0', () => console.log('Hex adapter listening on 0.0.0.0:8979'));
}
