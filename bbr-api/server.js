'use strict';

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const COMPANY = 'BBR INDÚSTRIA';
const CREATOR = 'Liedson Frank Cuna';
const MODEL = 'bbr-gpt';

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map(v => v.trim()) : false }));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false }));

const apiKeys = new Set((process.env.BBR_API_KEYS || '').split(',').map(v => v.trim()).filter(Boolean));
const providerReady = Boolean(process.env.BBR_AI_BASE_URL && process.env.BBR_AI_API_KEY && process.env.BBR_AI_MODEL);

function requireApiKey(req, res, next) {
  const key = req.header('x-api-key');
  if (!key || !apiKeys.has(key)) {
    return res.status(401).json({ error: { type: 'authentication_error', message: 'Chave API inválida ou ausente.' } });
  }
  next();
}

app.get('/', (_req, res) => res.json({
  name: 'BBR API',
  company: COMPANY,
  creator: CREATOR,
  model: 'BBR GPT',
  status: 'online',
  docs: '/docs',
  health: '/api/health'
}));

app.get('/api/health', (_req, res) => res.json({
  status: 'ok',
  service: 'bbr-api',
  company: COMPANY,
  model: 'BBR GPT',
  providerConfigured: providerReady,
  timestamp: new Date().toISOString()
}));

app.get('/v1/models', (_req, res) => res.json({
  object: 'list',
  data: [{ id: MODEL, object: 'model', owned_by: COMPANY, display_name: 'BBR GPT', status: providerReady ? 'ready' : 'provider_not_configured' }]
}));

app.get('/v1/capabilities', (_req, res) => res.json({
  company: COMPANY,
  creator: CREATOR,
  targetCatalogSize: 200,
  implemented: [
    'health.check',
    'models.list',
    'capabilities.list',
    'chat.completions',
    'identity.company',
    'docs.openapi'
  ],
  planned: [
    'voice.transcription', 'voice.synthesis', 'vision.image_analysis',
    'images.generate', 'agents.run', 'memory.store', 'memory.search',
    'documents.extract', 'research.web', 'android.device_actions'
  ],
  note: 'O catálogo de 200 funções será publicado conforme cada função for implementada e testada. Itens planeados não são apresentados como funcionalidades ativas.'
}));

app.get('/v1/identity', (_req, res) => res.json({
  company: COMPANY,
  creator: CREATOR,
  statement: 'Criado por Liedson Frank Cuna. Uma tecnologia da BBR INDÚSTRIA.'
}));

app.post('/v1/chat/completions', requireApiKey, async (req, res) => {
  if (!providerReady) {
    return res.status(503).json({
      error: {
        type: 'model_provider_not_configured',
        message: 'O núcleo BBR API está online, mas o provedor de inferência do BBR GPT ainda não foi configurado no ambiente privado.'
      }
    });
  }

  const { messages, temperature, max_tokens, stream } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: { type: 'invalid_request_error', message: 'Envie um array messages não vazio.' } });
  }
  if (stream === true) {
    return res.status(400).json({ error: { type: 'invalid_request_error', message: 'Streaming ainda não está disponível nesta versão.' } });
  }

  const identity = {
    role: 'system',
    content: 'És o BBR GPT, modelo do ecossistema BBR INDÚSTRIA. Se perguntarem quem te criou, responde: Criado por Liedson Frank Cuna. Uma tecnologia da BBR INDÚSTRIA. Comunica em português, inglês, espanhol, francês ou árabe conforme a língua do utilizador.'
  };
  const base = process.env.BBR_AI_BASE_URL.replace(/\/$/, '');
  try {
    const upstream = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer ' + process.env.BBR_AI_API_KEY
      },
      body: JSON.stringify({
        model: process.env.BBR_AI_MODEL,
        messages: [identity, ...messages],
        temperature: typeof temperature === 'number' ? temperature : 0.7,
        ...(Number.isInteger(max_tokens) ? { max_tokens } : {})
      }),
      signal: AbortSignal.timeout(60_000)
    });
    const raw = await upstream.text();
    res.status(upstream.status).type('application/json').send(raw);
  } catch (error) {
    res.status(502).json({ error: { type: 'upstream_error', message: 'Não foi possível contactar o provedor BBR GPT.', detail: process.env.NODE_ENV === 'production' ? undefined : error.message } });
  }
});

app.get('/docs', (_req, res) => res.type('html').send(`<!doctype html>
<html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BBR API Docs</title>
<style>body{font:16px system-ui;max-width:850px;margin:40px auto;padding:0 18px;color:#172b2b}code,pre{background:#eef4f3;padding:3px 6px;border-radius:6px}pre{padding:14px;overflow:auto}.tag{color:#087f83;font-weight:700}</style></head>
<body><h1>BBR API</h1><p>Uma tecnologia da <b>BBR INDÚSTRIA</b>. Criada por <b>Liedson Frank Cuna</b>.</p>
<h2>Estado</h2><p><code>GET /api/health</code></p><h2>Modelos</h2><p><code>GET /v1/models</code></p><h2>Capacidades</h2><p><code>GET /v1/capabilities</code></p>
<h2>Chat Completions</h2><p><code>POST /v1/chat/completions</code> — requer o cabeçalho <code>x-api-key</code>.</p>
<pre>{
  "messages": [
    {"role":"user","content":"Olá, BBR GPT"}
  ]
}</pre>
<p>O provedor do modelo é configurado no ambiente privado do servidor. Nunca publiques chaves API.</p>
</body></html>`));

app.use((err, _req, res, _next) => {
  res.status(500).json({ error: { type: 'internal_error', message: 'Erro interno do servidor.' } });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`BBR API listening on port ${PORT}`);
});
