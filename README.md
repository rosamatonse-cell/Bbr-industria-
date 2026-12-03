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

## Assistente IA
O endpoint `POST /api/ai/chat` recebe até 12 mensagens e usa um fornecedor compatível com OpenAI Chat Completions. Configura no ambiente privado do servidor: `AI_BASE_URL` (URL HTTPS base ou URL completa de `/chat/completions`), `AI_API_KEY` e `AI_MODEL`. O painel apresenta o estado da configuração. Existe limite básico de pedidos por IP e as chaves nunca são enviadas ao navegador. O assistente responde e ajuda a planear; não executa ações externas sem adaptadores e autorização.

## Deploy
Node.js 20+, `npm install`, `npm start`. Health check: `/api/health`.

## Segurança e licenças
Mantém chaves, tokens, passwords e segredos de webhook apenas nas variáveis privadas do Render. Confirma as licenças e os termos comerciais dos projetos upstream antes de os alojar ou redistribuir.
