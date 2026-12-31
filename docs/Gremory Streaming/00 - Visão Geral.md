# Gremory Streaming

Relacionado: [[01 - Plano de Desenvolvimento]], [[07 - Pendências e Bugs]], [[08 - Testes e Deploy]].

O cinema recente do Claude foi mantido. Nenhum CSS foi alterado. O site continua em Firebase/Vercel; a Charlotte continua sendo responsável pelos pagamentos e pelo Premium.

- Site: https://gremory-bice.vercel.app/#cine
- Desenvolvimento: [PR do site #11](https://github.com/GremoryCompany/gremory/pull/11) e [PR da Charlotte #14](https://github.com/GremoryCompany/Charlotte-Bot/pull/14).
- Os PRs permanecem como rascunho. Produção não foi atualizada.
- Obsidian CLI não estava acessível; estas nove notas ficam em docs conforme a alternativa autorizada.

Implementados: planos de apoio e doação; Pix pela Charlotte; histórico; acúmulo e reconciliação; isolamento entre contas; cadastro obrigatório no player; temporadas manuais; descoberta e importação de metadados; controles administrativos.

O resultado não equivale a homologação financeira. Consulte as limitações e evidências nas notas de testes e pendências.

## Ambiente correto confirmado pelo usuário

O projeto principal é `gremory` (Gremory 1), domínio público https://gremory-bice.vercel.app. Esse projeto já possui Firebase Admin, banco e bridge configurados. Não migrar credenciais para `gremory2` como pré-requisito para manter o site principal. O erro FIREBASE_ADMIN_MISSING foi observado em `gremory2`, que não era o alvo informado pelo usuário.

No domínio correto: página principal HTTP 200 com os módulos novos; catálogo manual HTTP 200; importação/listagem HTTP 200 com a primeira página de 40 títulos informativos. Conteúdo reproduzível existente continua em cine.json. Pix novo permanece bloqueado por NEW_PIX_ENABLED=false. O agendamento de seis horas foi corrigido para o domínio principal.

As regras completas estão em firebase.rules.production.json. Atualizar o GitHub não aplica regras no Firebase automaticamente; nesta correção não houve publicação das regras do banco. As APIs usam a credencial Admin existente, e os nós novos permanecem privados pelas regras padrão enviadas pelo usuário.
