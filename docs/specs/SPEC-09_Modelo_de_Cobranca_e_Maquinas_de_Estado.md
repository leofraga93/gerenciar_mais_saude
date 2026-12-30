# SPEC-09: Modelo de Cobrança ao Paciente, Máquinas de Estado e Fluxo do Portal do Paciente

- **Status**: EM ANDAMENTO *(Fase A mock v1 concluída em 2026-11-18; revisão 2026-12-17 de taxa e token por par `(orderId, clinicId)` validada na v2, notificações do titular fora da SPEC-26)*
- **Data de Início**: 2026-11-03
- **Última revisão**: 2026-12-23 · OpenAPI v0.5.0. Chegada seletiva por agendamento e beneficiário, conforme [SPEC-26](SPEC-26-integridade-pedidos-tokens-taxas-clinica.md). Etapa 1.5.4.10 concluída. Check-in seletivo validado no mock.
- **Data de Conclusão**: 2026-11-18 (Fase A mock v1) / isolamento por clínica validado em 2026-12-23 na SPEC-26
- **Documento PRD de Referência**: `docs/prd/checklist-home-patiente.md` (Seção 2.4), `docs/prd/checklist-home-clinicle.md` (Seções 3 e 5) e `docs/prd/roadmap-evolucao.md` (EVOL-014, EVOL-015, EVOL-016, EVOL-017)
- **Substitui**: SPEC-08 (revogada integralmente) e ajustes financeiros da SPEC-07. Notificações por WhatsApp e Google Auth permanecem na SPEC-07 reduzida (EVOL-005).

> **Instrução para a IA/Agente:** Antes de iniciar a implementação, audite este documento contra o checklist da Seção 7. Se houver qualquer campo com `[A DEFINIR]` ou ambiguidade em regras críticas, **NÃO assuma nem implemente**. Questione o desenvolvedor pontualmente no chat.

---

## 0. Decisões de Negócio Consolidadas (ADR)

1. A clínica cadastra seus serviços e valores; o paciente compara, solicita o carrinho de exames e a clínica confirma a disponibilidade.
2. **Fluxo padrão (`PATIENT_FEE_ONLY`) — Taxa por clínica no pedido paga pelo paciente**:
   - O paciente paga o valor dos exames/consultas **diretamente à clínica** (no atendimento presencial ou via guia do convênio).
   - A plataforma cobra do **paciente** uma **taxa de agendamento de R$ 5,00 por clínica dentro da lista de pedidos (`(orderId, clinicId)`)**, com pagamento à vista (PIX mock na Fase A), podendo conter 1 ou mais exames na mesma clínica:
     - *Exemplo 1:* 3 exames na Clínica A = **1 taxa (R$ 5,00) + 1 token**.
     - *Exemplo 2:* 2 exames na Clínica A + 1 exame na Clínica B = **2 taxas (R$ 10,00 total) + 2 tokens independentes**.
   - A clínica **não é cobrada** por exame/agendamento e não recebe boletos semanais de taxa. Seu modelo comercial próprio (`SPEC-05`) é de ciclo escalonado **90+9 dias** após aprovação (90 dias gratuitos ilimitados + 9 dias sem cobrança com cancelamento sem multa), fase paga de **R$ 99,00/mês por unidade** a partir do dia 100 e suspensão de novos agendamentos apenas no **46º dia corrido** de atraso.
   - Os tickets e o gráfico de `/dashboard/financeiro` permanecem **mantidos sem alterações**: 3 `StatCard` na ordem `3 → 2 → 1` e Gráfico de Progressão de Agendamento por Pagamento filtrável por Ano e Mês.
3. **Ciclo Token x Pagamento da Taxa + Trava do Próximo Pedido**:
   - Ao enviar o pedido (`POST /orders`), os agendamentos nascem em `SOLICITADO` e nasce **um registro `orderFee` por par `(orderId, clinicId)`** em `AGUARDANDO_CONFIRMACAO`.
   - Assim que **qualquer item daquela clínica dentro do pedido é confirmado (`CONFIRMADO_CLINICA`)**, o sistema gera o **token único de 6 caracteres para o par `(orderId, clinicId)`** (válido exclusivamente para os itens daquele par), e a `orderFee` daquele par transita para `PENDENTE_PAGAMENTO`.
   - O paciente pode pagar a taxa de R$ 5,00 no portal (`/paciente/inicio`) logo após a confirmação OU comparecer presencialmente com o token. Porém, enquanto existir qualquer `orderFee` com `status === 'PENDENTE_PAGAMENTO'`, o paciente fica **obrigatoriamente bloqueado de finalizar um novo pedido** até quitar a pendência.
4. **Incidência em Convênios**: A taxa de R$ 5,00 incide sobre cada par confirmado `(orderId, clinicId)`, **independentemente do tipo de pagamento dos exames** (`PARTICULAR` ou `CONVENIO`).
5. **Fluxo opcional futuro (`FULL_AMOUNT` — Fase B, EVOL-017)**: O pagamento integral (soma dos serviços particulares + R$ 5,00) com repasse à clínica e estorno administrativo fica apenas modelado para a Fase B (fora desta entrega mock).
6. **Comparecimento e Divergência**: O paciente declara em `/paciente/inicio` se foi atendido **apenas enquanto o agendamento com data passada ainda estiver em `CONFIRMADO_CLINICA`**. Se a clínica já marcou `REALIZADO`, o paciente não é questionado. Divergências entre declaração e ação da clínica recebem `attendanceDispute: true` para revisão administrativa.
7. **Check-in e Conclusão em Duas Etapas**: Na recepção, após consulta sem mutação, a confirmação dos itens selecionados (Passo 1) grava `checkedInAt` e `checkInMethod: 'TOKEN'` sem concluir automaticamente; a clínica aciona explicitamente **Marcar realizado** (Passo 2) para transitar a `REALIZADO`.
8. **Prova de Guichê (`MANUAL_REVERSAL`)**: O token não expira por tempo e **não é invalidado** em `NAO_COMPARECEU`. Se o paciente comparecer atrasado com o token, a clínica pode reverter `NAO_COMPARECEU` → `REALIZADO` com `checkInMethod: 'MANUAL_REVERSAL'` e `attendanceDispute: true`.
9. **Portal do Paciente (`/paciente/inicio`) — Fluxo Pós-Cadastro e Gestão**:
   - Substituir texto B2B ("Credenciamento Realizado com Sucesso") pela mensagem oficial B2C: *"Cadastro concluído com sucesso! Seja muito bem-vindo(a) à Gerenciar Mais Saúde!"*.
   - Disponibilizar no **topo da tela** acesso imediato aos tokens ativos e pendências de taxa R$ 5,00 com botão de quitação via PIX mock.
   - Disponibilizar CTA primário para buscar/agendar exames (`/?nicho=paciente#catalogo-paciente`) e ação **"Alterar cadastro"** para editar **telefone, e-mail e convênios** (mantendo **CPF, nome completo e data de nascimento** fixos).
   - Atualizar a seção lateral *"Sua Saúde no Bolso!"* com os 4 benefícios solicitados pelo cliente usando ícones `lucide-react` (**zero emojis**), mantendo claro que o agendamento já funciona pelo site (além do aplicativo futuro) e ajustando o grid de *"Dados do Paciente"* para eliminar área ociosa.
10. **Contrato de API (`docs/api/openapi.yaml`)**: Fonte da verdade da API futura (atualmente `v0.5.0` com endpoints `/patients/me` (`PUT`), `/patients/me/pending-fees`, `/orders/{orderId}/clinics/{clinicId}/fee/pay`, `/admin/order-fees*`, `/admin/order-fees/{orderId}/clinics/{clinicId}/waive`, bloqueio `409 FEE_PAYMENT_PENDING` e `INSURANCE_CARD_EXPIRED` por item em 200 na pré-validação e 422 na criação). Mudanças contratuais começam sempre pelo YAML.

> **Origem da revisão 2026-12-17:** Decisão explícita do cliente/produto (`2026-12-17`).

### Decisões do cliente em 21/12/2026 — complemento e remarcação

**Regra aprovada, ainda sem implementação.** O paciente pode acrescentar exames ou consultas à lista de um token já emitido somente na mesma clínica do pedido. A ação altera a composição daquele grupo. Não é edição manual dos seis caracteres. O vínculo é o par (orderId, clinicId), inclusive quando o mesmo pedido tem outras clínicas. Mantém-se a regra de uma taxa por grupo, independentemente do número de itens. Ver [PRD do paciente §5.15](../prd/checklist-home-patiente.md) e [REG-004](../prd/mapa-regressoes.md).

**Consultas.** Permitir uma única remarcação com antecedência mínima de três horas em relação ao horário agendado. Uma segunda mudança exige novo pedido, nova lista e novos tokens conforme cada clínica confirmar. Não estender a regra aos exames sem decisão. Confirmar a unidade de contagem, o destino do agendamento anterior, o tratamento de taxas, token e reconfirmação, e o que ocorre dentro das três horas. Não confundir inclusão com remarcação ou cancelamento.

**Pré-requisito.** A edição depende de isolar o token, a taxa e o check-in por clínica. O OpenAPI 0.5.0 não oferece operações de complemento e remarcação. Definir as lacunas com o cliente e atualizar primeiro o contrato antes de desenvolver. A política geral para pedidos simultâneos segue aberta.

### Faseamento

- **Fase A (esta spec)**: máquinas de estado (`Appointment` + `orderFee`), token único por par `(orderId, clinicId)`, pagamento PIX mock da taxa no portal do paciente, trava de novo pedido por taxa/declaração pendente, confirmação do paciente, fluxo completo de `/paciente/inicio` (incluindo edição de cadastro e bloco lateral), check-in/conclusão na clínica e painel financeiro da clínica sem cobrança de taxa — tudo com **persistência mock (`localStorage` / `sessionStorage`)** e **TanStack Query**. Na v2 a chave é `(orderId, clinicId)`. Ver evidências e pendências na SPEC-26 §7.
- **Fase B (EVOL-014, EVOL-015, EVOL-017 — fora desta spec)**: emissão real de Pix dinâmico (`txid`), webhooks bancários, gateway de pagamento, autenticação JWT e modo `FULL_AMOUNT` com repasse/estorno.

---

## 1. Contexto, Rota e Localização

- **Objetivo da Tarefa**: substituir o status legado `PAGO` por duas máquinas independentes (`Appointment` e `orderFee`), implementar token único por par `(orderId, clinicId)` com check-in em duas etapas na clínica, cobrança de R$ 5,00 por clínica dentro do pedido ao paciente com trava de inadimplência e completar o fluxo interativo do portal `/paciente/inicio`.
- **Rota(s) da Aplicação**:
  - `/` (visão Paciente / `ExamCartDrawer.jsx` — trava de novo pedido com taxa ou comparecimento pendente)
  - `/paciente/inicio` — banner de boas-vindas, card prioritário no topo de token ativo + quitação de taxa R$ 5,00, CTA de agendamento, edição cadastral (telefone, e-mail, convênios; CPF fixo), declaração de comparecimento, pedidos recentes e bloco lateral *"Sua Saúde no Bolso!"*
  - `/dashboard/agenda` — confirmar vaga, check-in por token (Passo 1), marcar realizado (Passo 2), não compareceu, cancelar e prova de guichê
  - `/dashboard/financeiro` — remoção do bloco de chave PIX e do status `PAGO`; 3 cards superiores na ordem **`3 → 2 → 1`** (*Receita pendente de validação* → *Receita confirmada* → *Exame realizado*); e **Gráfico de Progressão de Agendamento por Pagamento** filtrável por **Ano** e **Mês** (Realizados vs. Pendentes e Particular vs. Convênio)
  - `/admin/clinicas` — moderação de clínicas (`PENDENTE_APROVACAO_ADMIN`, `APROVADO`, `SUSPENSO`, `REJEITADO`) e visualização de divergências/taxas de pedidos se aplicável
- **Arquivo(s) Alvo**:
  - Novo: `src/constants/billingConstants.js`
  - Novo: `src/services/appointmentStateMachine.js` (funções puras de transição)
  - Novo: `src/services/orderFeeService.js` (persistência mock e máquina de `orderFee`)
  - Novo: `src/hooks/useOrderFees.js` (hooks TanStack Query para `orderFee`)
  - Novo: `src/components/patient/PatientTopPriorityBar.jsx` (token ativo + alerta/pagamento PIX mock da taxa no topo de `/paciente/inicio`)
  - Novo: `src/components/patient/PatientProfileEditModal.jsx` (edição de e-mail, telefone e convênios com CPF fixo)
  - Novo: `src/components/patient/AttendanceDeclarationModal.jsx`
  - Novo: `src/components/clinic/TokenCheckInForm.jsx`
  - Editado: `src/data/appointments.js`, `src/services/appointmentService.js`, `src/services/patientService.js`, `src/hooks/usePatientProfile.js`, `src/hooks/usePatientAppointments.js`
  - Editado: `src/pages/LandingPage.jsx`, `src/components/patient/ExamCartDrawer.jsx`
  - Editado: `src/pages/PatientWelcomePage.jsx`, `src/components/patient/PatientRecentOrdersCard.jsx`
  - Editado: `src/pages/clinic/ClinicAgendaPage.jsx`, `src/pages/clinic/ClinicDashboardPage.jsx`, `src/pages/clinic/ClinicFinancePage.jsx`
  - Editado: `src/components/clinic/StatusBadge.jsx`
  - Editado (copy): `src/components/landing/TestimonialsCarousel.jsx`
- **Perfil de Acesso (Role)**: `ROLE_USUARIO` (paciente), `ROLE_CLINICA` (agenda e financeiro), `ROLE_ADMIN` (auditoria administrativa mock)

---

## 2. Contrato de Dados & Persistência (Mock First)

- **Fonte de Dados Inicial**: `localStorage` e `sessionStorage` via serviços em `src/services/*.js`; fixtures padrão em `src/data/*.js`.
- **Query / Mutation Hooks**: `useAppointments`, `usePatientAppointments`, `usePatientProfile`, `useUpdatePatientProfile`, `usePatientOrderFees`, `usePayOrderFee`.
- **Query Keys**:
  - `['appointments']`
  - `['patient', 'appointments', patientId]`
  - `['patient', 'profile']`
  - `['patient', 'order-fees', patientId]`
  - `['landing', 'registered-profiles']`
- **Constante de taxa**: `PLATFORM_FEE_BRL = 5` em `src/constants/billingConstants.js`

### Agendamento (`Appointment` — Máquina 1)

```json
{
  "id": "string",
  "orderId": "string (ex.: ORD-2026-000101)",
  "patientId": "string",
  "patientName": "string",
  "clinicId": "string",
  "clinicName": "string",
  "examName": "string",
  "selectedDate": "YYYY-MM-DD",
  "selectedTimeSlot": "HH:mm",
  "selectedPeriod": "MANHA | TARDE | NOITE",
  "paymentType": "PARTICULAR | CONVENIO",
  "insuranceId": "string | null",
  "price": "number decimal (ex: 180.75; 0 quando CONVENIO)",
  "descriptionPrep": "string",
  "status": "SOLICITADO | CONFIRMADO_CLINICA | REALIZADO | NAO_COMPARECEU | CANCELADO",
  "cancelledBy": "PACIENTE | CLINICA | ADMIN | null",
  "cancelReason": "string | null",
  "checkInToken": "string | null",
  "tokenIssuedAt": "ISO-8601 | null",
  "checkedInAt": "ISO-8601 | null",
  "checkInMethod": "TOKEN | MANUAL | MANUAL_REVERSAL | null",
  "patientAttendance": "ATTENDED | NOT_ATTENDED | null",
  "attendanceDispute": "boolean"
}
```

> **Token**: 6 caracteres do alfabeto `23456789ABCDEFGHJKLMNPQRSTUVWXYZ` (sem caracteres ambíguos `0/O, 1/I`). **Um token por par `(orderId, clinicId)`**: gerado na primeira transição de qualquer item **daquela clínica** dentro do pedido para `CONFIRMADO_CLINICA` e válido exclusivamente para os itens desse par `(orderId, clinicId)` (itens de outra clínica no mesmo pedido recebem token próprio e independente). Deve ser único entre pares não cancelados.

### Taxa por Clínica no Pedido (`OrderFee` — Máquina 2)

```json
{
  "id": "string",
  "orderId": "string",
  "clinicId": "string",
  "clinicName": "string",
  "patientId": "string",
  "feeAmount": 5.00,
  "status": "AGUARDANDO_CONFIRMACAO | PENDENTE_PAGAMENTO | PAGA | ISENTA",
  "paymentMethod": "PIX | null",
  "paidAt": "ISO-8601 | null",
  "waivedReason": "string | null",
  "createdAt": "ISO-8601"
}
```

> - Unidade única: **1 registro `orderFee` por par `(orderId, clinicId)`** (1 ou mais exames na mesma clínica geram 1 taxa; clínicas distintas no mesmo pedido geram taxas independentes).
> - `feeAmount`: sempre `5.00` por clínica no pedido.
> - Incide normalmente em pedidos `CONVENIO` e `PARTICULAR`.

### Edição Cadastral do Paciente (`PatientProfileUpdate`)

```json
{
  "email": "string (RFC válido, máx. 254)",
  "phone": "string (DDD válido + 10 ou 11 dígitos)",
  "insuranceIds": ["string (IDs de src/data/insurances.js; fallback ['ins-particular'])"]
}
```

> - `cpf`, `fullName` e `birthDate` permanecem somente leitura na edição do paciente.

---

## 3. Reuso Mandatório de Componentes (DRY)

- [ ] `FormField.jsx` (campos e mensagens de erro acessíveis na edição cadastral e busca manual)
- [ ] `Toast.jsx` (mensagens flutuantes de sucesso/erro para transições, PIX mock e edição de perfil)
- [ ] `inputClassName` de `src/utils/formUtils.js`
- [ ] `FilterButtonGroup.jsx` (seleção múltipla de convênios na edição do cadastro do paciente)
- [ ] `StatusBadge.jsx` — atualizar `APPOINTMENT_STATUS_CONFIG` com os 5 estados oficiais + badges da `orderFee`
- [ ] `ClinicActionBanner.jsx` — banner de boas-vindas e alerta prioritário de token/taxa no topo de `/paciente/inicio`
- [ ] `StatCard.jsx` — 3 métricas do financeiro da clínica na ordem exata `3 → 2 → 1`: **Receita pendente de validação** (`CONFIRMADO_CLINICA`, particular), **Receita confirmada** (`REALIZADO`, particular + resumo convênio) e **Exame realizado** (quantidade `REALIZADO`)
- [ ] Gráfico analítico nativo em SVG/Tailwind (`ClinicFinancePage.jsx`, sem dependências extras no bundle) filtrável por **Ano** e **Mês** comparando **Realizados vs. Pendentes** e **Particular vs. Convênio**, com tipografia `tabular-nums`
- [ ] Ícones: exclusivamente `lucide-react` ou `@fortawesome/*` (**zero emojis**)
- [ ] Hooks TanStack Query para toda leitura e mutação

---

## 4. Máquinas de Estado & Regras de Interação

### 4.1 Máquina 1 — Agendamento

> O enum de status do agendamento é **o mesmo nas três pontas** (paciente, clínica e admin). Todos enxergam os mesmos rótulos; o que difere é **quem pode acionar cada transição** (`getAvailableActions(status, role)`).

| De | Ação | Para | Quem | Efeito na `orderFee` / Token |
|---|---|---|---|---|
| `SOLICITADO` | Confirmar vaga | `CONFIRMADO_CLINICA` | Clínica | Se for a 1ª confirmação do par `(orderId, clinicId)`, gera `checkInToken` único daquele par e move a respectiva `orderFee` para `PENDENTE_PAGAMENTO` |
| `SOLICITADO` | Recusar / cancelar | `CANCELADO` | Clínica, paciente ou admin | Se **todos** os itens do par `(orderId, clinicId)` ficarem `CANCELADO` sem confirmação prévia, a respectiva `orderFee` vai a `ISENTA` |
| `CONFIRMADO_CLINICA` | **Check-in por token** (Passo 1) | permanece `CONFIRMADO_CLINICA`, grava `checkedInAt`, habilita "Marcar realizado" | Clínica | Sem alteração |
| `CONFIRMADO_CLINICA` | **Marcar realizado** (Passo 2, após check-in) | `REALIZADO` | Clínica | Sem alteração (`orderFee` segue `PENDENTE_PAGAMENTO` ou `PAGA`) |
| `CONFIRMADO_CLINICA` | Marcar não compareceu | `NAO_COMPARECEU` | Clínica | Sem alteração |
| `CONFIRMADO_CLINICA` | Cancelar | `CANCELADO` | Clínica, paciente ou admin | Taxa já gerada permanece `PENDENTE_PAGAMENTO` (exceto isenção administrativa) |
| `NAO_COMPARECEU` | Apresentar token (prova de guichê) | `REALIZADO` | Clínica | Marca `checkInMethod: 'MANUAL_REVERSAL'` e `attendanceDispute: true` |

**Regras da Máquina 1:**
- `REALIZADO`, `NAO_COMPARECEU` e `CANCELADO` são **terminais** (exceto a reversão `NAO_COMPARECEU` → `REALIZADO` por token, exclusiva da clínica).
- `REALIZADO` **exige `checkedInAt` preenchido** (via token ou busca manual registrada como `checkInMethod: 'MANUAL'`).
- Toda regra de transição vive em funções puras (`getAvailableActions(status, role)`, `canTransition(from, to, role)`) em `appointmentStateMachine.js`.
- Transição inválida **lança erro** em `updateAppointmentStatus` e exibe `Toast` em português.
- Check-in da clínica A **nunca** altera itens da clínica B no mesmo pedido.

**Transições proibidas (nunca implementar):**
- Qualquer destino `PAGO`, `PENDENCIA_PAGAMENTO`, `FINALIZADO`, `AGUARDANDO_PAGAMENTO`, `ESTORNO_SOLICITADO` ou `ESTORNADO` no agendamento.
- `SOLICITADO` → `REALIZADO` ou `NAO_COMPARECEU` sem passar por `CONFIRMADO_CLINICA`.
- `REALIZADO` sem `checkedInAt` preenchido.

### 4.2 Máquina 2 — Taxa por Clínica no Pedido (`orderFee`)

| De | Evento | Para | Quem |
|---|---|---|---|
| (criação) | Paciente envia pedido (`POST /orders`) — 1 registro por clínica distinta `(orderId, clinicId)` | `AGUARDANDO_CONFIRMACAO` | Sistema |
| `AGUARDANDO_CONFIRMACAO` | Primeiro item do par `(orderId, clinicId)` é confirmado pela clínica | `PENDENTE_PAGAMENTO` | Sistema (gatilho na clínica) |
| `AGUARDANDO_CONFIRMACAO` | Todos os itens do par `(orderId, clinicId)` são cancelados antes de qualquer confirmação | `ISENTA` | Sistema |
| `PENDENTE_PAGAMENTO` | Paciente realiza pagamento à vista (PIX mock) no portal | `PAGA` | Paciente |
| `PENDENTE_PAGAMENTO` | Isenção excepcional administrativa | `ISENTA` | Admin (com `reason`) |

**Regra crítica de trava de novo pedido:**
- Antes de concluir qualquer novo pedido na Landing (`ExamCartDrawer.jsx` / `LandingPage.jsx`), o sistema verifica:
  1. Se existe qualquer `orderFee` do paciente com `status === 'PENDENTE_PAGAMENTO'`. Se existir, **bloqueia o envio**, exibe alerta claro com o número do pedido (e clínica correspondente) e oferece atalho direto para `/paciente/inicio` quitar a taxa pendente de R$ 5,00.
  2. Se existe agendamento com data passada em `CONFIRMADO_CLINICA` sem `patientAttendance`. Se existir, bloqueia o envio e orienta a declaração no portal do paciente.

### 4.3 Token de check-in

- **Um token por par `(orderId, clinicId)`**, gerado na primeira transição de qualquer item daquela clínica dentro do pedido para `CONFIRMADO_CLINICA`, válido **exclusivamente** para os itens desse par `(orderId, clinicId)` e visível no **topo de `/paciente/inicio`** e no histórico de pedidos do paciente.
- **6 caracteres** do alfabeto `23456789ABCDEFGHJKLMNPQRSTUVWXYZ` (sem `0/O, 1/I`).
- **Sem validade por tempo**. Invalidado na clínica apenas quando o grupo daquela clínica fica `REALIZADO` ou `CANCELADO` (mantido ativo em `NAO_COMPARECEU` para prova de guichê).
- Na recepção, consultar o token mostra somente candidatos daquele par, com nome de quem será atendido, exame, forma de pagamento, preparo e horário. Começar sem seleção. Cancelar a prévia não registra presença.
- Confirmar explicitamente cada procedimento da visita. Identificar titular e terceiro por linha, separar datas e não propagar chegada pelo grupo. O mesmo token continua disponível para os demais. A apresentação do código, por si só, não altera o agendamento.
- CHECK_IN registra chegada de CONFIRMADO_CLINICA sem concluir. REVERSE_NO_SHOW exige seleção e confirmação explícita de reversão, registra MANUAL_REVERSAL e attendanceDispute. Nunca converter automaticamente ausência em presença, nem marcar outros beneficiários. Não duplicar ou sobrescrever chegada anterior.
- A clínica não recebe o token na resposta nem o vê em históricos ou mensagens. As duas operações compartilham o limite de tentativas da clínica.
- Bloquear após **5 falhas consecutivas** de token incorreto no formulário.

### 4.4 Comportamento em Erro / Exceção

| Situação | Mensagem (Toast / Alerta) |
|---|---|
| Novo pedido com taxa R$ 5,00 pendente | *"Você possui uma taxa de agendamento de R$ 5,00 em aberto (pedido [orderId] — [clinicName]). Quite o pagamento no seu portal antes de solicitar um novo pedido."* |
| Novo pedido com declaração pendente | *"Informe se você compareceu aos exames confirmados antes de solicitar novos agendamentos."* |
| Quitação PIX mock com sucesso | “Pagamento de R$ 5,00 confirmado para [clínica] no pedido [orderId].” Só informar liberação se não houver taxa ou declaração pendente. |
| Edição cadastral do paciente salva | *"Dados cadastrais atualizados com sucesso!"* |
| Token inexistente, inválido ou de outra clínica | *"Token não encontrado. Confira o código informado pelo paciente."* |
| Token válido sem candidato ou chegada repetida | “Nenhum procedimento disponível para esta chegada.” Não invalidar o token para os itens restantes. |
| Seleção vazia ou duplicada | “Selecione pelo menos um procedimento, sem repetições.” |
| Estado alterado após consulta | “A situação mudou. Consulte o token novamente.” |
| Check-in seletivo bem-sucedido | Informar quantas chegadas e reversões foram registradas, sem exibir o código. Para chegada normal, orientar “Marcar realizado” somente após atendimento. |
| Marcar realizado sem check-in prévio | *"É necessário registrar a chegada por token ou busca manual registrada antes de marcar como realizado."* |
| Reversão por prova de guichê | *"Prova de guichê registrada. O agendamento voltou para Realizado e foi sinalizado para revisão administrativa."* |
| Transição inválida de agendamento | Toast de erro em português; estado inalterado |

### 4.5 Feedback Visual (Tailwind)

**Badges de agendamento via `StatusBadge`:**
- `SOLICITADO`: `bg-blue-50 text-blue-700 border-blue-200`
- `CONFIRMADO_CLINICA`: `bg-amber-50 text-amber-700 border-amber-200`
- `REALIZADO`: `bg-emerald-50 text-emerald-700 border-emerald-200`
- `NAO_COMPARECEU`: `bg-slate-100 text-slate-700 border-slate-300`
- `CANCELADO`: `bg-red-50 text-red-700 border-red-200`

**Badges da Taxa do Pedido (`orderFee`):**
- `AGUARDANDO_CONFIRMACAO`: `bg-slate-100 text-slate-600 border-slate-200`
- `PENDENTE_PAGAMENTO`: `bg-amber-50 text-amber-800 border-amber-200`
- `PAGA`: `bg-emerald-50 text-emerald-700 border-emerald-200`
- `ISENTA`: `bg-slate-100 text-slate-500 border-slate-200`

---

## 5. Anti-Escopo

- [ ] **NÃO** criar backend, endpoint real, gateway de pagamento ou webhook bancário.
- [ ] **NÃO** implementar o modo `FULL_AMOUNT`, repasse ou estorno bancário nesta Fase A.
- [ ] **NÃO** manter `PAGO`, `PENDENCIA_PAGAMENTO`, `FINALIZADO`, `AGUARDANDO_PAGAMENTO` ou `ESTORNO_SOLICITADO` no enum `APPOINTMENT_STATUS`.
- [ ] **NÃO** cobrar taxa da plataforma às clínicas nem emitir boletos semanais para clínicas.
- [ ] **NÃO** permitir que o paciente edite CPF, nome completo ou data de nascimento em "Alterar cadastro".
- [ ] **NÃO** utilizar emojis na interface (substituir integralmente por ícones `lucide-react` ou `@fortawesome/*`).
- [ ] **NÃO** utilizar eyebrows decorativos acima de títulos.
- [ ] **NÃO** implementar Google Auth, WhatsApp ou chatbot/mascote IA (pertencem à SPEC-07 / EVOL-005 / EVOL-018).
- [ ] **NÃO** sobrescrever `docs/specs/TEMPLATE_SPEC.md` nem adicionar frameworks de teste automatizado.

---

## 6. Critérios de Aceite Fechados (DoD)

### Fase A — Mock v1 *(concluída em 2026-11-18; histórico)*

- [x] `appointmentStateMachine.js` define exclusivamente `SOLICITADO`, `CONFIRMADO_CLINICA`, `REALIZADO`, `NAO_COMPARECEU` e `CANCELADO`, lançando erro em transição inválida.
- [x] `orderFeeService.js` cria uma `orderFee` única de `5.00` por `orderId` em `AGUARDANDO_CONFIRMACAO` no envio do carrinho *(substituído na revisão 2026-12-17 abaixo)*.
- [x] A primeira confirmação da clínica em um pedido gera o `checkInToken` de 6 caracteres para todo o `orderId` e move `orderFee` para `PENDENTE_PAGAMENTO` *(substituído na revisão 2026-12-17 abaixo)*.
- [x] Check-in por token na clínica grava `checkedInAt` (Passo 1) sem concluir automaticamente; "Marcar realizado" (Passo 2) exige `checkedInAt`.
- [x] `NAO_COMPARECEU` → `REALIZADO` só ocorre por token (`MANUAL_REVERSAL` + `attendanceDispute: true`).
- [x] Novo pedido no carrinho é bloqueado (`FEE_PAYMENT_PENDING`) enquanto houver `orderFee === 'PENDENTE_PAGAMENTO'`, direcionando o paciente a `/paciente/inicio`.
- [x] `/paciente/inicio` exibe o banner de sucesso *"Cadastro concluído com sucesso! Seja muito bem-vindo(a) à Gerenciar Mais Saúde!"* (sem rótulo B2B "Credenciamento"), CTA para buscar/agendar exames e ação **"Alterar cadastro"**.
- [x] `/paciente/inicio` exibe no topo os tokens ativos e pendências de taxa de R$ 5,00 com botão funcional de quitação via PIX mock.
- [x] Modal/fluxo **"Alterar cadastro"** permite editar telefone, e-mail e convênios mantendo CPF, nome e data de nascimento fixos, persistindo na sessão e cache do TanStack Query.
- [x] Bloco *"Sua Saúde no Bolso!"* atualizado com os 4 benefícios solicitados (incluindo taxa de R$ 5,00), ícones vetoriais (zero emojis) e layout equilibrado sem espaço vazio abaixo de *"Dados do Paciente"*.
- [x] `/dashboard/financeiro` exibe os 3 `StatCard` na ordem **`3 → 2 → 1`** (**Receita pendente de validação** → **Receita confirmada** → **Exame realizado**), gráfico interativo filtrável por **Ano** e **Mês** (Realizados vs. Pendentes e Particular vs. Convênio), sem status `PAGO`, sem bloco de chave PIX da clínica e sem cobrança por exame contra a clínica.
- [x] Zero emojis e zero eyebrows decorativos; reutilização estrita de `FormField`, `Toast`, `FilterButtonGroup`, `StatusBadge`, `StatCard` e `ClinicActionBanner`.
- [x] `lint_applet` e `compile_applet` passam 100% sem erros.

### Revisão 2026-12-17 — Escopo `(orderId, clinicId)` *(SPEC-26 concluída no mock, notificações fora do escopo)*

- [x] `appointmentService.js` e `newOrderFee` criam **1 `orderFee` de `5.00` por par `(orderId, clinicId)`** (incluindo `clinicId` e `clinicName`) no envio do pedido.
- [x] A primeira confirmação de qualquer item de uma clínica gera `checkInToken` único de 6 caracteres **exclusivo do par `(orderId, clinicId)`** e move apenas a `orderFee` daquele par para `PENDENTE_PAGAMENTO` (clínicas distintas no mesmo pedido possuem tokens e taxas independentes).
- [x] SPEC-26 · 1.5.4.6. PIX por pedido e clínica restrito ao titular, sem alterar paidAt na repetição. Topo e histórico atualizam a cobrança. Envio preserva o rascunho se ainda houver taxa ou declaração de presença pendente.
- [x] `PatientTopPriorityBar.jsx`, `PatientRecentOrdersCard.jsx` e `ExamCartDrawer.jsx` exibem e quitam taxas/tokens por par `(orderId, clinicId)`, mantendo o bloqueio de novo pedido enquanto qualquer `orderFee` estiver em `PENDENTE_PAGAMENTO`.
- [ ] Um item do titular e outro de terceiro na mesma clínica geram juntos uma taxa de R$ 5 e um token após confirmação. O titular recebe notificações, confirma, paga e apresenta o token. No check-in, destacar o nome de quem fará cada exame. Preservar patientId, patientName e patientPhone do titular. Ver SPEC-06 e SPEC-13 para os campos do beneficiário.
- [x] SPEC-26 · 1.5.4.5. Cancelamento parcial e total, isenção automática antes da primeira confirmação, preservação de taxa pendente, paga ou isenta após confirmação e isenção excepcional pelo admin validados por par em tests/transicoes.spec.js.
- [x] Em um pedido com A e B, confirmar A sem gerar token para B. Reutilizar o token para outros itens de A. Testar isenção, quitação e check-in sem alterar B. Se B tiver taxa pendente, manter bloqueio de novo pedido.
- [x] 1.5.4.9 · Consulta geral e isenção restritas à administração no mock. Receita clínica independente do PIX e da isenção por grupo. [Evidências](../../tests/gestao.spec.js).
- [x] D02-C · A prévia não grava presença. Testar seleção parcial por beneficiário e data, nova apresentação para os itens restantes e impossibilidade de reversão automática ou gravação parcial.
- [x] Validar o agrupamento visual de `clinicTokens[]` e `orderFees[]` por clínica dentro do pedido, inclusive quando ainda não há token.
- [x] Textos do portal e da landing que citam a taxa de R$ 5,00 deixam explícito que a cobrança é por clínica dentro do pedido.
- [ ] `lint_applet` e `compile_applet` passam 100% sem erros após a atualização de código.

---

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)

1. *Os campos de entrada e seus tipos estão 100% claros?* **SIM** — Seção 2 e `docs/api/openapi.yaml` (`v0.5.0`).
2. *As mensagens de erro e estados vazios foram especificados?* **SIM** — Seção 4.4.
3. *A fonte do mock e chaves de cache do TanStack Query foram informadas?* **SIM** — Seção 2.
4. *O escopo está livre de termos vagos?* **SIM** — todas as regras e textos aprovados estão explícitos.

---

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)

- [x] 1. Marcar todos os checkboxes de Critérios de Aceite da Fase A mock v1 como `[x]` (`2026-11-18`).
- [ ] 1b. Marcar todos os checkboxes da Revisão `2026-12-17` (Seção 6) como `[x]` após implementação em código.
- [ ] 2. Alterar o cabeçalho desta spec para `Status: CONCLUÍDO` com a data de conclusão da revisão `2026-12-17`.
- [x] 3. Sincronizar documentação em `docs/prd/checklist-home-patiente.md`, `docs/prd/checklist-home-clinicle.md` e `docs/prd/roadmap-evolucao.md` (`2026-12-17`).
- [x] 4. Confirmar aderência ao `docs/api/openapi.yaml` v0.5.0 e ao `AGENTS.md` para o escopo da SPEC-26. A revisão de 17/12/2026 usava v0.4.0.
