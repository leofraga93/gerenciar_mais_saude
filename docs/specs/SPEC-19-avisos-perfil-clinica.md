# SPEC-19: Avisos e sucesso no perfil da clínica

- **Status**: PENDENTE
- **Data de Início**: 2026-12-21
- **Data de Conclusão**: Em aberto
- **Documento PRD de Referência**: [Clínica, perfil](../prd/checklist-home-clinicle.md)

## 1. Contexto, Rota e Localização

ROLE_CLINICA em /dashboard/perfil. ClinicProfilePage hoje alterna alertas e retorna null sem pendências. ClinicDashboardPage já diferencia moderação e perfil incompleto. Mapear apenas o perfil nesta entrega futura.

## 2. Contrato de Dados & Persistência (Mock First)

Mesma leitura local do perfil da clínica. photos: Array<{ isCover: boolean }>, profile.addressStreet: string, isEditingInfo: boolean. Sem nova query ou mutação. Usar dados persistidos para indicar sucesso.

## 3. Reuso Mandatório de Componentes (DRY)

Reusar ClinicActionBanner, ações de edição e upload, ícones Lucide e estilos do painel.

## 4. Máquina de Estados & Regras de Interação

Após carregar, avisar na ordem atual sobre falta de fotos, capa e endereço. Durante edição de endereço suprimir a chamada redundante sem declarar sucesso. Quando houver foto de capa e endereço preenchido, mostrar sucesso “Fotos e endereço atualizados”. Reavaliar após salvar, excluir e cancelar. Falha de leitura não deve indicar sucesso.

## 5. Anti-Escopo (O que NÃO fazer nesta tarefa)

Sem alterar moderação, trial, aprovação, faturamento, serviços, dashboard ou contrato de API. Sem emojis ou sobretítulos decorativos.

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)

- [ ] Validar prioridades, lista vazia, capa removida, endereço vazio, edição e sucesso após salvar e recarregar.
- [ ] Testar 360 e 1280 px, console, lint e build.

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)

Antes da implementação, conferir tipos e persistência, textos e estados, origem dos dados e limites do escopo. Aplicar Gatekeeper.

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)

- [ ] Confirmar seção 6.
- [ ] Registrar conclusão e data.
- [ ] Sincronizar PRD da clínica.
