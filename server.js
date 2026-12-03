require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",") : false }));
app.use(express.json({ limit: "1mb" }));

const registry = JSON.parse(fs.readFileSync(path.join(__dirname, "integrations.json"), "utf8"));
const integrations = registry.integrations.map((item) => ({
  id: item.id, name: item.name, category: item.category,
  mode: item.mode,
  status: (item.env || []).every((key) => Boolean(process.env[key])) ? "configured" : "awaiting_configuration",
  requiredEnv: item.env || [], url: process.env[item.urlEnv] || null, note: item.note
}));

const crmConnectors = [
  { id: "twenty", name: "Twenty CRM", urlEnv: "TWENTY_BASE_URL", tokenEnv: "TWENTY_API_TOKEN" },
  { id: "frappe-crm", name: "Frappe CRM", urlEnv: "FRAPPE_CRM_BASE_URL", tokenEnv: "FRAPPE_API_TOKEN" }
];

app.get("/", (_req, res) => res.json({ name: "BBR INDÚSTRIA", service: "BBR CORE", status: "online", integrations: integrations.length }));
app.get("/api/health", (_req, res) => res.json({ ok: true, service: "bbr-industria-core", timestamp: new Date().toISOString() }));
app.get("/api/integrations", (_req, res) => res.json({ total: integrations.length, integrations }));
app.get("/api/company", (_req, res) => res.json({
  company: "BBR INDÚSTRIA", platform: "BBR BUSINESS OS", agentTarget: 200,
  departments: ["Direção", "Tecnologia", "IA", "Redes Sociais", "Web Factory", "RH", "Financeiro", "CRM", "Projetos", "Automação"]
}));

// CRM connector registry. Credentials are only read server-side and never returned.
app.get("/api/crm/connectors", (_req, res) => {
  const connectors = crmConnectors.map((c) => ({
    id: c.id, name: c.name,
    status: process.env[c.urlEnv] && process.env[c.tokenEnv] ? "configured" : "awaiting_configuration",
    urlConfigured: Boolean(process.env[c.urlEnv]),
    tokenConfigured: Boolean(process.env[c.tokenEnv])
  }));
  res.json({ total: connectors.length, connectors, universalAiReady: Boolean(process.env.AI_BASE_URL && process.env.AI_API_KEY && process.env.AI_MODEL) });
});

// Generic OpenAI-compatible AI gateway: supports providers exposing /chat/completions.
app.get("/api/ai/providers", (_req, res) => res.json({
  mode: "openai-compatible",
  status: process.env.AI_BASE_URL && process.env.AI_API_KEY && process.env.AI_MODEL ? "configured" : "awaiting_configuration",
  baseUrlConfigured: Boolean(process.env.AI_BASE_URL),
  apiKeyConfigured: Boolean(process.env.AI_API_KEY),
  modelConfigured: Boolean(process.env.AI_MODEL),
  note: "Providers with a different API format need a dedicated adapter."
}));

app.post("/api/ai/chat", async (req, res) => {
  const { messages, temperature } = req.body || {};
  if (!process.env.AI_BASE_URL || !process.env.AI_API_KEY || !process.env.AI_MODEL) {
    return res.status(503).json({ ok: false, error: "Configura AI_BASE_URL, AI_API_KEY e AI_MODEL no ambiente do serviço." });
  }
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 40 ||
      messages.some((m) => !m || !["system", "user", "assistant"].includes(m.role) || typeof m.content !== "string")) {
    return res.status(400).json({ ok: false, error: "messages deve ser uma lista válida de mensagens." });
  }
  try {
    const base = process.env.AI_BASE_URL.replace(/\/+$/, "");
    const response = await fetch(base + "/chat/completions", {
      method: "POST",
      headers: { "Authorization": "Bearer " + process.env.AI_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.AI_MODEL, messages, temperature: Number.isFinite(temperature) ? Math.min(temperature, 2) : 0.4 })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(502).json({ ok: false, error: "O provedor de IA devolveu um erro.", providerStatus: response.status });
    return res.json({ ok: true, provider: "configured-openai-compatible", data });
  } catch (error) {
    console.error("AI gateway error:", error.message);
    return res.status(502).json({ ok: false, error: "Não foi possível contactar o provedor de IA." });
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ ok: false, error: "Erro interno do servidor" });
});
const port = Number(process.env.PORT || 3000);
app.listen(port, "0.0.0.0", () => console.log(`BBR CORE listening on ${port}`));
