# Catálogo Automatizado

Relacionado: [[02 - Arquitetura e APIs]], [[05 - Segurança]].

- [ ] Avaliar TMDB, AniList, Jikan, TVmaze e Internet Archive por documentação primária.
- [ ] Investigar VidSrc e Anime Spy sem integrar reprodução sem licença comprovada.
- [ ] Filmes, séries, animes, doramas e desenhos.
- [ ] Temporadas, episódios, gêneros, imagens e sinopses.
- [ ] Duplicatas por provedor/ID e preservação manual.
- [ ] Idioma e legendas somente quando confirmados na fonte de reprodução.
- [ ] Sincronização a cada seis horas, cache, paginação e limites por execução.
- [ ] Estado de disponibilidade sem confundir metadados com direitos de reprodução.


## Pesquisa e etapa implementada

API de importação TVmaze/Jikan com paginação, IDs por provedor, respostas limitadas, lease, tratamento de falhas e catálogo informativo. O arquivo manual cine.json é preservado. Workflow de seis horas preparado: configurar STREAMING_SYNC_URL e STREAMING_SYNC_SECRET no GitHub e o mesmo secret na Vercel. A execução agendada só começa na branch padrão.

TVmaze: https://www.tvmaze.com/api (CC BY-SA, atribuição). AniList proíbe coleta em massa: https://docs.anilist.co/guide/terms-of-use . TMDB exige licença comercial e atribuição: https://developer.themoviedb.org/docs/faq . Internet Archive requer curadoria de direitos por item: https://archive.org/developers/metadata.html . Não obtivemos autorização de distribuição de VidSrc/Anime Spy; não adicionamos integração de reprodução. Metadados não são autorização para exibir vídeo.

Vercel Hobby limita cron a uma execução diária; por isso a proposta de seis horas usa GitHub Actions. Não há agendamento ativo ou credenciais configuradas ainda.

