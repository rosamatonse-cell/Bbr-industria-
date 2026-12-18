'use strict';
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const crypto = require('node:crypto');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const COMPANY = 'BBR INDÚSTRIA';
const CREATOR = 'Liedson Frank Cuna';
const AI_BASE_URL = (process.env.BBR_AI_BASE_URL || process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\\/$/, '');
const AI_API_KEY = process.env.BBR_AI_API_KEY || process.env.OPENROUTER_API_KEY || '';
const MODEL = process.env.BBR_AI_MODEL || process.env.OPENROUTER_MODEL || 'openai/gpt-oss-20b';
const SB_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SB_ANON = process.env.SUPABASE_ANON_KEY || '';
const SB_SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const dbReady = Boolean(SB_URL && SB_ANON && SB_SERVICE);
const aiReady = Boolean(AI_API_KEY && MODEL);
const staticKeys = new Set((process.env.BBR_API_KEYS || '').split(',').map(x => x.trim()).filter(Boolean));
const hash = x => crypto.createHash('sha256').update(x).digest('hex');

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map(x => x.trim()) : false }));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: 60000, limit: 90, standardHeaders: 'draft-7', legacyHeaders: false }));

async function db(path, method, body, prefer) {
  if (!dbReady) throw new Error('Supabase service key missing');
  const r = await fetch(SB_URL + '/rest/v1/' + path, {
    method: method || 'GET',
    headers: {
      apikey: SB_SERVICE,
      authorization: 'Bearer ' + SB_SERVICE,
      'content-type': 'application/json',
      ...(prefer ? { Prefer: prefer } : {})
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(15000)
  });
  const raw = await r.text();
  if (!r.ok) throw new Error('DB ' + r.status + ': ' + raw.slice(0, 250));
  return raw ? JSON.parse(raw) : [];
}

async function getUser(token) {
  if (!SB_URL || !SB_ANON || !token) return null;
  const r = await fetch(SB_URL + '/auth/v1/user', {
    headers: { apikey: SB_ANON, authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(12000)
  });
  return r.ok ? r.json() : null;
}

async function account(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const user = await getUser(token);
  if (!user || !user.id) return null;
  if (!dbReady) throw new Error('Supabase service key missing');
  let rows = await db('bbr_api_profiles?user_id=eq.' + encodeURIComponent(user.id) + '&select=user_id,display_name,role,created_at');
  let profile = rows[0];
  if (!profile) {
    const isAdmin = Boolean(process.env.BBR_ADMIN_EMAIL && user.email &&
      user.email.toLowerCase() === process.env.BBR_ADMIN_EMAIL.toLowerCase());
    const made = await db('bbr_api_profiles', 'POST', [{
      user_id: user.id,
      display_name: user.user_metadata && user.user_metadata.display_name || user.email || 'Developer',
      role: isAdmin ? 'admin' : 'developer'
    }], 'return=representation');
    profile = made[0];
  }
  return { user, profile };
}

function needAccount(req, res, next) {
  account(req).then(a => {
    if (!a) return res.status(401).json({ error: { message: 'Inicia sessão para continuar.' } });
    req.account = a;
    next();
  }).catch(() => res.status(503).json({ error: { message: 'Configuração segura do Supabase incompleta no servidor.' } }));
}
function needAdmin(req, res, next) {
  if (!req.account || req.account.profile.role !== 'admin') return res.status(403).json({ error: { message: 'Acesso reservado ao administrador.' } });
  next();
}

async function needApiKey(req, res, next) {
  const key = req.header('x-api-key');
  if (!key) return res.status(401).json({ error: { type: 'authentication_error', message: 'Chave API ausente.' } });
  if (staticKeys.has(key)) {
    req.apiIdentity = { user_id: null, api_key_id: null };
    return next();
  }
  if (!dbReady) return res.status(401).json({ error: { type: 'authentication_error', message: 'Chave API inválida.' } });
  try {
    const rows = await db('bbr_api_keys?key_hash=eq.' + hash(key) + '&revoked_at=is.null&select=id,user_id');
    if (!rows.length) return res.status(401).json({ error: { type: 'authentication_error', message: 'Chave API inválida ou revogada.' } });
    req.apiIdentity = { user_id: rows[0].user_id, api_key_id: rows[0].id };
    db('bbr_api_keys?id=eq.' + rows[0].id, 'PATCH', { last_used_at: new Date().toISOString() }).catch(() => {});
    next();
  } catch {
    res.status(503).json({ error: { type: 'database_unavailable', message: 'Falha ao validar a chave.' } });
  }
}

app.get('/', (_q, s) => s.json({
  name: 'BBR API', company: COMPANY, creator: CREATOR, model: 'BBR GPT',
  status: 'online', docs: '/docs', developers: '/developers', admin: '/admin', health: '/api/health'
}));
app.get('/api/health', (_q, s) => s.json({
  status: 'ok', service: 'bbr-api', company: COMPANY, model: 'BBR GPT',
  databaseConfigured: dbReady, providerConfigured: aiReady, timestamp: new Date().toISOString()
}));
app.get('/v1/models', (_q, s) => s.json({
  object: 'list',
  data: [{ id: 'bbr-gpt', object: 'model', owned_by: COMPANY, display_name: 'BBR GPT', status: aiReady ? 'ready' : 'provider_not_configured' }]
}));
app.get('/v1/identity', (_q, s) => s.json({
  company: COMPANY, creator: CREATOR,
  statement: 'Criado por Liedson Frank Cuna. Uma tecnologia da BBR INDÚSTRIA.'
}));
app.get('/v1/capabilities', (_q, s) => s.json({
  company: COMPANY, creator: CREATOR, targetCatalogSize: 200,
  implemented: ['health.check','models.list','identity.company','capabilities.list','chat.completions'],
  planned: ['developer.auth','developer.keys.create','developer.keys.revoke','developer.usage.read','admin.overview','voice.transcription','voice.synthesis','vision.image_analysis','images.generate','agents.run','memory.store','memory.search','documents.extract','research.web','android.device_actions'],
  note: 'Só funções implementadas e verificadas são apresentadas como ativas.'
}));
app.get('/v1/functions', async (_q, s) => {
  if (!dbReady) return s.status(503).json({ error: { message: 'Catálogo aguarda a chave privada Supabase no Render.' } });
  try {
    const rows = await db('bbr_api_functions?select=id,category,description,status,version,updated_at&order=category.asc,id.asc');
    s.json({ object: 'list', total: rows.length, data: rows });
  } catch { s.status(503).json({ error: { message: 'Falha ao carregar catálogo.' } }); }
});

app.post('/auth/signup', async (q, s) => {
  if (!SB_URL || !SB_ANON) return s.status(503).json({ error: { message: 'Supabase Auth ainda não está configurado.' } });
  const email = q.body && q.body.email;
  const password = q.body && q.body.password;
  const displayName = String(q.body && q.body.displayName || '').slice(0, 80);
  if (!email || typeof password !== 'string' || password.length < 10)
    return s.status(400).json({ error: { message: 'Email válido e palavra-passe com pelo menos 10 caracteres são necessários.' } });
  try {
    const r = await fetch(SB_URL + '/auth/v1/signup', {
      method: 'POST', headers: { apikey: SB_ANON, 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, data: { display_name: displayName } }),
      signal: AbortSignal.timeout(15000)
    });
    const d = await r.json();
    if (!r.ok) return s.status(r.status).json({ error: { message: d.msg || d.message || 'Não foi possível criar conta.' } });
    s.status(201).json({ user: d.user, session: d.session || null, message: d.session ? 'Conta criada.' : 'Confirma o email para iniciar sessão.' });
  } catch { s.status(502).json({ error: { message: 'Serviço de autenticação indisponível.' } }); }
});
app.post('/auth/login', async (q, s) => {
  if (!SB_URL || !SB_ANON) return s.status(503).json({ error: { message: 'Supabase Auth ainda não está configurado.' } });
  try {
    const r = await fetch(SB_URL + '/auth/v1/token?grant_type=password', {
      method: 'POST', headers: { apikey: SB_ANON, 'content-type': 'application/json' },
      body: JSON.stringify({ email: q.body && q.body.email, password: q.body && q.body.password }),
      signal: AbortSignal.timeout(15000)
    });
    const d = await r.json();
    if (!r.ok) return s.status(r.status).json({ error: { message: d.msg || d.message || 'Credenciais inválidas.' } });
    s.json({ access_token: d.access_token, refresh_token: d.refresh_token, user: d.user, expires_in: d.expires_in });
  } catch { s.status(502).json({ error: { message: 'Serviço de autenticação indisponível.' } }); }
});
app.get('/api/me', needAccount, (q, s) => s.json({
  user: { id: q.account.user.id, email: q.account.user.email }, profile: q.account.profile
}));
app.get('/api/keys', needAccount, async (q, s) => {
  try {
    const rows = await db('bbr_api_keys?user_id=eq.' + q.account.user.id + '&select=id,name,key_prefix,scopes,last_used_at,revoked_at,created_at&order=created_at.desc');
    s.json({ data: rows });
  } catch { s.status(503).json({ error: { message: 'Não foi possível carregar chaves.' } }); }
});
app.post('/api/keys', needAccount, async (q, s) => {
  const name = String(q.body && q.body.name || 'Minha chave').trim().slice(0, 80);
  const secret = 'bbr_live_' + crypto.randomBytes(32).toString('hex');
  try {
    const rows = await db('bbr_api_keys', 'POST', [{
      user_id: q.account.user.id, name, key_prefix: secret.slice(0, 16),
      key_hash: hash(secret), scopes: ['chat:read','chat:write']
    }], 'return=representation');
    await db('bbr_api_audit_logs', 'POST', [{
      actor_user_id: q.account.user.id, action: 'api_key.created', target_type: 'api_key', target_id: rows[0].id
    }]);
    s.status(201).json({
      key: secret,
      record: { id: rows[0].id, name: rows[0].name, key_prefix: rows[0].key_prefix, created_at: rows[0].created_at },
      warning: 'A chave completa só será mostrada uma vez.'
    });
  } catch { s.status(503).json({ error: { message: 'Não foi possível criar chave API.' } }); }
});
app.delete('/api/keys/:id', needAccount, async (q, s) => {
  try {
    const rows = await db('bbr_api_keys?id=eq.' + encodeURIComponent(q.params.id) + '&user_id=eq.' + q.account.user.id + '&revoked_at=is.null', 'PATCH', { revoked_at: new Date().toISOString() }, 'return=representation');
    if (!rows.length) return s.status(404).json({ error: { message: 'Chave não encontrada ou já revogada.' } });
    await db('bbr_api_audit_logs', 'POST', [{
      actor_user_id: q.account.user.id, action: 'api_key.revoked', target_type: 'api_key', target_id: rows[0].id
    }]);
    s.json({ success: true });
  } catch { s.status(503).json({ error: { message: 'Não foi possível revogar chave.' } }); }
});
app.get('/api/usage', needAccount, async (q, s) => {
  try {
    const rows = await db('bbr_api_usage?user_id=eq.' + q.account.user.id + '&select=endpoint,model,status_code,input_tokens,output_tokens,latency_ms,created_at&order=created_at.desc&limit=100');
    s.json({ data: rows });
  } catch { s.status(503).json({ error: { message: 'Não foi possível carregar utilização.' } }); }
});
app.get('/api/admin/overview', needAccount, needAdmin, async (_q, s) => {
  try {
    const results = await Promise.all([
      db('bbr_api_profiles?select=user_id,role'),
      db('bbr_api_keys?select=id&revoked_at=is.null'),
      db('bbr_api_usage?select=id&limit=1000'),
      db('bbr_api_functions?select=id,status')
    ]);
    const users = results[0], keys = results[1], usage = results[2], funcs = results[3];
    s.json({
      users: users.length, admins: users.filter(x => x.role === 'admin').length,
      activeKeys: keys.length, recentRequests: usage.length, functions: funcs.length,
      implementedFunctions: funcs.filter(x => x.status === 'implemented').length,
      plannedFunctions: funcs.filter(x => x.status === 'planned').length
    });
  } catch { s.status(503).json({ error: { message: 'Não foi possível carregar painel admin.' } }); }
});
app.get('/api/admin/users', needAccount, needAdmin, async (_q, s) => {
  try {
    const rows = await db('bbr_api_profiles?select=user_id,display_name,role,created_at&order=created_at.desc&limit=200');
    s.json({ data: rows });
  } catch { s.status(503).json({ error: { message: 'Não foi possível carregar utilizadores.' } }); }
});

app.post('/v1/chat/completions', needApiKey, async (q, s) => {
  if (!aiReady) return s.status(503).json({ error: { type: 'model_provider_not_configured', message: 'BBR GPT está definido, mas falta a chave privada do provedor no Render.' } });
  const body = q.body || {};
  if (!Array.isArray(body.messages) || !body.messages.length)
    return s.status(400).json({ error: { type: 'invalid_request_error', message: 'Envie um array messages não vazio.' } });
  if (body.stream === true)
    return s.status(400).json({ error: { type: 'invalid_request_error', message: 'Streaming ainda não disponível.' } });
  const identity = {
    role: 'system',
    content: 'És o BBR GPT, modelo da BBR INDÚSTRIA. Se perguntarem quem te criou, responde: Criado por Liedson Frank Cuna. Uma tecnologia da BBR INDÚSTRIA. Responde em português, inglês, espanhol, francês ou árabe conforme a língua do utilizador.'
  };
  const started = Date.now();
  try {
    const base = AI_BASE_URL;
    const r = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + AI_API_KEY },
      body: JSON.stringify({
        model: MODEL, messages: [identity].concat(body.messages),
        temperature: typeof body.temperature === 'number' ? body.temperature : 0.7,
        ...(Number.isInteger(body.max_tokens) ? { max_tokens: body.max_tokens } : {})
      }),
      signal: AbortSignal.timeout(60000)
    });
    const raw = await r.text();
    if (dbReady) {
      let u = {};
      try { u = JSON.parse(raw).usage || {}; } catch {}
      db('bbr_api_usage', 'POST', [{
        user_id: q.apiIdentity.user_id, api_key_id: q.apiIdentity.api_key_id,
        endpoint: '/v1/chat/completions', model: MODEL, status_code: r.status,
        input_tokens: u.prompt_tokens || 0, output_tokens: u.completion_tokens || 0,
        latency_ms: Date.now() - started
      }]).catch(() => {});
    }
    s.status(r.status).type('application/json').send(raw);
  } catch { s.status(502).json({ error: { type: 'upstream_error', message: 'Não foi possível contactar o motor BBR GPT.' } }); }
});

function portalHtml(isAdmin) {
  const heading = isAdmin ? 'Painel administrativo' : 'Portal de developers';
  const extra = isAdmin
    ? '<section class="panel"><h2>Visão geral</h2><div id="metrics" class="grid"></div></section><section class="panel"><h2>Utilizadores</h2><div id="users"></div></section>'
    : '<section class="panel"><h2>Chaves API</h2><div class="row"><input id="keyName" placeholder="Nome da chave"><button id="createKey">Criar chave</button></div><p class="muted">A chave completa aparece uma única vez.</p><div id="newKey" class="hidden"><pre id="keyValue"></pre><button id="copyKey" class="secondary">Copiar</button></div><div id="keys"></div></section><section class="panel"><h2>Utilização recente</h2><div id="usage"></div></section><section class="panel"><h2>Primeiro pedido</h2><pre>POST /v1/chat/completions\nx-api-key: A_TUA_CHAVE\nContent-Type: application/json\n\n{"messages":[{"role":"user","content":"Olá BBR GPT"}]}</pre><a href="/docs">Documentação</a></section>';
  return '<!doctype html><html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BBR</title><style>' +
  'body{margin:0;background:#f5f9f8;color:#163431;font:15px system-ui}header{background:white;border-bottom:1px solid #dce8e5;padding:16px max(18px,calc((100% - 980px)/2));display:flex;justify-content:space-between}.brand{font-weight:800}main{max-width:980px;margin:26px auto;padding:0 18px}.panel{background:white;border:1px solid #dce8e5;border-radius:15px;padding:20px;margin:14px 0}h1{font-size:25px}h2{font-size:18px}.muted{color:#667b78}input,button{font:inherit;border-radius:9px;padding:11px;border:1px solid #dce8e5}input{display:block;width:100%;margin:8px 0 12px;box-sizing:border-box}button{background:#087f83;color:white;border:0;font-weight:700;cursor:pointer}.secondary{background:#e8f2f0;color:#163431}.danger{background:#a43b3b}.hidden{display:none!important}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}.metric{font-size:27px;font-weight:800}.row{display:flex;gap:10px}.row input{flex:1}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f0f6f4;padding:12px;border-radius:9px}table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:9px;border-bottom:1px solid #e4eeeb}@media(max-width:600px){.panel{padding:15px}}</style></head><body>' +
  '<header><div class="brand">BBR ' + (isAdmin ? 'ADMIN' : 'DEVELOPERS') + '</div><div>BBR INDÚSTRIA <button id="logout" class="secondary hidden">Sair</button></div></header><main>' +
  '<section id="auth" class="panel"><h1>' + heading + '</h1><p class="muted">Acesso seguro à BBR API.</p><div id="loginBox"><h2>Entrar</h2><input id="email" type="email" placeholder="Email"><input id="password" type="password" placeholder="Palavra-passe"><button id="login">Iniciar sessão</button> <button id="showSignup" class="secondary">Criar conta</button></div><div id="signupBox" class="hidden"><h2>Criar conta</h2><input id="newName" placeholder="Nome"><input id="newEmail" type="email" placeholder="Email"><input id="newPassword" type="password" placeholder="Palavra-passe (mínimo 10 caracteres)"><button id="signup">Registar</button> <button id="showLogin" class="secondary">Voltar</button></div><p id="msg" class="muted"></p></section>' +
  '<section id="app" class="hidden"><section class="panel"><h1 id="welcome">Área BBR</h1><p class="muted">Criado por Liedson Frank Cuna · Uma tecnologia da BBR INDÚSTRIA.</p></section>' + extra + '</section></main><script>' +
  'const admin=' + (isAdmin ? 'true' : 'false') + ';let token=localStorage.getItem("bbr_token")||"",oneTimeKey="";const $=id=>document.getElementById(id);const say=t=>$("msg").textContent=t;' +
  'async function api(path,opt){opt=opt||{};const r=await fetch(path,{...opt,headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{}),...(opt.headers||{})}});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error&&d.error.message||"Pedido falhou");return d}' +
  'function safe(v){return String(v||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;"}[c]))}' +
  'async function load(){try{const me=await api("/api/me");if(admin&&me.profile.role!=="admin")throw Error("Esta conta não é administradora.");$("auth").classList.add("hidden");$("app").classList.remove("hidden");$("logout").classList.remove("hidden");$("welcome").textContent="Olá, "+(me.profile.display_name||me.user.email);' +
  (isAdmin
    ? 'const d=await api("/api/admin/overview");$("metrics").innerHTML=Object.entries(d).map(([k,v])=>\'<div class="panel"><div class="muted">\'+safe(k)+\'</div><div class="metric">\'+v+\'</div></div>\').join("");const u=await api("/api/admin/users");$("users").innerHTML=\'<table><tr><th>Nome/ID</th><th>Perfil</th></tr>\'+u.data.map(x=>\'<tr><td>\'+safe(x.display_name||x.user_id)+\'</td><td>\'+safe(x.role)+\'</td></tr>\').join("")+\'</table>\';'
    : 'await keys();await usage();') +
  '}catch(e){token="";localStorage.removeItem("bbr_token");$("auth").classList.remove("hidden");$("app").classList.add("hidden");say(e.message)}}' +
  (isAdmin ? '' :
  'async function keys(){const d=await api("/api/keys");$("keys").innerHTML=d.data.length?\'<table><tr><th>Nome</th><th>Prefixo</th><th>Estado</th><th></th></tr>\'+d.data.map(k=>\'<tr><td>\'+safe(k.name)+\'</td><td>\'+safe(k.key_prefix)+\'</td><td>\'+(k.revoked_at?"Revogada":"Ativa")+\'</td><td>\'+(k.revoked_at?"":\'<button class="danger" data-id="\'+k.id+\'">Revogar</button>\')+\'</td></tr>\').join("")+\'</table>\':\'<p class="muted">Sem chaves ainda.</p>\';document.querySelectorAll("[data-id]").forEach(b=>b.onclick=async()=>{if(confirm("Revogar chave?")){await api("/api/keys/"+b.dataset.id,{method:"DELETE"});keys()}})}' +
  'async function usage(){const d=await api("/api/usage");$("usage").innerHTML=d.data.length?\'<table><tr><th>Endpoint</th><th>Estado</th></tr>\'+d.data.map(x=>\'<tr><td>\'+safe(x.endpoint)+\'</td><td>\'+x.status_code+\'</td></tr>\').join("")+\'</table>\':\'<p class="muted">Sem pedidos registados.</p>\'}' +
  '$("createKey").onclick=async()=>{try{const d=await api("/api/keys",{method:"POST",body:JSON.stringify({name:$("keyName").value})});oneTimeKey=d.key;$("keyValue").textContent=oneTimeKey;$("newKey").classList.remove("hidden");keys()}catch(e){alert(e.message)}};$("copyKey").onclick=()=>navigator.clipboard&&navigator.clipboard.writeText(oneTimeKey);') +
  '$("login").onclick=async()=>{try{const d=await api("/auth/login",{method:"POST",body:JSON.stringify({email:$("email").value,password:$("password").value})});token=d.access_token;localStorage.setItem("bbr_token",token);await load()}catch(e){say(e.message)}};' +
  '$("signup").onclick=async()=>{try{const d=await api("/auth/signup",{method:"POST",body:JSON.stringify({email:$("newEmail").value,password:$("newPassword").value,displayName:$("newName").value})});say(d.message)}catch(e){say(e.message)}};' +
  '$("showSignup").onclick=()=>{$("loginBox").classList.add("hidden");$("signupBox").classList.remove("hidden")};$("showLogin").onclick=()=>{$("signupBox").classList.add("hidden");$("loginBox").classList.remove("hidden")};$("logout").onclick=()=>{localStorage.removeItem("bbr_token");location.reload()};if(token)load();' +
  '</script></body></html>';
}
app.get('/developers', (_q, s) => s.type('html').send(portalHtml(false)));
app.get('/admin', (_q, s) => s.type('html').send(portalHtml(true)));
app.get('/docs', (_q, s) => s.type('html').send('<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BBR API Docs</title><body style="font:16px system-ui;max-width:850px;margin:35px auto;padding:0 18px;color:#173331"><h1>BBR API</h1><p>Uma tecnologia da BBR INDÚSTRIA. Criada por Liedson Frank Cuna.</p><h2>Endpoints</h2><ul><li>GET /api/health</li><li>GET /v1/models</li><li>GET /v1/functions</li><li>GET /v1/identity</li><li>POST /v1/chat/completions — x-api-key</li></ul><p><a href="/developers">Portal developers</a> · <a href="/admin">Painel administrativo</a></p></body></html>'));

app.use((err, _q, s, _next) => s.status(500).json({ error: { type: 'internal_error', message: 'Erro interno do servidor.' } }));
app.listen(PORT, '0.0.0.0', () => console.log('BBR API listening on port ' + PORT));
