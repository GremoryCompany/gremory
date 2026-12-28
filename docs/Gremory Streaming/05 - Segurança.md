# Segurança

Relacionado: [[02 - Arquitetura e APIs]], [[03 - Sistema de Pagamentos]].

- [x] ID token Firebase verificado no servidor, com revogação; banimentos/exclusão de conta respeitados.
- [x] Admin exige e-mail administrativo atual e verificado; concessão e sincronização também revalidam identidade no bot.
- [x] Namespace financeiro privado e resultados consultados apenas pelo UID autenticado.
- [x] Nenhum novo tipo financeiro permitido em escrita direta do navegador.
- [x] Limite por conta/minuto e limite menor para criação de pedidos.
- [x] Corpo limitado a 32 KB; valores e campos validados no backend.
- [x] Identificador determinístico, transações e recibos para repetição segura.
- [x] Token financeiro permanece na Charlotte; erros não imprimem payloads financeiros.
- [x] Domínios externos do backend fixos, sem redirects, timeout e limite de resposta.
- [x] UI nova usa textContent; links e imagens HTTPS, mídia por ID YouTube validado.
- [x] Logout/troca de conta limpa Pix e painel novo; histórico é separado por UID.
- [x] Tentativa de teste por conta/número reservada em transação e aplicada por recibo local.
- [ ] Publicar e testar firebase.rules.production.json no ambiente isolado com emulador/contas reais.
- [ ] Revisão financeira em ambiente autorizado antes da produção.

A validação das regras feita nos testes é estrutural e não substitui o emulador Firebase. Os endpoints antigos de outras áreas foram preservados; não houve auditoria integral de todas as funções legadas.
