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

## Reprodução e publicação das regras no Gremory 1

Corrigida a aba Séries para incluir séries/doramas/BL já cadastrados, preservando as outras categorias e os episódios existentes. Removido carregamento duplicado do módulo de apoio. Não foram adicionados vídeos de fontes sem autorização.

O comando explícito `node scripts/firebase-streaming-rules.cjs --apply` usa somente a credencial Admin já configurada no projeto Vercel gremory, sem copiar chaves. Ele lê as regras realmente publicadas, preserva os caminhos existentes, acrescenta somente os 12 blocos privados de streaming, grava backup privado no mesmo banco, interrompe se houver mudança concorrente e confere o resultado. Sem `--apply`, faz apenas conferência. O comando é executado em uma publicação de manutenção expressamente solicitada pelo usuário; não roda automaticamente a cada push.

33 testes direcionados passaram; o teste Chromium passou também com a aba Séries preenchida e o player/temporadas/contas/Pix fictício preservados. A aplicação real das regras ainda precisa ser confirmada no resultado da execução remota; a existência do script não é prova de publicação. O Pix novo continua bloqueado no servidor.

## Verificação real concluída no Gremory 1

O deploy de manutenção dpl_8wcSyBTb5Z74K5w6kQEDryALrt3a terminou READY e assumiu gremory-bice.vercel.app. O comando autenticado retornou already-current, hash ad97c2ea3c620d179824f30008763789ec521356038d315b6f7002aeb962b677, com 12 blocos privados. As regras do banco já correspondiam ao esperado; esta execução não precisou substituir regras nem gravar backup. Não houve transferência de credenciais. A publicação de manutenção usa outputDirectory="." por ser site HTML estático; layout/CSS foram preservados.

HTTP real: /assistir 200, catálogo manual 200, catálogo importado 200 (40 por página). Acesso anônimo a streamingOrders no Firebase retorna 401. O catálogo de reprodução existente tem 94 filmes, 157 séries/doramas/BL, 23 animes e 43 títulos infantis: 317 títulos e 3.043 referências de episódios/vídeos. Esses números não representam adição dos catálogos de AnimeTV/Tomato/Animes Fire/Pandram, que não foram integrados sem autorização.

33 testes direcionados e Chromium passaram. O teste de navegador bloqueia mídia externa: valida categorias/player/temporadas/contas, mas não comprova disponibilidade regional de cada vídeo ou reprodução em aparelho físico. Pix novo continua desativado no servidor.
