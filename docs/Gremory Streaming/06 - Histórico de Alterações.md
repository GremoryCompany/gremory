# Histórico de Alterações

Relacionado: [[01 - Plano de Desenvolvimento]], [[08 - Testes e Deploy]].

## Base

Documento do usuário lido; análise e notas criadas antes do código. Obsidian indisponível, usado docs. Bases: site 6d78ace7, Charlotte 8d282cd5.

## Commits já publicados

- 86959291: documentação inicial do site.
- f1d8a908: primeira implementação em prévia.
- afd3a482: rotas das APIs usando a função principal para respeitar a hospedagem Vercel.
- 5bfcd09b: tabelas iniciais dos planos na Charlotte.

## Continuação

- Removida a implementação financeira duplicada que estava na Vercel; criação/confirmação agora usam a Charlotte.
- Planos e doação na área existente; novos módulos organizados por responsabilidade e formatados.
- Corrigido acúmulo dos pagamentos do bot e integração com recibos do site.
- Protegidos teste grátis, tentativas interrompidas, compras posteriores e estornos proporcionais.
- Históricos por conta, cadastro obrigatório, temporadas manuais e vencimento no perfil.
- Importação, descoberta de metadados, administração e estatísticas privadas.
- Cron extra removido; ciclo de seis horas usa o worker existente.
- Testes e evidências registrados. Sem alterações em CSS, sem novos anúncios, sem merge em main.

Os hashes da continuação constam no histórico dos PRs. Produção permanece anterior à atualização.

## Correção de escopo

O usuário informou que a Charlotte não está mais no Railway e pediu foco no site. A integração por Firebase não depende desse provedor. Corrigidas as referências à hospedagem e acrescentado o botão Copiar Pix usando as classes atuais do site. Nenhum novo arquivo do bot foi alterado nesta continuação.

## Publicação solicitada em 30/12

O usuário autorizou expressamente colocar as novidades do site em produção. Publicação pelo PR #11, mantendo o formato do Claude. Catálogo desacoplado do worker da Charlotte; 21 testes do site passaram novamente. O processamento financeiro novo permanece protegido pela configuração paymentsEnabled até validar a Charlotte atual. Aplicação das regras Firebase exige acesso ao projeto; o arquivo no GitHub, sozinho, não publica regras. Não foi autorizada uma nova alteração no bot nesta etapa.
