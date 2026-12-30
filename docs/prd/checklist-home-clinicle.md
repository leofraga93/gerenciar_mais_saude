### Checklist - Portais Pós-Credenciamento (GerenciarSaúde)
Base de comparação: `docs/prd/.cursorrulesIndexHomeClinicle`, SPEC-05, SPEC-07, SPEC-09 e fluxo de negócio B2B2C.
Roadmap transversal de evolução: `docs/prd/roadmap-evolucao.md` (itens EVOL-001 a EVOL-023).
**Escopo desta fase:** front-end visual + mock data. **Fora de escopo agora:** banco de dados, fetch/axios real, gateway real de pagamento, disparo automático de e-mails, evolução multi-clínica do admin e modo visualização somente leitura (`EVOL-019..021`, `EVOL-023` / `SPEC-14`). **Preparar desde já:** contratos de dados, src/data/*.js, src/services/*.js, hooks compatíveis com TanStack Query.
**Última revisão:** 2026-12-23 — [SPEC-26](../specs/SPEC-26-integridade-pedidos-tokens-taxas-clinica.md) e [OpenAPI 0.5.0](../api/openapi.yaml). 1.5.4.10 concluída. [Roteiro por perfil](roteiro-homologacao-spec-26.md). Confirmar outro item do mesmo grupo preserva a taxa e o token. Check-in seletivo validado em 360 e 1280 px.

- [x] 1.5.4.9 · [Painel, financeiro e administração](../../tests/gestao.spec.js). Os indicadores usam os agendamentos da unidade ativa. O histórico identifica quem recebeu o atendimento. Falhas de leitura oferecem nova tentativa. O pagamento ou a isenção da taxa de R$ 5,00 não altera a receita clínica.

**Revisão anterior:** 2026-12-17 — alinhamento documental com ciclo comercial `90+9` dias + inadimplência até 45 dias (`SUSPENSO` no 46º dia), validação documental manual pelo suporte, plano inteligente da grade `/admin/clinicas` (`SPEC-05`), visualização somente leitura (`SPEC-14`) e taxa/token por par `(orderId, clinicId)` (`SPEC-09`). Financeiro `/dashboard/financeiro` mantido sem alterações (cards `3 → 2 → 1` e gráfico Ano/Mês).

--------------------------------------------------------------------------------

#### Visão do fluxo
```text
Landing (/) → Credenciamento (/cadastro-clinica) → Moderação (PENDENTE_APROVACAO_ADMIN) → Portal (/dashboard/*)
         [x]                              [x]                                [ ]                          [x]
                                                                              ↓
                                                       Perfil [x] + Serviços [x] + Agenda [x] + Financeiro [x]
```

--------------------------------------------------------------------------------

#### 1) O que já foi feito (Concluído)
##### 1.1 Entrada e infraestrutura compartilhada
*  [x] Hub de entrada único: Landing Page convertendo Clínicas e Pacientes (src/pages/LandingPage.jsx).
*  [x] Roteamento em src/App.jsx: /, /cadastro-clinica, /dashboard, /paciente/inicio.
*  [x] Identidade visual: src/index.css como referência de cores e estilos.
*  [x] Modal de acesso com abas: **Acesso Clínica** vs **Acesso Paciente**.
*  [x] Redirecionamento mock por perfil no submit: Clínica → /dashboard; Paciente → /paciente/inicio.
*  [x] CTA na landing/modal: navegação para credenciamento (navigate('/cadastro-clinica')).
*  [x] Link simples "Acesso administrativo" em Navegação Rápida no rodapé abre modal mock e, após validação, direciona para `/admin/clinicas` (SPEC-05).

##### 1.2 Portal da clínica — ClinicShell (§3.1)

* [x] [SPEC-20](../specs/SPEC-20-acoes-cabecalho-paciente.md) · 21/12/2026. ClinicTopBar e PatientHeader compartilham LogoutButton. Texto vermelho em seminegrito com espaçamento lateral ampliado sem ícone ou fundo. ClinicShell mantém a limpeza do registro da clínica e o retorno à raiz. Validado em 360 e 1280 px.
*  [x] Layout **ClinicShell** envolvendo /dashboard/* (src/components/clinic/ClinicShell.jsx).
*  [x] Nome fantasia no top bar (getRegisteredClinic() + sessionStorage).
*  [x] Avatar placeholder (iniciais da clínica) em ClinicTopBar.jsx.
*  [x] Botão **Sair** com clearRegisteredClinic() + redirecionamento para /.
*  [x] Banner **“Complete seu perfil”** na home (ClinicDashboardPage.jsx).
*  [x] Rotas aninhadas: home, agenda, serviços, financeiro, perfil.

--------------------------------------------------------------------------------

#### 2) Credenciamento B2B e Moderação Administrativa (SPEC-05)
Wizard em 4 etapas para criar a conta da empresa e submeter para análise da administração da plataforma.
##### 2.1 Campos do Credenciamento B2B (Preservação Integral)
| Campo | Obrigatório | Status UI | Regra / Observação |
| ------ | ------ | ------ | ------ |
| **Razão Social** | Sim | [x] Etapa 1 | Campo obrigatório separado; nome jurídico formal completo (mín. 3 caracteres) |
| **Nome Fantasia** | Sim | [x] Etapa 1 | Campo obrigatório separado; nome exibido aos pacientes na vitrine |
| **CNPJ** | Sim | [x] Etapa 1 | 14 dígitos com validação de algoritmo de DV |
| **E-mail Administrativo (login)** | Sim | [x] Etapa 2 | Login de acesso ao portal |
| **Senha + Confirmação** | Sim | [x] Etapa 2 | Mínimo 8 caracteres (letras + números) via `PasswordInput.jsx` |
| **Nome do Responsável / Gestor** | Sim | [x] Etapa 3 | Nome completo (mínimo 2 palavras) |
| **Telefone / WhatsApp direto do responsável** | Sim | [x] Etapa 3 (revisão Item 5) | DDD válido + 10 ou 11 dígitos com máscara dinâmica (sem trava do 3º dígito); uso administrativo da plataforma, isolado do telefone comercial público de `/dashboard/perfil` |
| **Código de Indicação / Parceiro** | Não | [x] Etapa 3 | Alfanumérico opcional |
| **Endereço Completo & Geolocalização** | Sim | [x] Fluxo vigente | Manter comportamento atual; não adicionar novas exigências ao wizard nesta SPEC. |
| **Galeria de Fotos do Estabelecimento** | Sim | [x] Perfil da clínica | Gerenciada em `/dashboard/perfil`; não mover para o wizard. |
| **Aceite Termos, Privacidade & Ciência do Trial** | Sim | [x] Etapa 4 *(copy mock a atualizar)* | Consentimento LGPD + aviso do ciclo **`90+9` dias** (90 dias gratuitos + 9 dias sem cobrança com cancelamento sem multa), fase paga de **R$ 99,00/mês por unidade** no dia 100 e suspensão de novos agendamentos apenas no 46º dia corrido de atraso |

##### 2.2 Trava de Moderação Administrativa (`PENDENTE_APROVACAO_ADMIN`) e Ciclo `90+9+45d`
*  [x] **Status Pós-Credenciamento:** salvar clínicas novas como `PENDENTE_APROVACAO_ADMIN`; publicação condicionada a `APROVADO`.
*  [x] **Período de Teste — v1 mock (2026-11-18):** ao aprovar (`APROVADO`), iniciar 90 dias gratuitos ilimitados no código mock atual.
*  [ ] **Ciclo Comercial Escalonado `90+9+45d` (revisão 2026-12-17, pendente em código):** atualizar mock/backend para `TRIAL` (1–90d, relatório no dia 90), `TRIAL_GRACE_PERIOD` (91–99d sem multa), `ACTIVE_SUBSCRIPTION` (dia 100+, R$ 99,00/mês por unidade), `PAST_DUE` (atraso 1–45d com novos agendamentos ativos) e `SUSPENSO` (46º dia corrido, bloqueando novos agendamentos e preservando acesso aos atendimentos já confirmados).
*  [ ] Validar dias 90, 91, 99 e 100 e atraso 45/46. Regularizar a assinatura sem remover suspensão administrativa. Preservar atendimentos confirmados na suspensão comercial.
* [ ] Na janela 91–99, somente o suporte ROLE_ADMIN pode efetivar o cancelamento sem multa via PATCH /admin/clinics/{clinicId}/subscription. Gravar CANCELLED, cancelledAt e motivo opcional. Impedir cobrança no dia 100 e novas reservas, sem alterar approvalStatus. Separar nos relatórios o cancelamento, a inadimplência e a suspensão administrativa.
*  [x] **Navegação com Alerta no Dashboard:** O gestor mantém acesso ao `/dashboard` e visualiza `ClinicActionBanner.jsx` com mensagens de status *(ajustar copy para 90+9+45d e `PAST_DUE` junto com o item acima)*.
*  [x] **Painel de Moderação (v1 mock):** `/admin/clinicas` lista os cadastros e persiste ações para aprovar, suspender e rejeitar.
*  [ ] **Validação Documental Manual e Grade Inteligente `/admin/clinicas` (`SPEC-05` / `EVOL-021` / `SPEC-14`):** conferência manual de alvará sanitário, CNES, responsável técnico e poderes do signatário (`verification_documents`), 6 abas de fila rápida, ordenação prioritária, drawer lateral com dashboard individual e botão de visualização somente leitura (Suporte).
*  [ ] **Bloqueio de Exibição na Vitrine Pública (EVOL-006, adiado):** quando os serviços da busca vierem de cadastros de clínicas, descartar clínicas sem status `APROVADO`. Até essa fonte existir, preservar as ofertas demonstrativas mock atuais na vitrine.

--------------------------------------------------------------------------------

#### 3) Operação, Presença e Cobrança (SPEC-09) e canais (SPEC-07)
##### 3.1 Máquina de Estados Operacional (SPEC-09)
| Status | Cor Tailwind | Descrição / Ação |
| ------ | ------ | ------ |
| **`SOLICITADO`** | Azul (`blue-500`) | Solicitação de exames recebida. Botão "Confirmar Agendamento" ativo. |
| **`CONFIRMADO_CLINICA`**| Amarelo (`amber-500`) | Horário confirmado; token único do par `(orderId, clinicId)` gerado na primeira confirmação da clínica no pedido e a respectiva `orderFee` do paciente passa a `PENDENTE_PAGAMENTO`. |
| **`REALIZADO`** | Verde (`emerald-600`)| Check-in no guichê (token ou busca manual) seguido da ação explícita "Marcar realizado". |
| **`NAO_COMPARECEU`** | Cinza (`slate-600`)| Ausência registrada pela clínica; token continua válido para eventual prova de guichê (`MANUAL_REVERSAL`). |
| **`CANCELADO`** | Vermelho (`red-500`)| Agendamento cancelado. |

O status legado `PAGO` é eliminado do código em conformidade com a SPEC-09. `PAGO`, `PENDENCIA_PAGAMENTO`, `FINALIZADO`, `AGUARDANDO_PAGAMENTO` e `ESTORNO_SOLICITADO` **não** entram no enum de agendamento. O pagamento da taxa de R$ 5,00 por par `(orderId, clinicId)` pertence exclusivamente ao paciente na Máquina 2 (`orderFee`: `AGUARDANDO_CONFIRMACAO`, `PENDENTE_PAGAMENTO`, `PAGA`, `ISENTA`).
* [ ] Um item do titular e outro de terceiro na mesma clínica geram juntos uma taxa de R$ 5 e um token após confirmação. O titular recebe notificações, confirma, paga e apresenta o token. No check-in, destacar o nome de quem fará cada exame.
* [x] D01-A · Usar contas demo vinculadas a cli-1…cli-5. Isolar agenda, painel, financeiro, cache e bloqueio por clínica da sessão. Conta nova sem oferta começa com agenda vazia. Em Acessar Portal, usar cli-1@example.test até cli-5@example.test com senha fictícia preenchida. Ver tests/pedidos.spec.js.
* [x] D02-C · Consultar o token sem alterar presença. Exibir candidatos por data, exame e beneficiário, todos desmarcados. Confirmar só os itens selecionados. Destacar reversão excepcional e exigir confirmação explícita. Revalidar tudo antes de gravar. Permitir reapresentação para os demais itens. Nunca exibir código em agenda, resposta ou toast.
* [x] D03-A · Usar base v2 independente. Preservar integralmente v1 sem importar ou atribuir pagamentos antigos. Ver SPEC-26 §7.

*  [x] **Token de presença e check-in em duas etapas (SPEC-09 v1 mock):** check-in por clínica registra chegada (`checkedInAt`) antes de habilitar "Marcar realizado"; sem cobrança de taxa à clínica. Na v2 o token pertence ao par (orderId, clinicId). D02-C implementada. Consultar token, marcar procedimentos e confirmar a seleção. Reversão exige aceite extra. Chegada manual exige justificativa de 5 a 300 caracteres. Ver [testes de recepção](../../tests/checkin.spec.js).
*  [ ] **WhatsApp (`WhatsAppNotificationModal.jsx`, SPEC-07 / EVOL-005):** confirmação e lembrete de preparo.

--------------------------------------------------------------------------------

#### 4) Catálogo de Meus Serviços (/dashboard/servicos)
*  [x] **Listagem:** Cards com Foto do Procedimento/Equipamento, Nome do exame, Valor Particular (R$) e badges de convênios aceitos.
*  [x] **Cadastro e Edição (ServiceFormModal.jsx):** Modal completo com upload de foto Base64, código TUSS, categoria, valor particular, preparo do paciente e **multi-select de convênios** (`insurances.js`).
*  [x] **Filtro por Categoria:** Reuso de `FilterButtonGroup.jsx` para navegar por nichos de exames.

--------------------------------------------------------------------------------

#### 5) Financeiro e Perfil da Clínica

*  [ ] **Avisos do perfil · [SPEC-19](../specs/SPEC-19-avisos-perfil-clinica.md)**. Em 21/12/2026, /dashboard/perfil já alterna os alertas de fotos, capa e endereço, mas oculta o card quando estão completos. Pendente mostrar sucesso com dados salvos e reavaliar após alterações. A moderação do dashboard permanece independente.
*  [x] **Financeiro (`/dashboard/financeiro`, SPEC-09):** Exibir os 3 cards na ordem **`3 → 2 → 1`** (**Receita pendente de validação** → **Receita confirmada** → **Exame realizado**) e **Gráfico de Progressão de Agendamento por Pagamento** filtrável por **Ano** e **Mês** (Realizados vs. Pendentes e Particular vs. Convênio), sem status `PAGO`, sem bloco de chave PIX da clínica e sem cobrança de taxa/boleto semanal contra a clínica.
*  [x] **Perfil & Vitrine de Fotos (/dashboard/perfil):** Upload categorizado de fotos (Fachada, Recepção, Consultórios), foto de capa principal e pré-visualização do card da clínica; telefone comercial independente do contato pessoal do gestor cadastrado na Etapa 3.

--------------------------------------------------------------------------------

#### 6) Mapa Rápido de Status (Visão Executiva)
| Área | Status |
| ------ | ------ |
| Landing + rotas base + modal por perfil | **Concluído** |
| Credenciamento B2B Completo | **Concluído v1 mock (`SPEC-05`)** — copy da Etapa 4 a alinhar ao ciclo `90+9+45d` |
| Trava de Moderação Admin | **Em andamento (`SPEC-05`)** — etapas 1–5 v1 mock concluídas; ciclo `90+9+45d`, validação documental e grade `/admin/clinicas` (`EVOL-021`) especificados em `2026-12-17` e pendentes em código; filtro de catálogo adiado em `EVOL-006` |
| Virtualização Somente Leitura (Suporte) | **Especificado (`SPEC-14` / `EVOL-023`)** — pendente de implementação (aguarda `SPEC-13`) |
| Dashboard + ClinicShell + Métricas | **Concluído** · saída compartilhada na SPEC-20 |
| Catálogo de Serviços + Fotos + Convênios | **Concluído** |
| Agenda + Máquina de Estados | **SPEC-26 concluída no mock** · Recusar (solicitado) e Cancelar agendamento (confirmado) exigem motivo de até 300 caracteres. Voltar mantém o item. Cancelar todos antes da primeira confirmação isenta o grupo. Depois dela a taxa é preservada. Check-in seletivo concluído. Painel e financeiro homologados por unidade. Matriz 1.5.4.10 aprovada em 360 e 1280 px. |
| Google Auth + WhatsApp | **Planejado (`SPEC-07` / EVOL-005)** |
| Financeiro da Clínica | **Concluído (`SPEC-09`: cards `3 → 2 → 1` + gráfico Ano/Mês mantidos sem alterações)** |
