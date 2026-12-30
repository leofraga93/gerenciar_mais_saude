# SPEC-17: Confirmação do pedido do paciente

- **Status**: CONCLUÍDO
- **Data de Início**: 2026-12-21
- **Data de Conclusão**: 2026-12-21
- **Documento PRD de Referência**: [Paciente §2.3 e PAC-16](../prd/checklist-home-patiente.md)

## 1. Contexto, Rota e Localização
Teste 03. Distinguir revisão, envio, bloqueio e sucesso na vitrine /?nicho=paciente e / com nicho restaurado. ROLE_USUARIO com sessão prévia. Preservar entrada pública. LandingPage, ExamCartDrawer, ExamRequestReviewModal e OrderSummaryModal.

## 2. Contrato de Dados & Persistência (Mock First)
Manter o contrato da SPEC-15 §2. useExamCart (['patient','exam-cart'], gms_exam_cart) e useCreateAppointmentOrder recebem a lista e o perfil existentes. Enviar { items: CartItem[], patient: { id: string, fullName: string, phone?: string } }. Retorno { orderId: string, appointments: Appointment[], createdAt: string }. Manter invalidações de agendamentos e taxas. Revisão recebe isAuthenticated e isSubmitting booleanos. Erros com message string e code opcional string. Sem nova persistência.

## 3. Reuso Mandatório de Componentes (DRY)
Reusar lista, revisão, resumo e alerta do carrinho, componentes e estilos existentes. Sem novos campos.

## 4. Máquina de Estados & Regras de Interação
Lista válida → revisão → Enviar solicitação para sessão prévia ou Continuar para acesso público. Manter revisão visível, sem fechar nem reenviar durante processamento. Sucesso autenticado → resumo com número do pedido → Voltar ao catálogo sem limpar sessão ou filtros. Falha de envio → lista com mensagem do serviço e itens preservados. FEE_PAYMENT_PENDING e ATTENDANCE_PENDING impedem repetir a conclusão e indicam Ir para meu portal. Demais falhas permitem correção e nova tentativa. Lista vazia sem envio.

## 5. Anti-Escopo (O que NÃO fazer nesta tarefa)
Sem nova rota, extração do catálogo interno, backend, mudanças em cobrança, autenticação, recuperação de gravação parcial ou destino após novo cadastro. Sem emojis ou novos utilitários.

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)
- [x] Confirmar dois exames uma vez, manter revisão em espera, exibir resumo e retornar ao catálogo com lista vazia e sessão ativa.
- [x] Bloqueio com acesso ao portal, sem repetir envio ou perder seleção. Preservar acesso público.
- [x] Testar telas sem erros de console, lint e build.

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)
1. Campos e tipos definidos na §2. Sim.
2. Mensagens e estados definidos na §4. Sim.
3. Fontes e cache existentes na §2 e na SPEC-15. Sim.
4. Escopo limitado à confirmação conforme §§4–5. Sim.

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)
- [x] Verificar critérios da seção 6.
- [x] Registrar status e data de conclusão.
- [x] Sincronizar PRD §2.3, mapa e PAC-16.

Resultados registrados em [PRD §5.10](../prd/checklist-home-patiente.md).
