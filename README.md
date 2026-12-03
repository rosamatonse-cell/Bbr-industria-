# BBR INDÚSTRIA

BBR BUSINESS OS — central gateway for the company's connected systems.

## Core currently deployed
- Node.js/Express gateway
- Health: `/api/health`
- Upstream registry: `/api/integrations`
- Company metadata: `/api/company`
- CRM connector status: `/api/crm/connectors`
- AI provider status: `/api/ai/providers`
- Generic AI chat proxy: `POST /api/ai/chat`

## Connect any compatible AI
Set `AI_BASE_URL`, `AI_API_KEY` and `AI_MODEL` as private environment variables in Render. The gateway supports providers implementing the OpenAI-compatible `/chat/completions` API. Providers with another API format require an adapter. Never expose keys in frontend code or commit them to GitHub.

Example request:
```json
{
  "messages": [
    { "role": "user", "content": "Olá, BBR" }
  ]
}
```

## CRM
The CRM connector registry is prepared for Twenty CRM and Frappe CRM. Configure each service URL and API token in Render. This makes the connector ready for adapter implementation and connection tests; it does not mean customer records are already synchronized. The next step is to deploy the chosen CRM upstream and implement/test its authenticated API adapter and data mapping.

## Full upstream projects — not yet deployed
The repository registers 15 upstream projects: CrewAI, LangGraph, Microsoft Agent Framework, smolagents, Postiz, OpenPost, Queuezen, Cal.com, WordPress, Webstudio, NocoBase, Plane, Twenty CRM, Frappe CRM and n8n.

**Registration is not installation.** Each complete upstream project must be deployed separately with its own runtime, database, storage, environment variables, license review and end-to-end tests. They cannot all run inside this small free Node service. Preserve each upstream project as its own codebase/service and connect it to this gateway.

## Deployment
Node.js 20+, `npm install`, `npm start`. Health check: `/api/health`.

## Security and licensing
Keep API keys, tokens, passwords and webhook secrets only in Render environment variables. Review each upstream project's current license and commercial-use terms before deploying or redistributing it.
