# SPEC-21: Testes de regressão do catálogo e mapa de falhas

- **Status**: CONCLUÍDO
- **Data de Início**: 2026-12-21
- **Data de Conclusão**: 2026-12-21
- **Documento PRD de Referência**: [Paciente §5.13](../prd/checklist-home-patiente.md) e [mapa de regressões](../prd/mapa-regressoes.md)

## 1. Contexto, Rota e Localização

Testar a vitrine pública /?nicho=paciente e o catálogo /paciente/catalogo de ROLE_USUARIO. Configuração de testes, scripts npm, tests/, AGENTS.md e docs/AGENTS.md.

---

## 2. Contrato de Dados & Persistência (Mock First)

Chrome isolado e Vite local. Perfil fictício gms_patient_session com id e fullName string e gms_patient_authenticated igual a "true". Ler ofertas, procedimentos, períodos e planos do mock. Conferir nomes string e totais inteiros. Sem operações de domínio novas ou mudanças de cache.

---

## 3. Reuso Mandatório de Componentes (DRY)

Reusar as duas páginas reais, controles existentes e asserções de navegador. Não duplicar o algoritmo de busca nos testes.

---

## 4. Máquina de Estados & Regras de Interação

Executar npm test para os filtros individuais e interseções, preço inclusivo, ordenação, limpeza e resultados vazios. npm run verify reúne testes, lint e build. Para falhas novas registrar reprodução, consultar o usuário antes da correção e vincular o teste à decisão. PAC-12: usuário decidiu aguardar PostgreSQL. Manter teste de aceitação sem acentos com pendência explícita.

---

## 5. Anti-Escopo (O que NÃO fazer nesta tarefa)

Não alterar resultados, interface, backend, OpenAPI, dados de produção ou dependências de execução. Nenhum defeito pendente pode ser marcado como corrigido.

---

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)

- [x] Conferir filtros nas telas, combinações e restauração. Registrar o caso sem acento separadamente.
- [x] Tornar obrigatória a verificação antes de encerrar implementações e registrar decisões no mapa.
- [x] Executar testes, lint e build.

---

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)

Q1 tipos, Q2 estados e falhas, Q3 fontes e Q4 limites definidos. Quatro respostas afirmativas.

---

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)

- [x] Conferir aceites.
- [x] Atualizar status e data.
- [x] Sincronizar mapa e PRD.

Evidências no PRD do paciente §5.13 e no mapa de regressões. npm run verify concluído com saída 0. REG-001 permanece como falha esperada até a integração com PostgreSQL.
