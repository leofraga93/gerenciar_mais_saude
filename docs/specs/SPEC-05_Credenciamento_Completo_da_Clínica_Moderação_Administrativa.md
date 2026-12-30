### SPEC-05: Credenciamento Completo da Clínica e Moderação Administrativa

* **Status**: EM ANDAMENTO
* **Data**: 2026-10-07
* **Última revisão**: 2026-12-17 (ciclo comercial escalonado 90+9 dias e inadimplência até 45 dias, validação documental manual pelo suporte e plano inteligente da grade `/admin/clinicas`; etapas 1–5 mock de 2026-11-18 concluídas e EVOL-006 adiado)
* **Documento PRD de Referência**: `docs/prd/checklist-home-clinicle.md`
* **Especificação Mestre**: Reformulação do Credenciamento B2B e Trava de Aprovacao Admin (Item 2 do Mapeamento)

---

### Diagnóstico: Como está vs. O que será ajustado

| Aspecto | Como está Hoje (`src/pages/ClinicSignupPage.jsx` / `checklist-home-clinicle.md`) | O que será Ajustado (SPEC-05) |
| :--- | :--- | :--- |
| **Identificação Jurídica** | Possui campo único de "Razão Social / Nome da Clínica". | **Separação Explícita**: Exige obrigatoriamente os campos distintos de **Razão Social** (Nome jurídico formal) e **Nome Fantasia** (Nome comercial exibido aos pacientes na vitrine). |
| **Campos do Credenciamento** | O wizard mantém sua estrutura atual; fotos ficam no perfil. | **Alteração desta SPEC**: separar Razão Social e Nome Fantasia, sem mover endereço, coordenadas ou galeria para o wizard. |
| **Status Pós-Credenciamento** | A clínica se cadastra e fica imediatamente ativa e disponível para visualização pública. | **Trava de Moderação Administrativa (`PENDENTE_APROVACAO_ADMIN`)**: Ao concluir o credenciamento e o catálogo de exames, o perfil da clínica entra no status de moderação. |
| **Visibilidade na Vitrine** | A clínica aparece imediatamente nos resultados de busca do aplicativo e site. | **Bloqueio de Vitrine**: A clínica **NÃO é exibida** na busca pública de exames até que o administrador da plataforma (desenvolvedor/gestor do app) altere seu status para `APROVADO`. |
| **Acesso ao Portal da Clínica** | Permite navegação completa no `/dashboard`. | **Navegação Restrita com Banner Explicativo**: A clínica acessa o portal (`/dashboard`), visualiza suas telas e cadastra seus exames, mas um banner informativo permanente alerta que a publicação pública depende de aprovação admin. |

---

#### 1. Contexto, Rota e Arquivos Alvo

* **Objetivo da Tarefa**: Separar Razão Social e Nome Fantasia no wizard vigente, registrar clínicas para moderação mock e controlar sua publicação pública por status; endereço/coordenadas e fotos mantêm as áreas e comportamentos atuais.
* **Rota(s) da Aplicação**: 
  * `/cadastro-clinica` (Wizard público de credenciamento B2B).
  * `/dashboard/*` (Portal administrativo da clínica logada).
* **Arquivo(s) Alvo**:
  * **Página / View**: `src/pages/ClinicSignupPage.jsx`, `src/pages/clinic/ClinicDashboardPage.jsx` e `src/pages/clinic/ClinicProfilePage.jsx`
  * **Componentes**:
    * `src/components/clinic/ClinicSignupStepper.jsx` (Ajustado para 4 etapas com ícones e rótulos limpos).
    * `src/components/clinic/ClinicActionBanner.jsx` (Banner de alerta no topo do Dashboard com o estado de moderação).
    * `src/components/common/PasswordInput.jsx` (Reutilizado no formulário de senha da clínica).
  * **Utilitários de Validação**: `src/utils/clinicSignupValidation.js` (Inclusão de validação individual para Razão Social e Nome Fantasia, algoritmo de DV para CNPJ, e-mail e telefone).
  * **Serviços / Storage**: `src/services/clinicService.js` (Gerenciamento do estado `statusAprovacao`, perfil e persistência mock); a sessão credenciada usa a chave `gms:clinic:registered`, definida em `src/constants/clinicStorage.js`.

---

#### 2. Ação e Regras de Negócio (Especificação Detalhada)

##### 2.1 Mapeamento de Campos e Regras de Validação (`/cadastro-clinica`)

| Etapa | Campo | Obrigatoriedade | Regra de Validação / Máscara |
| :--- | :--- | :--- | :--- |
| **1. Jurídico** | **Razão Social** | Sim | Mínimo 3 e máximo 200 caracteres, deve conter letras e representar o nome jurídico formal. |
| **1. Jurídico** | **Nome Fantasia** | Sim | Mínimo 3 e máximo 200 caracteres. Este será o nome exibido nos cards da vitrine pública de exames. |
| **1. Jurídico** | **CNPJ** | Sim | 14 dígitos brutos. Sanitiza, valida o algoritmo de Dígitos Verificadores (DV) e aplica a máscara `00.000.000/0000-00`. |
| **2. Acesso** | **E-mail Administrativo** | Sim | Formato de e-mail RFC válido, máximo 254 caracteres. |
| **2. Acesso** | **Senha / Confirmação** | Sim | Mínimo 8 caracteres contendo letras e números. Utiliza o `PasswordInput.jsx` (segurar ícone do olho para revelar). |
| **3. Contato** | **Nome do Responsável** | Sim | Nome completo (mínimo 2 palavras: Nome + Sobrenome), apenas letras e espaços. |
| **3. Contato** | **Telefone / WhatsApp direto do responsável** | Sim | DDD válido (Brasil) + 10 ou 11 dígitos com máscara dinâmica `(00) 0000-0000` ou `(00) 90000-0000`, **sem trava do 3º dígito**. Uso administrativo interno da plataforma; **não** sobrescreve o telefone comercial público do perfil (`/dashboard/perfil`). |
| **3. Contato** | **Código de Indicação** | Opcional | 4 a 30 caracteres alfanuméricos + hífen. |
| **Perfil** | **Endereço e coordenadas** | Conforme fluxo vigente | Manter comportamento atual; não adicionar novas exigências ao wizard nesta SPEC. |
| **Perfil** | **Galeria de Fotos** | Conforme perfil vigente | Gerenciar em `/dashboard/perfil`; não mover para o wizard. |
| **4. Aceite** | **Termos, LGPD & Ciência do Período de Teste** | Sim | Checkbox obrigatório de consentimento + aviso explícito de que, após a aprovação (`APROVADO`), a clínica recebe **90 dias de uso gratuito ilimitado**, seguidos de **extensão de 9 dias sem cobrança (dias 91 a 99)** com cancelamento sem multa até o dia 99, e início da fase paga no **dia 100** (**R$ 99,00/mês por unidade**, mediante autorização contratual inicial e ausência de cancelamento). Em caso de inadimplência, novos agendamentos seguem ativos até 45 dias corridos de atraso e são suspensos no 46º dia corrido. |

##### 2.2 Fluxo de Moderação, Ciclo Comercial Escalonado (90+9 dias) e Inadimplência

```text
       Formulário /cadastro-clinica Concluído
                          │
                          ▼
        statusAprovacao = 'PENDENTE_APROVACAO_ADMIN'
                          │
         ┌────────────────┴────────────────┐
         ▼                                 ▼
Acesso ao Portal /dashboard       Busca Pública de Exames
Permitido (com banner de alerta)   BLOQUEADO (Invisível na vitrine)
         │                                 │
         └────────────────┬────────────────┘
                          │
         Aprovação pelo Administrador do App
                          │
                          ▼
        statusAprovacao = 'APROVADO' | Dias 1 a 90 (TRIAL)
  • Experiência gratuita ilimitada (trialStartedAt / trialEndsAt = +90d)
  • No dia 90 é gerado relatório individual de evolução
                          │
                          ▼
        Dias 91 a 99 (TRIAL_GRACE_PERIOD)
  • Extensão sem cobrança (trialGraceEndsAt = +99d)
  • Via suporte → CANCELLED (cancelledAt), sem multa. Preservar confirmados.
                          │
        Autorização contratual inicial e ausência de cancelamento
                          │
                          ▼
        Dia 100 em diante (ACTIVE_SUBSCRIPTION)
  • Fase paga: R$ 99,00/mês por unidade
                          │
        Fatura em atraso (1 a 45 dias corridos)
                          │
                          ▼
        Inadimplência (PAST_DUE) — pastDueSince preenchido
  • Novos agendamentos permanecem ativos até o 45º dia corrido
                          │
        46º dia corrido de atraso sem regularização
                          │
                          ▼
        subscriptionStatus = 'SUSPENSO' (moderação preservada)
  • Suspende novos agendamentos (oculta da vitrine pública)
  • Preserva o acesso da clínica aos atendimentos já confirmados
```

1. **Estado Inicial**: Toda clínica recém-cadastrada recebe automaticamente `statusAprovacao: 'PENDENTE_APROVACAO_ADMIN'` e `subscriptionStatus: 'TRIAL'`.
2. **Dias 1 a 90 (`TRIAL`)**:
   * Na primeira vez que o administrador aprova a clínica (`APROVADO`), são gravados `trialStartedAt` (timestamp atual), `trialEndsAt` (`+90 dias`) e `trialGraceEndsAt` (`+99 dias`). Reaprovação não reinicia o ciclo comercial.
   * Experiência gratuita ilimitada a partir da liberação (`APROVADO`), sem cobrança por exame à clínica (a taxa de R$ 5,00 por clínica dentro do pedido — par `(orderId, clinicId)` — é paga exclusivamente pelo paciente na `SPEC-09`).
   * No **dia 90**, é gerado relatório individual de evolução da clínica (entregue na frente pós-backend `EVOL-019`/`EVOL-020`).
3. **Dias 91 a 99 (`TRIAL_GRACE_PERIOD`)**:
   * Extensão sem cobrança com possibilidade de cancelamento sem multa até o dia 99.
   * Na janela 91–99, somente o suporte ROLE_ADMIN pode efetivar o cancelamento sem multa via PATCH /admin/clinics/{clinicId}/subscription. Gravar CANCELLED, cancelledAt e motivo opcional. Impedir cobrança no dia 100 e novas reservas, sem alterar approvalStatus. Manter acesso aos atendimentos já confirmados.
4. **Dia 100 em diante (`ACTIVE_SUBSCRIPTION`)**:
   * Início da fase paga (**R$ 99,00/mês por unidade**), mediante autorização contratual inicial e ausência de cancelamento até o dia 99.
   * [A DEFINIR] Sem autorização no dia 100, não cobrar. Definir o acesso e o estado aplicável. No cancelamento voluntário, decidir também o momento de efeito, tratamento das solicitações ainda não confirmadas e reativação.
5. **Inadimplência (`PAST_DUE` → `SUSPENSO`)**:
   * **Atraso de 1 a 45 dias corridos (`PAST_DUE`)**: registra `pastDueSince`; novos agendamentos permanecem ativos até o 45º dia corrido de atraso.
   * **Dia 46 de atraso** — alterar somente `subscriptionStatus` para `SUSPENSO`. Ocultar novas ofertas e manter acesso aos atendimentos já confirmados. A regularização comercial não altera a decisão de moderação.
6. **Experiência Interna (Portal `/dashboard`)**:
   * O gestor consegue navegar por todas as rotas do portal: `/dashboard/agenda`, `/dashboard/servicos`, `/dashboard/financeiro` e `/dashboard/perfil`.
   * Um banner fixo `ClinicActionBanner` é renderizado no topo do painel conforme o estado (`PENDENTE_APROVACAO_ADMIN`, `APROVADO` em `TRIAL` 1–90d, `TRIAL_GRACE_PERIOD` 91–99d, `PAST_DUE` 1–45d, `SUSPENSO` no 46º dia ou por moderação, `REJEITADO`).
7. **Regra de Filtro da Vitrine Pública**:
   * Para serviços ativos, aplicar na vitrine e nas novas reservas a condição `approval_status = 'APROVADO' AND subscription_status IN ('TRIAL', 'TRIAL_GRACE_PERIOD', 'ACTIVE_SUBSCRIPTION', 'PAST_DUE')`.
   * Separar indicadores de inadimplência (assinatura PAST_DUE ou SUSPENSO), saída voluntária (CANCELLED) e bloqueio administrativo (aprovação SUSPENSO). Nenhum evento comercial altera a moderação.
   * Enquanto a vitrine usar o catálogo mock demonstrativo sem vínculo com cadastros, preservar essas ofertas; o filtro por moderação está adiado em `EVOL-006`.
8. **Nota sobre estado do código mock**:
   * O código mock atual (`src/services/clinicService.js` e `src/constants/billingConstants.js`) ainda reflete a regra anterior de suspensão imediata após 90 dias (`TRIAL_EXPIRED`) e permanece inalterado até autorização de atualização de código.
9. **Escopo Pós-Backend (Roadmap — NÃO implementar agora)**:
   * Disparo automático de e-mails por mudança de status ou proposta/cobrança de R$ 99,00/mês (`EVOL-019`), envio de relatório trimestral (`EVOL-020`), evolução completa do painel `/admin/clinicas` (`EVOL-021`) e visualização somente leitura pelo suporte (`EVOL-023` / `SPEC-14`) ficam no Roadmap pós-backend.

##### 2.3 Validação Documental no Credenciamento (`ROLE_ADMIN`)

* Além do CNPJ e dos dados jurídicos da empresa, o credenciamento prevê **verificação manual pelo suporte (`ROLE_ADMIN`)** dos seguintes documentos obrigatórios:
  * Licença / alvará sanitário;
  * CNES;
  * Responsável técnico / registro profissional;
  * Poderes do signatário.
* Os arquivos são armazenados em bucket/prefixo privado no Cloudflare R2 (MinIO em dev) e rastreados na tabela `verification_documents` (`SPEC-13`), com fila de conferência e download via URL assinada em `docs/api/openapi.yaml` (`v0.4.0`).

##### 2.4 Plano Inteligente da Grade `/admin/clinicas` (`EVOL-021`)

* **Abas de fila rápida**:
  1. Aguardando Aprovação (`PENDENTE_APROVACAO_ADMIN`);
  2. Em Período Gratuito (1–90d);
  3. Janela de Decisão (91–99d);
  4. Ativas (R$ 99/mês);
  5. Inadimplentes / Atenção (atraso 1–45d ou documento vencido);
  6. Suspensas / Rejeitadas.
* **Colunas essenciais**:
  * **Clínica**: Nome Fantasia, CNPJ, cidade/bairro;
  * **Status Operacional**;
  * **Ciclo/Prazo**: ex. `Dia 82/90`, `Janela 94/99`, `Atraso 12/45d`;
  * **Documentação**: ex. `OK`, `Pend. CNES/Alvará`, `Licença vencida`;
  * **Menu de ações rápidas**: Aprovar, Ver documentos, Visualizar painel Suporte, Suspender/Rejeitar.
* **Ordenação padrão**:
  1. Janela crítica (91–99d) e clínicas próximas de vencer os 90d;
  2. `PENDENTE_APROVACAO_ADMIN` (mais antiga primeiro);
  3. `INADIMPLENTE` (`PAST_DUE`, mais próxima do 46º dia).
* **Drawer lateral**:
  * Ao clicar na linha, exibe dados do gestor, status de cada documento, histórico do trial e atalhos para o dashboard individual (`EVOL-021`) e para o modo visualização somente leitura (Suporte — `SPEC-14`).

> **Origem das decisões (2026-12-17):** Decisão de alinhamento do produto/cliente (`2026-12-17`) + `Base_de_Conhecimento_GMS_2026.pdf` (Seção 08 págs. 8–9; Seção 09 pág. 10).

---

#### 3. Fluxo, Navegação e Matriz de Casos Excepcionais

##### 3.1 Fluxo de Navegação do Usuário
1. O gestor acessa `/cadastro-clinica` (seja por link direto ou via botão "Credenciar Minha Clínica" na Landing Page B2B, onde também lê sobre os 90 dias gratuitos + 9 dias de janela de decisão e plano posterior de R$ 99,00/mês por unidade).
2. Preenche os dados jurídicos informando **Razão Social** e **Nome Fantasia** separadamente.
3. Preenche acesso (Etapa 2), contato direto do responsável (Etapa 3, aceitando 10 ou 11 dígitos sem trava do 3º dígito) e aceite (Etapa 4 com ciência do ciclo escalonado 90+9 dias, plano mensal de R$ 99,00 por unidade e regra de inadimplência). Endereço/coordenadas e fotos continuam nas áreas vigentes, incluindo o perfil autenticado.
4. Ao clicar em "Concluir Credenciamento":
   * Os dados são armazenados via `clinicService.js`.
   * O status de aprovação é definido como `PENDENTE_APROVACAO_ADMIN`.
   * O sistema dispara notificação via `Toast.jsx`: *"Credenciamento enviado com sucesso! Seu cadastro está em análise."*
   * O gestor é direcionado para a rota `/dashboard`, onde visualiza o banner de moderação pendente.

##### 3.2 Matriz de Tratamento de Erros e Casos Excepcionais

| Cenário Excepcional | Causa / Condição | Comportamento Esperado do Sistema |
| :--- | :--- | :--- |
| **Razão Social igual ao Nome Fantasia** | O usuário digita o mesmo texto nos dois campos. | O sistema aceita sem erros, mas mantém a gravação de ambas as chaves de forma independente. |
| **Telefone direto com 10 dígitos ou 3º dígito livre (Etapa 3)** | Gestor informa fixo ou celular corporativo cujo 3º dígito após o DDD não começa por `9`. | Sistema aceita qualquer número com DDD brasileiro válido e 10 ou 11 dígitos, aplicando máscara dinâmica e preservando o telefone comercial em `/dashboard/perfil`. |
| **CNPJ duplicado** | Não haverá checagem de unicidade na fase mock. | Adiar a consulta de duplicidade à futura base de dados; manter validação local do formato e DV. |
| **Fim dos 90 dias (`TRIAL_GRACE_PERIOD`)** | Dias 91 a 99 após aprovação. | Extensão sem cobrança com possibilidade de cancelamento sem multa até o dia 99; sem cancelamento e com autorização contratual inicial, passa a `ACTIVE_SUBSCRIPTION` (R$ 99,00/mês por unidade) no dia 100. |
| **Inadimplência (`PAST_DUE` → `SUSPENSO`)** | Atraso de 1 a 45 dias vs. 46º dia corrido. | De 1 a 45 dias corridos (`PAST_DUE`), novos agendamentos seguem ativos. No 46º dia corrido, transita para `SUSPENSO` (bloqueando novos agendamentos e preservando acesso aos atendimentos já confirmados). |
| **Tentativa de Forçar Exibição Pública sem Aprovação** | Chamada de busca de exames tenta consultar IDs de clínica pendente ou suspensa. | O hook/filtro de serviços descarta os resultados de clínicas não aprovadas, retornando array vazio de exames para o paciente. |
| **Rejeição pelo Administrador** | Administrador marca `statusAprovacao = 'REJEITADO'`. | O banner do dashboard atualiza a mensagem: *"Credenciamento não aprovado. Entre em contato com o suporte para regularizar suas pendências cadastrais."* |

---

#### 4. Critérios de Aceite (Definition of Done)

* [x] O formulário em `/cadastro-clinica` possui os campos distintos de **Razão Social** e **Nome Fantasia**, ambos com validação de obrigatoriedade.
* [x] Etapa 3 identifica explicitamente o **telefone/WhatsApp direto do responsável**, aceita 10 ou 11 dígitos após DDD válido sem trava do 3º dígito, e `getClinicProfile()` não sobrescreve o telefone comercial do perfil com o telefone do gestor.
* [x] **Histórico do mock v1** — comunicação do ciclo original de 90 dias. A comunicação revisada permanece pendente nos critérios de 17/12.
* [x] As etapas e os campos atuais do wizard permanecem funcionais; endereço/coordenadas seguem no fluxo vigente e as fotos continuam no perfil `/dashboard/perfil`, sem inclusão de novos campos dessas áreas no wizard.
* [x] A submissão do credenciamento grava a clínica com o status `statusAprovacao: 'PENDENTE_APROVACAO_ADMIN'`.
* [x] Ao acessar `/dashboard`, a clínica pendente visualiza o banner `ClinicActionBanner` informando que o cadastro está sob análise administrativa.
* [ ] **Adiado (EVOL-006):** quando a busca consumir serviços vinculados a cadastros de clínicas, descartar clínicas sem status `APROVADO`, preservando as ofertas mock demonstrativas atuais.
* [x] O utilitário `clinicSignupValidation.js` valida o CNPJ por algoritmo de DV e mascara telefone e CNPJ adequadamente.
* [x] O componente `PasswordInput.jsx` é reutilizado nos campos de senha do credenciamento.
* [x] Nenhum emoji é utilizado na interface dos formulários ou modais, mantendo ícones vetoriais profissionais.

##### Critérios de aceite adicionais — Revisão 2026-12-17 *(pendentes de implementação em código)*

* [ ] Atualizar textos da visão B2B da Landing, Etapa 4 do credenciamento e `ClinicActionBanner` para refletir o ciclo escalonado `90+9` dias, R$ 99,00/mês por unidade no dia 100 e suspensão de novos agendamentos apenas no 46º dia corrido de atraso.
* [ ] Testar regularização de uma unidade com suspensão administrativa independente. A unidade deve continuar indisponível para novos pedidos.
* [ ] Atualizar `clinicService.js` / backend (`SPEC-13`) para os estados `TRIAL`, `TRIAL_GRACE_PERIOD`, `ACTIVE_SUBSCRIPTION`, `PAST_DUE`, `SUSPENSO` e `CANCELLED` (preservando acesso aos atendimentos já confirmados em `SUSPENSO`).
* [ ] Testar os dois limites da janela, tentativa de autocancelamento, bloqueio da conversão após cancelamento e preservação de sanção administrativa.
* [ ] Implementar fluxo de validação documental manual pelo suporte (`verification_documents`: alvará sanitário, CNES, responsável técnico e poderes do signatário) conforme `SPEC-13`.
* [ ] Implementar a grade inteligente `/admin/clinicas` com as 6 abas de fila rápida, colunas essenciais, ordenação padrão prioritária e drawer lateral (`EVOL-021` + atalho para `SPEC-14`).

---

#### Adendo de decisões do Gatekeeper e plano de execução

Este adendo consolida decisões posteriores e prevalece sobre trechos anteriores desta SPEC que indiquem regras divergentes.

##### Decisões de escopo confirmadas

* O wizard mantém suas etapas e comportamento atuais. Nesta SPEC, a alteração cadastral obrigatória é separar Razão Social (`legalName`) e Nome Fantasia (`tradeName`), ambos obrigatórios, além de flexibilizar o telefone direto do responsável na Etapa 3 (10 ou 11 dígitos após DDD válido, sem trava do 3º dígito) e mantê-lo isolado do telefone comercial público em `/dashboard/perfil`.
* Ao ser aprovada (`APROVADO`), a clínica inicia o ciclo escalonado de **90+9 dias**: dias 1–90 (`TRIAL`, gratuito ilimitado, com relatório individual de evolução no dia 90), dias 91–99 (`TRIAL_GRACE_PERIOD`, sem cobrança e cancelamento sem multa até o dia 99) e dia 100+ (`ACTIVE_SUBSCRIPTION`, **R$ 99,00/mês por unidade**). Em inadimplência, `PAST_DUE` mantém novos agendamentos por 45 dias corridos; no 46º dia corrido transita para `SUSPENSO`, bloqueando novos agendamentos e preservando acesso aos atendimentos já confirmados. Disparo de e-mails automáticos, relatório trimestral, evolução completa de `/admin/clinicas` e modo visualização somente leitura pertencem ao Roadmap (`EVOL-019` a `EVOL-021` e `EVOL-023` / `SPEC-14`).
* Endereço e coordenadas mantêm o fluxo/fallback já existente; não adicionar novas exigências de endereço ou geolocalização ao wizard nesta etapa. A galeria de fotos continua no perfil autenticado da clínica (`/dashboard/perfil`).
* A verificação de CNPJ duplicado fica fora do mock e será implementada com a futura base de dados. O CNPJ continua sujeito à validação local de formato e dígitos verificadores.
* O cadastro novo inicia como `PENDENTE_APROVACAO_ADMIN`. Enquanto pendente, suspenso (`SUSPENSO`) ou rejeitado (`REJEITADO`), a clínica pode acessar o dashboard, mas seus serviços não aparecem na vitrine. Somente `APROVADO` publica serviços.
* A entrada administrativa será um link simples em Navegação Rápida, no rodapé da landing page, que abre o modal de credenciais.
* Este escopo não cria backend nem banco de dados; status e sessão administrativa usam armazenamento mock conforme a arquitetura do projeto.

##### Plano de execução por etapas

1. Fechar o contrato do acesso administrativo mock e as transições de moderação nesta SPEC.
2. Adicionar o link administrativo em Navegação Rápida no rodapé da landing, abrir o modal de credenciais e proteger a rota/página `/admin/clinicas`.
3. Separar Razão Social e Nome Fantasia no wizard, validação, resumo e persistência do cadastro, preservando as etapas e os demais fluxos existentes; flexibilizar telefone direto do gestor na Etapa 3 e remover sobrescrita no `getClinicProfile()`.
4. Persistir o estado de moderação + período de teste de 90 dias no serviço/hook de clínica e exibir banners coerentes para pendente, em teste (90d), suspenso e rejeitado, além de transparência dos R$ 99,00/mês na Landing B2B e Etapa 4.
5. Implementar listagem e ações administrativas para aprovar, suspender e rejeitar clínicas.
6. **Adiada:** filtrar serviços de clínicas cadastradas pelo status quando houver uma fonte de catálogo vinculada a esses cadastros; preservar as ofertas mock demonstrativas atuais até lá (EVOL-006).
7. Sincronizar este DoD e `docs/prd/checklist-home-clinicle.md`; executar lint e build e conferir os fluxos ponta a ponta.

##### Critérios de aceite adicionais

* [x] O rodapé da landing oferece o link simples "Acesso administrativo" em Navegação Rápida, abrindo o modal de credenciais.
* [x] A rota `/admin/clinicas` é acessível somente com sessão mock administrativa.
* [x] O painel lista clínicas cadastradas e permite aprovar, suspender e rejeitar cada uma, persistindo as mudanças mock.
* [ ] Quando a busca consumir serviços de clínicas cadastradas, somente clínicas com `statusAprovacao: 'APROVADO'` terão seus serviços exibidos; o catálogo demonstrativo atual deve continuar disponível para apresentações.
* [x] Cadastro pendente e estados suspenso/rejeitado mantêm acesso ao portal e exibem aviso apropriado.
* [x] A checagem de CNPJ duplicado permanece explicitamente adiada à integração com a base persistida.

##### Contrato definido para o acesso administrativo mock

Contrato definido: o modal da landing valida o usuario `gerir_e_confiar` e a senha `admin500!`; em sucesso grava `gms_admin_authenticated` em `sessionStorage` e navega para `/admin/clinicas`. A rota verifica a sessao e redireciona para `/` quando ausente. A validacao e demonstrativa no frontend, nao seguranca real; autenticacao protegida pertence a etapa backend.

#### Andamento

Etapas 1 (escopo), 2 (entrada admin), 3 (campos jurídicos separados, telefone direto do gestor sem trava do 3º dígito e isolamento do perfil público), 4 (persistência do status e primeira versão do ciclo de 90 dias gratuitos no mock) e 5 (listagem e ações administrativas de moderação) foram concluídas em `2026-11-18` e validadas com `lint_applet` e `compile_applet`. Em `2026-12-17`, a documentação foi revisada para incorporar o ciclo escalonado `90+9` dias + inadimplência de 45 dias, a validação documental manual pelo suporte e o plano inteligente da grade `/admin/clinicas` (ainda pendentes de aplicação no código mock/backend). A etapa 6 permanece adiada: o catálogo público segue com os dados mock demonstrativos até a integração com cadastros reais (`EVOL-006`).

#### Status

A SPEC-05 permanece **EM ANDAMENTO** pelo adiamento da etapa 6 (`EVOL-006`) e pelos critérios da revisão documental de `2026-12-17` (ciclo `90+9+45d`, validação documental manual e plano da grade `/admin/clinicas`), pendentes de implementação em código.

### Acompanhamento posterior (fora do escopo concluído)

- A refatoração de `ClinicSignupPage` para reutilizar `FormField` e `formUtils` está mapeada em `EVOL-007`; a padronização de chamadas assíncronas com TanStack Query está em `EVOL-008`.
- A mensagem de validação do nome fantasia e as alegações quantitativas da visão clínica estão em `EVOL-009`.
- Disparo automático de e-mails de moderação/proposta R$ 99,00 (`EVOL-019`), relatório trimestral de métricas (`EVOL-020`), evolução do painel `/admin/clinicas` (`EVOL-021`) e visualização somente leitura pelo suporte (`EVOL-023` / `SPEC-14`) estão reservados ao Roadmap pós-backend.
