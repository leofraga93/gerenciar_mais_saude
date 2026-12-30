# SPEC-22: Token no perfil em telas estreitas

- **Status**: CONCLUÍDO
- **Data de Início**: 2026-12-21
- **Data de Conclusão**: 2026-12-21
- **Documento PRD de Referência**: [Paciente §5.14](../prd/checklist-home-patiente.md) e [REG-002](../prd/mapa-regressoes.md)

## 1. Contexto, Rota e Localização

ROLE_USUARIO em /paciente/inicio. Corrigir o cartão em src/components/patient/PatientTopPriorityBar.jsx e testar em tests/token.spec.js.

---

## 2. Contrato de Dados & Persistência (Mock First)

Manter usePatientAppointments, chave patient/appointments/patientId e dados de src/data/appointments.js. orderId string, checkInToken string de 6 caracteres em CONFIRMADO_CLINICA. Sem nova gravação.

---

## 3. Reuso Mandatório de Componentes (DRY)

Manter cartão, botão, função de cópia, ClipboardCopy e Check atuais.

---

## 4. Máquina de Estados & Regras de Interação

Em telas estreitas, mostrar o pedido primeiro e o botão com token abaixo. Em telas largas, manter lado a lado. Copiar o código integral com um clique. Sem token ativo, manter ausência do cartão.

---

## 5. Anti-Escopo (O que NÃO fazer nesta tarefa)

Não mudar autenticação, textos de negócio, geração, agrupamento, cobrança ou dados mock.

---

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)

- [x] Reproduzir excesso de largura em 360 px antes da alteração.
- [x] Testar posição, ausência de rolagem horizontal e cópia em 360 e 1280 px.
- [x] Executar npm run verify.

---

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)

Q1–Q4 afirmativas. Decisão do usuário em 21/12/2026 registrada em REG-002. Sem nova mensagem ou contrato.

---

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)

- [x] Confirmar critérios.
- [x] Registrar conclusão.
- [x] Atualizar mapa e PRD.

Evidências no PRD do paciente §5.14 e no mapa de regressões. npm run verify concluído com saída 0. REG-001 permanece como falha esperada até a integração com PostgreSQL.
