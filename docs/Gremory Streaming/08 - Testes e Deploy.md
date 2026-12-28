# Testes e Deploy

Relacionado: [[01 - Plano de Desenvolvimento]], [[06 - Histórico de Alterações]], [[07 - Pendências e Bugs]].

- [ ] Executar a bateria atual antes de alterar a aplicação.
- [ ] Testar importação, deduplicação, preservação manual e falhas de provedor.
- [ ] Testar autenticação e autorização administrativa.
- [ ] Testar Pix sandbox, pendente, expirado, cancelado, reembolsado e duplicado.
- [ ] Testar Premium acumulativo, expiração e degustação não repetida.
- [ ] Testar player e controles em desktop/celular.
- [ ] Criar commits organizados e PR de pré-visualização.
- [ ] Confirmar deploy de pré-visualização.
- [ ] Publicar em produção somente após testes e validação financeira.


## Evidências

30 testes selecionados passaram: novos casos de planos/cotação, dias acumulativos/estorno, HMAC, valor/identidade/ambiente e webhook duplicado, além de regressões de Auth, catálogo, ações, Discord, gift e Watch Party. Só foram usadas fixtures financeiras; não é teste sandbox Mercado Pago.

A bateria integral foi executada e falhou em recursos gráficos/binários ausentes na cópia textual local (loja, modelos de carros, cenário e áudio). Não foi declarada aprovação integral. O código ainda necessita testes visuais e de integração em pré-visualização.

Não publicar produção até [[07 - Pendências e Bugs]] ser resolvido.

