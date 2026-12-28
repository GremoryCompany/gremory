# Sistema de Pagamentos

Relacionado: [[02 - Arquitetura e APIs]], [[05 - Segurança]], [[08 - Testes e Deploy]].

| Plano | Valor | Dias |
|---|---:|---:|
| Gratuito | R$ 0 | acesso gratuito com cadastro |
| Apoiador | R$ 2 | 7 |
| Bronze | R$ 4 | 15 |
| Prata | R$ 8 | 30 |
| Ouro | R$ 15 | 60 |
| Diamante | R$ 25 | 90 |

Prata recebe o destaque usando o estilo existente. Doação aceita de R$ 2 a R$ 1.000; por padrão não dá dias. Administrador configura centavos por dia e limite de recompensa; cotação aparece antes de confirmar.

## Fluxo

1. O site envia plano, UID autenticado e identificador da tentativa.
2. A Charlotte recalcula preço/dias e reserva pedido determinístico.
3. Payment.create usa chave idempotente; QR e copia e cola ficam privados ao UID.
4. O próprio bot consulta o Mercado Pago automaticamente. Esse polling é o mecanismo equivalente ao webhook; nenhum webhook novo é necessário.
5. Aprovação só é aceita quando referência, UID, valor, BRL, Pix, ambiente e identificador conferem.
6. Recibo transacional soma dias uma vez. Estorno total revoga a concessão; parcial remove dias proporcionais arredondados para cima, preservando o Premium anterior.
7. Repetições, resposta perdida, expiração e compras posteriores no bot são tratados e cobertos por testes.

As novas vendas antigas do WhatsApp usam os mesmos valores. O plano legado de um dia fica oculto, preservado para compatibilidade de pedidos anteriores. Contribuições configuradas no painel valem para o novo fluxo do site; alterações administrativas de preço ainda não reescrevem a tabela fixa do comando legado.

## Configuração pendente

- streamingConfig/paymentsEnabled permanece false/ausente até validar. Nenhuma mudança foi aplicada ao Firebase real.
- Reutilizar a credencial já existente SOMENTE na hospedagem atual da Charlotte; não copiar para a Vercel.
- STREAMING_PAYMENT_MODE=sandbox exige live_mode=false; produção exige true.
- A prévia financeira precisa de banco/worker isolados para não afetar o bot ativo.
- Não executar Pix real para testes. A disponibilidade de testes varia entre produtos/contas do Mercado Pago; a documentação do Checkout Pro considera meios offline pendentes, e o blog oficial alerta que Pix não funciona com credenciais de teste. Isso precisa ser confirmado na conta existente antes de homologar.

Fontes: [compras de teste do Checkout Pro](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/integration-test/test-purchases), [orientação oficial sobre testes e Pix](https://www.mercadopago.com.br/blog/passo-a-passo-testar-meios-pagamento-negocio).

Não foram acessadas credenciais da hospedagem atual da Charlotte nem realizados pagamentos reais ou de sandbox remoto.
