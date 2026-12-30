# Homologação manual da SPEC-26 · pedidos por clínica

[Critérios de aceite](../specs/SPEC-26-integridade-pedidos-tokens-taxas-clinica.md) · [PRD §5.19](checklist-home-patiente.md) · [REG-004](mapa-regressoes.md)

Esta ficha é para uma nova execução pelo revisor. As caixas em branco não representam falhas. Registre OK, falha ou bloqueado por largura. Para um resultado inesperado, preencha a tabela final antes de refazer o teste.

## Preparação

1. Na raiz do projeto, rode `npm run dev`. Abra http://localhost:3000 em um perfil de teste do Chrome. Não misture localhost com 127.0.0.1.
2. Abra três abas independentes do mesmo perfil, sem duplicá-las. Use um paciente fictício novo, sem pendências, na primeira. Nas outras, abra [Acessar Portal](http://localhost:3000/?nicho=clinica) com a senha de demonstração `Teste-local`. Use A = `cli-3@example.test` (Instituto Cardiológico Litoral Norte) e B = `cli-4@example.test` (Policlínica Saúde da Mulher & Família).
3. Em cada aba, abra F12, Ctrl+Shift+M, modo responsivo, zoom de página 100%. Execute primeiro em 360 × 900 e depois em 1280 × 900 com outro paciente e pedido. Em 360, abra o menu da clínica para navegar. Atualize com F5 ao trocar de aba depois de gravar algo.
4. A1 = Eletrocardiograma, A2 = Ecocardiograma Transtorácico, B1 = Consulta em Ginecologia e Obstetrícia. Escolha horários distintos disponíveis. Anote o número do pedido, as datas e os preços. Compare diferenças nos indicadores, pois existem registros de demonstração.
5. Use apenas dados fictícios. Não envie tokens, senhas ou informações pessoais nas evidências. Não limpe o armazenamento habitual para repetir testes.

## Fluxo principal · mesmo pedido

| ID | Ação | Resultado esperado | 360 | 1280 |
|---|---|---|---|---|
| 01 | Entre em A e B e anote agenda, indicadores e financeiro. | Cada unidade mostra os próprios registros. Nenhum código de presença aparece. | [ ] | [ ] |
| 02 | No catálogo adicione A1 e A2. Vá ao perfil, edite e inclua B1. | Perfil e catálogo exibem a mesma lista com três itens de duas clínicas. | [ ] | [ ] |
| 03 | Revise no perfil e confirme uma vez. Recarregue. | Um pedido com dois grupos, três solicitações e nenhuma cobrança exigível ou token. A lista enviada deixa de ser rascunho. | [ ] | [ ] |
| 04 | Abra o pedido nas duas agendas. | A vê somente A1 e A2. B vê somente B1. Confira pessoa, data e horário. | [ ] | [ ] |
| 05 | Confirme apenas A1. Consulte o paciente. | O titular vê um token de seis caracteres e uma taxa de R$ 5,00 relativos a A. A2 e B1 continuam solicitados. B não tem token. | [ ] | [ ] |
| 06 | Confirme A2 e recarregue o perfil. | Mesmo token de A e uma única taxa de R$ 5,00 para os dois procedimentos. | [ ] | [ ] |
| 07 | Confirme B1. Expanda e recolha os detalhes por unidade. | Dois tokens diferentes, duas taxas de R$ 5,00, total de R$ 10,00. Um grupo não altera a expansão do outro. | [ ] | [ ] |
| 08 | Copie cada token pelo topo e pelo histórico. Compare localmente. | As duas origens copiam o código da clínica escolhida. Em 360 px, código e ação ficam abaixo dos dados, sem corte ou rolagem horizontal. | [ ] | [ ] |
| 09 | Monte outro rascunho e tente concluir com as taxas pendentes. | A tela orienta a regularizar a pendência e preserva a lista. Nenhum novo pedido é criado. | [ ] | [ ] |
| 10 | Pague A por PIX simulado. Atualize e tente enviar de novo. | A está paga e B mantém o bloqueio. A mensagem informa o saldo. A receita da clínica não aumenta R$ 5,00. | [ ] | [ ] |
| 11 | Na recepção B consulte o token de A e depois um código inexistente de formato válido. | Mesmo aviso genérico nas duas tentativas, sem identificar outro paciente. | [ ] | [ ] |
| 12 | Consulte o token correto em B ainda com taxa pendente. Cancele a prévia. | B1 aparece desmarcado. Consultar e cancelar não registram presença nem quitam a taxa. | [ ] | [ ] |
| 13 | Consulte A, selecione apenas A1 e confirme. | Uma chegada. A2 permanece elegível. A1 ainda aguarda conclusão. O aviso não reproduz o token. | [ ] | [ ] |
| 14 | Reapresente o token de A, registre A2 e tente uma terceira vez. | A1 não é registrado duas vezes. Sem outros itens elegíveis, o sistema informa que não há procedimento disponível. | [ ] | [ ] |
| 15 | Marque A1 como realizado e consulte o financeiro. | Só o valor de A1 passa de pendente para confirmado. O contador aumenta em um. A2 e B permanecem independentes. | [ ] | [ ] |
| 16 | Em B registre chegada manual de B1. Tente motivo curto e depois justificativa de 5 a 300 caracteres. | Motivo inválido é recusado. O válido registra somente a chegada. A taxa referente a B continua pendente para o paciente. | [ ] | [ ] |
| 17 | Pague B, confira os dois históricos e envie o rascunho com outra vaga disponível em A. | Sem outras pendências, o envio é liberado. O novo pedido em A inicia sem token e com taxa em espera própria. | [ ] | [ ] |
| 18 | Alterne ano, mês, valores e quantidade no financeiro. Saia e troque a conta da clínica. | Gráfico filtrado, indicadores gerais preservados na ordem pendente, confirmada e realizados. Sem registros herdados da conta anterior. | [ ] | [ ] |

## Variações · use pedidos independentes

| ID | Ação | Resultado esperado | 360 | 1280 |
|---|---|---|---|---|
| 19 | Repita 03–07 confirmando B antes de A. Inclua convênio aceito quando disponível. | Apenas B gera taxa e token inicialmente. A confirmação de A gera o segundo par. Convênio não isenta a taxa. | [ ] | [ ] |
| 20 | Recuse A1 antes de confirmar, com motivo. Depois recuse A2. | Enquanto há item solicitado, A aguarda. Ao recusar o último, A fica isenta, sem token. B permanece intacta. | [ ] | [ ] |
| 21 | Confirme A1, desista do cancelamento e depois cancele com motivo. Recuse A2. | Desistir não altera dados. Após a primeira confirmação, cancelar tudo não elimina a cobrança. | [ ] | [ ] |
| 22 | Em outro pedido marque ausência em um item confirmado quando a ação estiver disponível. Consulte o token e reverta explicitamente só esse item. | Apenas a ausência selecionada passa a realizado. A prévia não reverte sozinha. A taxa permanece igual. | [ ] | [ ] |
| 23 | Saia, tente uma conta sem vínculo e depois entre nas contas cli-1 a cli-5 com o domínio @example.test. | A conta inválida é recusada. Trocar contas limpa a sessão anterior, inclusive a prévia. | [ ] | [ ] |
| 24 | Verifique em cada perfil o console, títulos longos, ações, focos e rolagem. | Sem erros de execução, botões inacessíveis, mensagens sobrepostas ou códigos expostos à clínica. | [ ] | [ ] |

## Verificações assistidas pela automação

Execute `npm run verify` na raiz. Para executar os fluxos da SPEC com largura inicial de 360 px no PowerShell, use o bloco abaixo. Os casos que alternam larguras explicitamente mantêm seus tamanhos de teste.

```powershell
$env:SPEC26_MOBILE = '1'
try {
  npm test -- tests/pedidos.spec.js tests/gestao.spec.js tests/portal.spec.js tests/transicoes.spec.js tests/rascunho.spec.js tests/checkin.spec.js tests/token.spec.js
} finally {
  Remove-Item Env:SPEC26_MOBILE
}
```

Para repetir uma suíte use, por exemplo, `npm test -- tests/checkin.spec.js`. Os testes criam dados em contextos isolados. Não edite os dados do navegador para provocar falhas.

| ID | Arquivo em tests/ | O que conferir | Resultado |
|---|---|---|---|
| 25 | pedidos.spec.js | A1+A2+B1 nas duas ordens, titular e terceiro, colisões, duas abas, clínica sem oferta, três chaves v1 intactas, v2 inválida, erro de escrita e 2, 3 e 5 taxas. | [ ] |
| 26 | checkin.spec.js | Pessoas e datas distintas, seleção vazia, duplicada, externa ou concorrente sem gravação parcial, ausência com disputa e bloqueio após cinco falhas por 15 minutos só na clínica afetada. | [ ] |
| 27 | transicoes.spec.js | Cancelamentos em todos os estados da taxa. Isenção só por administrador, com motivo válido e taxa pendente. Taxa paga não pode ser isenta. | [ ] |
| 28 | rascunho.spec.js | PIX repetido preserva pagamento, sessão de outro titular é recusada, falha de gravação preserva estado e declaração de presença pendente mantém bloqueio após quitar. | [ ] |
| 29 | portal.spec.js e token.spec.js | Cópia com falha orienta seleção manual, histórico e presença por item, sessão inválida, estado vazio e REG-002. | [ ] |
| 30 | gestao.spec.js | Beneficiário correto, respostas sem segredo, leitura geral e isenção restritas, receitas independentes, falha de leitura com nova tentativa. A isenção só tem serviço mock. | [ ] |

## Pendências da revisão

| ID | Largura | Perfil e passo | Esperado e observado | Evidência sem dados pessoais | Decisão e reteste |
|---|---|---|---|---|---|
| | | | | | |

Registre falhas reproduzíveis no [mapa de regressões](mapa-regressoes.md) e vincule o teste. Se a regra estiver em aberto, registre a decisão antes de corrigir. Complemento de pedidos enviados, remarcação, autenticação definitiva e pagamentos reais ficam fora desta homologação.
