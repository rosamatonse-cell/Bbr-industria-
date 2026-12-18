# BBR API

API gateway da **BBR INDÚSTRIA**, criada por **Liedson Frank Cuna**. O primeiro modelo do ecossistema é o **BBR GPT**.

## Estado desta versão

Implementado: servidor Node.js, endpoint de saúde, catálogo de modelos, identidade empresarial, catálogo transparente de capacidades, documentação inicial, proteção por chave API e limite de pedidos.

O endpoint de chat já possui adaptador compatível com APIs no formato OpenAI Chat Completions, mas só responde quando um provedor de inferência é configurado. O runtime/modelo BBR GPT ainda precisa ser selecionado e ligado.

A meta de 200 funções é um objetivo de catálogo. A API não apresenta funções planeadas como implementadas.

## Endpoints

- `GET /`
- `GET /api/health`
- `GET /v1/models`
- `GET /v1/capabilities`
- `GET /v1/identity`
- `GET /docs`
- `POST /v1/chat/completions` (requer `x-api-key`)

## Variáveis privadas do Render

- `BBR_API_KEYS`: lista de chaves separadas por vírgula.
- `OPENROUTER_API_KEY`: chave privada única do OpenRouter (preferida).
- `OPENROUTER_BASE_URL`: opcional; por padrão `https://openrouter.ai/api/v1`.
- `OPENROUTER_MODEL`: modelo selecionado no OpenRouter.
- `BBR_AI_BASE_URL`, `BBR_AI_API_KEY` e `BBR_AI_MODEL`: aliases compatíveis com configurações anteriores.
- `CORS_ORIGIN`: origens permitidas, separadas por vírgula.

Não coloque segredos no GitHub nem no frontend.

## Executar localmente

Node.js 20 ou superior:

```bash
npm install
npm start
```

Por padrão, o serviço inicia sem provedor de IA. Saúde, modelos, capacidades e documentação continuam disponíveis; o chat devolve HTTP 503 até a configuração do provedor.

## Idiomas-alvo do BBR GPT

Português, inglês, espanhol, francês e árabe.
