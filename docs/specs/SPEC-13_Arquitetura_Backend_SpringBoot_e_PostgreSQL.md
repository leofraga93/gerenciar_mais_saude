# SPEC-13: Arquitetura Backend (Spring Boot), Banco PostgreSQL e Integrações Fase 1

- **Status**: PENDENTE
- **Data de Início**: 2026-11-21
- **Última revisão**: 2026-12-22 · OpenAPI v0.5.0, check-in seletivo da SPEC-26.
- **Revisão anterior**: 2026-12-17 (alinhamento com `openapi.yaml` `v0.4.0`: taxa/token por `(order_id, clinic_id)`, validação agregada e beneficiário por exame, bucket privado e tabela `verification_documents`, ciclo comercial `90+9+45d` e tabela `admin_access_logs` da `SPEC-14`)
- **Data de Conclusão**: Em aberto
- **Documento PRD de Referência**: `docs/prd/roadmap-evolucao.md` (`EVOL-002`, `EVOL-014`, `EVOL-015`, `EVOL-016`, `EVOL-019`, `EVOL-021`, `EVOL-022`, `EVOL-023`)
- **Contrato REST Associado**: `docs/api/openapi.yaml` (`v0.5.0`), `docs/specs/SPEC-10_Contrato_de_API.md` e `docs/specs/SPEC-14_Virtualizacao_Somente_Leitura_e_Auditoria_do_Suporte.md`

> **Instrução para a IA/Agente:** Antes de iniciar a implementação do código em `backend/`, audite este documento contra o checklist da Seção 7 e aguarde autorização explícita do desenvolvedor para criar o projeto Spring Boot. Se surgir qualquer divergência de endpoint ou campo, atualize primeiro `docs/api/openapi.yaml` (`AGENTS.md` §9).

---

## 0. Decisões Arquiteturais Consolidadas (ADR)

### ADR 1 — Monorepo com subpasta `backend/` isolada
- O backend **Java 21+ com Spring Boot 3.x** (Maven ou Gradle) será implementado em `backend/` dentro deste mesmo repositório, isolado da raiz Node/Vite (`package.json`, `vite.config.js`, `src/`).
- A raiz permanece 100% exclusiva para o SPA React + Vite (porta `3000`), preservando o build estático e o preview do frontend sem interferência.
- O ambiente de desenvolvimento local usa `backend/docker-compose.yml` com **PostgreSQL 16** (porta `5432`) e **MinIO** (emulador S3 compatível com Cloudflare R2, portas `9000`/`9001`), permitindo rodar a API Spring Boot na IDE (porta `8080`) com zero custo em nuvem.

### ADR 2 — Persistência relacional no PostgreSQL 16 + Flyway
- **Banco único oficial desde a Fase 1**: PostgreSQL 16 com controle de versão de schema via **Flyway** (`backend/src/main/resources/db/migration`). Sem H2 em produção e sem persistência em memória.
- Convenções de tipo SQL:
  - Identificadores de entidade em `UUID` (chave primária gerada no backend), exceto `order_id` no formato anual legível `ORD-AAAA-NNNNNN` (`^ORD-\d{4}-\d{6}$`).
  - Dinheiro sempre em `NUMERIC(12,2)` (Java `BigDecimal`), nunca `FLOAT`/`DOUBLE` para somas ou totais.
  - Carimbos temporais em `TIMESTAMPTZ` (UTC); datas de agendamento em `DATE` e horários em `VARCHAR(5)`/`TIME` no fuso `America/Bahia`.

#### Busca no PostgreSQL 16 — EVOL-024, PAC-12 e REG-001

No planejamento das migrations Flyway do catálogo, implementar e medir a busca textual de nome e preparo. O parâmetro existente `q` de `GET /catalog/offers` inclui também código TUSS. Preservar esse código como texto para pesquisa literal, inclusive zeros iniciais. A decisão de 21/12/2026 adia a correção de acentos para o banco. Manter os nomes originais para exibição.

- [Full Text Search](https://www.postgresql.org/docs/16/textsearch-intro.html) com tokenização, lexemas, `tsvector`, `tsquery` e [índice invertido GIN](https://www.postgresql.org/docs/16/textsearch-indexes.html) para palavras e prefixos. Usar configuração equivalente ao indexar e consultar.
- [unaccent](https://www.postgresql.org/docs/16/unaccent.html) para equivalência com e sem acentos. Para fragmentos no meio de palavras avaliar [pg_trgm](https://www.postgresql.org/docs/16/pgtrgm.html) sobre texto normalizado. O índice textual por lexema sozinho não garante correspondência por trecho arbitrário.
- Verificar disponibilidade das extensões e permissões, sincronização do texto indexado em alterações, custo de escrita e plano de execução com volume representativo. Preservar elegibilidade da oferta, interseção com os demais filtros, ordenação por distância e avaliação e paginação. Não presumir sinônimos, aproximação ortográfica ou ordem livre de termos.
- Validar com PostgreSQL real e [teste REG-001](../../tests/catalogo.spec.js) apontando para a integração HTTP. As duas grafias de “Ressonância Magnética” devem localizar o mesmo exame. Conferir trecho parcial, TUSS, preparo, interseção e ausência de resultados. Só então retirar a marca de falha esperada. Alterações de comportamento público devem ser formalizadas no OpenAPI antes da implementação.

### ADR 3 — Armazenamento seguro de fotos e documentos em Cloudflare R2 (MinIO em dev)
- **Fotos públicas de clínicas** (`POST /clinics/me/photos`) usam Object Storage compatível com S3 (**Cloudflare R2** em produção; **MinIO** no Docker local), via AWS SDK v2 for S3 no Spring Boot. **Nunca** armazenar Base64 ou binário `BYTEA` no PostgreSQL.
- **Regras obrigatórias de segurança e validação (fotos)**:
  - Formatos aceitos: exclusivamente **JPEG/JPG** (`image/jpeg`), **PNG** (`image/png`) e **WebP** (`image/webp`).
  - **SVG (`image/svg+xml`) é estritamente proibido** (prevenção de XSS armazenado).
  - Validação por **assinatura binária real (*magic bytes*)**, nunca confiando apenas na extensão do arquivo ou no header `Content-Type` enviado pelo cliente.
  - Remover metadados EXIF (e/ou reprocessar a imagem limpa) antes de enviar ao bucket.
  - Limite máximo: **5 MB por arquivo** e até **10 fotos por clínica** (`422 VALIDATION_ERROR` ao exceder).
  - Ao excluir uma foto (`DELETE /clinics/me/photos/{photoId}`), remover o registro do PostgreSQL e o objeto correspondente no R2 via `object_key`.
- **Documentos cadastrais privados (clínicas e pacientes)**:
  - Reaproveitar o mesmo Cloudflare R2 (MinIO em dev) com **bucket/prefixo privado** (`STORAGE_PRIVATE_BUCKET`), sem exposição pública direta, para documentos cadastrais (alvará sanitário, CNES, registro técnico/profissional, poderes do signatário e documento de identificação para correção de CPF).
  - Metadados e fila de conferência para `ROLE_ADMIN` ficam na tabela `verification_documents` (`GET /admin/verification-documents`, `PATCH /admin/verification-documents/{documentId}`, download via URL assinada temporária em `GET /admin/verification-documents/{documentId}/download-url`).
  - Documentos privados (14.5): aceitar JPEG/JPG, PNG, WebP e PDF. Validar assinatura binária e tipo real, rejeitar SVG e executáveis. [A DEFINIR] Limite por documento (proposta de 5 MB, distinta do limite vigente para fotos).
  - **[A DEFINIR] Retenção e descarte** — definir prazo por categoria, exceções justificadas, expurgo de cópias e validade das URLs assinadas. Separar credenciamento, identificação temporária para correção de CPF e registros operacionais. Após descarte, impedir acesso ao objeto e manter somente o registro permitido.

### ADR 4 — Localização e geocodificação gratuita (ViaCEP + Nominatim + Cache PostgreSQL)
- **Perfil da clínica (`PUT /clinics/me/profile`)**: ao salvar endereço/CEP, o backend consulta **ViaCEP** (`viacep.com.br`) para normalizar logradouro/bairro/cidade e **Nominatim (OpenStreetMap)** para obter `(latitude, longitude)`, persistindo as coordenadas na tabela `clinics` (com fallback ao centro do bairro/cidade se a rua exata não retornar).
- **Busca pública (`GET /locations/search?q=...`)**:
  1. Consulta primeiro a tabela curada `locations` no PostgreSQL (bairros de Lauro de Freitas e Região Metropolitana de Salvador semeados via Flyway) e o histórico em `geocode_cache` (zero chamada externa quando já conhecido).
  2. Para novos CEPs (8 dígitos) ou endereços livres, consulta ViaCEP + Nominatim (`countrycodes=br`, enviando cabeçalho `User-Agent` identificando o aplicativo e respeitando rate limit de 1 req/s com mutex/bucket), grava o resultado em `geocode_cache` e devolve `{ id, label, latitude, longitude }`.
- **Vitrine (`GET /catalog/offers?lat=...&lng=...`)**: calcula distância real no servidor via fórmula de **Haversine**, ordena por menor distância e, em empate inferior a `0.001 km` (1 metro), por maior avaliação (`rating`).
- **Nota documentada para o front (`SPEC-11`)**: ao abrir a visão Paciente, o front solicitará `navigator.geolocation` com fallback em `Centro - Lauro de Freitas`, oferecerá botão *"Usar minha localização atual"* ao lado da busca livre para terceiros e exibirá nome da clínica, bairro e `distanceKm` nos cards.

### ADR 5 — Agenda dinâmica de 30 minutos e concorrência transacional (`N` vagas configuráveis)
- Os horários disponíveis não são pré-cadastrados dia a dia: `GET /clinics/{clinicId}/availability` gera dinamicamente slots de **30 minutos** dentro das janelas ativas de `operating_days` (`open` .. `close`, excluindo horários já passados no dia corrente em `America/Bahia`).
- **Capacidade configurável por clínica e por serviço**:
  - Cada clínica possui `default_slot_capacity` (`INTEGER >= 1`, padrão `1`) editável no perfil (`ClinicProfileUpdate`).
  - Cada serviço possui `slot_capacity` opcional (`INTEGER >= 1`, `NULL` por padrão); quando preenchido, sobrescreve `default_slot_capacity` da clínica para aquele exame.
- **Trava de concorrência (`SOLICITADO`)**:
  - Ao criar pedido (`POST /orders`), o backend executa transação ACID no PostgreSQL adquirindo lock pessimista/por linha (`SELECT ... FOR UPDATE` na tabela da clínica/serviço ou lock transacional por chave `(clinic_id, selected_date, selected_time_slot)`).
  - Conta os agendamentos ativos no mesmo horário (`status IN ('SOLICITADO', 'CONFIRMADO_CLINICA', 'REALIZADO', 'NAO_COMPARECEU')`). Se `ativos >= capacidade_efetiva`, rejeita atomicamente todo o pedido com `409 SLOT_UNAVAILABLE` e `itemIndex`.
  - Somente a transição para `CANCELADO` libera imediatamente a vaga para outros pacientes.

### ADR 6 — Escopo Financeiro Fase 1 (PIX R$ 5,00 por clínica no pedido e Ciclo 90+9+45d)
- **Taxa do paciente (R$ 5,00 por par `(orderId, clinicId)`)**:
  - Cada clínica distinta dentro de um pedido gera 1 `order_fee` de `R$ 5,00` e, na primeira confirmação daquela clínica, 1 `check_in_token` exclusivo em `order_clinic_tokens`.
  - Na Fase 1, `POST /orders/{orderId}/clinics/{clinicId}/fee/pay` opera por **quitação operacional direta**: valida que a `order_fee` do par `(orderId, clinicId)` pertence ao paciente autenticado e está em `PENDENTE_PAGAMENTO`, altera para `PAGA`, grava `payment_method = 'PIX'`, gera `pix_tx_id` interno e registra `paid_at`, liberando o paciente para novos pedidos caso não haja outra `order_fee` pendente. Isenção administrativa via `POST /admin/order-fees/{orderId}/clinics/{clinicId}/waive`. Emissão de QR Code dinâmico por PSP e webhooks ficam reservados à `EVOL-014` (Fase 2).
- **Ciclo comercial escalonado da clínica (`90+9` dias e inadimplência até 45 dias — `SPEC-05`)**:
  - Na primeira aprovação (`PATCH /admin/clinics/{clinicId}/status` -> `APROVADO`), o backend preenche `trial_started_at = NOW()`, `trial_ends_at = NOW() + 90 days` e `trial_grace_ends_at = NOW() + 99 days`, mantendo `subscription_status = 'TRIAL'`.
  - **Dias 1–90 (`TRIAL`)**: gratuito ilimitado; no dia 90 é gerado relatório individual de evolução.
  - Na janela 91–99, somente o suporte ROLE_ADMIN pode efetivar o cancelamento sem multa via PATCH /admin/clinics/{clinicId}/subscription. Gravar CANCELLED, cancelled_at e cancellation_reason opcional. Preservar acesso aos atendimentos já confirmados. Impedir cobrança no dia 100 e novas reservas, sem alterar approvalStatus.
  - **Dia 100+ (`ACTIVE_SUBSCRIPTION`)**: início da fase paga (**R$ 99,00/mês por unidade**), mediante autorização contratual inicial e ausência de cancelamento.
  - **Inadimplência (`PAST_DUE` → `SUSPENSO`)**: registra `past_due_since`; de 1 a 45 dias corridos de atraso (`PAST_DUE`), novos agendamentos seguem ativos. No **46º dia corrido** (`NOW() >= past_due_since + INTERVAL '45 days'`), o job agendado diário (`00:05 America/Bahia`) + verificação *on-read* transita `subscription_status = 'SUSPENSO'` sem alterar `approval_status`, bloqueando novos agendamentos (`GET /catalog/offers`) e preservando o acesso aos atendimentos já confirmados.
  - Os endpoints operacionais de regularização (`POST /clinics/me/subscription/activate` e `PATCH /admin/clinics/{clinicId}/subscription`) constam no `openapi.yaml` `v0.5.0` sem gateway recorrente na Fase 1; cobrança recorrente automática em gateway e disparo de e-mails ficam reservados à `EVOL-019` (Fase 2).

### ADR 7 — Segurança, Unicidade de Contas, Seed e Admin Inicial
- **JWT e sessão**: assinatura HMAC-SHA256/RSA (`expiresIn = 3600` s). Na web, `accessToken` vive em memória no cliente e `refreshToken` retorna `null`; para `X-Client-Type: MOBILE`, emite e rotaciona `refresh_tokens` persistidos em hash SHA-256 no PostgreSQL.
- **Unicidade de contas (`409 ALREADY_EXISTS`)**:
  - **E-mail**: único por perfil (`UNIQUE (LOWER(email))` em `patients` e `UNIQUE (LOWER(email))` em `clinics`), permitindo que a mesma pessoa física tenha uma conta de Paciente e outra conta de Clínica com o mesmo e-mail se desejar.
  - **CPF**: único na tabela `patients` (`UNIQUE (cpf)` em 11 dígitos normalizados).
  - **CNPJ**: único na tabela `clinics` (`UNIQUE (cnpj)` em 14 dígitos normalizados).
- **Admin inicial**: não existe cadastro público de administrador. Na inicialização, o sistema garante (de forma idempotente) a conta em `admin_users` usando as variáveis `ADMIN_BOOTSTRAP_USERNAME` e `ADMIN_BOOTSTRAP_PASSWORD` (armazenando apenas o hash BCrypt/Argon2).
- **Seed de dados**:
  - **Todos os ambientes (Flyway)**: `insurances`, `standard_procedures` e `locations` iniciais (Lauro de Freitas / Salvador).
  - **Apenas perfil Spring `dev` (`@Profile("dev")`)**: carga idempotente das clínicas demonstrativas aprovadas e serviços iniciais do catálogo para testes locais (produção sobe sem clínicas demonstrativas).

---

## 1. Contexto, Rota e Localização
- **Objetivo da Tarefa**: especificar integralmente a arquitetura do backend Java Spring Boot, a modelagem relacional PostgreSQL + Flyway, a integração com Cloudflare R2 e ViaCEP/Nominatim e as regras de concorrência/segurança para a futura implementação de `EVOL-002` (incluindo suporte à `SPEC-14`).
- **Rota(s) / Base da API**: `/api/v1/*` conforme `docs/api/openapi.yaml` (`v0.5.0`). Nenhuma rota do frontend é alterada nesta SPEC.
- **Arquivo(s) Alvo**:
  - Atualizado previamente (fonte da verdade): `docs/api/openapi.yaml` (`v0.5.0`)
  - Governança sincronizada: `AGENTS.md` e `docs/AGENTS.md` (§1, §4 e §9), `docs/prd/roadmap-evolucao.md`
  - Futuro projeto backend (a ser criado somente após autorização da execução):
    - `backend/pom.xml` (ou `build.gradle`), `backend/docker-compose.yml`, `backend/.env.example`, `backend/Dockerfile`
    - `backend/src/main/java/br/com/gerenciarmaissaude/...` (`config`, `security`, `domain`, `repository`, `service`, `controller`, `integration`)
    - `backend/src/main/resources/db/migration/V1__*.sql` .. `V6__*.sql`
- **Perfil de Acesso (Role)**: `PUBLICO`, `ROLE_USUARIO`, `ROLE_CLINICA`, `ROLE_ADMIN`.

---

## 2. Contrato de Dados & Persistência (PostgreSQL + Flyway)

> **Por que o PostgreSQL precisa desta SPEC além do `openapi.yaml`?**
> O `openapi.yaml` define apenas os DTOs públicos HTTP. Estruturas internas essenciais para segurança, auditoria e atomicidade — como `password_hash`, `refresh_tokens`, `object_key`/`storage_key` do Cloudflare R2, `idempotency_keys`, sequência anual `order_id_sequences`, `order_clinic_tokens`, `token_check_in_attempts`, `geocode_cache`, `verification_documents`, `admin_access_logs`, tipos SQL exatos e índices — residem exclusivamente no PostgreSQL e estão fechadas abaixo.

### 2.1 Definição Completa das Tabelas PostgreSQL

#### 1) `patients`
| Coluna | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID do paciente (vai no claim `sub` do JWT) |
| `full_name` | `VARCHAR(200)` | `NOT NULL` | Nome completo |
| `cpf` | `CHAR(11)` | `NOT NULL, UNIQUE` | Somente 11 dígitos; resposta API mascara `***.XXX.XXX-**` |
| `birth_date` | `DATE` | `NOT NULL` | Mínimo 18 anos validado no cadastro |
| `email` | `VARCHAR(254)` | `NOT NULL` | Índice `UNIQUE (LOWER(email))` no escopo Paciente |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Hash BCrypt/Argon2 (nunca retornado na API) |
| `phone` | `VARCHAR(20)` | `NOT NULL` | Telefone formatado / dígitos |
| `insurance_ids` | `JSONB` | `NOT NULL DEFAULT '["ins-particular"]'` | Array de IDs oficiais (`ins-*`) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Data de criação UTC |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Última atualização UTC |

#### 2) `clinics`
| Coluna | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID da clínica (vai no claim `sub` do JWT) |
| `legal_name` | `VARCHAR(200)` | `NOT NULL` | Razão social |
| `trade_name` | `VARCHAR(200)` | `NOT NULL` | Nome fantasia exibido na vitrine |
| `cnpj` | `CHAR(14)` | `NOT NULL, UNIQUE` | Somente 14 dígitos validados por DV |
| `email` | `VARCHAR(254)` | `NOT NULL` | Índice `UNIQUE (LOWER(email))` no escopo Clínica |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Hash BCrypt/Argon2 |
| `manager_name` | `VARCHAR(200)` | `NOT NULL` | Nome do gestor responsável |
| `manager_phone` | `VARCHAR(20)` | `NOT NULL` | Contato direto do gestor (10 ou 11 dígitos; isolado do público) |
| `referral_code` | `VARCHAR(30)` | `NULL` | Código de indicação opcional |
| `approval_status` | `VARCHAR(40)` | `NOT NULL DEFAULT 'PENDENTE_APROVACAO_ADMIN'` | `PENDENTE_APROVACAO_ADMIN \| APROVADO \| SUSPENSO \| REJEITADO` |
| `subscription_status` | `VARCHAR(30)` | `NOT NULL DEFAULT 'TRIAL'` | `TRIAL \| TRIAL_GRACE_PERIOD \| ACTIVE_SUBSCRIPTION \| PAST_DUE \| SUSPENSO \| CANCELLED` |
| `trial_started_at` | `TIMESTAMPTZ` | `NULL` | Preenchido na primeira aprovação (dia 1 do `TRIAL`) |
| `trial_ends_at` | `TIMESTAMPTZ` | `NULL` | `trial_started_at + INTERVAL '90 days'` (fim do `TRIAL`) |
| `trial_grace_ends_at` | `TIMESTAMPTZ` | `NULL` | `trial_started_at + INTERVAL '99 days'` (fim de `TRIAL_GRACE_PERIOD`) |
| `subscription_activated_at` | `TIMESTAMPTZ` | `NULL` | Data de ativação do plano mensal R$ 99,00/unidade (dia 100+) |
| `past_due_since` | `TIMESTAMPTZ` | `NULL` | Início do atraso (`PAST_DUE`); no 46º dia corrido transita para `SUSPENSO` |
| `authorized_at` | `TIMESTAMPTZ` | `NULL` | Autorização contratual inicial da unidade |
| `cancelled_at` | `TIMESTAMPTZ` | `NULL` | Cancelamento efetivo, conforme definição pendente da SPEC-05 |
| `cancellation_reason` | `VARCHAR(300)` | `NULL` | Motivo voluntário recebido em reason |
| `unpaid_due_at` | `TIMESTAMPTZ` | `NULL` | Vencimento em aberto, distinto do início da inadimplência |
| `monthly_plan_price` | `NUMERIC(12,2)` | `NOT NULL DEFAULT 99.00` | Valor contratual do plano mensal por unidade |
| `commercial_phone` | `VARCHAR(20)` | `NULL` | Telefone comercial público (`/dashboard/perfil`) |
| `whatsapp` | `VARCHAR(20)` | `NULL` | WhatsApp comercial público |
| `commercial_email` | `VARCHAR(254)` | `NULL` | E-mail público do perfil |
| `address_street` | `VARCHAR(200)` | `NULL` | Logradouro |
| `address_number` | `VARCHAR(30)` | `NULL` | Número |
| `address_complement` | `VARCHAR(120)` | `NULL` | Complemento |
| `neighborhood` | `VARCHAR(120)` | `NULL` | Bairro |
| `city` | `VARCHAR(120)` | `NULL` | Cidade |
| `state` | `CHAR(2)` | `NULL` | UF |
| `zip_code` | `VARCHAR(10)` | `NULL` | CEP |
| `reference_point` | `VARCHAR(200)` | `NULL` | Ponto de referência |
| `description` | `TEXT` | `NULL` | Descrição institucional da clínica |
| `latitude` | `DOUBLE PRECISION` | `NULL` | Coordenada geocodificada via ViaCEP + Nominatim |
| `longitude` | `DOUBLE PRECISION` | `NULL` | Coordenada geocodificada via ViaCEP + Nominatim |
| `rating` | `NUMERIC(3,2)` | `NOT NULL DEFAULT 5.00` | Avaliação exibida na ordenação da vitrine |
| `default_slot_capacity` | `INTEGER` | `NOT NULL DEFAULT 1 CHECK (default_slot_capacity >= 1)` | Capacidade padrão simultânea por horário de 30 min |
| `operating_days` | `JSONB` | `NOT NULL` | Array de `OperatingDay` (`seg`..`dom`, `active`, `open`, `close`) |
| `amenities` | `JSONB` | `NOT NULL DEFAULT '[]'` | Lista de comodidades |
| `moderation_reason` | `VARCHAR(300)` | `NULL` | Motivo opcional em rejeição/suspensão/assinatura |
| `status_updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Última alteração de status |
| `registered_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Data de credenciamento |

#### 3) `admin_users`
| Coluna | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Identificador do administrador |
| `username` | `VARCHAR(100)` | `NOT NULL, UNIQUE` | Provisionado via `ADMIN_BOOTSTRAP_USERNAME` |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Hash da senha de `ADMIN_BOOTSTRAP_PASSWORD` |
| `display_name` | `VARCHAR(150)` | `NOT NULL` | Nome exibido no `AuthResponse` |
| `active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Permite desativação sem excluir histórico |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Timestamp UTC |

#### 4) `refresh_tokens` *(exclusivo `X-Client-Type: MOBILE`)*
| Coluna | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID do registro |
| `user_id` | `UUID` | `NOT NULL` | ID do usuário (`patient`, `clinic` ou `admin`) |
| `role` | `VARCHAR(30)` | `NOT NULL` | `ROLE_USUARIO \| ROLE_CLINICA \| ROLE_ADMIN` |
| `token_hash` | `CHAR(64)` | `NOT NULL, UNIQUE` | SHA-256 do refresh token (nunca texto puro) |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Expiração configurável (ex.: 30 dias) |
| `revoked_at` | `TIMESTAMPTZ` | `NULL` | Preenchido na rotação ou no `POST /auth/logout` |
| `replaced_by_token_id` | `UUID` | `NULL` | Cadeia de auditoria de rotação |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Criação UTC |

#### 5) `clinic_photos` *(metadados do Cloudflare R2)*
| Coluna | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID da foto |
| `clinic_id` | `UUID` | `NOT NULL REFERENCES clinics(id) ON DELETE CASCADE` | Clínica dona da imagem |
| `object_key` | `VARCHAR(300)` | `NOT NULL, UNIQUE` | Caminho no bucket R2/MinIO (`clinics/{clinicId}/{id}.{ext}`) |
| `url` | `VARCHAR(600)` | `NOT NULL` | URL pública CDN/R2 retornada para o front |
| `content_type` | `VARCHAR(40)` | `NOT NULL` | `image/jpeg \| image/png \| image/webp` |
| `size_bytes` | `INTEGER` | `NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880)` | Até 5 MB (5.242.880 bytes) |
| `title` | `VARCHAR(120)` | `NOT NULL` | Título descritivo |
| `category` | `VARCHAR(30)` | `NOT NULL` | `FACHADA \| RECEPCAO \| CONSULTORIO \| EXAMES \| ESTRUTURA` |
| `is_cover` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | Capa principal da clínica |
| `uploaded_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Data do upload |

#### 6) `insurances` & 7) `standard_procedures` *(tabelas mestras via Flyway)*
- `insurances`: `id VARCHAR(40) PRIMARY KEY` (`ins-unimed`, `ins-bradesco`, `ins-particular`, etc.), `name VARCHAR(120) NOT NULL`, `active BOOLEAN NOT NULL DEFAULT TRUE`.
- `standard_procedures`: `id VARCHAR(60) PRIMARY KEY`, `name VARCHAR(200) NOT NULL`, `category VARCHAR(30) NOT NULL`, `tuss_code VARCHAR(8) NULL`, `suggested_price NUMERIC(12,2) NOT NULL`, `suggested_insurance_ids JSONB NOT NULL`, `suggested_prep TEXT NOT NULL`, `suggested_duration_minutes INTEGER NOT NULL`.

#### 8) `clinic_services` & 9) `clinic_service_insurances` *(N:N oficial)*
- `clinic_services`: `id UUID PRIMARY KEY`, `clinic_id UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE`, `name VARCHAR(200) NOT NULL`, `category VARCHAR(30) NOT NULL`, `tuss_code VARCHAR(8) NULL`, `price NUMERIC(12,2) NOT NULL CHECK (price > 0)`, `description_prep TEXT NOT NULL`, `duration_minutes INTEGER NOT NULL DEFAULT 30`, `insurance_pricing_notes TEXT NULL`, `commercial_notes TEXT NULL`, `image_url VARCHAR(600) NULL`, `slot_capacity INTEGER NULL CHECK (slot_capacity IS NULL OR slot_capacity >= 1)`, `active BOOLEAN NOT NULL DEFAULT TRUE`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- `clinic_service_insurances`: `service_id UUID NOT NULL REFERENCES clinic_services(id) ON DELETE CASCADE`, `insurance_id VARCHAR(40) NOT NULL REFERENCES insurances(id)`, `PRIMARY KEY (service_id, insurance_id)`.

#### 10) `locations` & 11) `geocode_cache` *(ViaCEP + Nominatim)*
- `locations`: `id VARCHAR(80) PRIMARY KEY`, `label VARCHAR(200) NOT NULL`, `aliases TEXT NOT NULL`, `latitude DOUBLE PRECISION NOT NULL`, `longitude DOUBLE PRECISION NOT NULL`, `curated BOOLEAN NOT NULL DEFAULT TRUE`.
- `geocode_cache`: `query_normalized VARCHAR(200) PRIMARY KEY`, `zip_code CHAR(8) NULL`, `label VARCHAR(250) NOT NULL`, `latitude DOUBLE PRECISION NOT NULL`, `longitude DOUBLE PRECISION NOT NULL`, `provider VARCHAR(40) NOT NULL`, `cached_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.

#### 12) `order_id_sequences`, 13) `orders`, 14) `order_clinic_tokens`, 15) `appointments` & 16) `order_fees`
- `order_id_sequences`: `year INTEGER PRIMARY KEY`, `last_value INTEGER NOT NULL DEFAULT 0` (atualizada atomicamente via `INSERT ... ON CONFLICT (year) DO UPDATE SET last_value = order_id_sequences.last_value + 1 RETURNING last_value` para gerar `ORD-AAAA-NNNNNN`).
- `orders`: `order_id VARCHAR(16) PRIMARY KEY`, `patient_id UUID NOT NULL REFERENCES patients(id)`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`. *(Os campos de token foram movidos para `order_clinic_tokens`.)*
- `order_clinic_tokens` *(tabela normalizada adotada em vez de duplicar `check_in_token` em `appointments`)*: `id UUID PRIMARY KEY`, `order_id VARCHAR(16) NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE`, `clinic_id UUID NOT NULL REFERENCES clinics(id)`, `check_in_token CHAR(6) NOT NULL UNIQUE`, `token_issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `UNIQUE (order_id, clinic_id)`.
- `appointments`:
  - `id UUID PRIMARY KEY`, `order_id VARCHAR(16) NOT NULL REFERENCES orders(order_id)`, `patient_id UUID NOT NULL REFERENCES patients(id)`, `clinic_id UUID NOT NULL REFERENCES clinics(id)`, `service_id UUID NOT NULL REFERENCES clinic_services(id)`.
  - Snapshots imutáveis da oferta no momento do pedido: `exam_name VARCHAR(200) NOT NULL`, `category VARCHAR(30) NOT NULL`, `description_prep TEXT NOT NULL`, `payment_type VARCHAR(20) NOT NULL` (`PARTICULAR | CONVENIO`), `insurance_id VARCHAR(40) NULL REFERENCES insurances(id)`, `insurance_card_number VARCHAR(60) NULL` *(obrigatório quando `payment_type = 'CONVENIO'`)*, `insurance_card_expiry_date DATE NULL` *(obrigatório quando `payment_type = 'CONVENIO'`; erro por item em 200 na pré-validação e bloqueio `422 INSURANCE_CARD_EXPIRED` na criação se `< selected_date`)*, `price NUMERIC(12,2) NOT NULL` (`0.00` quando `CONVENIO`).
  - Beneficiário em appointments: beneficiary_type VARCHAR(11) NOT NULL DEFAULT 'SELF' com valores SELF ou THIRD_PARTY. Para SELF manter os demais campos de beneficiário nulos. Para THIRD_PARTY exigir beneficiary_name VARCHAR(200) com duas palavras ou mais, beneficiary_birth_date DATE sem idade mínima e beneficiary_authorized BOOLEAN verdadeiro. Opcionais beneficiary_cpf CHAR(11) e beneficiary_relationship VARCHAR(40). Validar os campos condicionais também no banco, incluindo a presença dos obrigatórios.
  - Preservar titular como paciente da conta. Não retornar CPF bruto. Mapear para beneficiaryCpfMasked na leitura e apresentar nome do beneficiário por linha de check-in. EVOL-022 poderá acrescentar dependent_id UUID NULL sem modificar registros históricos.
  - Agendamento e máquina `SPEC-09`: `selected_date DATE NOT NULL`, `selected_time_slot CHAR(5) NOT NULL`, `selected_period VARCHAR(10) NOT NULL`, `status VARCHAR(30) NOT NULL` (`SOLICITADO | CONFIRMADO_CLINICA | REALIZADO | NAO_COMPARECEU | CANCELADO`), `cancelled_by VARCHAR(20) NULL`, `cancel_reason VARCHAR(300) NULL`, `checked_in_at TIMESTAMPTZ NULL`, `check_in_method VARCHAR(20) NULL`, `patient_attendance VARCHAR(20) NULL`, `attendance_dispute BOOLEAN NOT NULL DEFAULT FALSE`, `charged_amount NUMERIC(12,2) NULL`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
  - **Índices de concorrência/agenda**: `CREATE INDEX idx_appointments_slot_active ON appointments (clinic_id, selected_date, selected_time_slot) WHERE status <> 'CANCELADO';` e `CREATE INDEX idx_appointments_patient_order ON appointments (patient_id, order_id);`.
- `order_fees`: `id UUID PRIMARY KEY`, `order_id VARCHAR(16) NOT NULL REFERENCES orders(order_id)`, `clinic_id UUID NOT NULL REFERENCES clinics(id)`, `patient_id UUID NOT NULL REFERENCES patients(id)`, `fee_amount NUMERIC(12,2) NOT NULL DEFAULT 5.00`, `status VARCHAR(30) NOT NULL` (`AGUARDANDO_CONFIRMACAO | PENDENTE_PAGAMENTO | PAGA | ISENTA`), `payment_method VARCHAR(20) NULL`, `pix_tx_id VARCHAR(80) NULL`, `paid_at TIMESTAMPTZ NULL`, `waived_reason VARCHAR(300) NULL`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`, `UNIQUE (order_id, clinic_id)`.

#### 17) `token_check_in_attempts` & 18) `idempotency_keys`
- `token_check_in_attempts`: `clinic_id UUID PRIMARY KEY REFERENCES clinics(id) ON DELETE CASCADE`, `consecutive_failures INTEGER NOT NULL DEFAULT 0`, `locked_until TIMESTAMPTZ NULL`, `updated_at TIMESTAMPTZ NOT NULL`.
- `idempotency_keys`: `id UUID PRIMARY KEY`, `patient_id UUID NOT NULL REFERENCES patients(id)`, `idempotency_key VARCHAR(80) NOT NULL`, `request_hash CHAR(64) NOT NULL`, `response_order_id VARCHAR(16) NULL REFERENCES orders(order_id)`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `UNIQUE (patient_id, idempotency_key)`.

#### 19) `verification_documents` *(documentos cadastrais privados — Cloudflare R2/MinIO)*
| Coluna | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID do documento |
| `owner_type` | `VARCHAR(20)` | `NOT NULL` | `CLINIC \| PATIENT` |
| `owner_id` | `UUID` | `NOT NULL` | ID da clínica ou do paciente titular |
| `doc_type` | `VARCHAR(40)` | `NOT NULL` | `ALVARA_SANITARIO \| CNES \| REGISTRO_TECNICO \| PODERES_SIGNATARIO \| DOC_IDENTIFICACAO_CPF` |
| `storage_key` | `VARCHAR(300)` | `NOT NULL, UNIQUE` | Caminho no bucket/prefixo privado R2/MinIO |
| `status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'PENDING'` | `PENDING \| APPROVED \| REJECTED \| EXPIRED` |
| `reviewed_by` | `UUID` | `NULL REFERENCES admin_users(id)` | Administrador que analisou o documento |
| `rejection_reason` | `VARCHAR(300)` | `NULL` | Motivo em caso de rejeição |
| `expires_at` | `DATE` | `NULL` | Validade do documento (ex.: alvará sanitário) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Data de envio UTC |

- **Índice**: `CREATE INDEX idx_verification_documents_owner_status ON verification_documents (owner_type, owner_id, status);`.

#### 20) `admin_access_logs` *(auditoria LGPD — `SPEC-14`)*
| Coluna | Tipo PostgreSQL | Restrições / Default | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID do registro de auditoria |
| `admin_id` | `UUID` | `NOT NULL REFERENCES admin_users(id)` | Administrador (`ROLE_ADMIN`) que abriu a visualização |
| `target_type` | `VARCHAR(20)` | `NOT NULL` | `PATIENT \| CLINIC` |
| `target_id` | `UUID` | `NOT NULL` | ID do paciente ou clínica visualizado |
| `reason` | `VARCHAR(300)` | `NOT NULL` | Motivo obrigatório do atendimento de suporte |
| `ip` | `INET` | `NOT NULL` | Serializar como string na API. Endereço IP (IPv4/IPv6) de origem |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Timestamp UTC do acesso |

- **Índice**: `CREATE INDEX idx_admin_access_logs_target_created ON admin_access_logs (target_type, target_id, created_at DESC);`.

### 2.2 Plano de Migrations Flyway & Variáveis de Ambiente
- **Migrations estruturais (todos os ambientes)**:
  - `V1__identity_and_auth.sql`: `patients`, `clinics`, `admin_users`, `refresh_tokens`, índices de unicidade por perfil/CPF/CNPJ.
  - `V2__catalog_and_storage.sql`: `insurances`, `standard_procedures`, `clinic_services`, `clinic_service_insurances`, `clinic_photos`.
  - `V3__locations_and_geocode_cache.sql`: `locations` + seed RMS + `geocode_cache`.
  - `V4__orders_appointments_and_fees.sql`: `order_id_sequences`, `orders`, `order_clinic_tokens`, `appointments` (com índice parcial de vaga ativa e campos de carteirinha), `order_fees` (`UNIQUE (order_id, clinic_id)`), `token_check_in_attempts`, `idempotency_keys`.
  - `V5__verification_documents_and_admin_logs.sql`: `verification_documents` e `admin_access_logs`.
  - `V6__seed_master_catalog.sql`: carga oficial dos convênios (`insurances`) e catálogo padrão (`standard_procedures`).
- **Seed demonstrativo (`dev` apenas)**: executado por `CommandLineRunner`/`Flyway` em `classpath:db/seed-dev` apenas quando `spring.profiles.active=dev`, populando clínicas aprovadas e ofertas equivalentes ao catálogo demonstrativo.
- **Variáveis obrigatórias (`backend/.env.example`)**: `DB_URL`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `JWT_EXPIRES_IN_SECONDS=3600`, `ADMIN_BOOTSTRAP_USERNAME`, `ADMIN_BOOTSTRAP_PASSWORD`, `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_PRIVATE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`, `STORAGE_PUBLIC_BASE_URL`, `GEOCODING_USER_AGENT`.

### 2.3 Impacto no Frontend (`TanStack Query` / Hooks)
- **Nesta SPEC**: nenhum hook ou componente do frontend é alterado. Os Query Keys existentes (`['appointments']`, `['patient', 'appointments', patientId]`, `['patient', 'profile']`, `['patient', 'order-fees', patientId]`, `['landing', 'registered-profiles']`) ficam preservados para a camada adaptadora (`SPEC-11`).

---

## 3. Reuso & Padrões Arquiteturais (DRY)
- **Máquina de estados única**: a classe de domínio do backend espelha integralmente as transições e validações puras de `src/services/appointmentStateMachine.js` e `SPEC-09`.
- **Respostas de erro RFC 7807 (`Problem.code`)**: o `GlobalExceptionHandler` emite sempre `application/problem+json` com os códigos mapeados para o frontend renderizar via `Toast.jsx` e `FormField.jsx` (`fieldErrors`).
- **Zero emojis**: proibido retornar emojis em mensagens de API, logs voltados ao cliente ou textos padrão.

---

## 4. Máquina de Estados, Concorrência & Segurança
- **Validação de carteirinha do convênio (`POST /orders` e `POST /orders/validate`)**:
  - Quando `paymentType === 'CONVENIO'`, exigir `insuranceCardNumber` (`<= 60` chars) e `insuranceCardExpiryDate` (`YYYY-MM-DD`).
  - Em POST /orders/validate, avaliar todo o carrinho estruturalmente válido sem gravação. Retornar 200 OrderValidationResult com valid global e items[].index, valid e errors[] (code e message). Carteirinha anterior ao exame gera INSURANCE_CARD_EXPIRED por item. Igualdade é aceita. Reservar 422 à estrutura inválida. POST /orders revalida e rejeita o lote vencido com 422 INSURANCE_CARD_EXPIRED e itemIndex. Conflitos de vaga e pendências retornam 409 na criação.
- **Reserva e liberação de vagas com `N` capacidade**:
  1. Em `POST /orders`, para cada item do carrinho o backend valida oferta ativa, unidade elegível pela mesma regra da vitrine, ausência de `order_fees` em `PENDENTE_PAGAMENTO` (`409 FEE_PAYMENT_PENDING`), ausência de pendência de comparecimento (`409 ATTENDANCE_PENDING`) e validade da carteirinha (`422 INSURANCE_CARD_EXPIRED`).
  2. Obtém lock pessimista sobre a clínica (`SELECT * FROM clinics WHERE id = :clinicId FOR UPDATE`) para serializar reservas concorrentes naquela clínica dentro da transação.
  3. Calcula capacidade efetiva: `COALESCE(service.slot_capacity, clinic.default_slot_capacity)`.
  4. Verifica se o horário pertence a um `OperatingDay` ativo em múltiplos de 30 minutos e conta agendamentos `status <> 'CANCELADO'` para `(clinic_id, selected_date, selected_time_slot)`. Se `count >= capacity`, faz rollback de todo o lote retornando `409 SLOT_UNAVAILABLE` com `itemIndex`.
  5. Cria 1 registro `order_fees` (`AGUARDANDO_CONFIRMACAO`, `5.00`) para cada `clinic_id` distinto presente no pedido. O `check_in_token` em `order_clinic_tokens` é emitido na primeira confirmação daquele par `(order_id, clinic_id)`.
- **Upload de fotos (`POST /clinics/me/photos`)**:
  - Verifica se clínica já possui 10 fotos; lê cabeçalho binário real (*magic bytes*) aceitando só JPEG (`FF D8 FF`), PNG (`89 50 4E 47`) e WebP (`52 49 46 46 .... 57 45 42 50`); re-codifica/remove EXIF; grava no bucket R2/MinIO e persiste metadados no PostgreSQL.
- **Recepção seletiva (SPEC-26, D02-C)**. POST /clinics/me/check-in/preview resolve o par por JWT da clínica e token, sem gravar chegada. Projetar somente CheckInCandidate, sem CPF, telefone, carteirinha ou token. Distinguir SELF e THIRD_PARTY pelo beneficiário de cada agendamento.
  - POST /clinics/me/check-in revalida o vínculo e os estados sob transação. Bloquear linhas em ordem estável de ID, validar a seleção inteira e só então atualizar. Rejeitar duplicidade de appointmentId mesmo com ações diferentes. Uma corrida não pode sobrescrever checkedInAt nem efetivar apenas parte do lote. Testar prévia desatualizada e rollback.
  - CHECK_IN registra TOKEN em confirmado sem chegada. REVERSE_NO_SHOW registra MANUAL_REVERSAL, REALIZADO e attendanceDispute apenas no item explicitamente revertido. Não consumir o token do grupo, alterar outras datas ou beneficiários sem seleção, nem modificar taxas. Retornar apenas itens alterados. Não registrar corpo, credencial ou dados pessoais em logs.
  - D01-A e D03-A são exclusivos do mock. Não introduzir contas de demonstração ou importação de localStorage no banco de produção.
- **Tentativas de check-in nas duas operações por token**:
  - 5 tentativas consecutivas inválidas por clínica gravam `locked_until = NOW() + INTERVAL '15 minutes'` (ou desbloqueio manual), respondendo `423 TOKEN_LOCKED`.
- **Ciclo comercial escalonado (`90+9` dias e inadimplência até 45 dias)**:
  - Aprovação inicial (`PENDENTE_APROVACAO_ADMIN` -> `APROVADO`) fixa `trial_started_at`, `trial_ends_at (+90 dias)` e `trial_grace_ends_at (+99 dias)`.
  - Scheduler diário (`00:05 America/Bahia`) + verificação *on-read*:
    - Dia 90: aciona geração do relatório individual de evolução e, após `trial_ends_at`, transita `TRIAL` -> `TRIAL_GRACE_PERIOD`.
    - Dia 100 (`NOW() >= trial_grace_ends_at`): havendo autorização contratual inicial e ausência de cancelamento, transita `TRIAL_GRACE_PERIOD` -> `ACTIVE_SUBSCRIPTION` (R$ 99,00/mês por unidade).
    - Inadimplência: `PAST_DUE` grava `past_due_since` e permite reservas nas unidades aprovadas por 45 dias corridos; no **46º dia corrido** (`NOW() >= past_due_since + INTERVAL '45 days'`), transita `subscription_status = 'SUSPENSO'` sem alterar a moderação (ocultando de `GET /catalog/offers`, preservando acesso aos atendimentos já confirmados).
  - `POST /clinics/me/subscription/activate` e `PATCH /admin/clinics/{clinicId}/subscription` respeitam autorização, cancelamento e data. Regularizar a assinatura preserva a moderação administrativa.
- **Auditoria de visualização somente leitura (`SPEC-14`)**:
  - `POST /admin/support-views` valida `ROLE_ADMIN` e `reason` obrigatório, grava em `admin_access_logs` com `ip` de origem e devolve snapshot `readOnly: true` sem emitir JWT de impersonação com escrita e sem expor `checkInToken`.

> **Origem das decisões (2026-12-17):** Decisões de alinhamento (`2026-12-17`) + `SPEC-13` + `Base_de_Conhecimento_GMS_2026.pdf` (Seção 03 pág. 6, Seção 08 pág. 9, Seção 09 pág. 10, Seção 11 pág. 11).

---

## 5. Anti-Escopo (O que NÃO fazer nesta entrega e na Fase 1)
- [ ] **NÃO** criar código Java, `pom.xml`, `docker-compose.yml` ou alterar arquivos em `src/` e `package.json` nesta entrega documental.
- [ ] **NÃO** integrar PSP/gateway PIX real ou webhooks bancários na Fase 1 (reservado a `EVOL-014`).
- [ ] **NÃO** integrar gateway de cobrança recorrente para R$ 99,00/mês nem envio automático de e-mails SMTP na Fase 1 (reservado a `EVOL-019`).
- [ ] **NÃO** implementar envio trimestral analítico (`EVOL-020`), evolução multi-clínica completa do painel Admin (`EVOL-021`) nem cadastro formal de dependentes (`EVOL-022`).
- [ ] **NÃO** implementar modo `FULL_AMOUNT`, repasse ou estorno (`EVOL-017`).
- [ ] **NÃO** implementar Google Auth, WhatsApp (`EVOL-005` / `SPEC-07`) ou Chatbot **Zelo** (`EVOL-018`).
- [ ] **NÃO** armazenar imagens ou documentos em `BYTEA`/Base64 no PostgreSQL nem aceitar upload `SVG`.
- [ ] **NÃO** emitir token JWT de impersonação com poder de escrita no modo visualização de suporte (`SPEC-14`).
- [ ] **NÃO** sobrescrever `docs/specs/TEMPLATE_SPEC.md`.

---

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)
*(Verificáveis quando a execução do projeto `backend/` for autorizada e concluída)*
- [ ] Subpasta `backend/` sobe PostgreSQL 16 + MinIO via `docker-compose.yml` e API Spring Boot na porta `8080` sem afetar o build/dev do frontend na raiz.
- [ ] Todas as migrations Flyway (`V1`..`V6`, 20 tabelas) executam limpas em banco vazio; seed de clínicas demo executa somente com perfil `dev`.
- [ ] `POST /clinics/me/photos` aceita JPEG/PNG/WebP até 5 MB (máx. 10 fotos) validados por magic bytes, bloqueia SVG (`422`) e persiste no MinIO/Cloudflare R2 mantendo apenas metadados/URL no PostgreSQL.
- [ ] Documentos cadastrais privados (`verification_documents`) aceitam JPEG, PNG, WebP e PDF com validação binária, rejeitam SVG, são gravados em bucket/prefixo privado R2/MinIO e revisados por `ROLE_ADMIN` via fila e URL assinada.
- [ ] `GET /locations/search` e `PUT /clinics/me/profile` resolvem CEPs/endereços via ViaCEP + Nominatim com cache em `geocode_cache`, e `GET /catalog/offers` ordena por Haversine usando somente serviços ativos com `approval_status = 'APROVADO' AND subscription_status IN ('TRIAL', 'TRIAL_GRACE_PERIOD', 'ACTIVE_SUBSCRIPTION', 'PAST_DUE')`.
- [ ] Testar retorno 200 com carteirinha vencida e horário indisponível em índices distintos. Verificar 422 estrutural na pré-validação e 422 por vencimento na criação, sem gravação parcial.
- [ ] Um item do titular e outro de terceiro na mesma clínica geram juntos uma taxa de R$ 5 e um token após confirmação. O titular recebe notificações, confirma, paga e apresenta o token. No check-in, destacar o nome de quem fará cada exame.
- [ ] Confirmar seleção parcial com dados de titular e terceiro em datas distintas. Validar token cruzado, repetição, duas confirmações concorrentes, falha integral do lote e bloqueio isolado por clínica.
- [ ] `POST /orders` garante idempotência (`Idempotency-Key`), gera `ORD-AAAA-NNNNNN`, cria 1 `order_fees` por par `(order_id, clinic_id)`, bloqueia `FEE_PAYMENT_PENDING` / `ATTENDANCE_PENDING` e respeita concorrência transacional para `slotCapacity` configurável (`N` vagas por slot de 30 min, reservando em `SOLICITADO` e liberando em `CANCELADO`).
- [ ] Primeira confirmação de cada par `(order_id, clinic_id)` gera `check_in_token` único em `order_clinic_tokens`; `POST /orders/{orderId}/clinics/{clinicId}/fee/pay` executa quitação operacional direta em `PENDENTE_PAGAMENTO` -> `PAGA`.
- [ ] Ciclo comercial `90+9+45d` (`TRIAL` -> `TRIAL_GRACE_PERIOD` -> `ACTIVE_SUBSCRIPTION` -> `PAST_DUE` -> `SUSPENSO` no 46º dia corrido) funciona no scheduler e *on-read*, preservando acesso aos atendimentos já confirmados e aceitando reativação operacional via `POST /clinics/me/subscription/activate` ou `PATCH /admin/clinics/{clinicId}/subscription`. Testar também o ramo TRIAL_GRACE_PERIOD → CANCELLED sem alterar o credenciamento.
- [ ] `POST /admin/support-views` registra obrigatoriamente em `admin_access_logs` e retorna apenas snapshot `readOnly: true` (sem JWT de impersonação e sem `checkInToken`).
- [ ] Testes de integração (Testcontainers PostgreSQL) passam validando concorrência, máquinas de estado `SPEC-09`, check-in `423`, `422 INSURANCE_CARD_EXPIRED`, unicidade de contas (`409`), auditoria `admin_access_logs` e segurança por role.
- [ ] Contrato `docs/api/openapi.yaml` (`v0.5.0`+) passa em Spectral sem erros e confere 100% com os controllers Spring Boot.

---

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)
1. *Os campos de entrada, colunas SQL e seus tipos estão 100% claros?* **PARCIAL** — as 20 tabelas, colunas, constraints, índices e endpoints do `openapi.yaml` `v0.5.0` estão especificados; há itens `[A DEFINIR]` pontuais listados abaixo antes da codificação desses submódulos.
2. *As mensagens de erro e códigos HTTP foram especificados?* **SIM** — RFC 7807 (`Problem.code`), códigos `401`, `403`, `404`, `409`, `422` (incluindo `INSURANCE_CARD_EXPIRED`) e `423 TOKEN_LOCKED` fechados.
3. *A estratégia de persistência local/dev, seed e storage foi informada?* **SIM** — Docker (`PostgreSQL 16` + `MinIO`), Cloudflare R2 (público + privado) em produção, ViaCEP + Nominatim com cache em banco e seed `dev`-only + Admin por env.
4. *O escopo está livre de termos vagos?* **SIM** — anti-escopo explícito separa Fase 1 operacional das futuras `EVOL-014`, `EVOL-017`, `EVOL-019`, `EVOL-020`, `EVOL-021` e `EVOL-022`.

**Pendências `[A DEFINIR]` registradas para confirmação antes de codificar os respectivos módulos:**
- [A DEFINIR] Tamanho máximo e prazos de descarte dos documentos privados conforme ADR 3.
- [A DEFINIR] Momento de efetivação, solicitações ainda não confirmadas e reativação após CANCELLED (SPEC-05).
- [A DEFINIR] Dia 100 sem autorização, cálculo de `past_due_since` a partir de `unpaid_due_at`. Não cobrar sem autorização. Ver SPEC-05.

- [A DEFINIR] Procedimento de comprovação para menores (SPEC-06).
- Detalhes LGPD de `admin_access_logs` (prazo de retenção) e telas iniciais da `SPEC-14`.

**Dependências declaradas (não são lacunas de definição):** o início da codificação em `backend/` requer autorização explícita em turno próprio (`AGENTS.md` §1); as melhorias de UX de localização no frontend (`navigator.geolocation`, botão *"Usar minha localização atual"* e exibição clínica/bairro/`distanceKm` nos cards da vitrine) estão registradas no roadmap para execução na frente frontend (`SPEC-11`).

---

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir a Implementação do Backend)
- [ ] 1. Marcar todos os checkboxes de Critérios de Aceite (Seção 6) como `[x]`.
- [ ] 2. Alterar o cabeçalho desta spec para `Status: CONCLUÍDO` com a data de conclusão.
- [ ] 3. Atualizar `docs/prd/roadmap-evolucao.md` marcando `EVOL-002`, `EVOL-006`, `EVOL-015` e `EVOL-016` como concluídos e sincronizar `docs/specs/SPEC-05_Credenciamento_Completo_da_Clínica_Moderação_Administrativa.md` (etapa 6 / `EVOL-006`).
- [ ] 4. Confirmar paridade final com `docs/api/openapi.yaml` e validação verde de build/testes do backend e frontend (`npm run lint` + `npm run build`).
