# SPEC-16: Carregamento por rota e custo dos plugins de build

- **Status**: CONCLUÍDO
- **Data de Início**: 2026-12-18
- **Data de Conclusão**: 2026-12-18
- **Documento PRD de Referência**: [Roadmap, EVOL-004](../prd/roadmap-evolucao.md)

## 1. Contexto, Rota e Localização
Reduzir o JS inicial e o trabalho de transformação em src/App.jsx, src/pages/LandingPage.jsx, vite.config.js e src/index.css. Preservar a landing pública, /sobre, /cadastro-clinica, /cadastro-paciente, /paciente/inicio, /admin/clinicas e /dashboard com agenda, servicos, financeiro e perfil, para os mesmos perfis.

## 2. Contrato de Dados & Persistência (Mock First)
Sem entrada de negócio, mock, mutação ou chave de cache adicional. Cada importação dinâmica retorna uma promessa de módulo com componente React padrão. Medir JS minificado em kB decimais, gzip e quantidade de módulos no build de produção.

## 3. Reuso Mandatório de Componentes (DRY)
- [x] Reutilizar BrowserRouter, Routes, AdminRoute, ClinicShell e plugins instalados. Usar lazy e Suspense com estado de espera acessível.

## 4. Máquina de Estados & Regras de Interação
Manter a landing inicial disponível. Carregar as visões de paciente e clínica somente na seleção do nicho, e o carrinho ao abrir. Em navegação carregar a página sob demanda, exibir “Carregando página…” enquanto aguarda e preservar os guards. Não alterar o tratamento de erros existente. Restringir varredura de estilos às fontes de UI e evitar transformar reexportações não usadas quando suportado pelo build local.

## 5. Anti-Escopo (O que NÃO fazer nesta tarefa)
- [x] Não elevar limites, silenciar diagnósticos, instalar dependências, mudar URLs, dados, papéis ou contratos.

## 6. Critérios de Aceite Fechados (DoD - Definition of Done)
- [x] Entrada menor que 500 kB e redução de módulos frente a 710,20 kB, 193,16 kB gzip e 1.925 módulos. Registrar avisos e medidas.
- [x] Verificar rotas no navegador e proteção administrativa, lint e build.

## 7. Checklist do Gatekeeper (Auto-auditoria da IA antes de codificar)
1. Tipos claros? Sim, módulos React.
2. Espera e erros definidos? Sim, §4.
3. Fonte e cache? Não se aplicam a dados de negócio.
4. Limites definidos? Sim, §§5–6.

## 8. Fechamento de Ciclo & Rastreabilidade (Obrigatório ao Concluir)
- [x] Registrar resultados, status e data nesta SPEC e no roadmap.

**Validação em 18/12/2026.** A entrada caiu de 710,20 kB para 232,62 kB no arquivo principal. Somando as 29 referências JS do HTML inicial, o total ficou em 478,13 kB minificados (148,26 kB gzip somado por arquivo, ante 193,16 kB). Redução inicial de 32,7% em bytes minificados. Não equivale ao custo de visitar todas as páginas.

O build passou de 1.925 para 205 módulos transformados com a otimização experimental lazyBarrel do Rolldown e varredura do Tailwind restrita a src e index.html. Conferir essa opção ao atualizar o Vite. Manter o limite padrão de 500 kB. O diagnóstico PLUGIN_TIMINGS variou entre execuções e não apareceu na última medição local. Reavaliar tempos se o aviso voltar.

Lint e build com saída 0. No Chrome 159 em preview local foram abertas as páginas públicas, os dois nichos, os dois cadastros, o portal do paciente, a lista de exames e as cinco rotas da clínica. O acesso administrativo sem sessão retornou à landing e com sessão de teste abriu a moderação.
