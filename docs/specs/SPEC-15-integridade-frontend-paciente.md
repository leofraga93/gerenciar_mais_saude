# SPEC-15: Integridade imediata do frontend do paciente

- **Status**: CONCLUÍDO
- **Preparação**: 0.1, 0.2 e 0.3 concluídas em 17/12/2026. [Registro de referência no PRD, §§5.4–5.5](../prd/checklist-home-patiente.md#auditoria-paciente). Etapa 1.1 concluída em 18/12/2026. Etapa 1.2 concluída em 18/12/2026. Etapa 1.3 concluída em 18/12/2026. Etapa 1.4 (D09) concluída em 18/12/2026.
- **Data de Início**: 2026-12-17
- **Data de Conclusão**: 2026-12-18
- **Documento PRD de Referência**: [Checklist do paciente, seção 5](../prd/checklist-home-patiente.md#plano-paciente) · Entrega 1, PAC-01 a PAC-08

> **Instrução para a IA/Agente:** Antes de iniciar a implementação, audite este documento contra o checklist da Seção 7. Se houver qualquer campo com "[A DEFINIR]" ou ambiguidade em regras críticas, **NÃO assuma nem implemente**. Questione o desenvolvedor pontualmente no chat.

---

## 1. Contexto, Rota e Localização

- **Objetivo da Tarefa**: impedir associações incorretas de procedimentos e preservar os dados da oferta até a solicitação mock. Corrigir validações, seleção de planos e mensagens na jornada web.
- **Rota(s) da Aplicação**: `/?nicho=paciente#catalogo-paciente` e a mesma visão restaurada em `/`, `/cadastro-paciente` e edição de cadastro em `/paciente/inicio`.
- **Arquivo(s) Alvo** (relativos a `src/`):
  - Página / View: `pages/LandingPage.jsx`, `pages/PatientSignupPage.jsx`, `components/landing/PatientNicheView.jsx`.
  - Componentes existentes em `components/patient/`: `LocationSearchInput.jsx`, `ExamCartDrawer.jsx`, `ExamCartItem.jsx`, `ExamRequestReviewModal.jsx`, `OrderSummaryModal.jsx` e `PatientProfileEditModal.jsx`. Não criar telas.
  - Serviços / Mocks: `services/appointmentService.js`, `services/patientService.js`, `data/cartStore.js` e `utils/patientSignupValidation.js`. Preservar os dados de demonstração para comparar antes e depois.
- **Perfil de Acesso (Role)**: PUBLICO para busca, configuração e cadastro. ROLE_USUARIO para envio e edição do próprio perfil. Preservar as condições de acesso existentes.
- **Execução**: seguir [PRD §5.1](../prd/checklist-home-patiente.md#plano-paciente) antes do primeiro ajuste. A data de início identifica a redação. A etapa 1.1 compartilha a regra de vínculo em `src/data/catalogOffers.js` e habilita a faixa de preço em `src/components/catalog/CatalogFilters.jsx` somente quando há oferta.

---

## 2. Contrato de Dados & Persistência (Mock First)

- **Fonte de Dados Inicial**: `src/data/standardCatalog.js` identifica o procedimento por id, nome e categoria. `catalogData.js` define as ofertas em MOCK_SERVICES_CATALOG. `insurances.js` define os IDs oficiais, `clinicAvailability.js` fornece períodos e horários e `locationCatalog.js` fornece as opções de região. Leituras locais síncronas permanecem locais.
- **Query / Mutation Hook** e **Query Key**: manter TanStack Query e os serviços atuais. Não duplicar dados em outro cache.

| Operação | Hook | Chave e comportamento |
| --- | --- | --- |
| Lista em sessionStorage, gms_exam_cart | useExamCart | ['patient','exam-cart'] atualizado com a lista retornada por inclusão, edição, remoção ou limpeza |
| Cadastro e perfil em sessionStorage, gms_patient_session | useRegisterPatient, usePatientProfile, useUpdatePatientProfile | ['patient','profile'] atualizado após sucesso. Preservar ['landing','registered-profiles'] e a política de sessão existente |
| Criar lote mock | useCreateAppointmentOrder | Em sucesso invalidar ['clinic','appointments'], ['patient','appointments'] e ['patient','order-fees']. Se a validação falhar antes do envio ou no serviço, preservar a lista e impedir a gravação do pedido e da taxa. |

- **Estrutura do Objeto (Payload/Item)**: recorte ilustrativo de item salvo. Data e horário de teste devem ser obtidos da grade disponível no momento da execução.

```json
{
  "cartItemId": "item-exemplo",
  "examId": "std-img-1",
  "examName": "Ultrassonografia Abdominal Total",
  "category": "IMG",
  "clinicId": "cli-1",
  "clinicName": "Clínica Imagem & Vida",
  "serviceId": "srv-1",
  "tussCode": "40901124",
  "privatePrice": 180,
  "descriptionPrep": "Jejum absoluto de 8 horas. Beber 4 copos de água 1 hora antes do exame e não urinar.",
  "insuranceIds": ["ins-bradesco", "ins-unimed", "ins-sulamerica", "ins-particular"],
  "paymentType": "PARTICULAR",
  "selectedInsuranceId": "",
  "selectedDate": "2026-12-21",
  "selectedTimeSlot": "08:00",
  "selectedPeriod": "MANHA"
}
```

| Contrato local | Tipos e limites |
| --- | --- |
| Identidade | IDs e nomes são strings não vazias. cartItemId é atribuído na inclusão e imutável na edição. tussCode é string opcional de 6–8 dígitos ou vazio. Nenhum campo é chave de vínculo por TUSS. |
| Oferta | privatePrice é número finito em reais ≥ 0. descriptionPrep é string. durationMinutes é inteiro positivo da oferta para a vitrine. insurances legado é string[] convertido em insuranceIds oficiais únicos. Manter demais campos do snapshot. |
| Categorias | laboratorio → LAB, imagem → IMG, cardiologia → CARDIO, consultas → CONSULT, outros → OUTROS. Converter de volta ao criar o agendamento. |
| Escolha | selectedDate e selectedTimeSlot são strings YYYY-MM-DD e HH:mm ou vazias no rascunho. selectedPeriod é MANHA, TARDE, NOITE ou vazio. paymentType é PARTICULAR ou CONVENIO. selectedInsuranceId é vazio para Particular ou ID oficial do plano na oferta. |
| Região | id e label são strings, latitude e longitude números, aliases string[]. query é texto transitório. Valor inicial centro-lauro. Sem nova persistência. |
| Formulário | fullName, cpf, birthDate (YYYY-MM-DD), email, password, confirmPassword e phone são strings. acceptTerms é boolean e insuranceIds é string[] não vazio ao salvar. Manter payload mock atual com termsAccepted boolean. Nunca persistir senhas. Edição envia apenas email, phone e insuranceIds. |
| Pedido | Preservar { items, patient } com items como lista não vazia de itens locais e patient como perfil ativo com id, fullName e phone strings. Nenhuma alteração no contrato HTTP. |

---

## 3. Reuso Mandatório de Componentes (DRY)
Liste os componentes existentes que **DEVEM** ser utilizados:
- [x] `FormField.jsx` (rótulos e erros acessíveis)
- [x] `Toast.jsx` (mensagens flutuantes de sucesso/erro)
- [x] `inputClassName` de `src/utils/formUtils.js`
- [x] Ícones: exclusivamente `lucide-react` ou `@fortawesome/*` (zero emojis)
- [x] Reutilizar PasswordInput, stepper existente, FilterButtonGroup, PriceRangeFilter, SERVICE_CATEGORIES, getAvailableClinicSlots, formatação BRL e máscaras existentes.
- [x] Compartilhar uma única regra pura de vínculo entre vitrine, rascunho, lista e validação final. Compartilhar seleção de planos entre cadastro e edição. Reutilizar funções existentes antes de extrair outra.
- [x] Manter foco visível, paleta emerald/slate e mensagens em português vinculadas ao campo. Sem novos sistemas de alerta ou sobretítulos.

---

## 4. Máquina de Estados & Regras de Interação

**Estado Inicial**: manter busca, paginação 9/+6 e filtros atuais. Rascunho novo sem data ou hora usa strings vazias desde a primeira renderização. Edição abre uma cópia. O cadastro inicia no passo 1 e a edição de perfil usa os valores salvos.

**Transições Permitidas** e regras por achado:

1. **PAC-01 — Vínculo local.** Localizar o procedimento por examId. No mock, resolver a oferta por igualdade exata de nome e categoria com um único resultado. Zero ou múltiplos resultados bloqueiam a ação. TUSS permanece pesquisável. Antes de incluir, editar, revisar e criar o lote, exigir que examName, categoria convertida, serviceId e clinicId correspondam à mesma associação. Validar também no serviço antes de qualquer gravação. Item antigo incompatível continua visível para remoção e nova escolha, sem remapeamento silencioso.
2. **PAC-02 — Dados exibidos.** Usar privatePrice, durationMinutes, descriptionPrep e planos da mesma oferta no card, busca por preparo, limites e filtro de preço, contagens de planos, rascunho e demais etapas que exibam esses dados. Converter IDs legados para ins-* e descartar desconhecidos. Sem oferta, exibir nome e categoria com ação desabilitada, sem preço, duração ou preparo comercial. Excluir esses itens ao filtrar preço fora da faixa inicial, período ou plano específico. Se nenhuma oferta existir, desabilitar o filtro de preço. Nunca usar um valor sugerido como preço contratado. Se preço, preparo ou planos do snapshot divergirem da oferta após normalização, bloquear o item antigo e exigir nova escolha. Particular soma o preço da oferta. Convênio soma zero no subtotal particular.
3. **PAC-03 — Data e senha.** Validar calendário real, inclusive anos bissextos, e comparar ano, mês e dia civis com hoje em America/Bahia. Subtrair um ano antes do aniversário. Aceitar 18 até 120 anos completos. Para 29/02 em ano comum, a idade muda em 01/03. Preservar a verificação atual de força (mínimo de oito caracteres após trim, letras e números). Comparar os dois valores originais literalmente, inclusive espaços nas pontas. Revalidar confirmação já preenchida ou tocada quando a senha mudar.
4. **PAC-04 — Navegação.** Voltar livremente mantendo valores. Para avançar ao passo N validar em ordem todos os anteriores, inclusive via stepper. No envio validar 1–3. Atualizar os erros dos campos validados substituindo os anteriores. Abrir o primeiro passo inválido, focar o primeiro erro após renderização e preservar os outros dados. Bloquear novo envio desde o primeiro submit válido até a navegação, inclusive durante o atraso de 700 ms. Em falha liberar nova tentativa.
5. **PAC-05 — Região.** Digitar filtra opções sem modificar a região aplicada. Clique ou Enter na opção seleciona e atualiza texto e ordenação. Escape ou saída sem seleção restaura o último label confirmado. Permitir clique na sugestão sem perdê-la no blur. Restaurar filtros sincroniza seleção, texto, resultados e paginação em Centro - Lauro de Freitas mesmo quando só o texto mudou. Lista sem correspondência não altera o filtro.
6. **PAC-06 — Rascunho → lista → revisão.** Permitir tentativa com seleção incompleta para revelar erros. Desabilitar gravação durante processamento ou sucesso transitório. Validar data e hora na grade atual da clínica e período. Trocar data limpa hora incompatível. PARTICULAR exige ins-particular. CONVENIO exige plano aceito diferente de ins-particular. Não restringir pela carteira pessoal. Se o filtro de plano for aceito, pré-selecioná-lo. Sem filtro, preferir Particular se disponível, senão exigir seleção do plano. Na lista validar todos os itens, apresentar todos os erros locais associados e focar o primeiro controle inválido ou a ação Editar/Remover correspondente. Salvar edição pelo mesmo cartItemId sem aumentar a contagem. Cancelar edição descarta só a cópia. Só abrir a revisão com lista válida e não vazia. Falha de salvamento mantém rascunho e lista.
7. **PAC-07 — Perfil.** Selecionar Particular remove todos os planos. Selecionar um plano remove Particular e mantém os demais planos. Desmarcar o último plano restaura Particular. Não desmarcar Particular quando for a única opção. Em registro legado misto, exibir planos válidos sem Particular. Sem plano válido, usar Particular. Persistir somente após confirmação. Essa exclusividade vale para o perfil, nunca para os planos oferecidos pelo serviço.
8. **PAC-08 — Linguagem.** Usar rótulos oficiais de categoria, remover “Catálogo da rede” acima do título e iniciar a frase do passo 04 com maiúscula. Remover “mock” dos textos de indisponibilidade. Explicar a cobertura pela oferta e distinguir inclusão de edição. Preservar a revisão e o envio definidos na SPEC-06 §2.7.

**Decisão de 17/12/2026 — alternativa A (PAC-06).** Na inclusão, edição, remoção e limpeza manual, indisponibilidade ou erro de escrita em sessionStorage deve rejeitar a mutação, preservar a última lista confirmada, contador, cache e eventual rascunho, sem indicar sucesso. Exibir a mensagem de falha local e permitir nova tentativa. Validar o lote inteiro antes de criar qualquer agendamento ou taxa. A recuperação de gravações parciais em localStorage e a reconciliação de uma falha de limpeza após pedido já criado ficam em PAC-17/E5, com a garantia transacional do backend. Não alterar orderFeeService nem simular transações nesta entrega.

**Transições Proibidas**: não gravar rascunho inválido, trocar clínica automaticamente, duplicar item editado, esvaziar lista após falha, alterar pedido existente ou provocar transição de agendamento, taxa ou token nesta entrega. Manter SOLICITADO na criação normal.

**Comportamento em Erro / Exceção** e **Feedback Visual**: validar campos no blur e no envio, limpar erro resolvido, usar aria-invalid e aria-describedby ou FormField. Usar Toast para falha geral. Preservar mensagens atuais de campos não alterados.

| Condição | Texto ou ação |
| --- | --- |
| Sem vínculo no card / item inválido | “Sem clínica disponível” / “Esta oferta não está mais disponível. Remova o item e escolha o exame novamente.” |
| Oferta alterada | “Os dados da oferta mudaram. Remova o item e escolha o exame novamente.” |
| Busca vazia / região desconhecida | “Nenhum exame encontrado.” com Restaurar filtros / “Nenhuma região encontrada. Escolha uma das regiões disponíveis.” |
| Data ou horário ausente / indisponível | “Selecione uma data disponível.” / “Selecione um horário disponível.” |
| Pagamento inválido / sem plano | “Escolha uma forma de pagamento aceita para este exame.” / “Este serviço não aceita convênio.” |
| Data inválida / idade | “Informe uma data de nascimento válida.” / “Você deve ter pelo menos 18 anos para se cadastrar.” / “Confira a data de nascimento. A idade máxima é 120 anos.” |
| Confirmação vazia / divergente | “Confirme sua senha.” / “As senhas não coincidem.” |
| Falha de gravação local | “Não foi possível salvar. Tente novamente.” Manter mensagens específicas existentes quando disponíveis. |
| Lista vazia / inclusão / edição | “Voltar à vitrine” / “Adicionando exame…” e “Exame adicionado” / “Salvando alterações…” e “Alterações salvas” |

---

## 5. Anti-Escopo (O que NÃO fazer nesta tarefa)
*Esta seção é a barreira contra alucinação de escopo.*
- [x] **NÃO** criar backend, API, adaptador HTTP, banco, migrations, dependências, novas chaves de armazenamento ou alterar OpenAPI.
- [x] **NÃO** alterar rotas, autenticação, guard, logout, flags de retorno, envio automático, fluxo de cobrança ou permissões. PAC-09 a PAC-26 seguem no PRD.
- [x] **NÃO** implementar GPS, comparação de clínicas, capacidade real, carteirinha, beneficiários, cancelamento, suporte ou agrupamento de taxas e tokens nesta SPEC.
- [x] **NÃO** alterar fixtures para mascarar falhas, substituir dados legados sem ação, guardar senhas ou modificar os painéis clínico e administrativo.
- [x] **NÃO** usar emojis, sobretítulos ou criar utilitários e componentes duplicados.

---

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)
*O agente só conclui a tarefa se todos os itens abaixo forem verificados:*
- [x] **D01 · PAC-01** — Com a base de 17/12, inspecionar os 25 procedimentos sem filtro. Esperar 9 vinculados e 16 desabilitados, inclusive Cardiologia, Pediatria e Dermatologia. Ginecologia e Ortopedia continuam disponíveis. Simular duplicidade em memória e bloquear vínculo ambíguo. Injetar Pediatria com srv-5 em lista de teste e tentar também a criação direta no serviço. Nenhum pedido ou taxa gravado. Outros itens permanecem.
- [x] **D02 · PAC-02** — Em std-img-1, conferir srv-1, cli-1, R$ 180,00, 30 minutos e preparo da oferta. Conferir as nove correspondências em busca, filtros, card, carrinho, revisão e resumo onde aplicável. Simular preço ou preparo alterado no item salvo e exigir nova escolha. Confirmar subtotal particular sem somar convênio.
- [x] **D03 · PAC-03** — Com relógio de teste em 17/12/2026 na Bahia, aceitar 17/12/2008 e 17/12/1906. Rejeitar 18/12/2008, 17/12/1905 e 29/02/2025. Repetir em navegador com fuso diferente. Senhas válidas idênticas com espaços nas extremidades coincidem. Alterar só uma extremidade mostra erro e corrigir remove o erro.
- [x] **D04 · PAC-04** — Completar apenas etapa 1 e clicar em 3. Exibir a etapa 2 e focar seu primeiro campo inválido. Voltar, corrigir e avançar preservando dados. Simular clique duplo durante espera, uma mutação. Simular falha seguida de nova tentativa.
- [x] **D05 · PAC-05** — Escolher Pituba por clique e outra região pelo teclado. Testar texto inexistente, blur, Escape e restauração com seleção igual ou diferente da inicial. Texto, filtros e ordenação concordam. Restaurar volta aos primeiros nove resultados da base.
- [x] **D06 · PAC-06** — Tentar adicionar sem data/hora. Testar dois itens com horário expirado e plano incompatível em índices diferentes. Todos os erros ficam visíveis com foco no primeiro. Corrigir, editar, cancelar edição, salvar, recarregar, remover um e remover todos. Conferir IDs, contador, indisponibilidade de envio em lista vazia e ausência de duplicação ou perda em falha.
- [x] **D07 · PAC-07** — Em cadastro e perfil testar Particular → Unimed → Unimed + CASSI → Particular e remoção do último plano. Abrir legado misto, cancelar sem gravar, repetir e salvar. Verificar persistência e seleção de plano aceito pela oferta fora do perfil.
- [x] **D08 · PAC-08** — Verificar todos os textos da seção 4 em inclusão, edição, estados vazios e erros. Sem jargão de mock, planos atribuídos ao perfil, rótulo de categoria sem acento, sobretítulos ou emojis.
- [x] **D09 · Regressão transversal** — Verificar em 360 e 1280 px, teclado e ponteiro, sem erros de console ou avisos de campos não controlados. Testar cadastro direto e iniciado pela revisão, preservação da lista na autenticação, pedido válido com perfil sem pendências e bloqueio com pendência sem limpar itens. Registrar defeitos preexistentes nos IDs próprios. Conferir rotas, props e estilos compartilhados. Executar `npm run lint` e `npm run build` com sucesso.

---

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)

**Evidência 1.1 · 18/12/2026.** D01 e D02 aprovados no Chrome 159 em perfil isolado. Nove ofertas válidas, 16 indisponíveis e seis lotes incompatíveis rejeitados sem alteração no armazenamento de pedidos e taxas. Revisão e resumo conferidos com oito itens particulares e um por convênio. Lint e build aprovados. Ver [PRD §5.6](../prd/checklist-home-patiente.md#pac-01-02). Naquele marco, D03 a D09 estavam pendentes.

**Evidência 1.2 · 18/12/2026.** D03, D04 e D07 aprovados. Antes da correção, o Chrome permitiu saltar ao passo 3 e manter Particular e Unimed juntos. Após os ajustes foram validados calendário, senhas, foco, reenvio e convênios no cadastro e perfil. Regra pessoal compartilhada em src/data/insurances.js, separada das ofertas. [PRD §5.7](../prd/checklist-home-patiente.md#pac-03-04-07). Naquele marco, D05, D06, D08 e D09 permaneciam abertos.

**Evidência 1.3 · 18/12/2026.** D05, D06 e D08 aprovados. Chrome 159 em perfil isolado, com testes a 360 px e conferência no preview a 1280 px. Localização restaurada, erros simultâneos por item, foco, edição pelo mesmo ID e repetição das quatro ações após falha de gravação. Mensagens da §4 conferidas. Lint e build aprovados. [PRD §5.8](../prd/checklist-home-patiente.md#pac-05-06-08). Naquele marco, faltava a etapa 1.4.

**Evidência 1.4 · 18/12/2026.** D09 aprovado no Chrome 159 em 360 e 1280 px. Cadastro direto e pela revisão, lista durante a autenticação, pedido válido, bloqueio por pendência, lote inválido, rotas e componentes compartilhados conferidos. Sem erros de console ou avisos de campos não controlados nos cenários executados. Lint e build com saída 0. Aviso de tempo dos plugins registrado no [PRD §5.9](../prd/checklist-home-patiente.md#d09). D01 a D09 concluídos. PAC-09, PAC-10 e PAC-16 mantêm os limites de autenticação, acesso ao portal e retomada do pedido fora da E1.

**Etapa 0.1 concluída em 17/12/2026.** Q1 a Q4 aprovadas após decisão pela alternativa A. D06 inclui simular falha de escrita nas quatro ações manuais e conferir preservação e nova tentativa. D09 verifica que um lote com item inválido não gera pedido nem taxa. A aprovação do escopo não dá baixa nos testes da seção 6.
A IA deve verificar este checklist. Se algum item for **NÃO**, ela deve perguntar antes:
1. *Os campos de entrada e seus tipos estão 100% claros?* Conferir §2 e os tipos da versão local antes da execução.
2. *As mensagens de erro e estados vazios foram especificados?* Conferir §4 e acessibilidade de cada campo.
3. *A fonte do mock e chaves de cache do TanStack Query foram informadas?* Comparar §2 com os hooks ativos.
4. *O escopo está livre de termos vagos como "etc.", "fazer da melhor forma", "e outras opções"?* Conferir limites da §5 e matriz D01–D09. Registrar o resultado das quatro verificações no PRD §5.4 ao iniciar.

---

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)
*Ao passar com sucesso no linter e build, a IA DEVE executar os 3 passos de fechamento:*
- [x] 1. Marcar todos os checkboxes de Critérios de Aceite (Seção 6) como `[x]`.
- [x] 2. Alterar o cabeçalho desta spec para `Status: CONCLUÍDO` com a data atual.
- [x] 3. Abrir o arquivo PRD vinculado (indicado no cabeçalho) e marcar o item correspondente como concluído `[x]`, atualizando também as tabelas de status do PRD.
- [x] Vincular D01–D08 a PAC-01–PAC-08 e registrar D09 no [histórico do PRD](../prd/checklist-home-patiente.md#auditoria-paciente) com data, versão e resultados. Deixar os demais IDs no estado comprovado, sem encerrar a jornada integrada.
