# SPEC-14: Virtualização Somente Leitura e Auditoria do Suporte

- **Status**: PENDENTE
- **Data de Início**: 2026-12-17
- **Data de Conclusão**: Em aberto
- **Documento PRD de Referência**: `docs/prd/roadmap-evolucao.md` (`EVOL-023`, `EVOL-021`) e `docs/specs/SPEC-05_Credenciamento_Completo_da_Clínica_Moderação_Administrativa.md` (§2.4)
- **Contrato REST Associado**: `docs/api/openapi.yaml` (`v0.4.0`) e `docs/specs/SPEC-13_Arquitetura_Backend_SpringBoot_e_PostgreSQL.md` (tabela `admin_access_logs`)
- **Origem das decisões**: Decisão de alinhamento do produto/cliente (`2026-12-17`) + `Base_de_Conhecimento_GMS_2026.pdf` (Seção 11, pág. 11).

> **Instrução para a IA/Agente:** Antes de iniciar a implementação, audite este documento contra o checklist da Seção 7. Se houver qualquer campo com "[A DEFINIR]" ou ambiguidade em regras críticas, **NÃO assuma nem implemente**. Questione o desenvolvedor pontualmente no chat.

---

## 1. Contexto, Rota e Localização
- **Objetivo da Tarefa**: Permitir que a equipe de suporte (`ROLE_ADMIN`) visualize as telas de um paciente ou de uma clínica em modo estritamente somente leitura para atendimento de suporte, sem emitir token de impersonação com poder de escrita e com registro obrigatório de auditoria LGPD.
- **Rota(s) da Aplicação**:
  - Origem (atalho): `/admin/clinicas` (menu de ações rápidas da linha e drawer lateral — `SPEC-05` §2.4 / `EVOL-021`) e futura consulta administrativa de pacientes.
  - Visualização: `/admin/suporte/visualizacao` *(`[A DEFINIR]`: confirmar se a visualização abre em rota dedicada ou em modal/overlay em tela cheia a partir do painel admin)*.
  - Auditoria: consulta da trilha `GET /admin/access-logs` no painel administrativo (`ROLE_ADMIN`).
- **Arquivo(s) Alvo** *(planejados; nenhum arquivo de código é criado nesta entrega documental)*:
  - Página / View: `src/pages/admin/AdminSupportViewPage.jsx` *(ou overlay equivalente)* e `src/pages/admin/AdminClinicsPage.jsx` (atalho no drawer/menu).
  - Componentes novos/editados: `src/components/admin/SupportViewBanner.jsx`, `src/components/admin/SupportViewReasonModal.jsx`, `src/components/admin/AdminAccessLogsTable.jsx`.
  - Serviços / Hooks: `src/services/adminSupportService.js`, `src/hooks/useAdminSupportView.js` (via `@tanstack/react-query`).
  - Backend (`SPEC-13` / `backend/`): endpoints `POST /api/v1/admin/support-views` e `GET /api/v1/admin/access-logs` + tabela `admin_access_logs`.
- **Perfil de Acesso (Role)**: `ROLE_ADMIN` exclusivamente (`401` se não autenticado, `403` para `ROLE_USUARIO` ou `ROLE_CLINICA`).

---

## 2. Contrato de Dados & Persistência (Mock First)
- **Dependência de Persistência**: Requer backend (`EVOL-002` / `SPEC-13`) com a tabela `admin_access_logs` no PostgreSQL (migration `V5__verification_documents_and_admin_logs.sql`) e endpoints read-only dedicados em `docs/api/openapi.yaml` (`v0.4.0`).
- Simulações futuras usam apenas dados fictícios mascarados em memória. A consulta real depende do registro durável de auditoria no servidor.
- **Query / Mutation Hooks** (TanStack Query):
  - `useStartSupportView` (`useMutation` -> `POST /admin/support-views`)
  - `useAdminAccessLogs` (`useQuery` -> `GET /admin/access-logs`)
- **Query Keys**:
  - `['admin', 'support-view', targetType, targetId]`
  - `['admin', 'access-logs', { targetType, targetId, page, size }]`

### Tabela `admin_access_logs` (`SPEC-13`)
- `id` (`UUID PRIMARY KEY`)
- `admin_id` (`UUID NOT NULL REFERENCES admin_users(id)`)
- `target_type` (`VARCHAR(20) NOT NULL` — `PATIENT | CLINIC`)
- `target_id` (`UUID NOT NULL`)
- `reason` (`VARCHAR(300) NOT NULL`)
- `ip` (`INET NOT NULL` no PostgreSQL, string IPv4/IPv6 no JSON). Derivar do contexto de conexão no servidor.
- `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)

### Requisição (`SupportViewRequest` — `POST /admin/support-views`)
```json
{
  "targetType": "PATIENT | CLINIC",
  "targetId": "uuid",
  "reason": "string (obrigatório, 5 a 300 caracteres)"
}
```
> O motivo (`reason`) trafega exclusivamente no corpo do `POST` (nunca em query string), evitando exposição de texto livre de atendimento em logs HTTP de proxy/URL.

### Resposta (`SupportViewResponse` — `200 OK`)
```json
{
  "accessLogId": "uuid",
  "targetType": "PATIENT | CLINIC",
  "targetId": "uuid",
  "readOnly": true,
  "patient": "Patient (quando targetType = PATIENT; CPF mascarado)",
  "clinic": "Clinic (quando targetType = CLINIC)",
  "clinicProfile": "ClinicProfile (quando targetType = CLINIC)",
  "appointments": ["Appointment (checkInToken sempre null/omitido)"],
  "orderFees": ["OrderFee"],
  "createdAt": "ISO-8601"
}
```

### Log de Auditoria (`AdminAccessLog` — `GET /admin/access-logs`)
```json
{
  "id": "uuid",
  "adminId": "uuid",
  "targetType": "PATIENT | CLINIC",
  "targetId": "uuid",
  "reason": "string",
  "ip": "string",
  "createdAt": "ISO-8601"
}
```

---

## 3. Reuso Mandatório de Componentes (DRY)
- [ ] `FormField.jsx` (campo obrigatório de justificativa `reason` com validação acessível `aria-describedby`)
- [ ] `Toast.jsx` (mensagens flutuantes de erro/validação e confirmação de saída)
- [ ] `inputClassName` de `src/utils/formUtils.js`
- [ ] `ClinicActionBanner.jsx` (como base visual ou em conjunto com o banner fixo superior do modo visualização)
- [ ] `StatusBadge.jsx` (estados oficiais de agendamento e `orderFee` sem alteração de rótulos/cores)
- [ ] `StatCard.jsx` (métricas no snapshot de clínica, quando exibidas)
- [ ] Ícones: exclusivamente `lucide-react` ou `@fortawesome/*` (**zero emojis**)
- [ ] Zero eyebrows/sobretítulos decorativos acima de títulos

---

## 4. Máquina de Estados & Regras de Interação
- **Estado Inicial**: `INATIVO` — administrador navega normalmente no painel `/admin/clinicas` (ou consulta administrativa de pacientes).
- **Banner Superior Fixo Obrigatório**: Durante todo o tempo no estado `VISUALIZANDO_SOMENTE_LEITURA`, exibir banner superior fixo com o texto exato:
  - **`"Modo Visualização — Suporte (somente leitura)"`**
  - Deve apresentar identificação resumida do alvo (ex.: nome fantasia da clínica ou nome do paciente + tipo) e ação clara **"Sair do modo visualização"**.
- **Transições Permitidas**:
  - `INATIVO` -> `SOLICITANDO_MOTIVO`: ao clicar em *"Visualizar painel Suporte"* (no menu de ações rápidas ou drawer lateral).
  - `SOLICITANDO_MOTIVO` -> `VISUALIZANDO_SOMENTE_LEITURA`: após preencher `reason` válido (5 a 300 chars) e receber `200 OK` de `POST /admin/support-views` (o backend **primeiro** grava o registro em `admin_access_logs` na mesma operação e retorna `accessLogId` + snapshot `readOnly: true`).
  - `SOLICITANDO_MOTIVO` -> `INATIVO`: ao cancelar o modal.
  - `VISUALIZANDO_SOMENTE_LEITURA` -> `INATIVO`: ao clicar em **"Sair do modo visualização"** (limpa o estado/cache local da visualização e retorna à origem).
  - Conferir `accessLogId`, `readOnly === true`, `targetId` e `targetType` antes de exibir. Ao trocar o alvo, sair ou perder a sessão, descartar dados e ignorar respostas anteriores. Exigir nova justificativa em cada abertura.
- **Transições Proibidas (Segurança & LGPD)**:
  - **Nenhum botão de ação mutável (criar, editar, cancelar, pagar, excluir) fica habilitado durante a visualização** (controles devem ser desabilitados ou omitidos no modo `readOnly`).
  - **Proibido emitir token JWT de impersonação com poder de escrita**: o administrador permanece autenticado exclusivamente com seu próprio JWT `ROLE_ADMIN`.
  - **Proibido abrir visualização sem registro em `admin_access_logs`**: se a gravação do log falhar, a requisição falha e nenhum dado do alvo é retornado.
  - **Proibido expor `checkInToken`**: qualquer item em `appointments` devolvido pelo endpoint deve omitir ou retornar `null` em `checkInToken`.
  - **Proibido editar ou excluir registros de `admin_access_logs`** (trilha append-only).
- **Diretrizes LGPD**:
  - Mascaramento obrigatório de dados sensíveis quando aplicável (CPF do paciente sempre mascarado como `***.XXX.XXX-**`; `password_hash` e `storage_key` nunca expostos).
  - Aplicação integral das diretrizes LGPD da plataforma, incluindo descarte de documentos temporários pós-verificação (`verification_documents`, conforme `SPEC-13`).
- **Comportamento em Erro / Exceção**:
  - `reason` vazio ou fora de 5–300 chars: validação local no `FormField` (borda vermelha, foco automático, bloqueia envio) e `422` no backend.
  - `401` / `403`: limpa sessão (em `401`), exibe `Toast` em português e redireciona.
  - `404`: exibe `Toast` (*"Registro não encontrado para visualização."*).
  - Erro de rede/servidor (`5xx`): mantém estado `SOLICITANDO_MOTIVO`, não exibe snapshot parcial e notifica via `Toast`.
  - Falha ao persistir auditoria retorna 503 sem dados. Desabilitar repetição automática da abertura e não persistir a visualização. Servir a resposta e os logs com `Cache-Control: no-store`.
- **Feedback Visual**:
  - Banner superior fixo de alto contraste (`"Modo Visualização — Suporte (somente leitura)"`) visível durante toda a rolagem.
  - `Toast` informativo ao encerrar a visualização e `Toast` de erro em falhas.

---

## 5. Anti-Escopo (O que NÃO fazer nesta tarefa)
*Esta seção é a barreira contra alucinação de escopo.*
- [ ] **NÃO** emitir token de impersonação, cookie ou sessão com `ROLE_USUARIO` / `ROLE_CLINICA` ou poder de escrita.
- [ ] **NÃO** permitir qualquer mutação (criar, editar, cancelar, pagar, excluir) durante a visualização de suporte.
- [ ] **NÃO** criar código de backend ou frontend nesta entrega documental (aguarda execução da `SPEC-13` e autorização explícita).
- [ ] **NÃO** expor `checkInToken`, `password_hash` ou `storage_key` de documentos privados no snapshot.
- [ ] **NÃO** permitir edição ou remoção de registros na tabela `admin_access_logs`.
- [ ] **NÃO** utilizar emojis na interface nem eyebrows decorativos.
- [ ] **NÃO** sobrescrever `docs/specs/TEMPLATE_SPEC.md`.

---

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)
*O agente só conclui a tarefa quando todos os itens abaixo forem verificados após implementação:*
- [ ] Apenas usuários autenticados com `ROLE_ADMIN` conseguem acionar `POST /admin/support-views` e `GET /admin/access-logs` (`403` para outros perfis).
- [ ] Toda abertura de visualização exige `reason` (5 a 300 chars) e grava obrigatoriamente um registro em `admin_access_logs` (`admin_id`, `target_type`, `target_id`, `reason`, `ip`, `created_at`) antes de retornar os dados.
- [ ] Simular indisponibilidade da auditoria, resposta de outro alvo, saída e reabertura. Verificar ausência de dados residuais e geração de novo log.
- [ ] Nenhum token JWT de impersonação com escrita é emitido e `readOnly` é sempre `true`.
- [ ] O banner superior fixo exibe exatamente `"Modo Visualização — Suporte (somente leitura)"` e permanece visível durante toda a navegação do snapshot, com botão para sair.
- [ ] Nenhum botão de ação mutável (criar, editar, cancelar, pagar, excluir) fica habilitado durante a visualização.
- [ ] CPF é exibido mascarado e `checkInToken` não é exposto no retorno.
- [ ] Zero emojis e zero eyebrows decorativos; reuso obrigatório de `FormField`, `Toast`, `inputClassName`, `StatusBadge` e `StatCard`.
- [ ] Linter (`npm run lint` / `lint_applet`), build (`compile_applet`) e testes de integração do backend (`SPEC-13`) passam sem erros.

---

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)
1. *Os campos de entrada e seus tipos estão 100% claros?* **SIM** — `SupportViewRequest`, `SupportViewResponse`, `AdminAccessLog` e tabela `admin_access_logs` fechados em `docs/api/openapi.yaml` (`v0.4.0`) e `SPEC-13`.
2. *As mensagens de erro e estados vazios foram especificados?* **SIM** — Seção 4.
3. *A fonte de dados e chaves de cache do TanStack Query foram informadas?* **SIM** — Seção 2.
4. *O escopo está livre de termos vagos?* **PARCIAL** — as regras centrais estão fechadas, mas os pontos `[A DEFINIR]` abaixo devem ser confirmados com o usuário antes da codificação:
   - **`[A DEFINIR]` Retenção LGPD**: prazo de retenção/expurgo dos registros em `admin_access_logs` (e dos documentos temporários pós-verificação em `verification_documents`).
   - **`[A DEFINIR]` Mascaramento de carteirinha**: se `insuranceCardNumber` deve ser mascarado ou exibido integralmente no snapshot de suporte. O CPF do beneficiário eventual só pode aparecer mascarado. As permissões de subtelas continuam pendentes.
   - **`[A DEFINIR]` Navegação e subtelas iniciais**: se a visualização abre em rota dedicada (`/admin/suporte/visualizacao`) ou modal/overlay em tela cheia, e quais subtelas de paciente/clínica entram na primeira entrega.
   - **`[A DEFINIR]` Expiração de visualização**: se há tempo máximo de inatividade da sessão de visualização antes de exigir novo `POST /admin/support-views` com nova justificativa.

**Propostas para avaliação (14.6)**

- [A DEFINIR] Preferência por rota dedicada em tela inteira. Para paciente, início, histórico, situação das taxas e cadastro mascarado. Para clínica, painel, agenda, serviços e perfil. Decidir separadamente a permissão para o financeiro da unidade.
- [A DEFINIR] Avaliar 15 minutos de inatividade antes de nova justificativa. O prazo de retenção dos logs é independente e segue aberto.
- [A DEFINIR] Preferência por carteirinha mascarada. Até decisão, omitir o número ou exibir apenas a versão protegida. CPF mascarado, tokens e documentos pessoais indisponíveis. A análise de documentos pertence exclusivamente ao fluxo de verificação autorizado.

---

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)
- [ ] 1. Marcar todos os checkboxes de Critérios de Aceite (Seção 6) como `[x]`.
- [ ] 2. Alterar o cabeçalho desta spec para `Status: CONCLUÍDO` com a data atual.
- [ ] 3. Atualizar `docs/prd/roadmap-evolucao.md` marcando `EVOL-023` como concluído e sincronizar `docs/prd/checklist-home-clinicle.md` e `docs/prd/checklist-home-patiente.md`.
