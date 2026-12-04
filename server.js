require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",") : false }));
app.use(express.json({ limit: "1mb" }));

const integrations = JSON.parse(fs.readFileSync(path.join(__dirname, "integrations.json"), "utf8")).integrations;
const connectorRegistry = JSON.parse(fs.readFileSync(path.join(__dirname, "connectors.json"), "utf8")).connectors;

const teams = [
  { id:"leadership", name:"Direção e coordenação", mission:"Priorizar objetivos, aprovar entregas e coordenar departamentos.", connectors:["HubSpot","Sales","Render","GitHub"] },
  { id:"sales", name:"Equipa comercial", mission:"Organizar contactos, oportunidades, campanhas e acompanhamento de clientes.", connectors:["HubSpot","Gmail","Resend","DX-AI","Sales"] },
  { id:"creative", name:"Equipa criativa", mission:"Preparar identidade visual, peças gráficas, vídeos e conteúdos.", connectors:["Canva","HeyGen","MagicPath"] },
  { id:"web", name:"Web e aplicações", mission:"Construir, atualizar e publicar websites e aplicações.", connectors:["Wix","Website Design","Mobile App Builder","Replit","GitHub","Render"] },
  { id:"engineering", name:"Engenharia e infraestrutura", mission:"Manter código, bases de dados, serviços e deployments.", connectors:["GitHub","Render","Supabase","Appwrite","Replit"] },
  { id:"automation", name:"Automação e operações", mission:"Desenhar fluxos e ligar processos internos.", connectors:["Supabase","Appwrite","DX-AI","Resend"] },
  { id:"data", name:"Dados e análise", mission:"Consultar dados de negócio e indicadores de mercado em modo de leitura.", connectors:["Supabase","HubSpot"] }
];

const areas = {
  general:["Direção e coordenação","Engenharia e infraestrutura","Equipa comercial"],
  sales:["Equipa comercial","Dados e análise"],
  design:["Equipa criativa","Direção e coordenação"],
  web:["Web e aplicações","Engenharia e infraestrutura"],
  engineering:["Engenharia e infraestrutura","Automação e operações"],
  automation:["Automação e operações","Engenharia e infraestrutura"],
  finance:["Dados e análise","Direção e coordenação"]
};

function connectorView(c) {
  const configured = (c.env || []).length > 0 && c.env.every((key) => Boolean(process.env[key]));
  return { id:c.id, name:c.name, area:c.area, auth:c.auth, role:c.role,
    protocol:c.protocol || null, endpoint:c.endpoint || null, note:c.note || null,
    status: configured ? "configured" : ((c.env || []).length === 0 ? "workflow_only" : "awaiting_authorization"),
    requiredEnv:c.env || [], configuredCount:(c.env || []).filter((key)=>Boolean(process.env[key])).length,
    requiredCount:(c.env || []).length };
}

app.use(express.static(path.join(__dirname, "public")));
app.get("/", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.get("/api/health", (_req, res) => res.json({ ok:true, service:"bbr-industria-core", timestamp:new Date().toISOString() }));
app.get("/api/integrations", (_req, res) => res.json({ total:integrations.length, integrations }));
app.get("/api/connectors", (_req, res) => {
  const connectors = connectorRegistry.map(connectorView);
  res.json({ total:connectors.length, ready:connectors.filter(c=>c.status==="configured").length, connectors });
});
app.get("/api/teams", (_req, res) => res.json({ total:teams.length, teams }));
app.get("/api/repositories", (_req, res) => res.json({ total:integrations.length, repositories:integrations.map(item=>({id:item.id,name:item.name,category:item.category,sourceStatus:"source_mapped_not_installed",note:item.note})) }));
app.get("/api/company", (_req, res) => res.json({
  company:"BBR INDÚSTRIA", platform:"BBR BUSINESS OS", agentTarget:200,
  departments:["Direção","Tecnologia","IA","Redes Sociais","Web Factory","RH","Financeiro","CRM","Projetos","Automação"]
}));

// Returns a transparent task-routing plan. It does not claim external execution.
app.post("/api/collaboration/plan", (req, res) => {
  const { title, description, area = "general" } = req.body || {};
  if (typeof title !== "string" || !title.trim() || typeof description !== "string" || !description.trim()) {
    return res.status(400).json({ ok:false, error:"Indica o título e a descrição da tarefa." });
  }
  const selected = areas[area] || areas.general;
  const connectors = connectorRegistry.map(connectorView);
  const assignments = selected.map((teamName, index) => {
    const team = teams.find(t=>t.name===teamName);
    const related = (team?.connectors || []).map(name => {
      const c = connectors.find(item=>item.name.toLowerCase()===name.toLowerCase());
      return c ? { name:c.name, status:c.status } : { name, status:"external_tool_or_manual_setup" };
    });
    return { order:index+1, team:teamName, objective:index===0?"Liderar a entrega":"Apoiar e validar a entrega", connectors:related };
  });
  res.json({ ok:true, status:"plan_created_not_executed", task:{title:title.trim(),description:description.trim(),area}, assignments,
    executionNote:"Este endpoint organiza a colaboração. Cada conector externo ainda precisa de autorização, credenciais e um adaptador de API; nenhuma ação externa foi executada por esta resposta." });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ ok:false, error:"Erro interno do servidor" });
});
const port = Number(process.env.PORT || 3000);
app.listen(port, "0.0.0.0", () => console.log(`BBR CORE listening on ${port}`));
