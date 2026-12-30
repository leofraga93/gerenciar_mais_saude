# SPEC-26: Entrega 1.5.4 — Integridade de pedidos, tokens e taxas por clínica

- **Status**: CONCLUÍDO
- **Gatekeeper**: APROVADO em 22/12/2026 para o escopo documental da etapa 1.5.4. Bloco 1 concluído em 22/12/2026.
- **Data de Início**: 2026-12-22 (auditoria documental)
- **Data de Conclusão**: 2026-12-23
- **Documento PRD de Referência**: [Paciente §5.3, §5.15 e §5.19](../prd/checklist-home-patiente.md) · PAC-20 (P0) · [REG-004](../prd/mapa-regressoes.md)
- **Fontes**: [OpenAPI 0.5.0](../api/openapi.yaml), [SPEC-09 §§0, 4 e 6](SPEC-09_Modelo_de_Cobranca_e_Maquinas_de_Estado.md), [SPEC-10](SPEC-10_Contrato_de_API.md) e [SPEC-13, tabelas 13–16](SPEC-13_Arquitetura_Backend_SpringBoot_e_PostgreSQL.md).

---

## 1. Contexto, Rota e Localização

**Objetivo.** Conservar um pedido do titular, separando a taxa e a credencial presencial de cada clínica pela chave (orderId, clinicId). Não confundir grupo, procedimento e beneficiário.

### Diagnóstico estático de 22/12/2026

A reprodução de 21/12 em REG-004 usou dois itens de cli-3 e um de cli-4. A primeira confirmação propagou o token para a outra clínica. Após as duas confirmações havia uma única taxa. Diagnóstico da v1. Ver resultados da v2 em §7.

| Superfície e perfil | Evidência na v1 | Escopo da correção |
| --- | --- | --- |
| ROLE_USUARIO · /?nicho=paciente, /paciente/catalogo, /paciente/inicio e retomada após /cadastro-paciente | appointmentService.js cria uma taxa depois de salvar os itens (202–204), procura e propaga token por pedido (334–390). orderFeeService.js busca, paga e isenta por orderId. | Uma criação centralizada, uma taxa por grupo, envio bloqueado se qualquer taxa do titular estiver pendente. Preservar o retorno do checkout. |
| Perfil do titular | PatientTopPriorityBar.jsx usa orderId como chave de token, pagamento e lista. PatientRecentOrdersCard.jsx indexa a taxa pelo pedido. PatientWelcomePage.jsx guarda payingOrderId. | Agrupar pedido → clínica → itens. Associar copiar, pagar, indicador de espera e mensagem ao par. Corrigir “por pedido” também em ExamCartDrawer.jsx. |
| ROLE_CLINICA · /dashboard/agenda | ClinicAgendaPage.jsx exibe o segredo nas linhas 130–133. TokenCheckInForm.jsx o repete no toast. checkInByToken procura no conjunto inteiro e manualCheckIn opera por id. | Restringir consultas, transições, busca manual e por token à sessão. Remover o segredo das respostas, telas e mensagens da clínica. |
| ROLE_CLINICA · /dashboard e /dashboard/financeiro | ClinicDashboardPage, ClinicAgendaPage e ClinicFinancePage consomem useAppointments() sem chave por clínica. | Filtrar na origem. Preservar cálculos, ordem de cards 3 → 2 → 1 e gráfico. Não somar a taxa do paciente à receita da clínica. |
| ROLE_ADMIN | useWaiveOrderFee existe, sem tela de isenção identificada em /admin/clinicas. | Adequar serviço e hook, validar motivo e testar por serviço. Não criar página administrativa. |

---

## 2. Contrato de Dados & Persistência (Mock First)

### 2.1 Fonte e invariantes

- Legado preservado sem leitura ou migração: gerenciar_saude_appointments_v1, gerenciar_saude_order_fees_v1 e gerenciar_saude_token_attempts_v1. Fixtures históricas em src/data/appointments.js e DEFAULT_ORDER_FEES em src/services/orderFeeService.js. A sessão da clínica usa sessionStorage, chave gms:clinic:registered, via getRegisteredClinic(). Ver D01 e D03.
- Identificador de pedido ORD-AAAA-NNNNNN. IDs internos do mock são strings não vazias. UUIDs permanecem obrigatórios no contrato HTTP onde especificado. Comparar os dois IDs, validar titularidade à parte e nunca usar nome, posição, appointmentId ou orderId isolado como chave do grupo.
- Projeção do titular conforme Order, OrderClinicToken, OrderFee e Appointment. Uma taxa por clínica desde o envio. clinicTokens começa vazio. Cada token pertence ao orderId pai. Não duplicar o segredo como fonte de verdade em cada agendamento.
- Campos relevantes de Appointment: appointmentId, orderId, clinicId, patientId, selectedDate e selectedTimeSlot em texto, status operacional, checkedInAt ISO ou null, checkInMethod TOKEN, MANUAL, MANUAL_REVERSAL ou null, attendanceDispute booleano. Preservar dados do titular e identificação do beneficiário quando existente. Não criar fluxo cadastral de terceiros.
- Exemplo **parcial e interno** após confirmar A. IDs ilustrativos do mock. Os itens e demais propriedades de Order seguem o YAML.

```json
{
  "orderId": "ORD-2026-000150",
  "clinicTokens": [
    {"clinicId":"cli-3","clinicName":"Clínica A","checkInToken":"K7M4P9","tokenIssuedAt":"2026-12-22T13:00:00Z"}
  ],
  "orderFees": [
    {"orderId":"ORD-2026-000150","clinicId":"cli-3","clinicName":"Clínica A","patientId":"pac-1","feeAmount":5,"status":"PENDENTE_PAGAMENTO","paymentMethod":null,"paidAt":null,"waivedReason":null},
    {"orderId":"ORD-2026-000150","clinicId":"cli-4","clinicName":"Clínica B","patientId":"pac-1","feeAmount":5,"status":"AGUARDANDO_CONFIRMACAO","paymentMethod":null,"paidAt":null,"waivedReason":null}
  ]
}
```

- Usar feeAmount (number, BRL) e waivedReason (string ou null) desde a criação das fixtures v2. Não converter v1. paidAt e tokenIssuedAt em ISO-8601. Não deduzir pagamento de check-in ou status operacional.
- D03-A: um snapshot local versionado com agendamentos, taxas e tokens indexados pelo par, validado antes de uma única gravação. Não suprimir exceção de escrita como ocorre em writeOrderFees. Em falha manter versão anterior, carrinho e cache, sem sucesso falso. Isso não garante transações entre abas.

### 2.2 Operações e cache

| Contrato já existente | Requisito no mock |
| --- | --- |
| POST /orders/validate e POST /orders | Validar antes de gravar. createAppointmentOrder({items, patient}) preserva orderId e devolve grupos sem gerar token antecipado. |
| GET /patients/me/orders e /patients/me/pending-fees | Somente titular, tokens e taxas separados por clínica. Filtrar pendências por paciente em todos os pedidos. |
| POST /orders/{orderId}/clinics/{clinicId}/fee/pay | Variáveis internas {orderId, clinicId}, titular da sessão e PIX. Repetição não cobra de novo nem muda paidAt. |
| POST /admin/order-fees/{orderId}/clinics/{clinicId}/waive | {orderId, clinicId, reason}, ROLE_ADMIN, motivo de 5–300 caracteres. Apenas pendente. |
| GET /clinics/me/appointments e POST /appointments/{appointmentId}/transitions | Validar acesso ao item antes da transição. Sem segredo na projeção clínica ou administrativa. |
| POST /clinics/me/check-in/preview | {token: string} → CheckInPreview contendo orderId e items de CheckInCandidate. Sem alteração de presença. |
| POST /clinics/me/check-in | {token: string, items: [{appointmentId: string, action: CHECK_IN ou REVERSE_NO_SHOW}]} → CheckInResult com orderId e appointments alterados. IDs UUID no HTTP. |
| POST /clinics/me/check-in/manual | {appointmentId, reason} com motivo de 5–300 caracteres. Conferir clínica, sem reversão de ausência. |

- usePatientAppointments e usePatientOrderFees mantêm ['patient','appointments',patientId] e ['patient','order-fees',patientId]. useAppointments: ['clinic','appointments',clinicId] em vez da chave global. Sem consulta enquanto a clínica não estiver resolvida.
- useCreateAppointmentOrder, useUpdateAppointmentStatus, usePreviewCheckIn, useCheckInByToken, useManualCheckIn, usePayOrderFee e useWaiveOrderFee via TanStack Query. Invalidar consultas dos perfis afetados após sucesso. Limpar resultados da clínica anterior na troca de sessão. Não incluir tokens em query keys ou logs.
- Revisar src/hooks/useAppointments.js, usePatientAppointments.js, useOrderFees.js, src/constants/appointmentQueryKeys.js e consumidores de useExamCheckout. Prévia e confirmação já descritas no YAML 0.5.0. Implementar apenas simulação local nesta entrega. Qualquer alteração HTTP começa em docs/api/openapi.yaml.

---

## 3. Reuso Mandatório de Componentes (DRY)

- [x] Manter appointmentStateMachine.js, canTransition e getAvailableActions como regras centrais, billingConstants.js para valor e estados e formatCurrencyBRL para valores.
- [x] Reutilizar StatusBadge, Toast, TokenCheckInForm, PatientTopPriorityBar, PatientRecentOrdersCard, DetailsToggle, ClinicActionBanner e StatCard. Sem novos formulários. Se necessário, usar FormField e inputClassName. Somente ícones Lucide ou Font Awesome.
- [x] Usar o mesmo agrupamento e validação de identidade nos serviços e projeções do portal. Preservar lista compacta e revisão das SPEC-23 a 25.

---

## 4. Máquina de Estados & Regras de Interação

### 4.1 Regras aprovadas

| Evento | Efeito exclusivo no grupo |
| --- | --- |
| Envio | Itens SOLICITADO, taxa de R$ 5,00 AGUARDANDO_CONFIRMACAO, nenhum token. Particular, convênio, titular e terceiro compartilham a mesma regra. |
| Primeira confirmação | Item CONFIRMADO_CLINICA, taxa PENDENTE_PAGAMENTO. Gerar uma credencial única de seis caracteres conforme ^[2-9A-HJ-NP-Z]{6}$, com nova tentativa em colisão. |
| Próximas confirmações | Preservar token e instante de emissão, sem duplicar ou reativar taxa PAGA ou ISENTA. Nunca confirmar os demais itens implicitamente. |
| Cancelamento | Na agenda, CANCEL exige motivo não vazio de até 300 caracteres conforme OpenAPI. Todos cancelados antes da primeira confirmação tornam a taxa ISENTA. Cancelamento parcial prévio mantém espera. Depois da primeira confirmação preservar taxa, inclusive se todos cancelarem. |
| Pagamento ou isenção | PENDENTE_PAGAMENTO → PAGA pelo titular ou ISENTA pelo admin com motivo. Não altera agendamento nem quita outro grupo. A verificação do titular antecede inclusive a devolução de uma taxa já paga. |
| Chegada | Permitir mesmo com dívida. Check-in grava checkedInAt e método. REALIZADO exige ação posterior explícita e chegada registrada. Manual não reverte ausência. |
| Ausência | NAO_COMPARECEU preserva prova por token. Reversão excepcional para REALIZADO exige MANUAL_REVERSAL e attendanceDispute=true. Nunca reverter CANCELADO. |
| Fim | Sem expiração por tempo. Não aceitar chegada em itens REALIZADO ou CANCELADO. Não invalidar o grupo se ainda houver item que permita atendimento ou reversão. |

### 4.2 Erros e estados vazios

- Sem pedido, manter o estado vazio do histórico. Sem confirmação, exibir espera sem botão de pagamento ou cópia. Sem pendências, ocultar alerta financeiro.
- FEE_PAYMENT_PENDING (409): identificar pedido e clínica, oferecer acesso ao portal. Ao pagar apenas A com B pendente, informar que ainda existem taxas em aberto. Não prometer liberação enquanto houver taxa ou ATTENDANCE_PENDING. Preservar lista e orientar declaração de presença em separado.
- TOKEN_NOT_FOUND (404): “Token não encontrado.” Mesma resposta para inexistente e outra clínica, sem expor paciente. Cinco falhas consecutivas por clínica → TOKEN_LOCKED (423), 15 minutos conforme SPEC-13. Não bloquear outra clínica. Sem desbloqueio administrativo novo.
- INVALID_TRANSITION ou CHECK_IN_REQUIRED: recusar sem mutação, orientar registro de chegada quando aplicável. Falha local: “Não foi possível salvar. Tente novamente.” Não alterar outra clínica como fallback.
- D02-C. Seleção vazia ou duplicada (422 VALIDATION_ERROR) — “Selecione pelo menos um procedimento, sem repetições.” Token válido sem nova ação elegível ou chegada já registrada (409 TOKEN_ALREADY_USED) — “Nenhum procedimento disponível para esta chegada.” Mudança de estado incompatível (409 INVALID_TRANSITION) — “A situação mudou. Consulte o token novamente.” Item de outro grupo recebe o mesmo 404 genérico. Não gravar parte do lote.
- Sucesso — informar a quantidade de chegadas e reversões separadamente, sem revelar código. Fechar ou cancelar limpa prévia e seleção, sem mutação de atendimento.

---

## 5. Anti-Escopo (O que NÃO fazer nesta tarefa)

- [x] Não implementar backend, banco, pagamento real, refresh, autenticação definitiva, servidores HTTP ou tela de admin.
- [x] Não redesenhar histórico completo (1.5.5), detalhamento prévio de taxas (1.5.6), complemento de lista, cancelamento novo pelo paciente ou remarcação. Corrigir somente identificação, ações e textos necessários à integridade. Validar efeitos das transições de cancelamento existentes.
- [x] Não mudar assinaturas, receita da clínica, gráfico, convênios, busca REG-001 ou estados de negócio. Não apagar dados locais nem associar clínicas por aproximação.
- [x] Não exibir segredo para clínica, admin ou suporte. Isolamento mock não substitui autorização real no servidor.

---

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)

- [x] Antes da correção, criar teste permanente REG-004 com A1, A2 e B1 e registrar a falha no mock atual. Executar também com ordem invertida de confirmação.
- [x] No envio observar duas taxas aguardando e zero tokens. Confirmar A1 → apenas A tem token e R$ 5 exigíveis. Confirmar A2 → mesma credencial e taxa. Confirmar B1 → tokens distintos e R$ 10 exigíveis. Recarregar e conferir estabilidade.
- [x] Cobrir um e vários itens por clínica, dois pedidos na mesma clínica, convênio, particular, titular e terceiro por fixture e colisão de token. Não contar número de pessoas como número de taxas.
- [x] Pagar A mantém B bloqueando novo pedido. Quitar ou isentar B com motivo libera somente se não houver outras pendências. Testar repetição, acesso por outro titular e tentativa de isentar taxa paga.
- [x] Testar cancelamento parcial, total antes e após confirmação e independência de B.
- [x] Validar chegada manual, token de outra clínica, token inexistente, bloqueio isolado, repetição, datas e beneficiários diferentes conforme D02, conclusão e reversão.
- [x] Validar troca de clínica, agenda, painel e financeiro isolados, ausência de token em respostas, interface e toasts clínicos e administrativos.
- [x] Comprovar que o titular copia a credencial correta a 360 e 1280 px.
- [x] Validar D02-C com prévia cancelada, lista vazia, duplicata, pessoa diferente no mesmo dia, datas distintas, lote com ID externo, conflito após prévia, duas confirmações e reversão isolada. Verificar que a taxa não muda.
- [x] D01-A: testar contas cli-1 a cli-5, alternância, clínica nova sem ofertas e sessão inválida. D03-A: comparar as três chaves v1 antes/depois, testar primeira carga, recarga, v2 inválida e falha de gravação sem sucesso parcial. Regressão REG-002 e REG-005. Sem erros no console.
- [x] Executar npm run verify (Playwright, lint, build) e documentar resultados, distinguindo REG-001 esperada de falhas novas.

---

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)

**Reauditoria de 22/12/2026 — APROVADO.** O bloqueio inicial foi resolvido pelas decisões D01-A, D02-C e D03-A. O resultado habilita o planejamento. Não equivale a implementação, teste de tela ou encerramento de PAC-20.

**Evidência contratual.** YAML lido com js-yaml, 230 referências internas resolvidas. Quatorze exemplos positivos e negativos avaliados em memória com Ajv para prévia, seleção e resultado. Conferidos os oito títulos do template e os links da SPEC. A unicidade por ID entre ações distintas, o vínculo da sessão, a concorrência e a atomicidade exigem validação em serviço na implementação. Não houve execução do mock.

1. Campos de entrada e tipos claros? **Sim.** OpenAPI 0.5.0, §2 e decisões abaixo. Não confiar em nomes ou IDs de clínica recebidos da UI.
2. Estados vazios e erros cobertos? **Sim.** §4.2, conta sem vínculo, agenda vazia, seleção inválida e falhas do snapshot abaixo.
3. Fonte do mock e chaves TanStack informadas? **Sim.** §2, D01-A e D03-A. Prévia por mutação sem cache persistente ou token em chaves.
4. Escopo sem ambiguidade crítica? **Sim.** §5 exclui backend e fluxos posteriores. A política de complemento e remarcação permanece em outras etapas.

### D01-A · Contas de demonstração vinculadas às clínicas

Decisão aprovada. Convenção técnica para as fixtures em src/data, com endereços fictícios reservados para testes. Vincular o e-mail normalizado ao ID exato do catálogo. Manter a validação de senha do mock, sem credenciais reais ou seletor de clínica.

| E-mail mock | ID | Clínica |
| --- | --- | --- |
| cli-1@example.test | cli-1 | Clínica Imagem & Vida |
| cli-2@example.test | cli-2 | Laboratório Central Baiano |
| cli-3@example.test | cli-3 | Instituto Cardiológico Litoral Norte |
| cli-4@example.test | cli-4 | Policlínica Saúde da Mulher & Família |
| cli-5@example.test | cli-5 | Centro Ortopédico Lauro de Freitas |

- LandingPage e clinicService resolvem a conta antes da navegação. Usar a sessão da aba via gms:clinic:registered. Clínica cadastrada mantém seu próprio ID e as restrições de aprovação vigentes. Sem oferta vinculada, agenda vazia. Não atribuir uma conta padrão ou importar registros antigos por semelhança.
- Sem vínculo válido, impedir operações e orientar “Entre com uma clínica vinculada para acessar a agenda.” Na troca ou saída, descartar dados de consulta e prévia da clínica anterior. Revalidar o escopo no serviço, inclusive ao editar um item por ID.

### D02-C · Check-in seletivo por procedimento e beneficiário

- O token identifica o grupo. O ID do agendamento identifica o procedimento e seu beneficiário. Exibir por linha nome do atendido (titular em SELF), exame, data, hora, preço particular ou convênio e preparo. Usar fixtures para terceiros sem criar novos campos de cadastro.
- Consultar não grava presença. Apresentar todos os candidatos do par separados por data e beneficiário, inicialmente desmarcados. Somente CONFIRMADO_CLINICA sem chegada para CHECK_IN e NAO_COMPARECEU para REVERSE_NO_SHOW. Nenhum procedimento futuro, outra pessoa ou ausência entra automaticamente. Não introduzir expiração ou nova janela de horário.
- A recepção marca os itens da visita. Exigir confirmação explícita da reversão quando houver essa ação. Antes de salvar, revalidar sessão, token, unicidade de IDs, vínculo e ação de cada item. Não substituir uma chegada solicitada por reversão se o estado mudar entre consulta e confirmação.
- Reapresentar o mesmo token para demais candidatos. Preservar checkedInAt de itens atendidos, conclusão separada e taxas. Operações por token compartilham tentativas por clínica. Token válido reinicia a sequência de falhas, seleção inválida não conta como erro de token. O bloqueio de 15 minutos não é contornado pela prévia. Busca manual auditada permanece separada.
- Usar as mutações TanStack do §2 e limpar código, seleção e dados temporários ao trocar clínica, sair ou fechar. Não armazenar o código informado como histórico de busca.

### D03-A · Nova base simulada sem migração automática

- Inicializar apenas se ausente a chave localStorage gerenciar_saude_orders_v2 com {version: 2, appointments: Appointment[], orderFees: OrderFee[], clinicTokens: (OrderClinicToken com orderId)[]}. Uma gravação por alteração de domínio. Fixtures v2 em src/data preservam casos de demonstração de token e taxa usados em REG-002 e REG-005, com clínicas coerentes.
- Tentativas em gerenciar_saude_token_attempts_v2, mapa por clinicId com failures inteiro e lockedUntil ISO ou null. Não ler v1 para montar v2, editar ou excluir chaves antigas. Não alterar cadastro, sessão do paciente ou carrinho. A primeira abertura usará a nova demonstração. O histórico anterior ficará armazenado, fora das consultas v2.
- JSON inválido, versão incorreta ou escrita falha não autorizam apagar ou recriar dados existentes. Interromper a operação, preservar o último estado válido e informar “Não foi possível carregar os dados da demonstração.” ou o erro de gravação do §4.2.

### Plano de execução e condição de saída

| Etapa | Resultado a verificar |
| --- | --- |
| 1.5.4.0–1 | [x] Decisões registradas, OpenAPI 0.5.0 primeiro, documentos sincronizados e Gatekeeper reavaliado. |
| 1.5.4.2 | [x] Reproduzir REG-004 em teste antes da correção. Comparar A1+A2+B1 e ordem inversa, preservar suíte anterior e capturar referência de v1 em ambiente isolado. |
| 1.5.4.3 | [x] Implementar contas D01-A e armazenamento D03-A. Validar sessão, ausência de dados cruzados, recarga e v1 intacta. |
| 1.5.4.4 | [x] Criar pedido, uma taxa por clínica e geração/reuso exclusivo de token na primeira confirmação. |
| 1.5.4.5 | [x] Validar transições, cancelamentos existentes, isenção automática e administrativa por par. |
| 1.5.4.6 | [x] Pagamento independente e bloqueio residual por taxa ou declaração de presença. |
| 1.5.4.7 | [x] Agenda, prévia e confirmação seletiva, busca manual, reversão, repetição e isolamento das tentativas. |
| 1.5.4.8 | [x] Portal do paciente, cartões, histórico, textos, cópia e ações independentes. |
| 1.5.4.9 | [x] Homologar painel, financeiro e serviço administrativo sem criar rotas. |
| 1.5.4.10 | [x] Executar matriz §6, testes em 360 e 1280 px e npm run verify. Sincronizar mapa, SPEC e PRDs somente com evidências. |

---

### Evidências do Bloco 1 · 22/12/2026

- Em tests/pedidos.spec.js, antes da alteração, os dois cenários de REG-004 falharam. A1+A2 de cli-3 e B1 de cli-4 produziam uma taxa e a primeira confirmação propagava o token à outra clínica. Inverter a ordem reproduziu a falha.
- Após a alteração, os sete testes do arquivo passaram. Duas taxas em espera, ativação e token restritos à clínica confirmada nas duas ordens. A integração da base antecipou parte do agrupamento previsto nas etapas seguintes, inclusive nas leituras do portal e nas ações de taxa.
- src/data/demoClinics.js e src/services/clinicSession.js vinculam as cinco contas ao catálogo. Testadas troca de conta, duas abas, recarga, cadastro sem ofertas e rejeição de acesso indevido.
- src/data/orderFixtures.js e src/services/orderStore.js inicializam dados de demonstração independentes da v1. Testadas preservação das três chaves antigas, versão incorreta, JSON inválido e falha de escrita sem alteração parcial. Uma gravação local não garante transações entre abas concorrentes.
- npm run verify aprovado com lint, Playwright e build. REG-001 permanece como falha esperada. Vite emitiu PLUGIN_TIMINGS. A homologação integral da REG-004 continua aberta a partir de 1.5.4.4. O check-in seletivo permanece em 1.5.4.7.

### Etapa 1.5.4.4 concluída em 23/12/2026

- O Bloco 1 já criava taxas e emitia tokens por par. Em tests/pedidos.spec.js, a ampliação da REG-004 revelou perda dos dados do beneficiário nas duas ordens e um código inválido ao forçar colisões. Corrigidos o snapshot por item e as tentativas adicionais de geração. CPF de terceiro somente mascarado. Sem cadastro novo.
- Verificados titular e terceiro por fixture, particular e convênio, dois pedidos distintos da mesma clínica, taxa em espera por grupo, ausência inicial de tokens, reuso sem alterar a emissão e persistência após recarga.
- REG-006 corrigida. Os três testes falharam antes e passaram após separar resumo e lista. Roteiro manual em abas da mesma origem com paciente sem pendências. Enviar ECG e ecocardiograma da cli-3, consulta ginecológica da cli-4 e hemograma da cli-2. Confirmar cada item na agenda correspondente e recarregar o perfil a cada passo. Esperar totais de R$ 5, R$ 5, R$ 10 e R$ 15. Conferir o mesmo token na segunda confirmação e uma linha por clínica no aviso.
- npm run verify aprovado. Playwright registrou 23 resultados esperados, incluindo REG-001 com test.fail. Lint aprovado e build em 3,50 s com aviso PLUGIN_TIMINGS. REG-002 passou após restringir o seletor do pedido ao cartão do token. A homologação de pagamentos e bloqueios segue em 1.5.4.6.

### Etapa 1.5.4.5 concluída em 23/12/2026

- [Testes de transições](../../tests/transicoes.spec.js). Antes da alteração, quatro casos de cancelamento passaram e três testes falharam. A base v2 já preservava a taxa da outra clínica e não reativava taxas pagas ou isentas. Corrigidos o controle de sessão na isenção administrativa, a exigência de motivo no cancelamento e os códigos de erro.
- Recusar ou cancelar na agenda abre o campo de motivo no próprio cartão. Voltar descarta a edição. Com motivo vazio, a confirmação devolve o foco ao campo. CANCELADO permanece terminal. REALIZADO sem chegada em item confirmado retorna CHECK_IN_REQUIRED. Demais transições incompatíveis retornam INVALID_TRANSITION.
- Apenas uma sessão administrativa mock pode isentar taxa pendente, com justificativa de 5 a 300 caracteres. Testado pelo serviço, sem tela administrativa. Isenção automática somente após cancelar o último item antes de qualquer confirmação do grupo.
- Oito testes novos passaram, incluindo recusa a 360 px, recarga e desistência antes de cancelar. npm run verify aprovado com 31 resultados esperados (REG-001 em test.fail), lint e build em 4,24 s com PLUGIN_TIMINGS. Próxima etapa 1.5.4.6. A cobertura de chegada e reversão foi separada do critério de cancelamento e permanece aberta.

### Etapa 1.5.4.6 concluída · 23/12/2026

- Cinco testes iniciais falharam antes da correção. A cobrança já era independente, mas o serviço aceitava pagamento sem autenticação ou de outro titular. O erro de envio não identificava o par e o aviso de sucesso omitia o saldo.
- [Testes de pagamento](../../tests/rascunho.spec.js) cobrem titularidade, repetição sem nova gravação, troca de sessão, falha de escrita, pagamento parcial pelo banner, quitação pelo histórico, recarga, preservação da lista, isenção e bloqueio por presença. [Testes de transições](../../tests/transicoes.spec.js) usam titular autenticado no PIX e mantêm a rejeição da isenção de taxa paga.
- O OpenAPI 0.5.0 continua retornando OrderFee. O resumo de pendências é calculado localmente sobre a mesma versão dos dados usada na quitação. O PIX segue simulado. A autorização por sessão do navegador não substitui a verificação pelo futuro backend.
- Conferência manual em /paciente/inicio com duas clínicas confirmadas. Pagar uma taxa no topo e tentar enviar um rascunho. Conferir que a mensagem cita somente a outra clínica e seu pedido. Quitar a segunda no histórico. Só enviar após resolver eventuais declarações de presença.

- Seis novos testes de pagamento aprovados. A primeira execução completa identificou leitura prematura da agenda em D01-A. Após aguardar a renderização e comparar todos os pedidos, npm run verify passou com 37 resultados esperados (36 aprovações e REG-001 em test.fail), lint e build de 6,71 s com aviso PLUGIN_TIMINGS. OpenAPI lido com 230 referências internas resolvidas. Próxima etapa 1.5.4.7.

### Etapa 1.5.4.7 concluída · 23/12/2026

- A consulta antiga efetuava a chegada do grupo e revertia uma ausência sem autorização específica. Os quatro testes iniciais falharam. A correção separou previewCheckIn e checkInByToken, seguindo o OpenAPI 0.5.0. Não foram criadas rotas ou integrações externas.
- [Sete testes permanentes](../../tests/checkin.spec.js) cobrem a agenda em 360 e 1280 px, cancelamento da consulta, reapresentação, convênio, particular, duas pessoas na mesma data, datas diferentes, reversão explícita, conclusão separada, tentativa repetida, item externo, troca de estado, sessão encerrada e erro de gravação. A operação seletiva usa um único snapshot v2 para todos os itens do lote. As duas submissões simultâneas na mesma aba tiveram um único sucesso. Não há garantia transacional entre abas.
- Na agenda, Consultar token exibe os candidatos desmarcados por data e beneficiário. Confirmar seleção altera os itens marcados. Confirmar uma reversão exige aceite adicional. A identificação manual reaproveita o campo de motivo da agenda, agora com justificativa do operador de 5 a 300 caracteres. Uma chegada comum mantém o status até Marcar realizado. Taxas pendentes não impedem chegada.
- Cinco erros consecutivos bloqueiam as duas operações por 15 minutos somente naquela clínica. Testes com relógio simulado cobrem 899.999 ms e 900.000 ms. O código digitado não é exibido nos resultados e não faz parte das chaves de consulta. As mutações descartam dados temporários após a operação.
- Roteiro local com dois procedimentos confirmados da cli-3. Consultar o token, cancelar e consultar de novo. Registrar apenas um item e repetir a consulta para verificar o restante. Marcar o segundo como Não compareceu e reapresentar o token para testar a reversão. Usar dados fictícios.

- npm run verify aprovado em 23/12/2026. Playwright registrou 44 resultados esperados (43 aprovações e REG-001 em test.fail), lint aprovado e build em 5,03 s. A primeira rodada completa expôs dependência da hora corrente em três testes de horários de REG-004/005. Ajustados os testes de pedidos e edição do rascunho, sem alterar a disponibilidade da aplicação. Próxima etapa 1.5.4.8.

### Etapa 1.5.4.8 concluída · 23/12/2026

- [Testes de portal](../../tests/portal.spec.js). Cinco falhas reproduzidas antes da correção. A mesma solicitação aparecia com cinco títulos, a cópia não identificava a clínica no nome acessível, o topo omitia uma das duas declarações e outra sessão conseguia consultar e registrar presença do titular anterior.
- A projeção em src/utils/patientOrders.js conserva um pedido com grupos por clínica e itens individuais. Cada grupo tem taxa, detalhes e cópia próprios. No topo, cada cartão identifica clínica, pedido e procedimentos ainda elegíveis. A elegibilidade usa receptionAction, compartilhada com a recepção. A ausência permite revisão mesmo após a data. Uma chegada registrada aparece separada da realização. O código fica oculto quando não há mais ação disponível no grupo, independentemente do pagamento.
- O botão de cópia é compartilhado entre topo e histórico. Em falha da área de transferência, orientar a cópia manual. A declaração de comparecimento identifica o procedimento e o beneficiário. O serviço revalida o titular e a saída remove os dados de agendamentos e taxas do cache. Acesso direto sem sessão volta à página inicial.
- Roteiro com um pedido de duas clínicas. Confirmar dois itens da cli-3 e um da cli-4. Conferir os dois códigos e abrir os detalhes independentemente. Registrar a chegada de apenas um item da cli-3. Atualizar o perfil e conferir se o outro continua elegível. Verificar a revisão de ausência e a remoção do cartão depois da última ação. As demais melhorias de PAC-23 permanecem na etapa 1.5.5.

- Sete cenários de portal aprovados. Cópia por grupo no topo e no histórico em 360 e 1280 px, falha da área de transferência, detalhes independentes, declarações de presença, proteção de sessão, estado vazio e primeira solicitação. npm run verify aprovado com 51 resultados esperados (50 aprovações e REG-001 em test.fail), lint e build em 4,67 s. O critério de cópia foi separado da homologação dos outros perfis, que continua em 1.5.4.9.

### Etapa 1.5.4.9 concluída · 23/12/2026

- Antes da alteração, o cenário de indicadores passou após corrigir o seletor de mês do teste. Quatro cenários falharam na identificação do beneficiário, no aviso de leitura inválida em duas telas e no controle da consulta geral de taxas.
- Painel e financeiro usam a pessoa atendida e oferecem nova tentativa em caso de erro. A consulta geral e a isenção exigem sessão administrativa no mock. O titular continua consultando as próprias taxas. A isenção invalida a consulta de taxas desse titular.
- [Seis cenários de gestão](../../tests/gestao.spec.js) aprovados. No mesmo pedido, a confirmação elevou a receita pendente de A de R$ 82,00 para R$ 318,00. Após o PIX, A manteve R$ 318,00 pendentes e R$ 157,00 confirmados. Após isenção, B manteve R$ 231,00 pendentes e R$ 943,00 confirmados. Conferidos ordem dos indicadores, filtros, troca de unidade e ausência dos códigos nas respostas e telas verificadas, inclusive na mensagem de confirmação.
- Sem nova rota ou alteração de contrato, assinatura ou gráfico. A isenção é exercitada no serviço. A tela administrativa continua dedicada à moderação.
- npm run verify aprovado em 23/12/2026. Playwright registrou 56 aprovações e a falha esperada REG-001 (test.fail), lint aprovado e build em 4,80 s com aviso de tempo dos plugins. Na primeira execução, o teste da SPEC-24 mediu os botões durante o carregamento do banner em 360 px. Agora aguarda o aviso antes de comparar as posições, sem alterar a tela. A matriz transversal e o fechamento da REG-004 ficam na etapa 1.5.4.10.

### Etapa 1.5.4.10 concluída · 23/12/2026

REG-004 encerrada no mock v2. [Roteiro completo, resultados esperados e registro de pendências](../prd/roteiro-homologacao-spec-26.md). As caixas do roteiro são para uma revisão manual independente.

| Critérios da seção 6, na ordem do documento | Evidência permanente |
| --- | --- |
| 1–3 · reprodução v1, criação, confirmação nas duas ordens e colisões | Histórico do Bloco 1 e [pedidos](../../tests/pedidos.spec.js). A1+A2+B1 produz duas taxas e dois tokens distintos após as confirmações. |
| 4–5 · bloqueio, pagamento, isenção e cancelamentos | [Rascunho](../../tests/rascunho.spec.js) e [transições](../../tests/transicoes.spec.js). A taxa residual bloqueia o envio e o rascunho é preservado. |
| 6 e 9 · check-in seletivo, tentativas, reversão e atomicidade | [Recepção](../../tests/checkin.spec.js). Prévia e cancelamento sem gravação, seleção por beneficiário e data, chegada manual e conclusão separada. |
| 7 e 10 · D01-A, D03-A, isolamento e regressões | [Gestão](../../tests/gestao.spec.js), pedidos e rascunho. Troca de conta pelo menu móvel e desktop, dados legados intactos, erros de gravação, leitura e sessão. Sem erros de console nos cenários monitorados. |
| 8 e 10 · histórico, cópia, REG-002 e REG-005 | [Portal](../../tests/portal.spec.js), [token](../../tests/token.spec.js) e rascunho. Cópia por grupo, posição, edição, revisão e preservação após bloqueio. |
| 11 · verificação final | npm run verify aprovado. 59 aprovações efetivas e uma falha esperada de busca sem acentos (REG-001, test.fail). ESLint aprovado. Build aprovado em 5,13 s. |

Rodada com largura inicial de 360 px em Chrome, 50 testes aprovados em 3,3 min. Depois, três casos antes fixos em 360 px passaram a rodar nas duas larguras (lista bloqueada, resumo misto e motivo de recusa). Verificação final com largura inicial de 1280 px e 60 resultados esperados. Casos responsivos usam dimensões próprias, inclusive 768 px no banner. As duas rodadas se sobrepõem. As regras de serviço são independentes da largura.

Sem alteração de lógica de produção ou contrato HTTP nesta etapa. Os testes usam dados isolados. O mock não garante autorização de servidor ou transações simultâneas entre abas. O serviço legado de exclusão, fora da agenda, permanece registrado no mapa para decisão. PAC-27, PAC-28 e revisão manual pelo cliente seguem separados.

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)

- [x] Marcar apenas critérios verificados da seção 6 e anexar resultados.
- [x] Alterar status para CONCLUÍDO e preencher data após validação.
- [x] Sincronizar PRD do paciente, mapa REG-004 e documentos dos perfis efetivamente afetados. Manter PAC-27/28 independentes.
