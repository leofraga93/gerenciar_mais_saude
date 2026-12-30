# SPEC-23: Entrega 1.5 — Rascunho compartilhado do paciente (PAC-27 / REG-005)

- **Status**: CONCLUÍDO
- **Data de Início**: 2026-12-22
- **Data de Conclusão**: 2026-12-22
- **Documento PRD de Referência**: [Paciente §5.15](../prd/checklist-home-patiente.md)

## 1. Contexto, Rota e Localização
- ROLE_USUARIO autenticado. Em /paciente/inicio mostrar o carrinho antes do histórico e permitir revisão e envio. Editar abre a lista em /paciente/catalogo.
- PatientWelcomePage, PatientCatalogPage, PatientRecentOrdersCard, ExamCartDrawer, ExamRequestReviewModal, hooks de checkout, perfil e carrinho. Teste em tests/rascunho.spec.js.

## 2. Contrato de Dados & Persistência (Mock First)
- sessionStorage.gms_exam_cart é a lista da aba. useExamCart atualiza ['patient','exam-cart'] no TanStack Query. Encerrar sessão limpa lista e cache. Não salvar cópia no perfil.
- Cada item mantém cartItemId, examId, serviceId, clinicId, examName, clinicName, selectedDate (AAAA-MM-DD), selectedTimeSlot (HH:mm), selectedInsuranceId (strings), privatePrice (number), paymentType (PARTICULAR ou CONVENIO) e demais campos do snapshot original.
- useCreateAppointmentOrder recebe { items: CartItem[], patient: perfil ativo com id string }, retorna orderId string e invalida agendamentos e taxas. Nenhuma mudança de API.

## 3. Reuso Mandatório de Componentes (DRY)
- Compartilhar useExamCheckout, ExamCheckoutDialogs, ExamCartDrawer e ExamRequestReviewModal. Reutilizar apresentação de itens e total particular, formatação BRL e validação de oferta e horário. Sem campos novos ou emojis.

## 4. Máquina de Estados & Regras de Interação
- Sem itens ou sem sessão autenticada, ocultar card. Com itens mostrar Solicitação em andamento, serviços, clínicas, data, horário, pagamento e total particular.
- Editar abre a lista no catálogo. Revisar abre o modal no perfil. Voltar à lista preserva o rascunho. Itens inválidos abrem a lista com os erros existentes.
- Bloquear reenvio durante a mutação. Em falha preservar itens e mostrar mensagem do serviço, inclusive taxa ou presença pendente. No sucesso limpar rascunho e abrir o pedido SOLICITADO no perfil. Sair descarta o carrinho da sessão.

## 5. Anti-Escopo (O que NÃO fazer nesta tarefa)
- Não alterar backend, OpenAPI, autenticação real, regras de taxa/token (REG-004), remarcação ou pedidos enviados. Não criar carrinho paralelo ou sincronizar dispositivos.

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)
- [x] Reproduzir REG-005 antes. Conferir dois itens e depois três, recarga, edição e remoção com dados iguais.
- [x] Revisar e voltar sem perda, enviar pelo perfil uma vez e abrir histórico sem card vazio.
- [x] Preservar lista em bloqueio e impedir herança após logout.
- [x] Testar em Chrome 360 e 1280 px, sem erro de aplicação ou transbordamento do card.
- [x] Executar testes, lint e build.

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)
1. Tipos e entradas claros? Sim, snapshot existente.
2. Erros e vazio especificados? Sim, seção 4.
3. Mock e cache informados? Sim, seção 2.
4. Escopo delimitado? Sim, REG-005 exclusivamente.

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)
- [x] Conferir DoD e evidências.
- [x] Atualizar status e data de conclusão.
- [x] Sincronizar PRD e mapa de regressões.

### Evidências de 22/12/2026
- Antes, os dois cenários de tests/rascunho.spec.js encontraram zero itens no perfil quando o carrinho continha dois e um, respectivamente. Depois, ambos passaram em Chrome. A revisão no perfil usa ExamRequestSummary e o mesmo fluxo de envio do catálogo.
- npm run verify encerrou com código 0. Dez testes funcionais passaram e a falha esperada REG-001 compõe o total de onze do Playwright. Lint limpo e build concluído com aviso de desempenho PLUGIN_TIMINGS. PRD §5.17 e REG-005 sincronizados.
