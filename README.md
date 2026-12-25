# Gerenciar Mais Saúde

Plataforma em desenvolvimento para aproximar clínicas e pacientes na pesquisa e contratação de serviços de saúde. O front-end atual apresenta os fluxos de catalogação, credenciamento, agenda, pedidos de exames e cobrança em uma interface dedicada a cada perfil.

## Status

**Em desenvolvimento.** Esta versão implementa interfaces React, regras de estado no front-end, testes de regressão e documentação técnica. Ainda não há backend conectado: os fluxos operam no front-end, e o backend Spring Boot está em especificação e integração.

## Stack

- React 19
- JavaScript
- Vite
- Tailwind CSS
- React Router
- TanStack React Query
- Playwright
- GitHub Actions

## Arquitetura e decisões técnicas

- Organização por páginas, componentes, hooks, serviços e dados de aplicação.
- Máquinas de estado para pedidos e exames.
- Contrato OpenAPI disponível em `docs/api/openapi.yaml`.
- Especificações funcionais e técnicas versionadas em `docs/specs`.
- Documentação de evolução da arquitetura e protocolo de homologação em `docs/prd`.
- Desenvolvimento assistido por IA aplicado à documentação, especificação e implementação.

## Funcionalidades implementadas

- Landing page com seleção de público.
- Catálogo de serviços com filtros e faixa de preço.
- Fluxos de cadastro de clínicas e pacientes.
- Painéis separados para clínica e paciente.
- Agenda, serviços, perfil e indicadores administrativos.
- Carrinho de exames, revisão de pedidos e resumos consolidados.
- Token de presença e acompanhamento de solicitações.
- Validações de formulários e regras de checkout no front-end.

## Como executar

Pré-requisitos: Node.js e npm.

```bash
npm ci
npm run dev
```

O Vite inicia o projeto em `http://localhost:3000`.

Para build de produção:

```bash
npm run build
npm run preview
```

## Testes e CI

O projeto possui testes automatizados Playwright em `tests/`.

```bash
npm test
npm run verify
```

`npm run verify` executa testes, lint e build. O workflow de GitHub Actions executa instalação, lint e build a cada push e pull request; a etapa de lint está identificada como “testes” no workflow atual, mas não substitui a suíte Playwright.

## Repositório e contato

- Repositório: https://github.com/leofraga93/gerenciar_mais_saude
- LinkedIn: https://linkedin.com/in/leofraga93

