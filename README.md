# BBR INDÚSTRIA

BBR BUSINESS OS — central gateway for connected company systems.

## Implemented in this repository
- Node.js/Express integration gateway
- Health endpoint: `/api/health`
- Integration registry: `/api/integrations`
- Company metadata: `/api/company`
- 15 requested external systems registered as integration targets
- Render deployment blueprint

## Important integration status
The 15 entries are registered connectors, **not yet fully installed or operational upstream applications**. Each upstream project needs its own deployment, compatible database/runtime, API credentials, license review, and end-to-end tests. The gateway reports an integration as configured only when its base URL environment variable is present; this does not prove the remote service is healthy.

## Local run
1. Copy `.env.example` to `.env`.
2. Run `npm install`.
3. Run `npm start`.

## Render
Deploy this repository as a Node Web Service using `npm install` and `npm start`, with health check `/api/health`. The included `render.yaml` can be used as a Blueprint.

## Deployment sequence
Deploy and validate the core first. Then deploy each upstream system separately, configure its base URL and API credentials, implement the adapter, and run end-to-end tests. Do not run all 15 systems inside one small free instance.

## Security
Never commit API keys, access tokens, passwords, webhook secrets, or production environment files.

## Licensing
Each upstream project retains its own license and trademark terms. Review every license before redistribution or commercial use.
