# Pendências e Bugs

Relacionado: [[08 - Testes e Deploy]], [[03 - Sistema de Pagamentos]].

- [ ] Confirmar acesso às configurações de hospedagem, cron e sandbox financeiro sem expor segredos.
- [ ] Identificar fontes com autorização documental de reprodução.
- [ ] Confirmar sincronização seis horas compatível com o plano de hospedagem.
- [ ] Testar login, player e pagamentos em pré-visualização.
- [ ] Produção bloqueada até os testes exigidos e validação financeira.

Não registrar um teste como aprovado sem evidência. Bloqueios externos serão descritos com tarefas independentes executadas.


## Situação real: atualização integral não concluída

- [ ] Credenciais de teste, coletor e webhook Mercado Pago na Vercel; executar sandbox real sem pagamentos reais.
- [ ] Conciliação dos dias com os benefícios legados e os preços da Charlotte (branch de preços preparada).
- [ ] Painel visual administrativo completo; a API inicial já autoriza operações no servidor.
- [ ] Integrar histórico remoto ao player existente (API inicial criada, histórico local preservado).
- [ ] Teste automático no cadastro e tratamento da degustação legada; implementação inicial tem ativação manual única para conta nova com e-mail verificado.
- [ ] Temporadas/episódios externos, deduplicação entre provedores e detecção periódica de links indisponíveis.
- [ ] Idiomas, legendas e servidores conforme suporte das fontes autorizadas.
- [ ] Revisar política e testes para estorno parcial.
- [ ] Configurar agendamento de seis horas e testar a sincronização real.
- [ ] Teste visual e de login em prévia, revisão final de regras e endpoints antigos.
- [ ] Produção bloqueada até concluir testes e validação financeira, conforme instrução do usuário.

Estas são pendências reais, não tarefas concluídas. A falta de configuração financeira impede publicar em produção; as tarefas de implementação independentes ainda estão em desenvolvimento.

