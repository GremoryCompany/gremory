# Catálogo Automatizado

Relacionado: [[02 - Arquitetura e APIs]], [[05 - Segurança]], [[07 - Pendências e Bugs]].

## Fontes e limites

- [TVmaze](https://www.tvmaze.com/api): índice público e episódios, atribuição CC BY-SA. Uma página de até 250 títulos por execução; páginas avançam incrementalmente.
- [Jikan](https://docs.api.jikan.moe/): até 20 animes da temporada. Não fornece licença de vídeo; somente metadados.
- [TMDB](https://developer.themoviedb.org/docs/faq): adaptador de filmes preparado, desativado por padrão. Exige token no worker, confirmação da licença aplicável e atribuição completa antes de habilitar.
- [AniList](https://docs.anilist.co/guide/terms-of-use): opção avaliada, sem importação em massa implementada.
- [Internet Archive](https://archive.org/developers/metadata.html): alternativa por item, sem importação de mídia; depende de curadoria de direitos.
- VidSrc/Anime Spy: não foi estabelecida autorização de distribuição/documentação suficiente nesta análise; nenhuma nova integração de vídeo foi adicionada.

Conteúdo manual e cine.json continuam preservados. IDs por provedor evitam duplicação de importação; título normalizado + ano identifica possíveis duplicatas entre fontes para revisão humana, sem mesclar obras automaticamente.

Sincronização de seis horas controlada por lease no Firebase, executada no worker já existente da Charlotte. Não há workflow ou secret adicional. Falhas individuais não removem títulos. Todas as falhas são registradas. Respostas externas têm timeout, tamanho máximo e destinos fixos.

Catálogo público: páginas de 40; CDN por 15 minutos; detalhes em cache de até 200 entradas por instância. TVmaze retorna até 1.000 episódios; Jikan informa se há mais páginas após os primeiros 100. Importados são informativos e não abrem vídeo.

Cadastro manual registra evidência HTTPS de autorização, vídeo YouTube, temporada, episódio, duração, idioma e legenda informados pelo administrador. O cinema carrega até 1.000 títulos manuais em páginas com orçamento total de três segundos, mantendo cine.json como fallback.

A cada sincronização são conferidos até cinco vídeos iniciais entre os primeiros 100 cadastros manuais ainda não verificados no dia. Oembed 404 indica indisponível; outros erros indicam desconhecido. Isso não verifica cada episódio nem garante reprodução regional.

Teste real: TVmaze importou 240 títulos em banco em memória. Jikan atingiu o timeout; falha isolada foi registrada. Segunda execução respeitou as seis horas. Nenhum vídeo, áudio ou dado de produção foi baixado ou gravado.

## Publicação do site em 30/12

A sincronização agora executa no próprio site: descoberta pública respeita seis horas e lease, e falhas totais aguardam 15 minutos antes de repetir. O admin sincroniza diretamente na API autenticada. GitHub Actions consulta o catálogo a cada seis horas, sem credenciais adicionais; a função principal tem limite de 60 segundos. O catálogo não exige atualização do bot. A parte de pagamento continua usando a integração da Charlotte.
