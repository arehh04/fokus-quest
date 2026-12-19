// Fokus Quest API (thin, dependency-free). Holds the Nebius key and runs the Coach Agent's
// optional LLM re-wording behind a safety filter. Start with: npm run api
import http from 'node:http';
import { checkBase } from './safety.mjs';
import { llmConfig, llmStatus, rephrase } from './llm.mjs';

const MAX_BODY = 2048;
const RATE_LIMIT = 30; // requests per minute per client address
const hits = new Map();

function send(res, status, body) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(json);
}

function limited(address) {
  const now = Date.now();
  const recent = (hits.get(address) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(address, recent);
  return recent.length > RATE_LIMIT;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('body too large'), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(Object.assign(new Error('invalid JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

export function createServer(env = process.env) {
  const cfg = llmConfig(env);
  return http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    try {
      if (req.method === 'GET' && url.pathname === '/api/health') return send(res, 200, { status: 'ok' });
      if (req.method === 'GET' && url.pathname === '/api/llm/status') return send(res, 200, llmStatus(cfg));

      if (req.method === 'POST' && url.pathname === '/api/coach/rephrase') {
        if (limited(req.socket.remoteAddress ?? 'unknown')) {
          return send(res, 429, { error: { code: 'RATE_LIMITED', message: 'Too many requests' } });
        }
        const body = await readJson(req);
        const allowed = new Set(['context', 'text']);
        if (Object.keys(body).some((k) => !allowed.has(k))) {
          return send(res, 400, { error: { code: 'VALIDATION_ERROR', message: 'Only context and text are accepted' } });
        }
        const problem = checkBase(body.context, body.text);
        if (problem) return send(res, 400, { error: { code: 'VALIDATION_ERROR', message: problem } });
        const result = await rephrase(cfg, body.context, body.text);
        // Log only the outcome, never the text or any client detail.
        console.log(`[coach] ${body.context} -> ${result.source}${result.reason ? ` (${result.reason})` : ''}`);
        return send(res, 200, result);
      }

      return send(res, 404, { error: { code: 'NOT_FOUND', message: 'Not found' } });
    } catch (err) {
      return send(res, err.status ?? 500, { error: { code: 'BAD_REQUEST', message: err.message ?? 'Error' } });
    }
  });
}

