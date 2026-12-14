# Synora — Plataforma Musical Colaborativa

![Synora — Tela Inicial](./public/assets/aistudio/studio_v1_home_roxo_01dea2aa.png)

Aplicação web full-stack para músicos, cantores e bandas estudarem repertórios, pesquisarem artistas e músicas reais em tempo real, visualizarem **cifras verificadas com capotraste e versão simplificada**, tablaturas, partituras na Clave de Sol e letras limpas por instrumento, criarem composições autorais e ensaiarem em conjunto com **sincronização entre celular e computador**.

> **Documentação Ilustrada em PDF:** A versão completa diagramada com capturas de tela e o estudo estratégico final está disponível em [`public/Synora_Documentacao_Atualizada.pdf`](./public/Synora_Documentacao_Atualizada.pdf) (acessível em `/Synora_Documentacao_Atualizada.pdf` com o servidor em execução).

---

## Sumário

1. [Arquitetura e Stack Tecnológica](#1-arquitetura-e-stack-tecnológica)
2. [Funcionalidades Atuais do Synora](#2-funcionalidades-atuais-do-synora)
   - [Módulo 1 — Identidade Visual, Acessibilidade e Idiomas](#módulo-1--identidade-visual-acessibilidade-e-idiomas)
   - [Módulo 2 — Login Google, Visitante (Prévia 30s) e Acesso Completo](#módulo-2--login-google-visitante-prévia-30s-e-acesso-completo)
   - [Módulo 3 — Firestore, Segurança e Sincronização Celular ↔ Computador](#módulo-3--firestore-segurança-e-sincronização-celular--computador)
   - [Módulo 4 — Backend Express e Integração Multi-API](#módulo-4--backend-express-e-integração-multi-api)
   - [Módulo 5 — Explorar, Split-Grid de Álbuns e Página Sobre o Artista](#módulo-5--explorar-split-grid-de-álbuns-e-página-sobre-o-artista)
   - [Módulo 6 — Cifras Verificadas, Capotraste, Versão Simplificada e Partituras](#módulo-6--cifras-verificadas-capotraste-versão-simplificada-e-partituras)
   - [Módulo 7 — Player Integrado, Vídeo Móvel e Ferramentas de Ensaio](#módulo-7--player-integrado-vídeo-móvel-e-ferramentas-de-ensaio)
   - [Módulo 8 — Biblioteca, Álbum na Playlist e Favoritos](#módulo-8--biblioteca-álbum-na-playlist-e-favoritos)
   - [Módulo 9 — Composições Autorais e Meu Studio Colaborativo](#módulo-9--composições-autorais-e-meu-studio-colaborativo)
3. [Endpoints da API (`/api/*`)](#3-endpoints-da-api-api)
4. [Estrutura de Arquivos](#4-estrutura-de-arquivos)
5. [Como Executar e Validar Localmente](#5-como-executar-e-validar-localmente)
6. [Abordagens Estratégicas: SaaS Oficial vs. Projeto Pessoal / Estudantil](#6-abordagens-estratégicas-saas-oficial-vs-projeto-pessoal--estudantil)

---

## 1. Arquitetura e Stack Tecnológica

| Camada | Tecnologia | Função no Synora |
| --- | --- | --- |
| **Frontend** | React 19 + TypeScript + Vite | SPA modular com rotas internas, transposição cromática, cálculo de capotraste e motor de áudio |
| **Estilização** | Tailwind CSS v4 + Lucide Icons | Design system Dark Charcoal/Violet (`#0B0A10` / `#7C3AED`) e Light Mode, fontes `Plus Jakarta Sans`, `Manrope` e `JetBrains Mono` |
| **Backend / Proxy** | Node.js + Express (`server.ts` + `musicApiRouter.ts`) | Proxy seguro para APIs musicais/enciclopédicas, verificação YouTube `oEmbed` e entrega na porta `3000` |
| **Autenticação** | Firebase Authentication (`GoogleAuthProvider`) | Login Google (`signInWithPopup`), avatar automático `photoURL` e modo visitante com prévias de 30s |
| **Banco de Dados** | Cloud Firestore (`firebase-applet-config.json`) | Persistência de perfis, bibliotecas, playlists, studios, convites, denúncias e estado de reprodução entre dispositivos |
| **APIs Externas** | Deezer, iTunes BR, MusicBrainz, Wikipedia/Wikidata, LRCLIB, YouTube | Catálogo oficial, prévias MP3 de 30s, biografias/premiações/imagens, letras sincronizáveis e vídeos verificados |

---

## 2. Funcionalidades Atuais do Synora

### Módulo 1 — Identidade Visual, Acessibilidade e Idiomas
- **Identidade Synora (`src/index.css`, `index.html`, `src/utils/assets.ts`):** Logo e símbolo oficiais do Synora, alternância instantânea entre tema escuro e claro e toasts informativos com duração de **5 segundos** e botão de fechamento manual.
- **Acessibilidade (`src/pages/SettingsPage.tsx`):** Ajuste de escala de fonte (`normal`, `large`, `xlarge`), alto contraste (`data-high-contrast`), instrumento padrão e preferências de notificação.
- **Internacionalização (`src/i18n/translations.ts`):** Dicionários completos em **Português (`pt-BR`)**, **Inglês (`en`)** e **Espanhol (`es`)**.

### Módulo 2 — Login Google, Visitante (Prévia 30s) e Acesso Completo
- **Visitantes deslogados:** Podem navegar pelo catálogo, cifras, partituras e ouvir a **prévia oficial de 30 segundos** (via Deezer/iTunes ou síntese harmônica de demonstração), sem obrigatoriedade de cadastro imediato. Ao iniciar a prévia ou tentar reproduzir a faixa completa/assistir ao vídeo, o app exibe um aviso claro informando que a reprodução completa exige login gratuito.
- **Usuários logados:** Acesso liberado a **todos os recursos da plataforma** (sem divisão Free/Pro), incluindo reprodução completa com YouTube Player incorporado, criação de Studios ilimitados, histórico, favoritos, playlists na nuvem e troca de foto de perfil (upload local comprimido via `<canvas>` ou restauração da foto Google).

### Módulo 3 — Firestore, Segurança e Sincronização Celular ↔ Computador
- **Reprodução Sincronizada Multi-Dispositivo (`src/context/StudioContext.tsx`, `src/components/IntegratedPlayer.tsx`):** A mesma conta Google conectada no celular e no computador sincroniza a música atual, posição do tempo (`currentTimeSec`), fila e status (`play`/`pause`) em tempo real via Firestore (`users/{uid}`). Um seletor de dispositivos no player mostra qual aparelho está ativo (*Celular* ou *Computador*) e permite **alternar a saída de reprodução entre dispositivos** com um clique.
- **Modelagem e Regras (`firebase-blueprint.json`, `firestore.rules`, `security_spec.md`):** Coleções protegidas (`users`, `userLibrary`, `playlists`, `authorialSongs`, `studios`, `studioInvites`, `reports`) validadas via `@firebase/eslint-plugin-security-rules`.

### Módulo 4 — Backend Express e Integração Multi-API
- **Servidor Unificado (`server.ts` + `musicApiRouter.ts`):**
  1. **Deezer API:** Charts globais e nacionais, busca de artistas/faixas/álbuns, BPM e URLs de prévia MP3 oficial (30s).
  2. **iTunes Search API (BR):** Catálogo complementar, capas em alta resolução (`600x600`) e prévia alternativa.
  3. **MusicBrainz + Wikidata + Wikipedia (`pt`/`en`):** Origem, período de atividade, sinopse, resumo de trajetória, premiações/reconhecimentos, galeria de fotos e links oficiais (Instagram, YouTube, Spotify, site oficial).
  4. **LRCLIB & Lyrics.ovh:** Letras completas estruturadas em seções.
  5. **YouTube Search + `youtube.com/oembed`:** Localização do vídeo oficial com validação prévia de permissão para embed (`embedAllowed`).

### Módulo 5 — Explorar, Split-Grid de Álbuns e Página Sobre o Artista
- **Explorar (`src/pages/ExplorePage.tsx`):** Busca com *debounce* nas abas **Tudo**, **Artistas**, **Músicas**, **Bandas**, **Álbuns** e **Playlists**.
- **Split-Grid Álbum ↔ Faixas (`src/pages/ArtistPage.tsx`, `src/pages/ExplorePage.tsx`):** Ao selecionar um álbum, a lista de faixas abre ao lado dividindo o grid de forma intuitiva, permitindo ouvir faixas, abrir a cifra ou **adicionar o álbum inteiro** a uma playlist personalizada em um único clique.
- **Aba "Sobre" Enriquecida (`src/pages/ArtistPage.tsx`):** Apresenta sinopse editorial, linha do tempo / trajetória resumida, quadro de premiações, origem e ano de formação, galeria de imagens verificadas e links oficiais externos.

### Módulo 6 — Cifras Verificadas, Capotraste, Versão Simplificada e Partituras
- **Catálogo de Cifras Verificadas (`src/data/verifiedChords.ts`, `src/data/catalogData.ts`):** Correção dos tons oficiais e progressões harmônicas reais das músicas principais (ex.: *Emaús* em **B**, *Teu Amor Não Falha* em **C**, *Lugar Secreto* em **Am**, *Grandes Coisas* em **C**, *Tempo Perdido* em **Em**, *Andei Só* em **C#m**, além de faixas adicionais como *Só Tu És Santo*, *Me Atraiu*, *Faz Chover*, *Galileu* e *Pais e Filhos*). Músicas com cifra validada exibem o selo **Cifra verificada**, enquanto faixas externas sem revisão manual indicam **Referência harmônica**.
- **Capotraste Real com Separação de Altura Sonora (`src/pages/SongPage.tsx`, `src/utils/chords.ts`):**
  - Seletor de capotraste da **1ª à 12ª casa** para instrumentos de braço (`Violão`, `Guitarra`, `Cavaquinho`) com sugestão automática inteligente (*Sugerido: 2ª (A)*, *4ª (Am)*) quando a música original usa muitas pestanas.
  - **Separação musical fiel:** O capo altera apenas as **formas dos acordes e diagramas** (`transpose - capo`), mantendo a altura real soante (`transpose`) na partitura melódica, voz, teclado, baixo e no áudio reproduzido ao clicar em qualquer acorde ou diagrama.
- **Versão Simplificada (`simplifyChord` / `simplifyChordLine`):** Alterna instantaneamente entre os acordes originais (com baixos invertidos, 7M, 9, sus4) e formas básicas abertas, oferecendo e aplicando automaticamente o capotraste ideal quando benéfico.
- **Experiência Completa por Instrumento:** Abas para **Voz / Cantor**, **Violão**, **Guitarra**, **Teclado**, **Baixo**, **Violino** e **Cavaquinho**, além de modo **Apenas letra**, divisão em duas colunas, **Modo Leitura**, armazenamento **Offline Palco** e **Exportar PDF** limpo.

### Módulo 7 — Player Integrado, Vídeo Móvel e Ferramentas de Ensaio
- **Player Integrado (`src/components/IntegratedPlayer.tsx`, `src/utils/previewPlayer.ts`, `src/utils/youtubePlayer.ts`):**
  - Visitantes: ouvem prévia oficial de 30s com barra de progresso dedicada.
  - Usuários autenticados: reprodução completa via YouTube Player com **janela de vídeo flutuante arrastável e redimensionável** na tela, fila expansível, modo aleatório (`shuffle`), repetição (`off`/`all`/`one`) e sincronização entre dispositivos.
- **Ferramentas de Ensaio (`src/pages/SongPage.tsx`):** Metrônomo no BPM da música, **Contagem 1-2-3-4** antes do play e **Loop A-B** para treinar trechos difíceis.

### Módulo 8 — Biblioteca, Álbum na Playlist e Favoritos
- **Biblioteca (`src/pages/LibraryPage.tsx`):**
  - **Playlists Personalizadas:** Criar, editar, reordenar faixas, **adicionar álbuns inteiros de uma vez** e reproduzir a fila completa.
  - **Favoritos:** Botão dedicado **"Reproduzir todos"** para iniciar toda a lista de favoritos em sequência no Player Integrado.
  - **Histórico:** Registro contínuo das faixas estudadas e reproduzidas.

### Módulo 9 — Composições Autorais e Meu Studio Colaborativo
- **Composições Autorais (`src/pages/CreateSongPage.tsx`):** Editor completo com título, coautores, gênero, tom, BPM, vídeo YouTube, seções personalizadas, atalhos de acordes e 3 níveis de visibilidade (`Privado`, `Studio`, `Público`).
- **Meu Studio (`src/pages/StudioPage.tsx`):** Criação e gestão de bandas com sessões de ensaio liberadas, anotações por música e instrumento, gestão de cargos (`Administrador`, `Editor`, `Visualizador`), convites por e-mail e **chat em tempo real** com notificações em toast lateral (5s + botão fechar).

---

## 3. Endpoints da API (`/api/*`)

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/api/music/charts` | Charts reais do Deezer (artistas/faixas) combinados com destaques nacionais. |
| `GET` | `/api/music/search?q={termo}` | Busca paralela em Deezer (artistas, faixas, álbuns) e iTunes BR (faixas). |
| `GET` | `/api/music/artist/{id}?name={nome}` | Perfil Deezer enriquecido com MusicBrainz, Wikidata e Wikipedia (sinopse, trajetória, prêmios, galeria e links). |
| `GET` | `/api/music/album/{id}` | Detalhes e lista completa de faixas de um álbum no Deezer. |
| `GET` | `/api/music/song-details?title={t}&artist={a}&deezerId={id}` | Metadados/BPM/prévia do Deezer, letra no LRCLIB/Lyrics.ovh e vídeo do YouTube validado via `oEmbed`. |
| `GET` | `/api/youtube/search?q={termo}` | Pesquisa e verificação de incorporação de vídeo no YouTube. |

---

## 4. Estrutura de Arquivos

```text
.
├── server.ts                                 # Servidor Express (porta 3000) + Vite middleware
├── musicApiRouter.ts                         # Proxy multi-API (Deezer, iTunes, MusicBrainz, Wikipedia, LRCLIB, YouTube)
├── index.html                                # Ponto de entrada HTML e tipografia Google Fonts
├── firebase-applet-config.json               # Configuração do projeto Firebase
├── firebase-blueprint.json                   # Esquema das coleções Firestore
├── firestore.rules                           # Regras de segurança implantadas no Firestore
├── security_spec.md                          # Especificação de segurança e acesso
├── public/
│   ├── Synora_Documentacao_Atualizada.pdf    # Documentação completa ilustrada em PDF
│   └── assets/aistudio/                      # Logos, avatares e capturas da interface Synora
└── src/
    ├── App.tsx                               # Roteamento interno das páginas
    ├── firebase.ts                           # Inicialização Firebase Auth + Firestore
    ├── context/StudioContext.tsx             # Estado global, Auth/Firestore, Sync Celular/PC e cache de APIs
    ├── data/
    │   ├── catalogData.ts                    # Catálogo inicial curado, cifras oficiais e Studio exemplo
    │   └── verifiedChords.ts                 # Base de cifras verificadas, tons oficiais e capotraste sugerido
    ├── services/musicApi.ts                  # Cliente tipado e normalizador das APIs musicais
    ├── types/studio.ts                       # Contratos TypeScript (Song, Artist, Studio, PlayerState, etc.)
    ├── i18n/translations.ts                  # Traduções pt-BR, en e es
    ├── utils/
    │   ├── chords.ts                         # Transposição, simplificação de cifras, sugestão de capo e diagramas
    │   ├── audioEngine.ts                    # Motor de áudio (Karplus-Strong violão + metrônomo + melodia)
    │   ├── previewPlayer.ts                  # Reprodutor de prévias oficiais de 30s (visitantes)
    │   ├── youtubePlayer.ts                  # Controlador do YouTube IFrame Player
    │   └── assets.ts                         # Mapeamento dos assets visuais
    ├── components/
    │   ├── Layout.tsx                        # Sidebar, busca, notificações e toasts (5s + fechar)
    │   ├── IntegratedPlayer.tsx              # Barra inferior do player + janela arrastável + sync de dispositivos
    │   ├── ChordDiagram.tsx                  # Diagramas interativos para violão, teclado e cavaquinho
    │   ├── StaffAndTab.tsx                   # Partitura interativa na Clave de Sol + tablaturas
    │   ├── Artwork.tsx / CoverPicker.tsx     # Renderização resiliente e seleção de capas
    │   └── Modals.tsx                        # Modais de Login, Playlists, Sessão do Studio e Denúncias
    └── pages/
        ├── HomePage.tsx                      # Destaques, Top Artistas, Mais Acessadas e Meu Studio
        ├── ExplorePage.tsx                   # Busca em tempo real e split-grid de álbuns
        ├── ArtistPage.tsx                    # Discografia split-grid e aba Sobre (sinopse, prêmios, galeria)
        ├── SongPage.tsx                      # Cifras verificadas, capo, simplificação, voz/cantor e ferramentas de ensaio
        ├── StudioPage.tsx                    # Ensaios colaborativos, sessões, notas, chat e integrantes
        ├── CreateSongPage.tsx                # Editor de composições autorais com visibilidade granular
        ├── LibraryPage.tsx                   # Playlists personalizadas, favoritos ("Reproduzir todos") e histórico
        ├── ProfilePage.tsx                   # Perfil do músico e composições autorais
        ├── SettingsPage.tsx                  # Idioma, tema, instrumento padrão e acessibilidade
        └── AboutPage.tsx                     # Página institucional do Synora
```

---

## 5. Como Executar e Validar Localmente

```bash
# 1. Instalar dependências
npm install

# 2. Iniciar servidor full-stack (Express + Vite na porta 3000)
npm run dev

# 3. Verificar tipagem TypeScript
npm run lint

# 4. Gerar build de produção e iniciar servidor
npm run build
npm start
```

> **Observação sobre Deploy e Firebase:** Caso publique em um domínio próprio, adicione o domínio em **Firebase Authentication → Settings → Authorized domains** para habilitar o login Google fora de `localhost`.

---

## 6. Abordagens Estratégicas: SaaS Oficial vs. Projeto Pessoal / Estudantil

A análise jurídica e técnica das APIs utilizadas pelo Synora (Deezer, iTunes Search API, MusicBrainz, LRCLIB e YouTube Data API / IFrame Player) mostra que **API gratuita, API paga e licença de direitos autorais musicais são coisas distintas**. A seguir estão as duas rotas viáveis para o futuro do projeto:

### Abordagem 1 — SaaS Oficial de Ferramentas Musicais (Monetizável por Assinatura)

Nesta estratégia, o produto **não vende acesso a músicas de terceiros nem compete com Spotify/Deezer**, mas cobra assinatura pelas **ferramentas de produtividade, ensaio e colaboração** desenvolvidas no Synora:

| Recurso | Como operar de forma legal e sustentável no modelo SaaS |
| --- | --- |
| **O que entra na Assinatura Pro** | Estúdios colaborativos ampliados, sessões ilimitadas, exportação profissional de repertórios e PDFs de palco, edição avançada de composições autorais, partituras/tablaturas, sincronização multi-dispositivo e biblioteca em nuvem. |
| **YouTube IFrame Player** | Deve permanecer **100% gratuito, visível na tela (sem ocultar/arrastar fora de vista para simular áudio em segundo plano), sem remoção de anúncios e sem extração isolada de áudio**. Usar a **YouTube Data API v3** oficial com chave/quota do projeto (em vez de *scraping*). |
| **Deezer & iTunes Search** | Manter Deezer para metadados/catálogo e **prévias de 30s** dentro dos termos da API; para iTunes, exibir atribuição e link de promoção da loja conforme exigência da Apple. |
| **MusicBrainz** | Migrar para o plano comercial / parceria da **MetaBrainz** antes de comercializar o SaaS em escala. |
| **Letras e Cifras (Direitos Autorais)** | Não depender apenas de APIs comunitárias abertas (como LRCLIB) para exibição comercial sem licença. Para operação comercial oficial: contratar provedor licenciado de letras (ex.: **Musixmatch / LyricFind**) ou trabalhar com **letras próprias/autorais, domínio público, licenciamento via editoras/UBEM** e fluxo estruturado de *Notice & Takedown* (já previsto no módulo de denúncias do Synora). |
| **Custos a calcular antes do preço** | Infraestrutura (Cloud Run + Firebase/Firestore), cotas comerciais de APIs/letras, taxas de gateway de pagamento (Stripe/Mercado Pago) e impostos. |

### Abordagem 2 — Projeto Pessoal / Estudantil (Portfólio Técnico Gratuito)

Caso o objetivo principal seja estudo de arquitetura full-stack, portfólio profissional ou uso pessoal sem fins lucrativos:

1. **Zero Monetização:** Não cobrar assinatura, não vender planos e não exibir anúncios comerciais ligados às faixas ou letras consultadas.
2. **Transparência e Boas Práticas:** Exibir aviso explícito de projeto educacional/demonstrativo sem fins lucrativos, mantendo a prévia de 30s para visitantes, os links de atribuição oficiais (YouTube, Deezer, Wikipedia) e respeitando os limites de requisição das APIs gratuitas (como o limite de 1 req/s do MusicBrainz).
3. **Destaque Técnico no Portfólio:** Mesmo sem venda de assinatura, o projeto já comprova domínio prático em React 19, TypeScript, Express proxy multi-API, Firebase Auth + Firestore Security Rules, sincronização em tempo real entre dispositivos, síntese de áudio Karplus-Strong via Web Audio API e teoria musical aplicada (transposição cromática, capotraste e simplificação de cifras).
