# Sistema de Pagamentos

Relacionado: [[05 - Segurança]], [[07 - Pendências e Bugs]], [[08 - Testes e Deploy]].

## Planos solicitados

| Plano | Valor | Dias |
|---|---:|---:|
| Gratuito | R$ 0,00 | 0 |
| Apoiador | R$ 2,00 | 7 |
| Bronze | R$ 4,00 | 15 |
| Prata | R$ 8,00 | 30 |
| Ouro | R$ 15,00 | 60 |
| Diamante | R$ 25,00 | 90 |

- [ ] Localizar a integração Mercado Pago existente.
- [ ] Validar identidade, valores e concessões no backend.
- [ ] Pix, QR, copia e cola, estados e histórico.
- [ ] Webhooks duplicados, dias acumulativos e estornos.
- [ ] Contribuição personalizada com recompensa apresentada antes de pagar.
- [ ] Sandbox externo e configurações financeiras validadas.

Produção financeira depende dos testes e da configuração real. Não expor nem solicitar tokens pelo chat.


## Implementação em desenvolvimento

API Pix reutiliza Mercado Pago e nomes de credenciais existentes. Exige MP_ACCESS_TOKEN (ou MERCADO_PAGO_ACCESS_TOKEN), MP_COLLECTOR_ID, MP_WEBHOOK_SECRET, GREMORY_SITE_ORIGIN, STREAMING_PAYMENT_MODE=sandbox e STREAMING_PAYMENTS_VALIDATED=true; streamingConfig/paymentsEnabled permanece desligado por padrão. Webhook em /api/streaming?webhook=1. HMAC, timestamp, recebedor, valor, moeda, identidade e ambiente são verificados; recibos transacionais evitam dias duplicados.

**A conciliação dos novos dias com a Charlotte ainda falta.** Estorno parcial revoga o recibo integral nesta versão e exige revisão antes de produção. Nenhum pagamento externo foi criado.

Documentação: https://www.mercadopago.com.br/developers/pt/docs/checkout-api-payments/integration-configuration/integrate-pix e https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks .

