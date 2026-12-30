# Arquitetura e APIs

Relacionado: [[03 - Sistema de Pagamentos]], [[04 - Catálogo Automatizado]], [[05 - Segurança]].

## Site

- assets/js/cine.js: cinema original e ponte de login/histórico; layout e CSS mantidos.
- assets/js/streaming-account.js: apoio, cotação, QR/Pix, histórico e integração da conta.
- assets/js/streaming-admin.js e streaming-discovery.js: reutilizam classes do site.
- database/streaming-api.js: Firebase ID token validado com revogação; ações administrativas restritas no servidor.
- database/streaming-catalog.js: catálogo público paginado e detalhes em cache.
- api/main.js e vercel.json: encaminham /api/streaming e /api/streaming-catalog para a função existente, sem aumentar a quantidade de funções Vercel.

## Charlotte

A API grava jobs com Admin SDK em siteBridgeJobs. O worker existente processa streaming_checkout, streaming_payment_status, streaming_trial, streaming_admin_premium e streaming_catalog_sync, e publica siteBridgeResults. Os tipos financeiros novos não são liberados para gravação direta pelo navegador nas regras Firebase.

gremory_streaming_payments.js usa o mesmo SDK e MP_ACCESS_TOKEN/MERCADO_PAGO_ACCESS_TOKEN existentes na Charlotte. O site não recebe token financeiro e não cria pagamentos.

O ciclo de um minuto reconcilia dez pedidos por vez e verifica se chegou a hora da importação de seis horas. Não depende de outro cron, GitHub secret ou serviço de pagamento. Com muitos pedidos, a fila aumenta o tempo de confirmação; dimensionar antes de ampliar o uso.

## Dados

streamingConfig, streamingAccounts, streamingOrders, streamingPix, streamingPaymentQueue, streamingHistory, streamingViews, streamingImported, streamingManual, streamingSync, streamingLimits e streamingAudit são privados ao backend.

Premium local continua em premium.json e na referência em memória já usada pela Charlotte. Os metadados e recibos existentes são preservados. Não houve migração destrutiva.

## Publicação do site em 30/12

A sincronização agora executa no próprio site: descoberta pública respeita seis horas e lease, e falhas totais aguardam 15 minutos antes de repetir. O admin sincroniza diretamente na API autenticada. GitHub Actions consulta o catálogo a cada seis horas, sem credenciais adicionais; a função principal tem limite de 60 segundos. O catálogo não exige atualização do bot. A parte de pagamento continua usando a integração da Charlotte.
