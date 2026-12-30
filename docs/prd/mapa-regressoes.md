# Mapa de regressões

Processo permanente em [AGENTS.md §8.1](../../AGENTS.md). Este mapa complementa o PRD de cada área e preserva os IDs originais. Usar um registro por causa e reabrir o mesmo registro se o defeito voltar.

## Como registrar

1. Atribuir REG-NNN, data e estado. Vincular a SPEC, o PRD e a área afetada.
2. Descrever ambiente, dados fictícios, passos, comportamento observado e impacto.
3. Registrar a pergunta, a resposta do usuário, data, resultado esperado e condição de retomada. Enquanto faltar uma definição, marcar **Aguardando decisão**.
4. Identificar arquivo e nome do teste, evidência da falha anterior e intervenção autorizada. Usar **Em correção** ou **Adiado por decisão** quando aplicável.
5. Registrar a execução específica e a verificação completa. Usar **Corrigido** após comprovação ou **Reaberto** em caso de recorrência. Manter o histórico anterior.

## REG-001 · PAC-12 · Busca sem acentos

**Adiado por decisão em 21/12/2026.** [PRD do paciente §5.12](checklist-home-patiente.md) e [SPEC-21](../specs/SPEC-21-regressao-catalogo.md).

No catálogo público, pesquisar “Ressonância Magnética” exibe “Ressonância Magnética de Crânio”. Remover os acentos da consulta retorna zero resultados e dificulta encontrar o exame.

O usuário decidiu aguardar o PostgreSQL, registrar a limitação e preparar o teste sem alterar a busca atual. Retomar na integração do catálogo com a API. Ver EVOL-024 e [SPEC-13, ADR 2](../specs/SPEC-13_Arquitetura_Backend_SpringBoot_e_PostgreSQL.md). O caso de aceitação futuro compara as duas grafias para o mesmo exame. Ordem livre de palavras e tolerância a erros de digitação ainda não foram decididas.

[Teste REG-001](../../tests/catalogo.spec.js) executado em Chrome isolado. O controle com acentos, o preenchimento e o estado vazio são verificados antes da falha esperada. Se a versão sem acentos passar a encontrar o exame correto, revisar a decisão, retirar a marca de falha esperada e manter a asserção. Resultados indevidos continuam quebrando a suíte.

## REG-002 · PAC-20 · Cartão de token em 360 px

**Corrigido · [SPEC-22](../specs/SPEC-22-token-responsivo.md).** [PRD do paciente §5.12](checklist-home-patiente.md). Em 21/12/2026, com token ativo no perfil de demonstração, a página ocupou 429 px em janela de 360 px. A barra superior permaneceu dentro da tela. Decisão do usuário em 21/12/2026: colocar token e cópia abaixo dos dados do pedido em telas estreitas. O [teste REG-002](../../tests/token.spec.js) registrou 429 px antes da correção. Após a alteração, a página cabe em 360 px e a disposição horizontal continua em 1280 px. A chamada de cópia enviou os seis caracteres ao substituto da área de transferência. Teste isolado e npm run verify passaram em 21/12/2026. A geração do token permaneceu intacta.

## REG-003 · Automação dos filtros

**Corrigido · 21/12/2026.** Na primeira execução da SPEC-21, selecionar “Unimed” ou uma categoria por texto também encontrava os rótulos dos cards. O cenário aprovado pede interação com o botão do filtro. A automação agora seleciona o botão pelo papel e nome, permitindo o contador entre parênteses. Cobertura no teste de categorias e planos e nos cruzamentos em tests/catalogo.spec.js. Os seis testes funcionais do catálogo passaram na verificação final. Nenhum componente de catálogo alterado.

## REG-004 · PAC-20 · Token e taxa compartilhados entre clínicas no mock

**CORRIGIDA NO MOCK · 23/12/2026 · 1.5.4.10.** [Matriz da SPEC-26](../specs/SPEC-26-integridade-pedidos-tokens-taxas-clinica.md) e [roteiro](roteiro-homologacao-spec-26.md). A1+A2+B1 aprovado nas duas ordens. Isolamento de taxas, tokens, check-in e receitas validado em 360 e 1280 px. npm run verify aprovado com a única falha esperada REG-001. O complemento de pedidos enviados permanece separado.

**22/12/2026 · Etapa 1.5.4.** [SPEC-26, §§6–7](../specs/SPEC-26-integridade-pedidos-tokens-taxas-clinica.md) e [PRD §5.19](checklist-home-patiente.md). Gatekeeper inicialmente bloqueado, depois aprovado com D01-A, D02-C e D03-A. Naquele bloco, REG-004 permanecia aberta. Bloco 1 concluído. Em tests/pedidos.spec.js, as duas ordens falharam na v1 (uma taxa e token propagado) e passaram na v2 (dois grupos independentes). Cinco testes adicionais de contas e persistência passaram. npm run verify aprovado. Nas etapas posteriores validar também prévia sem alteração, lote inválido sem gravação parcial e reapresentação para outro beneficiário.

**Reproduzido em 21/12/2026 · histórico v1.** [SPEC-09 §0 e §6](../specs/SPEC-09_Modelo_de_Cobranca_e_Maquinas_de_Estado.md) e [PRD do paciente §5.15](checklist-home-patiente.md). Divergência conhecida da versão anterior do mock em relação ao OpenAPI 0.4.0.

1. Em Chrome isolado com perfil fictício sem pendências, selecionar dois exames de cli-3 e um de cli-4. Enviar um único pedido no catálogo interno.
2. Antes da confirmação, três itens SOLICITADO sem token e uma taxa em AGUARDANDO_CONFIRMACAO. Esperadas duas taxas independentes.
3. Confirmar um item de cli-3 pelo serviço mock. Os três itens receberam token, inclusive o de cli-4 ainda SOLICITADO. Esperado token somente no grupo de cli-3.
4. Confirmar o item de cli-4. Resultado final de um token distinto e uma taxa em PENDENTE_PAGAMENTO. Esperados dois tokens distintos e duas taxas, uma por clínica.

Na v1, os serviços e cartões agrupavam os dados apenas por orderId. A v2 separa as clínicas do mesmo pedido.

**23/12/2026 · 1.5.4.4.** O agrupamento do Bloco 1 já separava os pares. Os testes ampliados reproduziram perda de identificação do terceiro nas duas ordens de confirmação e geração de código fora do padrão após 25 colisões forçadas. Preservar o titular, guardar a identificação do beneficiário por item e conferir formato e unicidade também nas tentativas adicionais. Acompanhar as demais transições a partir de 1.5.4.5.

**23/12/2026 · 1.5.4.5.** [Testes de transições](../../tests/transicoes.spec.js). Antes do ajuste, quatro cenários de cancelamento passaram. Três falharam porque o serviço de isenção aceitava uma sessão sem autorização administrativa, a agenda recusava sem pedir o motivo e as transições não distinguiam os erros do contrato. Cobertura permanente para cancelamento parcial e total, taxa pendente, paga e isenta, preservação da outra clínica, motivo, desistência e bloqueio de transições sem gravação. A isenção administrativa usa a sessão mock e exige justificativa de 5 a 300 caracteres.

**23/12/2026 · 1.5.4.6.** [Testes de pagamento e rascunho](../../tests/rascunho.spec.js). Antes do ajuste, cinco cenários falharam. O serviço permitia pagar sem sessão válida ou por outro titular, inclusive na repetição. O bloqueio de envio já funcionava, mas o erro não identificava pedido e clínica e a confirmação do PIX omitia as pendências restantes.

A validação usa o titular da sessão antes de devolver uma taxa já paga ou gravar a quitação. Repetir mantém a transação e paidAt. Verificar que a cobrança da outra clínica, os tokens e os procedimentos não mudam. Testar envio após PIX ou isenção da última taxa, declaração de presença ainda pendente e preservação do rascunho. Manter a verificação de isenção de taxa paga em [transições](../../tests/transicoes.spec.js).

**Automação da agenda · D01-A.** Durante a verificação de 1.5.4.6 o teste leu zero pedidos antes de terminar a navegação. O registro de tela já continha os três esperados. Em [tests/pedidos.spec.js](../../tests/pedidos.spec.js), aguardar o título da agenda e comparar a lista completa com a base da clínica ativa usando expect.poll. A repetição passou nas cinco contas.

**23/12/2026 · 1.5.4.7 · D02-C.** [Testes de recepção](../../tests/checkin.spec.js). A consulta anterior registrava todos os itens e revertia uma ausência automaticamente. Os quatro testes iniciais falharam, incluindo 360 e 1280 px. Agora a consulta é separada da gravação, sem marcações iniciais. Confirmar a reversão explicitamente e conferir que os demais agendamentos e taxas permanecem intactos. Manter cobertura de sessão, repetição, bloqueio por clínica e chegada manual com justificativa.

**Automação de pedidos · REG-004.** Os dois sentidos de confirmação falharam quando o primeiro dia da clínica 3 tinha apenas um horário e o teste buscava o segundo. [O teste](../../tests/pedidos.spec.js) simula uma quarta às 15h30 e seleciona um dia com duas vagas. Nenhuma alteração nas regras de disponibilidade. O mesmo caso foi reproduzido na edição de REG-005, em que a única opção disponível era 16h. [O teste de rascunho](../../tests/rascunho.spec.js) passa a editar data e horário usando um dia completo.

**23/12/2026 · 1.5.4.8 · PAC-20 e PAC-23.** [Testes do portal](../../tests/portal.spec.js). Antes da correção, cinco testes falharam. Um pedido com cinco clínicas tinha cinco títulos. O topo exibia apenas a primeira de duas declarações de presença. A cópia não identificava a clínica para leitores de tela. Após troca de sessão, serviços de consulta e declaração permitiam operar sobre dados do titular anterior.

O histórico usa um título por pedido, com ações por clínica. A barra prioritária e o histórico copiam a credencial do mesmo grupo e usam a elegibilidade da recepção. Chegada pendente e reversão de ausência permitem reapresentação. Chegada já registrada, conclusão e cancelamento deixam de manter o token visível sozinhos. Testar a seleção de uma entre duas declarações, falha da área de transferência e tentativa de acesso de outra conta. Preservar as cobranças independentes.

**23/12/2026 · 1.5.4.9 · REG-004.** [Seis testes de gestão](../../tests/gestao.spec.js). Reproduzidos e corrigidos o acesso geral às taxas sem sessão administrativa, a identificação do titular no lugar do beneficiário e os indicadores zerados após falha de leitura no painel e no financeiro. A nova tentativa preserva a base. Cobertos também troca de clínica, filtros, pagamento e isenção sem efeito na receita. Validação final registrada em 1.5.4.10.

**Risco separado para decisão.** O serviço legado deleteAppointment e o hook useDeleteAppointment não são usados pela agenda. Excluir o último item por esse serviço remove também a taxa e o token do grupo. Manter fora do fluxo de cancelamento. Definir a retirada dessa operação antes de expor qualquer ação de exclusão.

## REG-005 · PAC-27 · Rascunho ausente no perfil

**Corrigida em 22/12/2026 · [SPEC-23](../specs/SPEC-23-rascunho-paciente.md). Reprodução original em Chrome isolado.** Na conta simulada pat-default, selecionar ECG e ecocardiograma, abrir Meu perfil, voltar por Buscar exames, adicionar consulta ginecológica e abrir Meu perfil novamente. A lista gms_exam_cart passou de dois para três itens. Nas duas visitas o perfil exibiu o pedido prévio ORD-2026-000102 (Hemograma Completo + Glicemia) e nenhum rascunho. PatientWelcomePage consultava apenas agendamentos e taxas.

Os dois cenários em [rascunho.spec.js](../../tests/rascunho.spec.js) falharam pela ausência do card antes da correção e passaram depois. Manter a cobertura com conta livre e conta com taxa pendente. Conferir os mesmos itens, horários e pagamento nas duas telas, inclusive após editar ou remover. Revisar no perfil deve permitir voltar sem perda e confirmar uma única vez. Em caso de erro, preservar o rascunho. Em sucesso, ocultar o card e exibir o pedido. Verificar que outra conta não herda itens. Ver [PRD §5.15](checklist-home-patiente.md).

**SPEC-24 · 22/12/2026.** O rascunho agora se chama Minha lista de exames e inicia recolhido. [Testes atualizados](../../tests/rascunho.spec.js) conferem o estado inicial, abrem detalhes com Enter para comparar os itens e recolhem com Espaço. Cobertura adicional de clínicas distintas, subtotal misto, convênio sem total fictício e estabilidade das ações no celular. [PRD §5.18](checklist-home-patiente.md).

## REG-006 · PAC-20 · Distribuição das taxas no perfil

**23/12/2026 · SPEC-26, etapa 1.5.4.4.** Com duas taxas em 768 px e cinco em 1280 px, os botões lado a lado deixavam cerca de 104 px para a explicação. Em 360 px faltava uma lista com uma linha por cobrança. Decisão do usuário de melhorar a distribuição com liberdade de composição. Exibir o total e a quantidade acima da lista, mantendo clínica e pedido visíveis junto à ação. Em telas estreitas, colocar o botão abaixo dos dados.

Regressão em [tests/pedidos.spec.js](../../tests/pedidos.spec.js) com 3, 2 e 5 taxas em 360, 768 e 1280 px respectivamente. Verificar total, largura da explicação, uma linha por taxa, empilhamento e ausência de transbordamento no aviso.
