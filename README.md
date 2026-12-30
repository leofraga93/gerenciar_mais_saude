# Gerenciar Mais Saúde

Plataforma em desenvolvimento para aproximar clínicas e pacientes na pesquisa e contratação de serviços de saúde. O front-end atual apresenta os fluxos de catalogação, credenciamento, agenda, pedidos de exames e cobrança em uma interface dedicada a cada perfil.

## Status

**Em desenvolvimento.** Esta versão implementa interfaces React, regras de estado no front-end, testes de regressão e documentação técnica. Os fluxos usam dados simulados no navegador. O backend Spring Boot e PostgreSQL está especificado na [SPEC-13](docs/specs/SPEC-13_Arquitetura_Backend_SpringBoot_e_PostgreSQL.md) e aguarda implementação.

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
- Estados independentes para agendamentos e taxas por clínica dentro do pedido.
- [Contrato OpenAPI v0.5.0](docs/api/openapi.yaml).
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
- Token por clínica e pedido, consulta prévia e confirmação de chegada por procedimento.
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

## Testes de regressão

O projeto usa Playwright com Chrome instalado e perfis temporários. Ambiente validado com Node.js 24. Em uma cópia nova do projeto instale as dependências com `npm ci`. A suíte inicia e encerra o Vite em `127.0.0.1:43351`. Mantenha essa porta livre.

```bash
npm test
npm test -- tests/catalogo.spec.js
npm test -- tests/token.spec.js
npm run verify
```

Use `npm run verify` antes de concluir cada implementação. A sequência para na primeira etapa com erro (testes, lint, build). Para acompanhar em tela, use `npm test -- --headed`.

O Playwright inclui falhas esperadas no total de casos aprovados. REG-001 está adiado por decisão do usuário até a integração com PostgreSQL. O teste roda e sinaliza sucesso inesperado quando o caso passar. Consulte o [mapa de regressões](docs/prd/mapa-regressoes.md) e o [protocolo do projeto](AGENTS.md) antes de mudar qualquer expectativa.

O GitHub Actions executa instalação, lint e build nos pushes e pull requests. A etapa “Executar testes” do workflow atual chama apenas `npm run lint`. Execute a suíte Playwright localmente antes do commit.

## Repositório e contato

- Repositório: https://github.com/leofraga93/gerenciar_mais_saude
- LinkedIn: https://linkedin.com/in/leofraga93
