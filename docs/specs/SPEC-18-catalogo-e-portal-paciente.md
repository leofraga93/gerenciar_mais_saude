# SPEC-18: Catálogo compartilhado e portal do paciente

- **Status**: CONCLUÍDO
- **Data de Início**: 2026-12-21
- **Data de Conclusão**: 2026-12-21
- **Documento PRD de Referência**: [Paciente PAC-12 e PAC-16](../prd/checklist-home-patiente.md)

## 1. Contexto, Rota e Localização

Público em /?nicho=paciente e / restaurada. ROLE_USUARIO em /paciente/inicio e /paciente/catalogo. Compartilhar ServiceCatalog, checkout, cabeçalho e histórico. Ajustar LandingPage, PatientNicheView, PatientWelcomePage, App, PatientSignupPage e banner existente. Substitui o destino pós-envio da SPEC-17.

## 2. Contrato de Dados & Persistência (Mock First)

Manter SPEC-15 §2 e SPEC-17 §2. useExamCart ['patient','exam-cart'], useCreateAppointmentOrder().mutateAsync({ items: CartItem[], patient: Patient }) retorna pedido com orderId string. Enviar somente orderId em location.state. usePatientProfile ['patient','profile'], usePatientAppointments e usePatientOrderFees por patientId string. Status da SPEC-09. Exigir gms_patient_authenticated='true' e registro gms_patient_session com id para catálogo interno. Marcar sessão após cadastro direto bem-sucedido. Consulta do registro via getRegisteredPatient e ['patient','catalog-session'] sem retenção após desmontagem. Sem nova chave de armazenamento.

## 3. Reuso Mandatório de Componentes (DRY)

Reusar CatalogFilters, LocationSearchInput, ExamCartDrawer, ExamRequestReviewModal, ClinicActionBanner sem sobretítulo, PatientTopPriorityBar, PatientRecentOrdersCard, StatusBadge, Toast, Lucide e TanStack Query.

## 4. Máquina de Estados & Regras de Interação

Barra sticky translúcida com ação única Buscar exames à direita. Catálogo interno tem acesso ao perfil e à lista sem seções públicas. Visitante sem sessão retorna à vitrine pública. Envio com sucesso → limpar lista → perfil com pedido expandido e SOLICITADO aguardando clínica. Preservar preparo e valores. Falha → mensagem, lista preservada e bloqueios da SPEC-17. Aviso no perfil em ordem de prioridade: falha de consulta, carregamento, taxa e/ou presença pendentes, solicitação aguardando confirmação, ausência de pendências. Ações de pagamento e presença permanecem no painel prioritário. Atualizar após mutações.

## 5. Anti-Escopo (O que NÃO fazer nesta tarefa)

Sem backend, API, novas dependências, alteração da cobrança, autenticação real, permissões clínicas, mudança da regra de presença, emojis ou novo sistema de alertas. PAC-09/10 continuam abertos.

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)

- [x] Vitrine e catálogo interno com mesmos filtros e ofertas, sem marketing no portal. Barra fixa em 360 e 1280 px e ação única.
- [x] Pedido válido volta ao perfil com detalhes abertos e sem envio duplicado. Bloqueio preserva lista. Avisos variam com dados.
- [x] Conferir acesso público, cadastro, console, lint e build.

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)

Q1 tipos, Q2 mensagens e estados, Q3 fontes e cache, Q4 escopo definidos nas seções 1 a 6. Quatro respostas afirmativas.

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)

- [x] Confirmar seção 6.
- [x] Registrar conclusão e data.
- [x] Atualizar mapa e histórico do PRD.

Evidências em [PRD §5.11](../prd/checklist-home-patiente.md). Login e proteção integral das rotas seguem na E2.
