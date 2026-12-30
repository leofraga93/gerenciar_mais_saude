# SPEC-20: Ações do paciente e saída compartilhada com a clínica

- **Status**: CONCLUÍDO
- **Data de Início**: 2026-12-21
- **Data de Conclusão**: 2026-12-21
- **Documento PRD de Referência**: [Paciente §5.12](../prd/checklist-home-patiente.md)

## 1. Contexto, Rota e Localização

Em /paciente/inicio (ROLE_USUARIO), ordenar as ações de src/components/patient/PatientHeader.jsx e destacar a saída. Compartilhar LogoutButton com ClinicTopBar em /dashboard/* (ROLE_CLINICA). Verificar o bloqueio do envio em /paciente/catalogo sem mudar a regra.

---

## 2. Contrato de Dados & Persistência (Mock First)

Manter fullName string, cartButton ReactNode opcional e onLogout função sem argumentos. useLogoutPatient e ['patient','profile'] inalterados. Clínica mantém clearRegisteredClinic via onLogout. Diagnóstico com sessionStorage.gms_exam_cart e serviços mock existentes, sem novo payload.

---

## 3. Reuso Mandatório de Componentes (DRY)

Reusar StickyHeader, Link e botão nativo LogoutButton({ onLogout }), paleta emerald e red. Não há novos campos ou alertas.

---

## 4. Máquina de Estados & Regras de Interação

Perfil: Buscar exames antes de Sair na tela e por teclado. Nos dois portais, Sair em texto vermelho seminegrito (600), espaçamento leve entre letras e 12 px de cada lado, sem ícone, fundo ou borda, com foco visível. Preservar navegação e logout. Catálogo mantém Meu perfil e lista. Em falha de taxa ou presença manter mensagem, carrinho e caminho para o portal. Sucesso deve abrir o pedido no perfil.

---

## 5. Anti-Escopo (O que NÃO fazer nesta tarefa)

Sem alterar filtros, login, área administrativa, bloqueios, taxas, token, API, dados de demonstração ou backend. Restrições adicionais para pedidos simultâneos dependem de decisão do cliente.

---

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)

- [x] Conferir ordem, destaque, rolagem, busca e saída em telas estreita e larga.
- [x] Verificar sucesso e bloqueios de taxa e presença em ambiente isolado.
- [x] Validar lint e build. Registrar auditoria independente dos filtros separada da implementação.

---

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)

Q1 tipos, Q2 feedback, Q3 dados e Q4 limites definidos nas seções anteriores. Quatro respostas afirmativas.

---

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)

- [x] Conferir critérios.
- [x] Registrar data e conclusão.
- [x] Atualizar histórico e mapa do PRD.

Evidências no PRD do paciente §5.12 e [PRD da clínica §1.2](../prd/checklist-home-clinicle.md).
