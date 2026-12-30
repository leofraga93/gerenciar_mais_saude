# SPEC-25: Ações de edição e revisão da lista do paciente

- **Status**: CONCLUÍDO
- **Data de Início**: 2026-12-22
- **Data de Conclusão**: 2026-12-22
- **Documento PRD de Referência**: [Paciente §5.18](../prd/checklist-home-patiente.md)

## 1. Contexto, Rota e Localização
ROLE_USUARIO em /paciente/inicio e /paciente/catalogo. Unificar ações em PatientWelcomePage, PatientDraftCard e ExamCartDrawer, também reutilizado no catálogo público.

## 2. Contrato de Dados & Persistência (Mock First)
Preservar useExamCart, ['patient','exam-cart'] e gms_exam_cart. Edição recebe onClick (função) e children (texto). Revisão recebe onClick (função), compact, disabled e isSubmitting (booleanos opcionais, padrão false). Nenhuma escrita nova.

## 3. Reuso Mandatório de Componentes (DRY)
Extrair o botão de Alterar cadastro com PencilLine e o botão de Revisar solicitação do painel. Reutilizar no perfil com textos Editar e Revisar.

## 4. Máquina de Estados & Regras de Interação
Sem lista, ocultar o card. Editar abre a lista no catálogo. Revisar abre o modal. Preservar foco, ações lado a lado, validações, mensagens e bloqueios do fluxo da SPEC-23.

## 5. Anti-Escopo (O que NÃO fazer nesta tarefa)
Não alterar dados, rotas, regras de negócio, API, revisão ou edição individual de exames. Sem emojis.

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)
- [x] Conferir edição com o mesmo ícone, borda e tipografia do cadastro e revisão primária compartilhada.
- [x] Verificar ações e alinhamento em 360 e 1280 px sem perda de funcionalidade.
- [x] Executar npm run verify com testes, lint e build.

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)
1. Tipos claros? Sim.
2. Vazio e erros definidos? Sim, seção 4.
3. Fonte e cache descritos? Sim, seção 2.
4. Escopo fechado? Sim, padronização visual e reuso.

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)
- [x] Validar DoD.
- [x] Fechar status e data.
- [x] Sincronizar PRD.

Chrome em 360 e 1280 px. Conferência visual e comparação automatizada do ícone, tipografia, borda e preenchimento. npm run verify terminou com código 0, incluindo 11 sucessos funcionais e REG-001 como falha esperada. Lint limpo e build aprovado com aviso PLUGIN_TIMINGS.
