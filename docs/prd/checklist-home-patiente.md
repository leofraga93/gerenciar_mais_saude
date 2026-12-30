### Checklist - Credenciamento do Paciente, Agendamento Web e Evolução Mobile
**Jornada web em 23/12/2026 — EM ANDAMENTO.** SPEC-26 concluída no mock v2. [Roteiro de homologação](roteiro-homologacao-spec-26.md). Os registros v1 são históricos. Consultar o [plano e a auditoria](#plano-paciente) para avaliar a revisão v0.5.0. Documentação não comprova implementação.

Base de comparação: `docs/prd/checklist-landing-page.md`, SPEC-06, SPEC-07, SPEC-09 e requisitos de negócio B2B2C.
Roadmap transversal de evolução: `docs/prd/roadmap-evolucao.md` (itens EVOL-001 a EVOL-026, geocodificação em EVOL-002, Google Auth e WhatsApp em EVOL-005, Pix dinâmico em EVOL-014, Zelo IA em EVOL-018, dependentes formais em EVOL-022, visualização somente leitura do suporte em EVOL-023 e busca, complemento e remarcação em EVOL-024 a EVOL-026).
**Escopo desta fase:** Front-end visual + Mock Data + Reaproveitamento de componentes e utilitários.
**Fora de escopo agora:** Banco de dados PostgreSQL, fetch/axios real, integração com API Spring Boot, gateway real de Pix.
**Revisão de arquitetura:** 2026-12-23 — check-in seletivo implementado no mock conforme definido na SPEC-26, taxa de R$ 5,00 e token passam para o par `(orderId, clinicId)` na `SPEC-09` (base v2 homologada na SPEC-26), validade da carteirinha na requisição (`SPEC-13` / `openapi.yaml` `v0.5.0`) e dependentes formais mapeados em `EVOL-022`.

--------------------------------------------------------------------------------

#### Visão do fluxo de entrada e agendamento do paciente
```text
Visitante → Vitrine pública ────────────┐
Paciente → Perfil → Buscar exames ─────┴→ Catálogo compartilhado
                                           ↓
                           Lista → Revisão → Acesso se necessário
                                           ↓
                          Pedido enviado → Perfil com pedido aberto
App Mobile em etapa futura
```

--------------------------------------------------------------------------------

#### 1) O que já temos (Concluído)
*  [x] **Entrada atual:** Landing page com modal de acesso por abas (Clínica vs. Paciente) e redirecionamento mock para /paciente/inicio (src/pages/LandingPage.jsx).
*  [x] **Hub Neutro e Seleção de Nicho (SPEC-04):** A tela inicial apresenta uma proposta institucional e escolha explícita; depois exibe a visão B2C ou B2B correspondente.
*  [x] **Identidade Visual:** Padrão global de cores, tipografia e utilitários em src/index.css.
*  [x] **Componente FormField:** Estrutura para rótulos, erros acessíveis e bordas vermelhas.
*  [x] **Componente Toast:** Sistema de notificações flutuantes.
*  [x] **Wizard de Cadastro do Paciente (/cadastro-paciente):** 3 etapas com validação de CPF (DV), idade mínima (18+), e-mail/senha com `PasswordInput.jsx` e suporte a convênios em pills.
*  [x] **Título do cadastro:** A finalidade da página é informada diretamente pelo título, sem etiqueta/eyebrow decorativo acima dele.
*  [x] **Página do Paciente (/paciente/inicio):** Perfil read-only, banner unificado `ClinicActionBanner`, pedidos recentes do fluxo web SPEC-06 e CTAs App Store / Google Play.

--------------------------------------------------------------------------------

#### 2) Agendamento Web: Carrinho de Exames, Resumo Consolidado e Busca para Terceiros (SPEC-06)
**Decisão:** o primeiro fluxo de carrinho e solicitação de agendamentos será concluído no site. A integração equivalente ao App Mobile ocorrerá depois e não é pré-requisito para o fluxo web.
##### 2.1 Carrinho de Exames — Multi-Agendamento (`useExamCart.js` / `cartStore.js`)
*  [x] **Inclusão de Múltiplos Exames:** Cada card abre a configuração pela ação "Solicitar agendamento". O botão "Adicionar Exame" confirma a inclusão, atualiza o contador vermelho e retorna à vitrine.
*  [x] **Painel da Lista de Exames (`ExamCartDrawer.jsx`):** O ícone com contador acumulado abre a lista para revisar os exames, concluir a solicitação e remover itens.
 A ação "Revisar solicitação" abre `ExamRequestReviewModal.jsx`; o acesso/cadastro preserva a lista, que só é limpa após submissão mock bem-sucedida. A lateral apresenta resumo com edição; salvar atualiza o item existente. A revisão final precede o login/cadastro, que mantém a lista até o envio bem-sucedido.
*  [x] **Componente Individual por Exame (`ExamCartItem.jsx`):**
    - Seletor de **Data e horário disponíveis** do exame antes de adicioná-lo à lista.
    - Filtro de **Período** na landing (`MANHA`, `TARDE`, `NOITE`); cada item recebe somente data e horário do período escolhido.
    - Modalidade de Pagamento: seleção entre Particular e convênios efetivamente oferecidos pela clínica para o serviço; elegibilidade do beneficiário e **validade da carteirinha** (`insuranceCardNumber` + `insuranceCardExpiryDate >= selectedDate`, `INSURANCE_CARD_EXPIRED` por item em 200 na pré-validação e 422 ao criar, inclusive terceiros) previstas em `SPEC-13` e `openapi.yaml` (`v0.5.0`).
    - Exibição destacada das **Orientações de Preparo (`descriptionPrep`)**.
    - O botão "Adicionar Exame" exibe carregamento e confirmação de salvo; após salvar, fecha a lateral e mantém o catálogo de origem.
*  [x] Após login ou cadastro iniciado na revisão final, submeter os exames preservados e direcionar à área do paciente; a lista só é limpa após envio bem-sucedido.

##### 2.2 Busca Geolocalizada para Terceiros (`LocationSearchInput.jsx`)
*  [x] **Seleção Manual de Região de Referência (mock):** O paciente escolhe entre as regiões locais disponíveis em `LocationSearchInput.jsx`; coordenadas aproximadas ficam em `src/data/locationCatalog.js`. Geocodificação de endereço/CEP arbitrário permanece futura conforme SPEC-06.
*  [x] **Reordenação Dinâmica (mock):** Reordena clínicas e exames por distância de Haversine e desempata por maior avaliação da clínica.

##### 2.3 Resumo no perfil (PatientRecentOrdersCard.jsx)
*  [x] **Retorno ao perfil (PAC-16, teste 03).** A SPEC-18 substitui o retorno à vitrine definido na SPEC-17. Após envio bem-sucedido, abrir /paciente/inicio com o pedido correspondente expandido.
*  [x] **Detalhes do pedido.** Mostrar exames, clínicas, datas, horários, status, pagamento, subtotal particular e preparo por item no histórico.
*  [x] **Envio em Lote:** `appointmentService.js` cria um `orderId`, persiste todos os agendamentos mock em lote com status inicial `SOLICITADO` e valida seleção/disponibilidade. Um pedido pode incluir mais de uma clínica; token e taxa por clínica são da SPEC-09.

--------------------------------------------------------------------------------

##### 2.4 Token de presença, Taxa por Clínica no Pedido e Portal Completo (SPEC-09)
*  [x] **Barra e avisos.** No perfil, uma única ação **Buscar exames** leva a /paciente/catalogo. Manter Alterar cadastro nos dados pessoais. Avisos variam conforme consultas, taxas, comparecimento e solicitações.
*  [x] **Acesso prioritário no topo:** Exibir logo no topo da área do paciente qualquer token ativo (`CONFIRMADO_CLINICA`) para apresentação presencial e pendência de taxa de R$ 5,00 (`orderFee === 'PENDENTE_PAGAMENTO'`) com ação de quitação à vista (PIX mock).
*  [ ] **Token e Taxa de R$ 5,00 por par `(orderId, clinicId)` (revisão 2026-12-17, pendente em código mock):** Gerado na primeira confirmação de qualquer item daquela clínica no pedido; `orderFee` de R$ 5,00 por par `(orderId, clinicId)` (1 ou mais exames na mesma clínica = 1 taxa e 1 token; clínicas distintas = taxas e tokens independentes, inclusive em convênio). *(A v1 mock de `2026-11-18` ainda opera por `orderId`.)*
*  [ ] Conferir no carrinho e no portal a carteirinha de titular e terceiro. Aceitar validade no dia do exame e identificar o item vencido. Ver SPEC-06 e SPEC-13.
* [ ] Seletor por item, reuso dos dados, declaração para terceiros e cartão do beneficiário conforme SPEC-06. Exibir todos os erros por item.
*  [x] **Trava obrigatória de novo pedido:** Impedir submissão de novo carrinho enquanto houver qualquer `orderFee` em `PENDENTE_PAGAMENTO` (`FEE_PAYMENT_PENDING`) ou item passado em `CONFIRMADO_CLINICA` sem declaração de comparecimento (`ATTENDANCE_PENDING`).
*  [x] **Edição cadastral ("Alterar cadastro"):** Permitir editar telefone, e-mail e convênios mantendo CPF, nome completo e data de nascimento fixos. *(Envio de documento de identificação para correção de CPF via suporte mapeado em `SPEC-13` / `openapi.yaml` `v0.5.0`.)*
*  [x] **Bloco lateral "Sua Saúde no Bolso!":** Exibir os 4 benefícios solicitados (incluindo taxa de R$ 5,00), 100% com ícones vetoriais (zero emojis) e alinhamento visual sem espaço ocioso em *Dados do Paciente*.

#### 3) Canais Digitais e Autenticação (SPEC-07)
*  [ ] **Google Auth (`AuthModal.jsx`, EVOL-005):** Integração OAuth/OIDC futura, dependente de configuração de provedor e validação segura de tokens.
*  [ ] **Notificações via WhatsApp (EVOL-005):** Integração futura via WhatsApp Business Platform ou provedor oficial, dependente de credenciais, templates e webhooks.

--------------------------------------------------------------------------------

#### 4) Mapa de Status (Visão Executiva)
| Módulo / Funcionalidade | Status | Arquivo de Referência |
| ------ | ------ | ------ |
| **Integridade imediata do frontend (E1)** | **CONCLUÍDA · 18/12/2026 · [D01 a D09](#d09)** | [SPEC-15](../specs/SPEC-15-integridade-frontend-paciente.md) · PAC-01 a PAC-08 |
| **Jornada integrada (E2–E8)** | **PENDENTE** | [Auditoria](#auditoria-paciente) · PAC-09 a PAC-28 · Plano E2 em §5.16 |
| **Wizard de Cadastro Paciente** | **Concluído** | `src/pages/PatientSignupPage.jsx` |
| **Página Boas-Vindas / Perfil** | **Concluído** | `src/pages/PatientWelcomePage.jsx` |
| **Carrinho de Exames (`useExamCart`)** | **Concluído (SPEC-06 web mock)** | `src/hooks/useExamCart.js` / `src/components/patient/ExamCartDrawer.jsx` |
| **Item do Carrinho (`ExamCartItem`)** | **Concluído (SPEC-06 web mock)** | `src/components/patient/ExamCartItem.jsx` |
| **Busca para Terceiros (`LocationSearchInput`)** | **Concluído (mock; API futura EVOL-002)** | `src/components/patient/LocationSearchInput.jsx` / `src/data/locationCatalog.js` |
| **Regressão automatizada do catálogo** | **Suíte implantada** · REG-001 adiado | [SPEC-21](../specs/SPEC-21-regressao-catalogo.md) · §5.13 |
| **Cartão de token responsivo** | **Corrigido** · REG-002 | [SPEC-22](../specs/SPEC-22-token-responsivo.md) · §5.14 |
| **Entrega 1.5 · Rascunho no perfil** | **Concluído** · REG-005 | [SPEC-23](../specs/SPEC-23-rascunho-paciente.md) · §5.17 |
| **Lista compacta no perfil** | **Concluída** · PAC-27 | [SPEC-24](../specs/SPEC-24-lista-compacta-paciente.md) · §5.18 |
| **Ações da lista** | **Padronizadas** · PAC-27 | [SPEC-25](../specs/SPEC-25-acoes-lista-paciente.md) · §5.18 |
| **1.5.4 · Tokens e taxas por clínica** | **Concluída no mock · REG-004 corrigida** · PAC-20 | [SPEC-26](../specs/SPEC-26-integridade-pedidos-tokens-taxas-clinica.md) · §5.19 |
| **1.5.5 · Perfil e histórico** | **Planejada · Gatekeeper documental aprovado · D01–D16** · PAC-23 | [SPEC-27](../specs/SPEC-27-perfil-e-historico-paciente.md) · §5.21 |
| **Saída do perfil e da clínica** | **Concluída · [SPEC-20](../specs/SPEC-20-acoes-cabecalho-paciente.md)** | LogoutButton · §5.12 |
| **Catálogo interno, revisão e perfil** | **Concluído no mock · [SPEC-18](../specs/SPEC-18-catalogo-e-portal-paciente.md)** | ServiceCatalog, PatientCatalogPage, PatientHeader e PatientRecentOrdersCard |
| **Consulta de Pedidos (`usePatientAppointments`)** | **Concluído (SPEC-06 web mock)** | `src/hooks/usePatientAppointments.js` / `src/pages/PatientWelcomePage.jsx` |
| **Token de presença, taxa R$ 5,00 ao paciente e gestão do portal** | **Portal v2 validado na SPEC-26 §7 · 1.5.4.8** | `src/pages/PatientWelcomePage.jsx` / `src/components/patient/PatientTopPriorityBar.jsx` / `src/components/patient/PatientProfileEditModal.jsx` |
| **Validade da carteirinha** | **Especificado (v0.5.0)** | Pré-validação 200 por item, criação 422 se vencida |
| **Beneficiário eventual** | **Especificado, mock pendente** | SPEC-06 e SPEC-13, sem perfil permanente |
| **Cadastro formal de Dependentes** | **Futuro (`EVOL-022`)** | Roadmap de evolução |
| **Google Auth (`AuthModal`)** | **Futuro (EVOL-005; integração externa)** | `src/components/landing/AuthModal.jsx` |
| **Notificações via WhatsApp** | **Futuro (EVOL-005; integração externa)** | Roadmap de evolução |
| **Mascote e Chatbot IA (Zelo)** | **Futuro (EVOL-018)** | Roadmap de evolução |

<a id="plano-paciente"></a>

#### 5) Plano de execução e acompanhamento do paciente

**Base de 17/12/2026.** A revisão da auditoria de 16/12 confrontou o código com o [OpenAPI v0.4.0](../api/openapi.yaml) e as SPECs 06, 09, 10, 13 e 14. O mock v1 oferece cadastro, busca regional, carrinho, revisão, pedido em lote, resumo no caminho autenticado, perfil, histórico, declaração de presença e quitação simulada. As pendências abaixo qualificam os resultados históricos da seção 4. Sem homologação integrada.

##### 5.1 Plano anterior à execução da Entrega 1

| Ordem | Atividade | Condição para avançar |
| --- | --- | --- |
| 0.1 · Concluída | Ler este registro, SPEC-15 §§1–7, SPEC-06 e regras do cadastro. Conferir alterações locais e consumidores compartilhados. | Preservar trabalho em andamento e resolver ambiguidades pelo Gatekeeper antes de codificar. |
| 0.2 · Concluída | Reproduzir em sessão isolada com dados fictícios. Registrar navegador, fuso, data e versão do código. | Conferir os 25 procedimentos, um carrinho válido, um legado incompatível e cadastro direto ou iniciado na revisão. Anotar divergências. |
| 0.3 · Concluída | Na abertura da implementação, executar lint e build de referência. | Separar falhas preexistentes e confirmar que a correção dispensa API ou migração. |
| 1.1 · Concluída | PAC-01 e PAC-02 primeiro. Unificar vínculo e dados antes de validar o carrinho. | D01 e D02, inclusive item legado e vínculo ambíguo. |
| 1.2 · Concluída | PAC-03, PAC-04 e PAC-07. Compartilhar validações entre cadastro e perfil. | D03, D04 e D07. |
| 1.3 · Concluída | PAC-05, PAC-06 e PAC-08. Conferir localização, rascunho, lista e mensagens. | D05, D06 e D08, inclusive teclado e preservação da lista. |
| 1.4 · Concluída | Repetir fluxos completos, lint e build. | D09 aprovado, evidências por ID e sincronização da SPEC-15 §8 e deste PRD. |

<a id="auditoria-paciente"></a>

##### 5.2 Entrega 1 — Integridade imediata do frontend

Critérios em [SPEC-15 §§4 e 6](../specs/SPEC-15-integridade-frontend-paciente.md). P0 indica risco de identidade, procedimento ou cobrança incorreta. P1 indica falha funcional. P2 indica comunicação ou usabilidade. “Original” remete aos problemas numerados na seção 2 da auditoria de 16/12.

| ID | Achado e correção | Aceite | Estado |
| --- | --- | --- | --- |
| PAC-01 · P0 | Original 5. PatientNicheView associa 9 procedimentos corretamente, 13 ficam sem oferta e 3 recebem vínculo falso por TUSS. Proteger também a criação em appointmentService. | D01 | [x] Concluído em 18/12/2026 |
| PAC-02 · P0 | Original 5. Pediatria exibida a R$ 220 levava a Ginecologia de R$ 250. Alinhar preço, duração, preparo e planos à oferta. | D02 | [x] Concluído em 18/12/2026 |
| PAC-03 · P1 | Original 9. Corrigir idade civil em UTC−3 e igualdade literal das senhas em patientSignupValidation. | D03 | [x] Concluído em 18/12/2026 |
| PAC-04 · P1 | Original 10. Impedir salto do passo 2, limpar erros resolvidos e evitar reenvio durante a navegação. | D04 | [x] Concluído em 18/12/2026 |
| PAC-05 · P1 | Original 8. LocationSearchInput mantém texto antigo ou livre após restauração. Sincronizar seleção e texto. | D05 | [x] Concluído em 18/12/2026 |
| PAC-06 · P1 | Original 11. ExamCartDrawer bloqueia antes de mostrar erros. Explicar oferta, horário e pagamento por item. Preservar edição. | D06 | [x] Concluído em 18/12/2026 |
| PAC-07 · P1 | Cadastro e edição divergem sobre Particular. Unificar exclusividade sem limitar a oferta ao perfil. | D07 | [x] Concluído em 18/12/2026 |
| PAC-08 · P2 | Remover jargão, referência indevida a planos do perfil, sobretítulo e textos de inclusão ao editar. Revisar categorias e estados vazios. | D08 | [x] Concluído em 18/12/2026 |

- [x] D09 aprovado em 18/12/2026. [Evidências de fechamento da E1](#d09).

##### 5.3 Pendências posteriores e decisões preservadas

| ID / entrega | Evidência inicial | Resultado a verificar e dependência | Estado |
| --- | --- | --- | --- |
| PAC-09 · E2 · P0 | Originais 1–2. Cadastro direto agora inicia sessão simulada (SPEC-18). Login em LandingPage substitui perfil por pat-default e herda ORD-2026-000102 e apt-002 das fixtures. | [Reproduzido em D09](#d09). Cadastro autenticado e login validado preservando a conta. Testar dois pacientes. SPEC-10/13. | Pendente |
| PAC-10 · E2 · P0 | Originais 3–4. Catálogo interno com verificação local na SPEC-18. Perfil ainda sem guard, perfil padrão, sessões simultâneas e logout incompleto. | Bloquear perfil errado e visitante, isolar cache, limpar sessão, carrinho, retorno e nicho. Testar recarga com JWT em memória. | Pendente |
| PAC-11 · E2 | AuthModal tem validações divergentes, erros persistentes e feedback insuficiente. | Uniformizar e-mail, erros acessíveis, espera, termos e privacidade, hero autenticado. Avaliar recuperação de senha e rota desconhecida. | Pendente |
| PAC-12 · E3 | Catálogo interno compartilhado entregue (§5.11). Busca sem comparação, clínica, bairro ou distância visível. | Vitrine por offerId, avaliação, comparação, filtros sem resultados, GPS, CEP e busca manual. SPEC-11 a criar, EVOL-002/008. | Parcial |
| PAC-13 · E3 · P0 | appointmentService força active e APROVADO. | Aplicar elegibilidade comercial e administrativa em catálogo, agenda e criação. Preservar confirmados na suspensão. SPEC-05/13. | Pendente |
| PAC-14 · E4 | Localização alternativa não identifica beneficiário. | SELF ou THIRD_PARTY, reuso, edição e limpeza por item. Fechar declaração e comprovação para menores. SPEC-06/13. | Especificação parcial |
| PAC-15 · E4 | Falta carteirinha por beneficiário. | Testar validade anterior, igual e posterior. Pré-validação 200 com erros por item, estrutura inválida 422, vencimento na criação 422 com índice. SPEC-06/13. | Especificado |
| PAC-16 · E5 | Original 7. Retomada após acesso e abandono do cadastro. | SPEC-17 explicou o envio automático. SPEC-18 abre o pedido no perfil após envio. Rever Escape e retorno residual ao abandonar o cadastro. | Parcial |
| PAC-17 · E5 | Grade padrão ignora expediente salvo e reservas simultâneas. | Validar America/Bahia, capacidade, duplicidade, idempotência e atomicidade. Disputar última vaga com 409 sem gravação parcial. SPEC-13. | Pendente |
| PAC-18 · E5 | Original 12. Fixtures com preço cheio em convênio, IDs divergentes e sequência por contagem. | Padronizar preço zero em convênio e IDs. Mapear período, categoria, acceptTerms e dados da oferta para HTTP. Testar geração anual sem colisão. | Pendente |
| PAC-19 · E5 | Primeiro bloqueio oculta outras pendências. Período herdado fica fixo. | Avaliar alteração de período e apresentar erros simultâneos por índice e pendências. Revalidar antes de gravar. SPEC-06/13. | Pendente |
| PAC-20 · E6 · P0 | Agrupamento por pedido e clínica integrado na v2, com validação transversal em 360 e 1280 px. | Uma taxa em espera por clínica no envio. Primeira confirmação ativa a cobrança de R$ 5 e gera token do grupo. Ver SPEC-26 §6 e §7. | Portal validado · REG-004 corrigida no mock · REG-006 corrigida |
| PAC-21 · E6 | Revisão e resumo omitem taxa. Convênio aparece como zero. Quitação em um clique. | Separar previsão por clínica do total particular, identificar convênio, mapear feeAmount e waivedReason. Decidir confirmação do pagamento. | Pendente |
| PAC-22 · E7 | Original 6. Máquina permite cancelar, portal não oferece ação. | Cancelar em SOLICITADO e CONFIRMADO_CLINICA. Verificar isenção antes da primeira confirmação e preservação posterior da taxa. SPEC-09. | Pendente |
| PAC-23 · E7 | Histórico por pedido e clínica, presença por item e tratamento de falha da cópia validados na SPEC-26. | Exibir clínica, beneficiário, preparo, endereço, totais, motivo, check-in, declaração e contador. Tratar falha ao copiar. Data passada isolada não expira token. Respeitar reversão em NAO_COMPARECEU. | Parcial · SPEC-27 planejada (§5.21), implementação pendente |
| PAC-24 · E7 | Banner permanente, hash sem rolagem garantida, toast repetível, ausência de loading/erro e Particular contado como plano. | Revisar navegação, cabeçalho, nascimento, texto da taxa e lojas. Avaliar expansão simultânea, troca de senha e exclusão de conta. | Pendente |
| PAC-25 · E7 | CPF fixo e suporte sem integração. | Verificar envio privado, revisão, mascaramento e auditoria obrigatória. Definir limites, descarte, telas e retenção dos logs. SPEC-13/14. | Especificação parcial |
| PAC-26 · E8 | Auditoria estática e comparação dos catálogos. | Homologar contas isoladas, pedidos multiclínica, terceiros, convênio, concorrência, pagamento, cancelamento, presença, teclado, responsividade e paridade OpenAPI. | Pendente |
| PAC-27 · E5/E6 | Rascunho compartilhado e compacto entregue. Falta complementar solicitação enviada. | SPEC-23/24 · §§5.17–5.18. EVOL-025 depende de REG-004 e contrato. | Parcial · REG-005 concluída |
| PAC-28 · E7 | Sem remarcação pelo paciente. | EVOL-026 · §5.15. Validar prazo, limite e segunda tentativa. | Pendente |

Preservar dependentes permanentes em EVOL-022, Google e WhatsApp em EVOL-005, mobile em EVOL-003, PIX dinâmico em EVOL-014 e Zelo em EVOL-018.

##### 5.4 Histórico de execução e fechamento

Ao iniciar, registrar ID, SPEC e estado em andamento. Ao verificar, registrar cenário, resultado, data e referência de mudança ou teste sem dados pessoais. Atualizar a linha de origem e o mapa da seção 4. Indicar motivo e decisão necessária em bloqueios. Reabrir o ID em regressões preservando o histórico. Vincular entregas desmembradas ao ID original. Só concluir com evidência.

| Data | IDs | Marco | Evidência e próximo controle |
| --- | --- | --- | --- |
| 2026-12-17 | PAC-01 a PAC-26 | Auditoria registrada e E1 planejada | Leitura do código e comparação dos catálogos. Nenhuma correção executada. Próximo controle em 5.1, etapa 0.1. |
| 2026-12-17 | PAC-01 a PAC-08 · SPEC-15 §7 | 0.1 auditada, implementação pendente | Q1 Sim (tipos e payload local), Q2 Sim (mensagens e estados vazios), Q3 Sim (fixtures, sessionStorage e chaves de cache), Q4 Não (alcance da garantia de gravação). As 20 dependências diretas coincidem com package-lock.json. Sem instalação ou teste funcional. |

| 2026-12-17 | PAC-06 · D06/D09 | 0.1 concluída · Q1–Q4 Sim | Alternativa A aprovada. Tratar falhas locais do carrinho sem falso sucesso ou perda da seleção. Rejeitar o lote inválido antes de gravar pedido ou taxa. Ver SPEC-15 §§2, 4 e 7. |
| 2026-12-18 | PAC-05, PAC-06 e PAC-08 · SPEC-15 | 1.3 concluída | [Testes e resultados em 5.8](#pac-05-06-08). Próximo controle em 1.4, D09. |
| 2026-12-18 | PAC-01 a PAC-08 · SPEC-15 · D09 | [x] 1.4 e E1 concluídas | Base 4f4766a com alterações locais. [Regressão e limites em 5.9](#d09). PAC-09 a PAC-26 mantêm seus estados. |
| 2026-12-21 | PAC-16 · SPEC-17 | Teste 03 concluído | Ver §5.10. Destino posteriormente alterado na SPEC-18. |
| 2026-12-21 | PAC-09/10/12/16 · SPEC-18 | Catálogo e perfil concluídos no mock | Evidências em §5.11. E2 segue pendente de autenticação e isolamento. |
| 2026-12-21 | SPEC-20 · PAC-12/17/20 | Cabeçalhos validados | Diagnóstico, testes independentes e decisões abertas em §5.12. |
| 2026-12-21 | SPEC-21/22 · PAC-12/20 | Testes e cartão de token | [Mapa de regressões](mapa-regressoes.md) · §§5.13–5.14. |
| 2026-12-21 | PAC-09–12/20/27/28 | Revisão pré-E2, REG-004 e decisões do cliente | §§5.15–5.16. Sem alteração funcional. |
| 2026-12-22 | SPEC-23 · PAC-27 | [x] REG-005 · Editar e Revisar pelo perfil | §5.17 · Rascunho não enviado. |
| 2026-12-22 | SPEC-24 · PAC-27 | [x] Alternativa B adaptada | §5.18 · Minha lista de exames compacta. |
| 2026-12-22 | SPEC-25 · PAC-27 | [x] Edição e revisão compartilhadas | §5.18 · Testadas em 360 e 1280 px. |
| 2026-12-22 | SPEC-26 · PAC-20 | Bloco 1 concluído · npm run verify aprovado | §5.19 · D01-A, D02-C e D03-A aprovadas. |
| 2026-12-23 | SPEC-26 · PAC-20 | REG-004 encerrada no mock | §5.19 · 360 e 1280 px, npm run verify aprovado. |

**Encaminhamento PAC-17/E5.** Os serviços atuais gravam agendamentos e taxas separadamente em localStorage. A atomicidade do pedido e da taxa fica no backend. Cobrir também falha na segunda gravação e reconciliação da lista após pedido criado sem repetir o envio. Preservar a cobrança mock na E1.

##### 5.5 Referência anterior à implementação — 17/12/2026

**0.2 concluída.** Código de referência `4f4766a`, sem diferenças em src. Chrome 159.0.8154.60 sem interface, perfis temporários isolados, Vite em loopback, America/Bahia, dados fictícios. Os resultados abaixo registram defeitos anteriores à E1. Não representam aprovação de D01–D09.

| IDs | Procedimento | Resultado observado |
| --- | --- | --- |
| PAC-01/02 | Reproduzir a busca por nome e depois TUSS nos 25 procedimentos. Inserir separadamente um item válido e um legado no cartStore e chamar createAppointmentOrder com horário da grade. | 9 correspondências, 13 ausentes e 3 falsas (Cardiologia, Pediatria e Dermatologia). std-img-1/srv-1 aceito por R$ 180. std-con-4 de Pediatria aceito como srv-5 de Ginecologia por R$ 250. Ambos em SOLICITADO. |
| PAC-03/04 | Executar validadores locais no navegador e clicar no passo 3 após preencher só o primeiro passo. | Nascimento em 18/12/2008 computado como 18 anos na véspera. Senhas idênticas com espaços nas pontas recusadas. Passo 3 aberto sem validar o 2. |
| PAC-05/08 | Selecionar Pituba, limpar filtros, depois digitar região inexistente e sair do campo. | Pituba permaneceu visível após limpeza. Texto livre permaneceu ao sair. Estado vazio exibiu “mock”. |
| PAC-06 | Abrir rascunho incompleto e simular falha de setItem durante inclusão, restaurando a função em seguida. | Adicionar desabilitado antes de explicar os erros. Exceção simulada registrada no console, retorno de um item e releitura vazia. |
| PAC-07 | Abrir edição do perfil de demonstração e selecionar Particular e Unimed. | Ambos os botões ficaram selecionados simultaneamente. |
| PAC-09/16 · controle fora de E1 | Preencher cadastro direto e repetir com lista válida preparada no cartStore, passando por Lista de exames → Concluir solicitação → Concluir → Cadastre-se. | Ambos chegaram ao portal. Direto sem flag de autenticação. Pela revisão, retorno ativo ao abrir cadastro, flag de autenticação verdadeira no portal, retorno removido, lista vazia e exame exibido. |

**0.3 concluída.** Node 24.14.1, npm 11.19.1. `npm run lint` e `npm run build` terminaram com código 0. Vite 8.0.7 transformou 1.924 módulos. Aviso prévio de JS principal com 709,65 kB minificado (192,95 kB gzip), acima do limite de 500 kB. Não ampliar E1 para otimização de bundle.

**Consumidores compartilhados.** Conferir useExamCart e LandingPage ao alterar cartStore. Verificar usePatientProfile, PatientSignupPage, PatientProfileEditModal, PatientWelcomePage e ClinicShell para perfil e validações. Conferir useAppointments, usePatientAppointments e TokenCheckInForm nas mudanças de agendamento. PatientNicheView, ExamCartDrawer, ExamCartItem e appointmentService consomem catálogo ou grade. A E1 dispensa API, migração e dependências novas. Em 17/12 todos os critérios estavam abertos. Evolução registrada abaixo.

<a id="pac-01-02"></a>

##### 5.6 Execução de 18/12/2026 — etapa 1.1 concluída

| IDs | Alteração e evidência | Resultado |
| --- | --- | --- |
| PAC-01 · D01 | Vitrine, cartStore, ExamCartDrawer e appointmentService compartilham catalogOffers. Conferidos os 25 cards no Chrome 159 em perfil temporário. Busca por 10101012 manteve as cinco consultas. Ginecologia e Ortopedia disponíveis, Cardiologia, Pediatria e Dermatologia indisponíveis. Duplicidade simulada em memória bloqueada. | 9 ofertas únicas e 16 cards desabilitados sem dados comerciais. |
| PAC-01/02 · D01/D02 | Testados lotes com item válido e outro com vínculo Pediatria/srv-5, preço, preparo, planos, categoria ou clínica incompatíveis. Na lista, injetados três itens antigos junto aos nove válidos. | Seis rejeições na inclusão e no serviço sem escrita em localStorage. Edição dos itens inválidos e revisão bloqueadas. Remoção individual preservou os nove válidos. |
| PAC-02 · D02 | Verificados nove cards, buscas por preparo, rascunhos, sete contagens e filtros de planos, preço de R$ 25 a R$ 650 e período da manhã. Catálogo sem ofertas simulado em memória. | Faixa de preço desabilitada sem ofertas. Inclusão pela interface de std-img-1 vinculada a srv-1/cli-1 por R$ 180,00, duração de 30 min no card e preparo da oferta. |
| PAC-02 · D02 | Nove itens em lista, revisão e resumo com o Hemograma por Unimed. | Subtotal particular de R$ 1.815,00 em ambas as telas. Preparo conferido para os nove serviços. |
| Controle técnico | npm run lint e npm run build com saída 0. Vite 8.0.7, 1.925 módulos. | Avisos de tempo de plugins e pacote principal de 710,20 kB minificado, 193,16 kB gzip. Sem mudança de dependências, fixtures ou API. |

Na sequência, etapa 1.2 (PAC-03, PAC-04 e PAC-07). A regressão integral D09 continua na etapa 1.4.

<a id="pac-03-04-07"></a>

##### 5.7 Execução de 18/12/2026 — etapa 1.2 concluída

| IDs | Teste no Chrome 159 em sessão isolada | Resultado |
| --- | --- | --- |
| PAC-03 · D03 | Relógio simulado em 17/12/2026 na Bahia, navegador em America/Bahia e Asia/Tokyo. Datas 17/12/2008 e 17/12/1906 aceitas, 18/12/2008, 17/12/1905 e 29/02/2025 rejeitadas. Nascimento bissexto verificado em 28/02 e 01/03. | Idade civil consistente. Senhas idênticas com espaços aceitas. Mudar uma ponta mostrou divergência e corrigir removeu o erro. |
| PAC-04 · D04 | Antes era possível saltar do passo 1 ao 3. Repetição após ajuste, retorno e avanço, envio sem termos, erro simulado de escrita, nova tentativa com clique duplo e clique durante a espera. | Passo 2 com foco em e-mail. Dados mantidos, foco nos termos quando ausentes. Uma gravação bem-sucedida após falha, sem duplicação ou senha salva. |
| PAC-07 · D07 | Antes o perfil aceitava Particular e Unimed juntos. Testar Particular, Unimed, Unimed com Cassi, volta a Particular e remoção do último plano nas duas telas. Abrir legado misto, cancelar, repetir e salvar. | Exclusividade confirmada. Cancelar preservou o registro anterior. Perfil salvo só com Unimed ainda permite Cassi quando a oferta aceita. |

Lint e build aprovados. Cenários de navegação, envio e planos repetidos no preview de produção, aguardando o carregamento do carrinho. Otimização separada em [SPEC-16](../specs/SPEC-16-carregamento-por-rota.md). Naquele marco, a próxima etapa era 1.3, PAC-05/06/08. Não encerrar D09 antes da regressão integral.

<a id="pac-05-06-08"></a>

##### 5.8 Execução de 18/12/2026 — etapa 1.3 concluída

Chrome 159.0.8154.60 em perfil isolado, com dados fictícios. Testes de tela antes e depois das alterações.

| ID | Antes | Resultado verificado |
| --- | --- | --- |
| PAC-05 · D05 | Pituba persistia após limpar filtros e texto livre permanecia ao sair do campo. | Pituba por clique, Vilas do Atlântico por setas e Enter com reordenação. Consulta inexistente, Escape e saída preservam a região confirmada. Limpar filtros restaura Centro - Lauro de Freitas e os nove primeiros resultados, inclusive após carregar mais ou alterar só o texto. |
| PAC-06 · D06 | Inclusão incompleta bloqueada sem orientação. Só o horário inválido aparecia. Falha de escrita podia indicar sucesso. | A 360 px, data e horário ausentes levam o foco à data. Trocar data limpa hora. Horário expirado e plano incompatível em dois itens geram mensagens simultâneas e foco na primeira ação de correção. Cancelar preserva a seleção. Salvar mantém IDs e contador após recarga. Remover e limpar funcionam. Lista vazia sem envio. |
| PAC-06 · Alternativa A | A inclusão podia divergir do armazenamento local. | Falhas simuladas de escrita em gms_exam_cart ao incluir, editar, remover e limpar. Aviso, preservação do estado e nova tentativa com sucesso nas quatro ações. Clique repetido gerou um item. Dois lotes inválidos foram rejeitados pelo serviço sem alteração no localStorage. |
| PAC-08 · D08 | Jargão na busca e mensagem de inclusão na edição. | Textos da SPEC-15 §4 conferidos no código. Na tela, conferir região e busca sem resultado, categorias acentuadas, erros por item, lista vazia e mensagens distintas de inclusão e edição. Cobertura vinculada à oferta. |

Lint e build aprovados com saída 0. No preview de produção a 1280 px foram repetidos busca, restauração, inclusão com falha e nova tentativa, clique repetido e abertura da revisão. Nenhuma dependência nova. Naquele marco, faltava a regressão transversal D09. A recuperação após gravação parcial do pedido continua vinculada a PAC-17.

<a id="d09"></a>

##### 5.9 Execução de 18/12/2026 — etapa 1.4 e SPEC-15 concluídas

**D09 aprovado.** Frontend local sobre a base Git `4f4766a`, com alterações da E1 ainda sem commit. Chrome 159.0.8154.60 em perfis temporários isolados, dados fictícios e larguras de 360 e 1280 px. Cadastro direto e pela revisão repetidos em desenvolvimento e no preview do build. Nenhuma alteração funcional na etapa 1.4.

| Cenário | Resultado |
| --- | --- |
| Vitrine e rotas | Em /?nicho=paciente#catalogo-paciente, clique no campo, setas e Enter selecionaram Vilas do Atlântico. A raiz / restaurou a visão do paciente e a lista após recarga. |
| Cadastro direto | /cadastro-paciente abriu /paciente/inicio com o plano escolhido e sem senha no registro. A ausência da flag de autenticação continua em PAC-09. O acesso ao portal sem essa flag permanece em PAC-10. |
| Revisão e cadastro | O conteúdo da lista permaneceu idêntico ao abrir o acesso e iniciar o cadastro. O retorno autenticado criou um agendamento SOLICITADO do exame, clínica e horário escolhidos e uma taxa de R$ 5,00 em AGUARDANDO_CONFIRMACAO com o mesmo orderId. Portal com exame visível, lista vazia e flag de retorno removida. O envio automático, apesar da mensagem de reconfirmação, permanece em PAC-16. |
| Pedido já autenticado | No preview a 360 px, um segundo pedido com dois exames abriu o resumo, gerou uma única taxa de R$ 5,00 para o lote e limpou a lista. |
| Pendência de pagamento | Fechar o acesso preservou a lista. O login simulado usou pat-default com ORD-2026-000102 pendente (PAC-09). Houve bloqueio com acesso ao portal nas duas larguras. Nenhum novo agendamento, lista intacta após nova tentativa e recarga. |
| Lote inválido | Dois itens com horário e plano inválidos exibiram erros e foco na primeira correção. O serviço rejeitou o lote e, após corrigir o horário, rejeitou o plano. Nenhuma alteração no localStorage de pedidos e taxas. |
| Componentes compartilhados | Conferidos os consumidores do catálogo, carrinho, revisão e perfil. A edição abriu com e-mail, rótulo associado e estilo do campo, e permitiu cancelar. Conferida a abertura de /cadastro-clinica com o campo CNPJ. Sem transbordamento horizontal nas telas verificadas, erros de console ou avisos de campos não controlados. |
| Verificações técnicas | npm run lint e npm run build com saída 0. Vite 8.0.7, 205 módulos. Aviso PLUGIN_TIMINGS no build de 4,71 s, com vite:asset em 36% e rolldown:vite-resolve em 25% do tempo de plugins. |

**Fechamento da Entrega 1.** D01/D02 em §5.6, D03/D04/D07 em §5.7, D05/D06/D08 em §5.8 e D09 nesta seção. A jornada integrada E2–E8 continua aberta, inclusive a reconciliação de falhas parciais em PAC-17.

##### 5.10 Teste 03 — 21/12/2026

- [x] PAC-16 parcial. Antes, a revisão fechava durante o envio e uma pendência permitia repetir a mesma tentativa. Agora a lista abre **Revisar solicitação**. Com sessão prévia, **Enviar solicitação** mantém a revisão bloqueada até a resposta. Sucesso mostra o número do pedido e **Voltar ao catálogo**. Taxa ou presença pendente exige resolução pelo portal. Acesso público informa o envio automático.
- [x] Chrome isolado em 360 e 1280 px, raiz restaurada e vitrine explícita. Clique duplo resultou em um pedido com dois itens, resumo, lista vazia e sessão preservada. Taxa pendente bloqueou a repetição, manteve os dois itens e permitiu abrir o portal. Acesso público manteve a lista ao abrir o login. Sem erros de console. Lint e build aprovados.
- [x] PAC-12 parcial. Catálogo compartilhado entregue na SPEC-18. O destino após envio passou a ser o perfil, conforme §5.11.

##### 5.11 Catálogo e perfil — SPEC-18 concluída em 21/12/2026

- [x] Landing e /paciente/catalogo compartilham ServiceCatalog, filtros, lista, revisão e envio. A área interna exige flag e registro do paciente. Sem sessão, a rota leva à vitrine pública. Cadastro direto e pela revisão testados em Chrome isolado.
- [x] Perfil com barra translúcida fixa e uma ação Buscar exames. A pesquisa por Hemograma apresentou o mesmo resultado nos dois ambientes. No catálogo interno, Carregar mais passou de nove a quinze itens.
- [x] Desenvolvimento e preview em 360 e 1280 px. Clique duplo em Enviar solicitação gerou um pedido com dois exames. Lista vazia, número e detalhes abertos no perfil, sem modal intermediário. Bloqueio preservou os dois itens. Nenhum erro de console observado.
- [x] Teste com dados fictícios passou de duas pendências para apenas comparecimento após quitação simulada. Após declarar presença, o aviso voltou ao sucesso da solicitação em espera. Perfil sem pendências ou solicitações mostrou “Você está em dia”.
- [x] Lint e build com saída 0, Vite 8.0.7. Nenhuma dependência nova.
- [ ] Próxima frente E2, PAC-09 a PAC-11. Login ainda usa pat-default. Validar identidade, proteção de perfil, isolamento de sessão e cache e logout. A SPEC-26 já separa taxa e token por clínica no pedido. A identidade do login continua em PAC-09.

##### 5.12 Cabeçalhos e diagnóstico dos pedidos — 21/12/2026

- [x] SPEC-20. Buscar exames precede Sair. LogoutButton exibe somente texto vermelho em seminegrito com espaçamento lateral ampliado. No Chrome a 360 e 1280 px, a barra superior do perfil permaneceu fixa, a busca abriu o catálogo e cada portal encerrou sua sessão simulada retornando à raiz. Lint e build com saída 0. Aviso PLUGIN_TIMINGS.
- [x] No perfil de demonstração, primeiro FEE_PAYMENT_PENDING e, após pagamento simulado, ATTENDANCE_PENDING. Nos dois bloqueios, a lista permaneceu intacta, Revisar solicitação ficou desabilitado e Ir para meu portal apenas navegou. Após declarar presença e reenviar o mesmo item, o pedido apareceu no perfil. Sem pendências, dois pedidos SOLICITADO foram aceitos sem token.
- [x] No serviço local, confirmar pela clínica gerou token de seis caracteres e ativou a taxa. A taxa bloqueou nova solicitação. Após pagamento, outro pedido foi aceito com o token anterior preservado. Este registro descreve o mock v1. A SPEC-26 concluiu a separação por clínica no mock v2 (seção 5.19).
- [ ] **Decisão do cliente · PAC-17/20.** Com pedido em aberto e sem pendências, permitir outro pedido independente ou bloquear até a conclusão do anterior? Se bloquear, definir se vale desde SOLICITADO ou somente após confirmação, se o limite é por paciente ou clínica, como tratar cancelamento e se a inclusão em pedido existente é permitida. Nenhuma nova restrição aplicada.
- [x] **PAC-20 · tela estreita.** Com token ativo no perfil de demonstração a 360 px, o card de token levou a largura do documento a 429 px. A barra superior permaneceu dentro da tela. Corrigido em §5.14.

**Auditoria independente de filtros, sem alterações funcionais**

- [x] Vitrine pública. Conferidos os 25 procedimentos, paginação 9 → 15, nome, TUSS, preparo, cinco categorias, sete opções de pagamento, três períodos, preços inclusivos, ordenação por região e limpeza.
- [x] Catálogo interno. Doze cruzamentos coincidiram com as ofertas e grades. Imagem, Bradesco, manhã, jejum e Vilas com máximo de R$ 180 retornaram apenas ultrassonografia. A R$ 179 nenhum resultado. Remover o teto trouxe dois. Laboratório, Unimed, jejum e R$ 35 retornaram zero à tarde e apenas Hemograma à noite. Unimed com alteração de região manteve oito resultados e mudou a ordem.
- [ ] **PAC-12 · busca textual.** “Ressonancia Magnetica” retornou zero e “Ressonância Magnética” encontrou um exame. Usuário decidiu aguardar o PostgreSQL. Teste REG-001 preparado, sem alteração na busca.

##### 5.13 Testes de regressão — SPEC-21 concluída em 21/12/2026

- [x] Testes Playwright em Chrome isolado, seis cenários funcionais com verificações de resultados nominais, filtros individuais, interseções, ordenação, preço, paginação, remoção e limpeza. Executar npm run verify a cada implementação conforme AGENTS.md §8.1.
- [ ] REG-001 reproduz a diferença entre “Ressonância Magnética” e “Ressonancia Magnetica”. Aguardar PostgreSQL. Estratégia registrada em EVOL-024 e SPEC-13, ADR 2. Manter a busca atual.
- [x] REG-003 corrigido na automação. O seletor distingue botões de rótulos dos cards.

##### 5.14 Token responsivo — SPEC-22 concluída em 21/12/2026

- [x] REG-002. Teste reproduziu 429 px de conteúdo em janela de 360 px antes do ajuste. Após a correção, dados acima do botão no celular, lado a lado em 1280 px. Cópia verificada com área de transferência simulada.
- [x] npm run verify com saída 0. Oito testes funcionais aprovados e uma falha esperada (REG-001) incluída pelo Playwright no total de nove. Lint e build aprovados, aviso PLUGIN_TIMINGS do Vite. Alteração visual sem mudança de regra de negócio.

##### 5.15 Revisão anterior à E2 e decisões do cliente — 21/12/2026

| Situação | Evidência e próxima ação |
| --- | --- |
| Rascunho · PAC-27 · REG-005 | Decisão do usuário — exibir no perfil um card com a lista ainda não enviada e os botões **Editar** e **Revisar**. Editar abre a mesma lista no catálogo. Revisar abre a mesma revisão do catálogo no perfil e permite confirmar ali. Usar useExamCart e compartilhar o fluxo de useExamCheckout, sem cópia local paralela. Ocultar o card vazio. Preservar a lista ao voltar ou falhar e limpar após sucesso. Manter pedidos enviados separados. Ver [REG-005](mapa-regressoes.md). |
| Pedido enviado sem token | O histórico não permite editar. Confirmar se SOLICITADO aceita inclusões antes da primeira confirmação e se haverá remoção ou troca. |
| Token emitido · PAC-27 | Cliente autorizou acrescentar exames e consultas da mesma clínica. Proposta de “Editar lista” no grupo do perfil → /paciente/catalogo restrito à clínica → revisar acréscimos → retornar ao grupo atualizado. Validar titularidade e clínica no serviço. Preservar itens, token e taxa única de R$ 5. Rejeitar outra clínica sem gravar e impedir duplicação no reenvio. |
| P0 · PAC-20 · [REG-004](mapa-regressoes.md) | Três exames de duas clínicas. A primeira confirmação pelo serviço mock propagou o token à outra clínica. Após ambas confirmarem havia uma só taxa. Corrigido na v2 (§5.19). Na primeira confirmação de cada grupo o titular recebe o token correspondente. |
| Remarcação · PAC-28 | Apenas consultas, uma vez. Validar interpretação de três horas como antecedência mínima. Testar 3h, 2h59, acima de 3h e tentativas simultâneas com relógio do servidor em America/Bahia. Segunda mudança exige nova lista e novo pedido com novos tokens conforme as clínicas confirmarem. |

**Definições abertas**

- Até qual estado se pode complementar, inclusive após check-in? Acréscimos exigem confirmação? A taxa pendente bloqueia também complementos? Hoje bloqueia novo pedido. Decidir se token ativo sem dívida limita outro pedido independente.
- A remarcação é contada por consulta ou grupo? Definir estados, destino da reserva anterior, reconfirmação e efeito sobre token e taxa. Não cancelar automaticamente. Após decisão, atualizar primeiro o [OpenAPI](../api/openapi.yaml), que ainda não possui essas operações.

**Outras pendências de §5.3.** PAC-16 mantém Escape e retorno residual após abandono do cadastro. PAC-17 exige disponibilidade e gravação atômica. PAC-19 mostra só o primeiro bloqueio e mantém período fixo. Restam resumo de taxas e convênios (PAC-21), cancelamento (PAC-22), histórico por clínica e presença (PAC-23), navegação, carregamento, erros e Particular (PAC-24). O cartão responsivo foi corrigido na SPEC-22. PAC-12/REG-001 fica para PostgreSQL (EVOL-024). Manter os demais itens nas respectivas entregas.

##### 5.16 Plano da Entrega 2 — identidade e acesso do paciente

**Planejada · EVOL-015.** Impedir que uma conta veja pedidos, taxas ou listas de outra. Complemento e remarcação seguem em frentes próprias.

| Etapa | Execução e critério de saída |
| --- | --- |
| 2.0 Preparação | Abrir SPEC pelo template. Auditar Gatekeeper, SPEC-10/13, OpenAPI e ambiente. Inventariar sessão, cache, carrinho e retorno. Definir destino do rascunho anônimo. Avaliar o atalho. REG-004 já corrigida no mock. |
| 2.1 Regressão inicial | Reproduzir D09 com dois pacientes, visitante e clínica. Criar testes para pat-default indevido, acesso direto, taxa herdada, troca de conta e envio repetido após login. |
| 2.2 Identidade · PAC-09 | Após autorização, preparar Spring Boot em backend/, PostgreSQL 16 e Flyway. Integrar POST /auth/patients/register, POST /auth/login com PATIENT e GET /patients/me. Validar id e papel sem conta padrão. |
| 2.3 Sessão · PAC-10 | Proteger /paciente/inicio e /paciente/catalogo. Token web em memória por 3600 s sem refresh web. Testar recarga, 401, 403 e POST /auth/logout. Isolar consultas TanStack por usuário e limpar cache, sessão, nicho, lista e retorno na saída. Retomar intenção válida uma única vez. |
| 2.4 Interface · PAC-11 | Reutilizar AuthModal e FormField. Uniformizar validação, foco, erros, espera, termos, privacidade e estado autenticado na landing. Testar teclado e duplo clique. Delimitar recuperação de senha. |
| 2.5 Aceite | Executar integração da API, Playwright em 360 e 1280 px e npm run verify incluindo lint e build. Exigir contas isoladas, ausência de taxa herdada e pedido sem duplicação. Atualizar SPEC, PRD e mapa com evidências. |

Registrar cada falha no mapa, consultar o responsável quando a regra estiver aberta, criar teste antes da correção e mantê-lo após o ajuste.

##### 5.17 Entrega 1.5 — REG-005 concluída em 22/12/2026

- [x] Lista da aba compartilhada entre perfil e catálogo. Editar abre o painel no catálogo. Revisar usa o modal compartilhado no perfil. Fechar a revisão volta à lista. Sair encerra o rascunho local.
- [x] Chrome em 1280 e 360 px. Os dois testes falharam antes pela ausência do card. Após a correção foram verificados inclusão de terceiro item, recarga, alteração de horário, remoção, revisão, pedido único, bloqueio por taxa e saída seguida de outra conta.
- [x] [Testes permanentes](../../tests/rascunho.spec.js) e [mapa](mapa-regressoes.md). A conclusão cobre somente o rascunho. REG-004, complemento por clínica, remarcação e autenticação real seguem separados.

##### 5.18 Minha lista de exames — SPEC-24 concluída em 22/12/2026

- [x] SPEC-25 · Editar compartilha o botão de Alterar cadastro com lápis e texto discreto. Revisar compartilha o botão de Revisar solicitação do catálogo em versão compacta. Verificação visual e automatizada em Chrome.

- [x] Antes de Meus agendamentos, mostrar lista recolhida com indicação Não enviada, quantidades de procedimentos e clínicas distintas, total particular e quantidade via convênio quando aplicável. Em lista só de convênio omitir o total particular no card.
- [x] Manter Editar e Revisar visíveis. Ver detalhes revela linhas compactas sem mover as ações. Compartilhar o controle de expansão com o histórico. Preservar o modal de revisão completo.
- [x] Com seis itens particulares, altura de 1112 para 136 px em 1280 px e de 1096 para 216 px em 360 px. Ver evidências e verificação completa na [SPEC-24](../specs/SPEC-24-lista-compacta-paciente.md).

##### 5.19 Etapa 1.5.4 — REG-004 corrigida no mock

- [x] Auditoria documental de 22/12/2026. A [SPEC-26](../specs/SPEC-26-integridade-pedidos-tokens-taxas-clinica.md) antecipa o isolamento por clínica de PAC-20, sem fechar a E6.
- [x] Decisões D01-A, D02-C e D03-A aprovadas. O [OpenAPI 0.5.0](../api/openapi.yaml) separa consulta e confirmação seletiva. Uma taxa e um token por clínica após confirmação, independentemente do número de visitas ou beneficiários. Preservar a possibilidade de reapresentação para os demais procedimentos.
- [x] Gatekeeper documental aprovado. A demonstração usa contas vinculadas ao catálogo e base v2 separada. O histórico v1 permanece armazenado, sem importação automática ou cobrança retroativa.
- [x] 1.5.4.2 e 1.5.4.3 · Dois testes falharam antes da correção. As duas ordens de confirmação passaram na v2 com taxas e tokens separados. Cinco testes adicionais cobrem contas e persistência. Ver [testes](../../tests/pedidos.spec.js).
- [x] 23/12/2026 · 1.5.4.4. Taxa de R$ 5 por clínica desde o envio, exigível na primeira confirmação. Token reutilizado no mesmo grupo e distinto em pedidos diferentes. Titular e terceiro testados por fixture. REG-006 corrigida com resumo do total e lista de taxas por clínica e pedido em 360, 768 e 1280 px.
- [x] 23/12/2026 · 1.5.4.5. Cancelamento pela clínica preserva a taxa após a primeira confirmação. Antes dela, cancelar todos os itens da clínica isenta apenas o grupo correspondente. Isenção administrativa validada no serviço. PAC-22 continua pendente para o paciente.
- [x] 23/12/2026 · 1.5.4.6. Pagamento pelo titular no banner e no histórico. A mensagem identifica clínica e pedido e informa as pendências restantes. A lista permanece disponível até resolver taxas e declarações de presença. Seis testes novos em [rascunho.spec.js](../../tests/rascunho.spec.js). npm run verify aprovado.
- [x] 23/12/2026 · 1.5.4.7. Reapresentação do mesmo token para outros procedimentos do grupo. A recepção confirma por pessoa, data e agendamento. As taxas não mudam. Cenários com terceiros por dados simulados. Ver [testes](../../tests/checkin.spec.js).
- [x] 23/12/2026 · 1.5.4.8. Um título por pedido, com detalhes, taxas e cópia por clínica. O token continua disponível para chegadas e reversões elegíveis. O histórico distingue chegada de realização. Pendências de presença identificam cada beneficiário e procedimento. Sete [testes de portal](../../tests/portal.spec.js) aprovados, incluindo 360 e 1280 px. npm run verify aprovado.
- [x] 23/12/2026 · 1.5.4.9. [Gestão por clínica](../../tests/gestao.spec.js). A agenda, o painel e o financeiro identificam o beneficiário. Pagamento e isenção da taxa do paciente preservam a receita da unidade. Consulta geral restrita à administração.
- [x] 23/12/2026 · 1.5.4.10. [REG-004](mapa-regressoes.md) encerrada no mock. Matriz §6 validada em 360 e 1280 px, incluindo REG-002 e REG-005. [Roteiro de revisão](roteiro-homologacao-spec-26.md). PAC-27 e PAC-28 continuam independentes.

##### 5.20 Pendências após a conclusão da [SPEC-26](../specs/SPEC-26-integridade-pedidos-tokens-taxas-clinica.md)

| Assunto | Situação |
| --- | --- |
| Complementar pedido já enviado à mesma clínica | PAC-27 — pendente |
| Remarcar uma consulta uma única vez, com três horas de antecedência | PAC-28 — pendente |
| Detalhar o histórico completo de pedidos | Etapa 1.5.5 · [SPEC-27](../specs/SPEC-27-perfil-e-historico-paciente.md) em planejamento |
| Apresentar as taxas antes do envio do pedido | Etapa 1.5.6 |
| Buscar sem acentuação | [REG-001](mapa-regressoes.md) — PostgreSQL |
| Implementar pagamento real e autenticação definitiva | Backend |
| Garantir transações consistentes entre abas e dispositivos | Backend |

**Decisão antes de disponibilizar a exclusão.** O serviço legado `deleteAppointment` pode apagar a taxa e o token ao excluir o último procedimento do grupo. O risco segue registrado no [mapa de regressões](mapa-regressoes.md) em REG-004. A agenda não usa esse serviço. O cancelamento atual segue as regras aprovadas e passou nos testes da SPEC-26.

##### 5.21 Etapa 1.5.5 — Perfil e histórico do paciente · PAC-23

- [x] 29/12/2026 · [SPEC-27](../specs/SPEC-27-perfil-e-historico-paciente.md) criada e auditada. D01–D08 aprovadas. Pilha de cartões com grade condicional em telas grandes, lista compacta, cartão por pedido e divisões por clínica. Histórico e cadastro recolhíveis, alertas por pendência e divulgação compacta.
- [x] D05 · “Ver meus tokens” no topo. A proposta preserva o acesso rápido e mantém a cópia no grupo da clínica. Os testes da apresentação anterior permanecem ativos até a implementação.
- [x] 29/12/2026 · 1.5.5.2. D01–D08 mantidas. Gatekeeper documental aprovado após conferir fontes locais, OpenAPI, escopo e critérios de aceite. Implementação ainda não iniciada.
- [x] D09-B · Ausência sem solicitado ou confirmado vai ao histórico. Preservar token elegível para reversão e acesso direto. Pedido misto permanece inteiro entre os ativos.
- [x] D10-A e D11-A · Endereço atual por ID exato do catálogo, indisponível em caso de conflito ou ausência. Contar pedidos nas seções, clínicas e procedimentos nos cartões e procedimentos no rascunho.
- [x] D12 e D13 · Histórico em lotes locais de cinco, com acesso direto além do lote visível. Identificar pedido, data, hora e quantidades.
- [x] D14 · Separar particulares registrados, parcela cancelada, quantidade por convênio e taxas por situação. Valores registrados não representam saldo devedor.
- [x] D15 e D16 · Exibir ocorrências comprovadas e motivos públicos. O mock pode preencher checkedInAt na normalização de REALIZADO. Preservar a origem na leitura do paciente e testar ausência de horário real. A data de declaração é opcional e local.
- [ ] 1.5.5.3 · Registrar telas e suíte de referência, preparar testes e documentar falhas reproduzidas.
- [ ] 1.5.5.4–6 · Comparar pilha e grade, detalhar pedidos e integrar atalhos, foco, pagamentos e presença.
- [ ] 1.5.5.7 · Regressão, acessibilidade, verificação completa e homologação.
- [ ] Após autorização e implementação, verificar a matriz da SPEC-27 §6 e registrar resultados do npm run verify. Nenhuma mudança funcional nesta revisão. PAC-27, PAC-28 e 1.5.6 seguem separados.

##### 5.22 Verificação pré-commit de 29/12/2026

Após a integração do README de `8a657b6`, `npm run verify` terminou com código 0 em Windows, Node.js 24.22.3 e Chrome. O Playwright registrou 60 resultados esperados em 3,3 min. Foram 59 aprovações convencionais e uma falha esperada, [REG-001](mapa-regressoes.md#reg-001--pac-12--busca-sem-acentos), adiada até a integração com PostgreSQL. Nenhuma falha inesperada. ESLint sem erros e build do Vite 8.0.7 concluído em 3,66 s, com aviso de tempo dos plugins. Esta rodada valida o mock atual da SPEC-26. A implementação da SPEC-27 continua pendente.
