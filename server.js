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
const requiredEnv = (item) => (item.env || []).every((key) => Boolean(process.env[key]));
const integrations = registry.integrations.map((item) => ({
  id: item.id, name: item.name, category: item.category,
  mode: item.mode, status: requiredEnv(item) ? "configured" : "awaiting_configuration",
  requiredEnv: item.env || [], url: process.env[item.urlEnv] || null,
  note: item.note
}));

app.get("/", (_req, res) => res.json({ name: "BBR INDÚSTRIA", service: "BBR CORE", status: "online", integrations: integrations.length }));
app.get("/api/health", (_req, res) => res.json({ ok: true, service: "bbr-industria-core", timestamp: new Date().toISOString() }));
app.get("/api/integrations", (_req, res) => res.json({ total: integrations.length, integrations }));
app.get("/api/company", (_req, res) => res.json({
  company: "BBR INDÚSTRIA",
  platform: "BBR BUSINESS OS",
  agentTarget: 200,
  departments: ["Direção", "Tecnologia", "IA", "Redes Sociais", "Web Factory", "RH", "Financeiro", "CRM", "Projetos", "Automação"]
}));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ ok: false, error: "Erro interno do servidor" });
});
const port = Number(process.env.PORT || 3000);
app.listen(port, "0.0.0.0", () => console.log(`BBR CORE listening on ${port}`));
