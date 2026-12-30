# SPEC-27: Etapa 1.5.5 — Perfil e histórico de pedidos do paciente

- **Status**: PENDENTE
- **Data de Início**: 2026-12-29 (planejamento)
- **Data de Conclusão**: Em aberto
- **Documento PRD de Referência**: [Paciente §§5.3, 5.20 e 5.21](../prd/checklist-home-patiente.md) · PAC-23 · E7
- **Gatekeeper**: APROVADO para o escopo documental em 29/12/2026 após D09–D16. D01–D08 preservadas. Implementação pendente de autorização.
- **Referências**: [SPEC-26](SPEC-26-integridade-pedidos-tokens-taxas-clinica.md), [SPEC-09](SPEC-09_Modelo_de_Cobranca_e_Maquinas_de_Estado.md), [OpenAPI](../api/openapi.yaml), [mapa de regressões](../prd/mapa-regressoes.md).

---

## 1. Contexto, Rota e Localização

- **Objetivo da Tarefa**: Separar a lista ainda não enviada dos pedidos e permitir localizar rapidamente o atendimento e o token da clínica certa. Reduzir repetições e apresentar detalhes sob demanda.
- **Rota(s) da Aplicação**: /paciente/inicio. Preservar a navegação existente para /paciente/catalogo e o retorno da solicitação com location.state.orderId.
- **Perfil de Acesso (Role)**: ROLE_USUARIO autenticado. Preservar guard, titularidade e saída.
- **Arquivo(s) Alvo**: src/pages/PatientWelcomePage.jsx, src/components/patient/{PatientHeader,PatientTopPriorityBar,PatientDraftCard,PatientRecentOrdersCard,PatientTokenButton}.jsx e src/utils/patientOrders.js. Testes em tests/{portal,token,rascunho,pedidos}.spec.js. Auditar dependências antes de editar.
- **Diagnóstico**: o topo e os grupos repetem o código e ações. Mesmo recolhidos, os grupos apresentam caixas por procedimento. A ordenação atual usa criação do pedido. O cadastro e a divulgação ocupam espaço permanente. A revisão é de apresentação, sem criar nova consulta de pedidos.

### Decisões visuais de 29/12/2026

| ID | Decisão aprovada | Aplicação proposta para homologar |
|---|---|---|
| D01 | Pilha de cartões e duas colunas se a leitura em telas grandes for boa | Uma coluna por padrão. Em largura a partir de 1280 px testar grade 2:1, intervalo de 24 px e lateral de no mínimo 320 px. Ver regra de retorno abaixo. |
| D02 | Rascunho primeiro após as prioridades | “Minha lista de exames”, “Não enviada”, quantidades, resumo atual, Editar, Revisar e detalhes. Ocultar quando vazia. |
| D03 | Uma caixa por pedido | “Meus agendamentos” como título fora dos cartões. Separar clínicas por linhas leves. Não aninhar cartões por exame. |
| D04 | Histórico separado e recolhido | Mesma apresentação do pedido, expansão independente por clínica e contador conforme D11. |
| D05 | Atalho “Ver meus tokens” no topo | Manter o cabeçalho fixo, Buscar exames antes de Sair e acesso rápido sem repetir códigos. Ver §4. |
| D06 | Alertas somente quando houver pendência | Taxas e comparecimento acionáveis. Retirar o banner permanente “Você está em dia”. Preservar erros e confirmação transitória de envio. |
| D07 | Cadastro recolhível ao final | “Meus dados e convênios” com edição existente e CPF fixo. |
| D08 | Divulgação compacta | Faixa final discreta, preservar destino e indicação de disponibilidade futura. |

**Composição proposta.** Cabeçalho e prioridades ocupam toda a largura. No celular, lista → agendamentos → histórico → cadastro → divulgação. Na grade, agendamentos e histórico à esquerda, rascunho no topo à direita. Cadastro e divulgação abaixo da grade. Sem rascunho, remover a coluna vazia. Sem agendamentos ou histórico, priorizar a pilha. Manter a ordem lógica do teclado sem tabindex positivo. Usar fundo slate-50, cartões brancos, bordas slate-200, títulos slate-900, ações emerald, espaçamento entre cartões de 16 px no celular e 24 px no desktop, espaço interno de 16/24 px e 12–16 px entre linhas.

**Condição para duas colunas.** Comparar capturas da pilha e da grade com os mesmos dados em 1280 e 1440 px. Exigir coluna principal ≥ 640 px, lateral ≥ 320 px, ações e estados legíveis, nenhuma sobreposição, corte ou rolagem horizontal com nomes extensos e três clínicas. Repetir com zoom de 200% aceitando retorno à pilha. Se a grade falhar, manter a pilha na largura afetada, documentar a evidência e apresentar a comparação ao usuário. Não diminuir fonte ou esconder ações para encaixar.

---

## 2. Contrato de Dados & Persistência (Mock First)

- **Fonte de Dados Inicial**: serviços existentes, sessão do titular e carrinho em sessionStorage (gms_patient_session, gms_patient_authenticated e gms_exam_cart), snapshot local gerenciar_saude_orders_v2 via serviços. Sem leitura direta adicional nos componentes, sem migração ou cópia persistente do histórico.
- **Query / Mutation Hook e Query Key**: usePatientProfile e useUpdatePatientProfile → ['patient','profile']. useExamCheckout reutiliza useExamCart → ['patient','exam-cart']. usePatientAppointments e useSubmitPatientAttendance → ['patient','appointments',patientId]. usePatientOrderFees e usePayOrderFee → ['patient','order-fees',patientId]. Preservar invalidações, logout e controle de envio em curso. Nenhum token em chaves, URL, logs ou estado de navegação.
- **Estrutura do Objeto**: projeção local de groupPatientOrders, não é payload HTTP. Exemplo parcial fictício com dois procedimentos da mesma clínica.

```json
{
  "orderId": "ORD-2026-000150",
  "createdAt": "2026-12-29T12:00:00Z",
  "clinics": [{
    "key": "ORD-2026-000150:cli-3",
    "orderId": "ORD-2026-000150",
    "clinicId": "cli-3",
    "clinicName": "Instituto Cardiológico Litoral Norte",
    "fee": { "orderId": "ORD-2026-000150", "clinicId": "cli-3", "feeAmount": 5, "status": "PENDENTE_PAGAMENTO" },
    "token": "K7M4P9",
    "items": [
      { "appointmentId": "a1", "status": "CONFIRMADO_CLINICA", "selectedDate": "2027-01-12", "selectedTimeSlot": "08:30", "paymentType": "PARTICULAR", "price": 90 },
      { "appointmentId": "a2", "status": "SOLICITADO", "selectedDate": "2027-01-14", "selectedTimeSlot": "09:00", "paymentType": "CONVENIO", "price": 0 }
    ]
  }]
}
```

| Campo | Tipo e fonte |
|---|---|
| Pedido e grupo | orderId, clinicId, clinicName e key são strings. createdAt é texto ISO. clinics, items e candidates são listas. candidates contém somente itens elegíveis pela função receptionAction. |
| Procedimento | appointmentId ou id string, examName ou serviceName string, selectedDate ou date AAAA-MM-DD, selectedTimeSlot ou time HH:mm, status conforme §4. Não interpretar a data local como meia-noite UTC. |
| Pessoa e detalhes | patientName string, beneficiaryType SELF ou THIRD_PARTY, beneficiaryName, descriptionPrep, cancelReason, insurance e insuranceId opcionais ou nulos, textos. Usar attendedPerson. |
| Atendimento | checkedInAt ISO ou null, patientAttendance ATTENDED, NOT_ATTENDED ou null. Distinguir chegada, declaração e realização. |
| Valores | paymentType PARTICULAR ou CONVENIO, price numérico em BRL. Preservar soma dos particulares registrados por clínica, distinguindo-a do saldo devido. Convênio identificado à parte. Não inferir reembolso. |
| Taxa e código | fee opcional com feeAmount numérico em BRL e status conforme §4. token opcional de seis caracteres, somente na projeção do titular. Nenhuma inferência de quitação quando faltar taxa. |
| Endereço | D10-A. Em src/utils/patientOrders.js, consultar a fonte local MOCK_SERVICES_CATALOG de src/data/catalogData.js por clinic.id === clinicId. Usar clinic.address (string) se houver um único endereço distinto não vazio após retirar espaços externos. Sem correspondência ou com conflito, “Endereço não informado”. Nunca associar por nome. |
| Ocorrências | fee.waivedReason (texto opcional), fee.paidAt e item.patientAttendanceAt (ISO opcionais ou nulos). patientAttendanceAt é exclusivo do mock nesta revisão. Não exigir esse campo do OpenAPI. |
| Chegada registrada | Para a projeção local do titular, preservar em getAppointmentsForPatient (src/services/appointmentService.js) o checkedInAt original do item, ISO ou null, antes de qualquer preenchimento legado. Não mudar persistência, normalização da clínica ou elegibilidade. |

Derivar agrupamentos e quantidades sem gravar novos estados. Expansões locais por seção e chave do grupo, reiniciadas na troca de titular. Se houver mudança de contrato, atualizar primeiro o OpenAPI e repetir a auditoria.

---

## 3. Reuso Mandatório de Componentes (DRY)

- [ ] Reutilizar PatientHeader, PatientTopPriorityBar, PatientDraftCard, PatientRecentOrdersCard, PatientTokenButton e DetailsToggle. Uma única renderização de grupo para ativos e histórico.
- [ ] Preservar PatientEditButton, ExamReviewButton, diálogos de revisão e cadastro e fluxo de declaração. Reutilizar FormField e inputClassName nos formulários existentes.
- [ ] Usar Toast para feedback transitório, StatusBadge para situações e formatCurrencyBRL para reais. Manter cores oficiais, ícones Lucide ou Font Awesome, sem emojis ou sobretítulos.
- [ ] Reutilizar groupPatientOrders, attendedPerson, receptionAction e shouldPromptPatientAttendance. Não duplicar regra financeira ou elegibilidade de token.

---

## 4. Máquina de Estados & Regras de Interação

**Estado inicial.** Após autenticação, preservar a identidade no cabeçalho. Enquanto aguarda os dados, indicar “Carregando seus agendamentos…” sem simular lista vazia ou situação regular. Mostrar rascunho disponível independentemente do histórico. Com dados válidos e nenhum pedido, “Suas solicitações de agendamento aparecerão aqui.” Se houver apenas histórico, “Você não tem agendamentos em andamento.” Ocultar histórico vazio. Detalhes de clínica, histórico e cadastro começam recolhidos, salvo navegação explícita. Manter destaque do pedido recém-enviado e feedback de sucesso uma só vez por envio.

**Separação e leitura.** SOLICITADO e CONFIRMADO_CLINICA mantêm o pedido ativo. D09-B. Se todos os itens estiverem em REALIZADO, CANCELADO ou NAO_COMPARECEU, o pedido vai ao histórico mesmo com token elegível para reversão. Manter o acesso pelo atalho e a cópia no grupo. Em pedidos mistos, manter o pedido inteiro uma vez na seção ativa. Pendências financeiras continuam acessíveis independentemente da seção. Não expirar token ou mudar estado pela data. Ordenação dos ativos pela próxima data e hora elegível, depois grupos sem horário futuro pela criação mais recente. Histórico por createdAt decrescente. Desempatar por orderId. Preservar o destaque do envio sem reordenar os demais.

**D10-A e D11-A.** Identificar o endereço como “Endereço atual da clínica”, inclusive no histórico. Contar pedidos únicos por seção sobre o conjunto completo. No cartão, contar clínicas distintas e procedimentos do pedido, inclusive cancelados. No rascunho, contar procedimentos.

**D12.** Ao abrir o histórico, mostrar os cinco primeiros pedidos. “Carregar mais” revela até cinco adicionais, sem nova consulta, até esgotar os registros. Ocultar o botão ao final. Não limitar ativos. A navegação direta por token ou pendência abre a seção e revela todos os lotes até o destino, sem duplicar cartões. Reiniciar o limite na troca de titular.

**D13.** No cabeçalho de cada pedido, mostrar identificador, “Solicitado em” com createdAt (DD/MM/AAAA às HH:mm, America/Bahia) e contagens D11. Se a data faltar ou for inválida, usar “Data não informada”.

**D14.** Nos detalhes do pedido, somar em centavos os particulares registrados de todas as clínicas, inclusive cancelados, discriminando “dos quais cancelados” sem somar duas vezes. Não chamar esse valor de saldo devido. Contar procedimentos por convênio separadamente. Apresentar taxas em bloco próprio, uma por par (orderId, clinicId), com soma de PAGA e PENDENTE_PAGAMENTO discriminada entre pagas e pendentes por feeAmount. Informar à parte quantidades ISENTA e AGUARDANDO_CONFIRMACAO, sem cobrança. Se faltar taxa ou valor necessário, sinalizar resumo incompleto e identificar valores conhecidos como parciais. Nunca somar taxas aos procedimentos.

**D15 e D16.** Mostrar situação atual, chegada comprovada, declaração já enviada (ATTENDED ou NOT_ATTENDED em português, somente leitura), cancelamento e isenção nos respectivos itens ou grupos. Exibir datas válidas disponíveis de chegada, declaração e pagamento no formato D13. Não substituir datas por updatedAt, criação ou relógio atual. Não montar cronologia de transições ausentes. Exibir cancelReason e waivedReason somente quando forem motivos públicos destinados ao paciente, como “Cancelado antes da confirmação”. Para texto interno ou de origem incerta, usar “Motivo não informado”. Nunca expor notas administrativas.

**Resumo por clínica.** Exibir clínica, data e hora do próximo item, pessoa atendida, procedimento e quantidade restante. Se houver várias datas ou pessoas, sinalizar a existência de outras. Mostrar contagem por situação em grupos mistos, sem atribuir confirmação a todos. Não apresentar item passado como próximo. Exibir situação da taxa e token elegível. “Ver detalhes” abre somente o grupo escolhido, com todos os itens, pessoas, datas, horários, estados, preparo, endereço conforme D10, modalidade, valor, subtotal particular, motivo de cancelamento, chegada e declaração quando aplicáveis. Para falta de informação, “Preparo não informado”, “Endereço não informado” ou “Motivo não informado” no contexto correspondente. Não ocultar uma ação obrigatória em detalhes fechados.

**D05.** Mostrar “Ver meus tokens” no topo do conteúdo, após o cabeçalho, apenas se houver grupo elegível. Um grupo leva diretamente ao cartão. Vários grupos abrem um índice compacto de clínica, pedido e data com links internos, sem repetir os códigos. Ao escolher, expandir o histórico se necessário, posicionar o grupo abaixo da barra fixa e levar o foco ao controle de cópia. Permitir fechar o índice com Escape e devolver foco ao atalho. Usar refs locais, respeitar movimento reduzido, manter foco visível. O código aparece uma vez por grupo e a cópia usa PatientTokenButton. Se a cópia falhar, manter seleção manual e as demais ações. Se o grupo perder elegibilidade, atualizar o índice e avisar “Este token não está mais disponível.” Nunca mostrar um código prévio ao trocar de usuário.

**D06.** Preservar no topo as ações de pagamento por pedido e clínica e de comparecimento por item sem repetir botões de pagamento no cartão. No cartão, indicar a situação e oferecer navegação para a pendência correspondente. Manter AGUARDANDO_CONFIRMACAO, PENDENTE_PAGAMENTO, PAGA e ISENTA separados do agendamento. O PIX de uma clínica não altera a outra. Não ocultar token por taxa pendente. Falha de pagamento mantém estado e oferece nova tentativa. Preservar o bloqueio residual de envio, o rascunho e o acesso à declaração. Reutilizar mensagens de domínio. Em falha de leitura, “Não foi possível consultar suas pendências” e ação “Tentar novamente” pelas consultas existentes. Nunca afirmar ausência de taxas em erro. Manter a edição cadastral com validação e retorno de foco.

**Transições permitidas e proibidas.** Expandir, recolher, navegar e copiar não alteram dados. Preservar apenas mutações existentes de cadastro, checkout, pagamento e declaração. Nenhuma transição clínica no portal. Não mover ou duplicar um pedido após pagar apenas por mudança de status financeiro.

---

## 5. Anti-Escopo (O que NÃO fazer nesta tarefa)

- [ ] Não implementar backend, autenticação real, cobrança real, nova rota, novo contrato HTTP ou migração de pedidos.
- [ ] Não implementar complemento após envio (PAC-27), remarcação (PAC-28), cancelamento pelo paciente (PAC-22), exclusão ou detalhamento prévio de taxas (1.5.6).
- [ ] Não alterar catálogo, agenda, financeiro, cálculo das taxas, check-in, geração de token, política de bloqueio, REG-001 ou disponibilidade de aplicativo.
- [ ] Não duplicar fonte de dados, formulários ou utilitários. Não criar filtros adicionais, mapas ou trilha de eventos. Não criar abas, carrossel ou um cartão por procedimento. Não exibir dados de outra sessão.

---

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)

- [ ] Registrar antes e depois em 360, 768, 1024, 1280 e 1440 px. Comparar as duas variantes grandes conforme D01. Sem cortes, sobreposição ou rolagem lateral, inclusive com nomes longos, teclado e zoom de 200%.
- [ ] Validar titular sem pedidos, só rascunho, só histórico, sem rascunho, 15 pedidos e três clínicas. Garantir ordem de leitura, seções recolhíveis, contagem D11 e ausência de banner permanente de sucesso.
- [ ] REG-005 e SPEC-24/25: Editar e Revisar compartilham a lista, preservam ações e alinhamento nas duas larguras, bloqueio e falha não limpam a lista. Sucesso destaca o pedido correto.
- [ ] REG-004: A1+A2+B1, titular e terceiro, duas datas, situações mistas e duas ordens de confirmação. Um cartão por pedido, detalhes independentes e nenhum total com taxa somada aos exames. Validar D09 e D10 com dados disponíveis e ausentes.
- [ ] REG-002: zero, um e vários tokens, duas solicitações da mesma clínica, cópia correta em 360 e 1280 px, erro de cópia, seleção manual, foco e índice sem códigos. Testar pré e pós-chegada, data passada, ausência e reversão.
- [ ] REG-006: duas, três e cinco taxas. Confirmar quitação parcial, bloqueio residual, declaração pendente, retorno ao grupo e pagamento de pedido no histórico. Sem cobrança duplicada.
- [ ] Cadastro editável, CPF preservado, saída limpa dados e índice, busca acessível, faixa de aplicativo discreta, carregamento e recuperação de erros sem falso sucesso. Sem erros no console.
- [ ] Atualizar os testes que hoje exigem códigos duplicados no topo ou “Você está em dia”. Substituir a espera pelo término real da consulta, mantendo as verificações de geometria, acessibilidade e cópia. Não remover cobertura.
- [ ] Executar testes focados e npm run verify na raiz. Playwright sem falhas novas, REG-001 esperada discriminada, ESLint limpo e build aprovado. Registrar evidências no PRD e falhas no mapa conforme AGENTS.md §8.1.

- [ ] D09–D13. Com 15 pedidos no histórico, verificar 5 → 10 → 15, contador total estável, último lote incompleto em outra amostra e atalho direto ao 12º pedido com ausência reversível. Conferir pedido misto, cabeçalho, endereço repetido, ausente e conflitante e troca de titular.
- [ ] D14. Com particulares de R$ 90 e R$ 40 cancelado, um convênio e duas taxas de R$ 5 (uma paga e outra pendente), esperar R$ 130 registrados, dos quais R$ 40 cancelados, um convênio e R$ 10 em taxas, discriminadas. Repetir com isenção, espera e dados incompletos.
- [ ] D15–D16. Testar REALIZADO sem chegada original, chegada sem conclusão, declaração com e sem data, motivo público, ausente e interno. Não exibir datas presumidas nem informação administrativa.

---

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)

**Resultado da reauditoria em 29/12/2026 — APROVADO para planejamento.** A auditoria inicial bloqueou D09–D11. O usuário aprovou D09-B, D10-A, D11-A e D12–D16, mantendo D01–D08. Não houve implementação.

1. **Entradas e tipos claros? Sim.** §§1–2 delimitam rota, titular, projeção, fonte do endereço e campos opcionais. Conferidos catalogData, appointmentService, patientOrders e schemas Appointment e OrderFee. Sem novo contrato HTTP.
2. **Erros e estados vazios especificados? Sim.** §§2 e 4 cobrem ausência de dados, falhas, acesso direto, recuperação e troca de titular.
3. **Mock e chaves informados? Sim.** §2 mantém os hooks e a persistência v2. D10 e D12 são locais.
4. **Livre de ambiguidades críticas? Sim.** §§3–6 definem reuso, classificação, totais, ocorrências, anti-escopo e testes. A comparação visual D01 continua obrigatória. O aceite funcional depende da execução da §6.

### Plano de execução condicionado à aprovação

| Etapa | Trabalho e evidência |
|---|---|
| 1.5.5.1 | Diagnóstico estático, decisões D01–D08, SPEC e auditoria inicial. Concluído documentalmente. |
| 1.5.5.2 | D09–D16 aprovadas, fontes verificadas e Gatekeeper reauditado. Concluído documentalmente. |
| 1.5.5.3 | Reproduzir perfil atual com dados fictícios. Capturar larguras, rodar suíte de referência, registrar defeitos reais no mapa. Preparar testes de aceitação antes de mudar a interface, separando mudança aprovada de regressão. |
| 1.5.5.4 | Organizar pilha, rascunho, cabeçalho, cadastro e divulgação. Comparar grade e pilha em telas grandes. |
| 1.5.5.5 | Separar ativos e histórico, implementar D09–D16, incluindo lotes, endereço, cabeçalho, resumo financeiro e ocorrências comprovadas. |
| 1.5.5.6 | Integrar atalho, foco, cópia, alertas, pagamento e declaração. Atualizar testes dependentes da apresentação anterior. |
| 1.5.5.7 | Repetir matriz, testar teclado e zoom, executar npm run verify, documentar evidências, pendências e roteiro de homologação. |

---

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)

- [ ] 1. Marcar critérios da seção 6 apenas após verificação, com resultados e comparações de tela.
- [ ] 2. Alterar o status para CONCLUÍDO e preencher data de conclusão somente após testes, lint e build.
- [ ] 3. Sincronizar PRD do paciente, mapa de regressões e roteiro. Distinguir evolução visual de falhas da SPEC-26. Preservar pendências independentes.
