# Pendências e Bugs

Relacionado: [[08 - Testes e Deploy]], [[03 - Sistema de Pagamentos]].

## Dependências externas antes da produção

- [ ] Homologação financeira com a conta já usada na Charlotte. Não temos acesso às configurações/credenciais da hospedagem atual da Charlotte por este conector.
- [ ] Confirmar a modalidade de teste Pix suportada pelo produto/conta do Mercado Pago sem gerar cobrança real.
- [ ] Disponibilizar worker e Firebase isolados para teste integrado; manter paymentsEnabled desativado até homologar.
- [ ] Validar login real, vínculo WhatsApp, cadastro e entrega ponta a ponta do Premium.
- [ ] Aplicar regras Firebase e validar no emulador/ambiente isolado.
- [ ] Validar playback real e aparelho físico iPhone/Android. Chromium em 390 px é simulação, não teste em iPhone.
- [ ] Aprovar publicação depois da validação financeira, conforme pedido original.

## Limitações funcionais registradas

- Fontes importadas fornecem metadados; não há licença nova de filmes/séries para reprodução.
- Seletores de áudio, legenda e servidores dependem da fonte autorizada. O player continua usando recursos do YouTube; não foi criado seletor para uma fonte inexistente.
- TMDB desativado até token/licença e atribuição completa. Atribuição somente textual ainda não atende todos os requisitos TMDB.
- Verificação automática de disponibilidade é amostral; não verifica todos os episódios/cadastros.
- Jikan não respondeu no teste real dentro do timeout.
- Pesquisa externa filtra os títulos já carregados; novas páginas usam Mostrar mais.
- Comandos antigos de venda na Charlotte têm preços alinhados, mas mudanças futuras do admin do site não alteram essa tabela fixa.
- Revalidar transferência de vínculo WhatsApp entre UIDs quando há concessões e estornos, além de alterações manuais antigas do Premium.
- Arquivos binários/vendor ausentes do snapshot local impedem validar a suíte completa do site; falhas estão na base anterior.

Nenhuma dessas limitações foi marcada como homologada.

## Publicação solicitada em 30/12

O usuário autorizou expressamente colocar as novidades do site em produção. Publicação pelo PR #11, mantendo o formato do Claude. Catálogo desacoplado do worker da Charlotte; 21 testes do site passaram novamente. O processamento financeiro novo permanece protegido pela configuração paymentsEnabled até validar a Charlotte atual. Aplicação das regras Firebase exige acesso ao projeto; o arquivo no GitHub, sozinho, não publica regras. Não foi autorizada uma nova alteração no bot nesta etapa.
