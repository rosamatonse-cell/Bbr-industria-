# BBR INDÚSTRIA

BBR BUSINESS OS — uma única plataforma para coordenar os departamentos, conectores e sistemas da empresa.

## Core atualmente publicado
- Painel web: `/`
- Estado do serviço: `/api/health`
- Catálogo dos 15 projetos originais: `/api/integrations` e `/api/repositories`
- Conectores de negócio: `/api/connectors`
- Equipas internas: `/api/teams`
- Plano de colaboração: `POST /api/collaboration/plan`
- Metadados da empresa: `/api/company`

## Conectores
O catálogo preparado inclui Gmail, Supabase, HubSpot, Resend, Sales, Canva, Wix, DX-AI, Appwrite, Replit, HeyGen, Render, MagicPath, GitHub, Website Design e Mobile App Builder.

**Preparar um conector não é o mesmo que o autenticar.** Os conectores que exigem API/OAuth só passam a "Autorizado" depois de as credenciais corretas serem configuradas no ambiente privado do Render e de o respetivo adaptador ser implementado e testado. Sales, Website Design e Mobile App Builder são fluxos/ferramentas, não APIs independentes confirmadas neste gateway.

Nunca coloques tokens no frontend, em commits ou nesta conversa. Usa apenas variáveis privadas do Render.

## Colaboração
O endpoint `POST /api/collaboration/plan` distribui uma tarefa por equipas responsáveis e indica os conectores associados. Nesta versão cria um plano de encaminhamento; ainda não executa ações nos serviços externos. A execução requer autenticação, adaptadores e testes de cada API.

## Projetos originais
O catálogo inclui 15 projetos: CrewAI, LangGraph, Microsoft Agent Framework, smolagents, Postiz, OpenPost, Queuezen, Cal.com, WordPress, Webstudio, NocoBase, Plane, Twenty CRM, Frappe CRM e n8n.

**O catálogo não significa que os repositórios completos já estejam instalados.** Cada projeto completo precisa do seu runtime, dependências, base de dados/armazenamento, configuração, revisão de licença e testes. O serviço atual é um núcleo Node.js gratuito no Render; não deve ser apresentado como se executasse todos os 15 sistemas.

## IA
O gateway genérico `POST /api/ai/chat` aceita provedores compatíveis com OpenAI Chat Completions através de `AI_BASE_URL`, `AI_API_KEY` e `AI_MODEL`. Outros formatos precisam de adaptadores dedicados.

## Deploy
Node.js 20+, `npm install`, `npm start`. Health check: `/api/health`.

## Segurança e licenças
Mantém chaves, tokens, passwords e segredos de webhook apenas nas variáveis privadas do Render. Confirma as licenças e os termos comerciais dos projetos upstream antes de os alojar ou redistribuir.


## Novos servidores MCP registados
- **TikTok Ads MCP** — `https://business-api.tiktok.com/open_mcp/tt-ads-mcp-layer-anthropic`
- **Base44 MCP** — `https://app.base44.com/mcp`

Os dois endpoints foram adicionados ao catálogo como servidores MCP remotos. **Ainda não estão autenticados nem funcionais no BBR**: é necessário confirmar o transporte MCP e o método de autorização de cada fornecedor, guardar as credenciais apenas no ambiente privado do Render e implementar/testar o cliente MCP. Não inserir tokens no GitHub, no frontend ou em mensagens.

 
## Motor único de IA e automação
- **OpenRouter** é o provedor único de modelos. Configura `OPENROUTER_API_KEY` e `OPENROUTER_MODEL` apenas nas variáveis privadas do servidor.
- `GET /api/ai/status` mostra o estado público da configuração, sem expor segredos.
- `POST /api/ai/chat` encaminha mensagens para OpenRouter e exige `x-api-key` com uma chave presente em `BBR_API_KEYS`.
- **n8n** é monitorizado por `GET /api/n8n/status`; requer `N8N_BASE_URL` e `N8N_API_KEY`. O endpoint verifica a ligação, não cria workflows automaticamente.
- Os restantes conectores permanecem catalogados e só são considerados ligados quando as credenciais e os adaptadores estiverem configurados e testados.

O catálogo n8n é amplo e extensível; a presença de um serviço no catálogo BBR não significa que o serviço externo esteja instalado. Consulte https://n8n.io/integrations/ e https://docs.n8n.io/integrations/builtin/node-types/.
