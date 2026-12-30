# SPEC-24: Entrega 1.5 — Minha lista de exames compacta (PAC-27)

- **Status**: CONCLUÍDO
- **Data de Início**: 2026-12-22
- **Data de Conclusão**: 2026-12-22
- **Documento PRD de Referência**: [Paciente §5.17 e §5.18](../prd/checklist-home-patiente.md)

## 1. Contexto, Rota e Localização
- ROLE_USUARIO em /paciente/inicio. Aplicar alternativa B adaptada ao rascunho antes de Meus agendamentos. Manter /paciente/catalogo para edição.
- PatientWelcomePage, card de rascunho, controle de detalhes do histórico, resumo da revisão e tests/rascunho.spec.js.

## 2. Contrato de Dados & Persistência (Mock First)
- SPEC-23. useExamCheckout e useExamCart leem sessionStorage.gms_exam_cart via ['patient','exam-cart']. Manter mutações. Apenas expansão local booleana, inicial false.
- CartItem[] com cartItemId, clinicId, clinicName, examName, selectedDate (AAAA-MM-DD), selectedTimeSlot (HH:mm), selectedInsuranceId em texto, paymentType PARTICULAR ou CONVENIO, privatePrice numérico em reais.
- Contar itens e clínicas distintas por clinicId. Soma particular somente de PARTICULAR. Em lista mista indicar também quantidade via convênio. Só convênio exibe cobertura sem R$ 0,00.

## 3. Reuso Mandatório de Componentes (DRY)
- Compartilhar controle Ver detalhes com PatientRecentOrdersCard e cálculo particular com ExamRequestSummary. Usar formatCurrencyBRL, getInsuranceNames, Lucide e fluxo atual de revisão. Sem novos formulários ou alertas.

## 4. Máquina de Estados & Regras de Interação
- Ocultar sem rascunho ou sem sessão. Card branco, borda slate, título Minha lista de exames e indicador neutro Não enviada. Editar e Revisar visíveis à direita no desktop e lado a lado no celular.
- Ver detalhes e Ocultar detalhes alternam por clique, Enter e Espaço, com aria-expanded e aria-controls. Mostrar linhas separadas por divisores, nome e valor ou plano, data, horário e clínica. Permitir quebra de texto no celular.
- Editar abre painel no catálogo. Revisar abre modal completo. Preservar mensagens de bloqueio da SPEC-23 e itens em erro. Após envio, ocultar rascunho e abrir pedido.

## 5. Anti-Escopo (O que NÃO fazer nesta tarefa)
- Não alterar API, persistência, autenticação, taxas, tokens, envio, remarcação nem edição de pedidos enviados. Sem emojis ou cópia de carrinho.

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)
- [x] Medir antes e depois com 1, 3 e 6 itens a 1280 e 360 px. Recolhido, sem crescimento por linha de procedimento e sem rolagem horizontal.
- [x] Validar ações visíveis, teclado, expansão, linhas compactas, clínicas distintas, particular, misto e convênio.
- [x] Preservar testes REG-005 com revisão, edição, bloqueio, saída e envio.
- [x] npm run verify com suíte, lint e build aprovados.

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)
1. Campos e tipos claros? Sim, seção 2.
2. Erro e vazio definidos? Sim, seção 4.
3. Fonte e chave informadas? Sim, seção 2.
4. Escopo delimitado? Sim, alternativa B apenas para o rascunho.

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)
- [x] Conferir DoD e registrar evidências.
- [x] Fechar status e data.
- [x] Sincronizar PRD e mapa de regressões.

### Evidências
Chrome, lista particular de 1, 3 e 6 itens. Em 1280 px, as alturas de 362, 662 e 1112 px passaram a 136 px recolhido. Em 360 px, de 346, 646 e 1096 px para 216 px. Medidas com dados simulados, sujeitas a quebra de texto. Inspeção visual do resumo no computador e linhas expandidas no celular.

npm run verify retornou 0. Playwright contabilizou 12 cenários, sendo 11 sucessos funcionais e a falha esperada REG-001. Lint limpo. Build aprovado com aviso PLUGIN_TIMINGS. Testes de teclado, envio, edição, bloqueio, logout e cobertura mista ou só por convênio em tests/rascunho.spec.js.
