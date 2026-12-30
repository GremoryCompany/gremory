# Testes e Deploy

Relacionado: [[07 - Pendências e Bugs]], [[06 - Histórico de Alterações]].

## Evidências

- Site: actions/auth/cine/streaming — 21 testes passando (11 novos de streaming e 10 existentes).
- Charlotte: 12 testes passando; clientes Firebase e Mercado Pago fictícios, callback transacional repetido.
- Casos financeiros: repetição/Pix, soma uma vez, estorno parcial/total, valor/UID divergentes, resposta perdida, doação zero, UID isolado, flag desativada, polling, recibos legados, teste grátis concorrente e compra posterior no WhatsApp.
- Chrome headless: cinema existente, retomada por conta, temporadas, troca de conta, cotação/Pix fictício pela fila, 390 px sem overflow, logout limpa Pix e anônimo não abre player.
- Metadados reais: 240 títulos TVmaze; timeout Jikan isolado; intervalo de seis horas confirmado; nenhum write em Firebase real.
- Suíte completa local não está aprovada: faltam imagens/modelos/sons/vendor no snapshot, com falhas anteriores à alteração.

## Comandos

No site:
- node --test tests/actions.cjs tests/auth.cjs tests/cine.cjs tests/streaming.cjs
- node tests/browser/streaming.cjs
- node tests/browser/catalog-live.cjs (opt-in: rede pública e banco em memória)

Na Charlotte:
- node --test tests/streaming-payments.test.cjs
- node --check database/gremory_site_bridge.js
- node --check database/vip_loja_auto.js

Capturas locais: ../streaming-browser-shots/desktop-player.png e celular-apoio.png. O teste bloqueia a rede externa do navegador e não valida entrega de vídeo real.

## Deploy

[PR do site #11](https://github.com/GremoryCompany/gremory/pull/11), [PR da Charlotte #14](https://github.com/GremoryCompany/Charlotte-Bot/pull/14), ambos rascunhos.

Prévia Vercel da branch:
https://gremory2-git-codex-gremory-stre-ce5566-ninho3563-5619s-projects.vercel.app

A implantação Vercel deve ser conferida para o último commit; uma prévia do site não implanta o worker da Charlotte na hospedagem atual. A operação integrada depende de ambos os PRs e das regras Firebase.

Não houve merge, deploy em produção, login real, teste remoto no sandbox financeiro ou pagamento real.

## Publicação solicitada em 30/12

O usuário autorizou expressamente colocar as novidades do site em produção. Publicação pelo PR #11, mantendo o formato do Claude. Catálogo desacoplado do worker da Charlotte; 21 testes do site passaram novamente. O processamento financeiro novo permanece protegido pela configuração paymentsEnabled até validar a Charlotte atual. Aplicação das regras Firebase exige acesso ao projeto; o arquivo no GitHub, sozinho, não publica regras. Não foi autorizada uma nova alteração no bot nesta etapa.

## Autorização final

O usuário autorizou expressamente publicar com validação Firebase/pagamento pendente, mantendo interface e Pix novo desativado. A trava de publicação NEW_PIX_ENABLED=false impede que uma configuração antiga habilite a cobrança; o painel também não consegue ativá-la nesta versão.
