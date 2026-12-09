# STUDIO — Plataforma Musical Colaborativa
<img width="1847" height="990" alt="Captura de tela 2026-12-08 210740" src="https://github.com/user-attachments/assets/2aa4e202-6649-43e0-812f-7a5947054e33" />

Aplicação web full-stack para músicos, cantores e bandas ensaiarem em conjunto, pesquisarem artistas e músicas reais em tempo real, visualizarem cifras, tablaturas, partituras e letras limpas por instrumento, criarem composições autorais e gerenciarem playlists sincronizadas na nuvem.

> **Documentação em PDF:** O guia completo ilustrado passo a passo também está disponível em [`public/STUDIO_Documentacao_Passo_a_Passo.pdf`](./public/STUDIO_Documentacao_Passo_a_Passo.pdf) (acessível diretamente em `/STUDIO_Documentacao_Passo_a_Passo.pdf` com o servidor em execução).

---

## Sumário

1. [Arquitetura e Stack Tecnológica](#1-arquitetura-e-stack-tecnológica)
2. [Passo a Passo da Implementação](#2-passo-a-passo-da-implementação)
   - [Passo 1 — Identidade Visual, Tema, Acessibilidade e Idiomas](#passo-1--identidade-visual-tema-acessibilidade-e-idiomas)
   - [Passo 2 — Login Real com Google e Foto de Perfil Personalizável](#passo-2--login-real-com-google-e-foto-de-perfil-personalizável)
   - [Passo 3 — Persistência no Firestore e Regras de Segurança](#passo-3--persistência-no-firestore-e-regras-de-segurança)
   - [Passo 4 — Backend Express e Integração Multi-API de Músicas Reais](#passo-4--backend-express-e-integração-multi-api-de-músicas-reais)
   - [Passo 5 — Busca em Tempo Real, Artistas, Bandas e Álbuns](#passo-5--busca-em-tempo-real-artistas-bandas-e-álbuns)
   - [Passo 6 — Música Completa, Aba Voz/Cantor, Notas e YouTube Real](#passo-6--música-completa-aba-vozcantor-notas-e-youtube-real)
   - [Passo 7 — Player Integrado (Áudio Oficial + Síntese Harmônica)](#passo-7--player-integrado-áudio-oficial--síntese-harmônica)
   - [Passo 8 — Biblioteca, Playlists Personalizadas, Favoritos e Histórico](#passo-8--biblioteca-playlists-personalizadas-favoritos-e-histórico)
   - [Passo 9 — Composições Autorais com Controle de Visibilidade](#passo-9--composições-autorais-com-controle-de-visibilidade)
   - [Passo 10 — Meu Studio Colaborativo para Bandas](#passo-10--meu-studio-colaborativo-para-bandas)
3. [Endpoints da API (`/api/*`)](#3-endpoints-da-api-api)
4. [Estrutura de Arquivos](#4-estrutura-de-arquivos)
5. [Como Executar e Validar Localmente](#5-como-executar-e-validar-localmente)

---

## 1. Arquitetura e Stack Tecnológica

| Camada | Tecnologia | Função no Projeto |
| --- | --- | --- |
| **Frontend** | React 19 + TypeScript + Vite | SPA modular com rotas internas, transposição cromática e engine de áudio |
| **Estilização** | Tailwind CSS v4 + Lucide Icons | Design system Dark Charcoal/Violet e Light Mode, fontes `Plus Jakarta Sans`, `Manrope` e `JetBrains Mono` |
| **Backend / Proxy** | Node.js + Express (`server.ts`) | Proxy seguro para APIs musicais externas, verificação YouTube oEmbed e servidor Vite/dist na porta `3000` |
| **Autenticação** | Firebase Authentication (`GoogleAuthProvider`) | Login real com conta Google (`signInWithPopup`), inicialização automática de `photoURL` e modo visitante |
| **Banco de Dados** | Cloud Firestore (`firebase-applet-config.json`) | Persistência por usuário de perfil, foto customizada, favoritos, playlists, composições e denúncias |
| **APIs Musicais Reais** | Deezer, iTunes BR, MusicBrainz, LRCLIB, YouTube | Catálogo oficial, prévias MP3 de 30s, biografias/gêneros, letras completas e vídeos verificados |

---

## 2. Passo a Passo da Implementação

### Passo 1 — Identidade Visual, Tema, Acessibilidade e Idiomas
- **Tokens e tipografia (`src/index.css`, `index.html`):** Implementados tema escuro padrão (`#0B0A10` / acento violeta `#7C3AED`) e tema claro com alternância instantânea no elemento `<html>`.
- **Acessibilidade (`src/pages/SettingsPage.tsx`):** Controle de escala de fonte (`normal`, `large`, `xlarge`) e modo de alto contraste (`data-high-contrast`), além de escolha do instrumento principal padrão e preferências de notificação.
- **Internacionalização desacoplada (`src/i18n/translations.ts`):** Dicionários completos em **Português (`pt-BR`)**, **Inglês (`en`)** e **Espanhol (`es`)** aplicados dinamicamente em toda a interface.

### Passo 2 — Login Real com Google e Foto de Perfil Personalizável
- **Fluxo de Autenticação (`src/firebase.ts`, `src/context/StudioContext.tsx`, `src/components/Modals.tsx`):**
  - Configurado `GoogleAuthProvider` com `signInWithPopup` e listener `onAuthStateChanged`.
  - Ao fazer login pela primeira vez, o perfil do usuário recebe automaticamente `displayName`, `email` e a **foto da conta Google (`photoURL`)**.
  - Visitantes não autenticados podem navegar livremente pelo catálogo, cifras e vídeos públicos do YouTube; ações que salvam dados abrem o modal de login.
- **Troca de Foto de Perfil (`src/pages/ProfilePage.tsx`):**
  - Cada usuário autenticado pode enviar uma imagem do dispositivo (comprimida automaticamente via `<canvas>` HTML5 para até `256px` JPEG para respeitar os limites do Firestore), informar uma URL `https://...`, ou clicar em **"Usar foto da conta Google"** para restaurar o avatar original.

### Passo 3 — Persistência no Firestore e Regras de Segurança
- **Modelagem (`firebase-blueprint.json`, `security_spec.md`):** Definidas 6 coleções protegidas:
  - `users/{userId}` — Perfil do músico (inclui `photoURL` até 350 KB, nome, bio e instrumento principal; leitura/escrita restrita ao dono).
  - `userLibrary/{userId}` — Músicas favoritas, artistas seguidos, histórico e preferências.
  - `playlists/{playlistId}` — Playlists pessoais e compartilhadas no Studio (`ownerId == auth.uid`).
  - `authorialSongs/{songId}` — Composições autorais com visibilidade `private`, `studio` ou `public`.
  - `studios/{studioId}` — Dados colaborativos do Studio vinculados a `ownerId` e `memberUids`.
  - `reports/{reportId}` — Denúncias e notificações de direitos autorais (somente criação/leitura pelo autor).
- **Auditoria e Deploy (`firestore.rules`, `eslint.config.mjs`):** Validado com `@firebase/eslint-plugin-security-rules` (0 erros) e publicado no projeto Firebase provisionado.

### Passo 4 — Backend Express e Integração Multi-API de Músicas Reais
- **Servidor Unificado (`server.ts`):** Roda na porta `3000` servindo o frontend via middleware do Vite em desenvolvimento (`tsx server.ts`) ou arquivos estáticos em produção (`dist/`), expondo rotas `/api/*` sem expor chamadas CORS diretas no navegador:
  1. **Deezer API:** Charts globais e brasileiros, busca de artistas, faixas, álbuns completos (`tracklist`), BPM e URLs de prévia de áudio MP3 oficial (`previewUrl`).
  2. **iTunes Search API (BR):** Busca complementar de faixas no catálogo brasileiro com capa em alta resolução (`600x600`) e prévia oficial.
  3. **MusicBrainz API:** Enriquecimento de perfil de artistas e bandas com origem, ano de início, tipo (`Artist` / `Group`) e tags de gênero.
  4. **LRCLIB API:** Busca de letras completas reais estruturadas em seções (`Verso`, `Refrão`, `Ponte`, etc.).
  5. **YouTube Search + `youtube.com/oembed`:** Localiza o vídeo correspondente à música e valida antecipadamente se o vídeo permite incorporação (`embedAllowed: true/false`), evitando vídeos quebrados ou fictícios.

### Passo 5 — Busca em Tempo Real, Artistas, Bandas e Álbuns
- **Cliente API (`src/services/musicApi.ts`):** Normaliza respostas heterogêneas das APIs externas para os tipos internos (`Artist`, `Song`, `ApiAlbumResult`, `SongDetailsResponse`) e gera bases harmônicas e escalas coerentes com o tom da faixa.
- **Explorar (`src/pages/ExplorePage.tsx`):** Busca com *debounce* (350 ms) nas abas **Tudo**, **Artistas**, **Músicas**, **Bandas**, **Álbuns** e **Playlists**, com filtros por gênero e formato. Clicar em qualquer álbum carrega sua lista completa de faixas reais diretamente na tela.
- **Página do Artista (`src/pages/ArtistPage.tsx`):** Carrega perfil oficial, biografia do MusicBrainz, top músicas, discografia interativa por álbum, playlists relacionadas e vídeos.

### Passo 6 — Música Completa, Aba Voz/Cantor, Notas e YouTube Real
- **Página da Música (`src/pages/SongPage.tsx`):**
  - Ao abrir qualquer música (curada ou buscada na API), chama `ensureSongDetails(songId)` automaticamente para buscar letra completa no LRCLIB, BPM/áudio no Deezer e o vídeo verificado no YouTube.
  - **Abas por Instrumento:** `Voz / Cantor (Letra)`, `Violão`, `Guitarra`, `Teclado`, `Baixo`, `Violino` e `Cavaquinho / Ukulele`.
  - **Experiência para Cantores:** Selecionar `Voz / Cantor (Letra)` ou ativar o botão **`Apenas letra`** oculta cifras e diagramas para leitura limpa com fonte ampliada, mantendo extensão vocal, dicas interpretativas e partitura melódica opcional.
  - **Ferramentas Musicais:** Transposição cromática (`-1` / `+1` semitom em `src/utils/chords.ts`), ajuste de capotraste (0–7), rolagem automática com controle de velocidade (`0.5x`–`2.0x`), divisão em duas colunas e **Modo Leitura**.
  - **Diagramas e Partituras (`src/components/ChordDiagram.tsx`, `src/components/StaffAndTab.tsx`):** Diagramas de violão/teclado/cavaquinho ao passar ou clicar no acorde (com som real) e pauta musical interativa na Clave de Sol com botão **Ouvir notas** e notas clicáveis individualmente.
  - **Vídeo do YouTube:** Player incorporado público (`youtube.com/embed/...`) com fallback automático elegante e link direto `"Abrir no YouTube"` quando o detentor dos direitos bloqueia embed.

### Passo 7 — Player Integrado (Áudio Oficial + Síntese Harmônica)
- **Motor de Áudio (`src/utils/audioEngine.ts`, `src/components/IntegratedPlayer.tsx`):**
  - Quando a faixa possui `previewUrl` oficial (Deezer/iTunes), o player reproduz o streaming real de áudio (`HTMLAudioElement`) com controle de progresso, seek e volume.
  - Para composições autorais ou faixas sem stream, executa a progressão harmônica sintetizada via Web Audio API no tom transposto.
  - Inclui fila de reprodução expansível, modo aleatório (`shuffle`), repetição (`off` / `all` / `one`) e atalho direto para abrir a cifra da faixa atual.

### Passo 8 — Biblioteca, Playlists Personalizadas, Favoritos e Histórico
- **Biblioteca (`src/pages/LibraryPage.tsx`):**
  - **Playlists personalizadas:** Criar, editar nome/descrição, reordenar faixas (subir/descer), remover músicas e iniciar a fila completa no Player Integrado.
  - **Favoritos:** Lista sincronizada com o Firestore (`userLibrary`).
  - **Histórico:** Registro das últimas faixas acessadas/tocadas com barra de progresso.

### Passo 9 — Composições Autorais com Controle de Visibilidade
- **Estúdio de Criação (`src/pages/CreateSongPage.tsx`):**
  - Formulário completo para título, autor, coautores, gênero, tom, BPM, link do YouTube, múltiplas seções (`Verso`, `Refrão`, etc.), atalhos para inserção rápida de acordes, tablatura/notas complementares e pré-visualização em tempo real.
  - **3 Níveis de Visibilidade:**
    - `Privado` — visível apenas no perfil do autor.
    - `Studio` — compartilhado apenas com os integrantes do Studio selecionado.
    - `Público` — visível no perfil e indexado na busca de Explorar.

### Passo 10 — Meu Studio Colaborativo para Bandas
- **Workspace Privado da Banda (`src/pages/StudioPage.tsx`, `src/context/StudioContext.tsx`):**
  - **Isolamento por Participação:** Cada músico visualiza apenas os Studios que criou ou nos quais participa como integrante (`ownerId` / `memberUids` sincronizados com o Firestore); quem ainda não faz parte de nenhum grupo vê uma tela para criar o seu próprio Studio.
  - **Sessões de 0 a 3:** É possível manter o Studio com **0 sessões** (inclusive excluir todas as sessões existentes) ou criar até **3 sessões simultâneas**, com bloqueio orientativo ao atingir o limite do Plano V1.
  - **Visualização por Instrumento na Mesma Música:** Cada integrante da banda (Voz, Violão, Guitarra, Baixo, Teclado, Violino) pode abrir a música da sessão já adaptada ao seu instrumento e formato.
  - **Gestão de Integrantes e Chat:** Permite adicionar e **remover integrantes**, alterar cargos (`Administrador`, `Editor`, `Visualizador`), gerenciar convites, excluir anotações e **apagar mensagens individuais ou limpar toda a conversa do chat** para mantê-lo organizado.

---

## 3. Endpoints da API (`/api/*`)

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/api/music/charts` | Retorna artistas e faixas reais em destaque (Deezer Global + buscas brasileiras Gospel/Rock). |
| `GET` | `/api/music/search?q={termo}` | Busca paralela em Deezer (artistas, faixas, álbuns) e iTunes BR (faixas). |
| `GET` | `/api/music/artist/{id}?name={nome}` | Perfil oficial do artista/banda no Deezer enriquecido com dados biográficos do MusicBrainz, top faixas e álbuns. |
| `GET` | `/api/music/album/{id}` | Detalhes do álbum e lista completa de faixas reais no Deezer. |
| `GET` | `/api/music/song-details?title={t}&artist={a}&deezerId={id}` | Agrega metadados/BPM/preview do Deezer, letra completa via LRCLIB e vídeo real do YouTube verificado via `oembed`. |
| `GET` | `/api/youtube/search?q={termo}` | Busca direta e verificação de incorporação no YouTube. |

---

## 4. Estrutura de Arquivos

```text
.
├── server.ts                          # Servidor Express (porta 3000) + proxy de APIs musicais + Vite middleware
├── index.html                         # Ponto de entrada HTML e fontes Google
├── firebase-applet-config.json        # Configuração do projeto Firebase provisionado
├── firebase-blueprint.json            # Esquema formal das coleções Firestore
├── firestore.rules                    # Regras de segurança implantadas no Firestore
├── eslint.config.mjs                  # Auditoria ESLint para regras de segurança do Firebase
├── security_spec.md                   # Especificação de segurança e controle de acesso
├── public/
│   └── STUDIO_Documentacao_Passo_a_Passo.pdf  # Documentação completa em PDF
└── src/
    ├── App.tsx                        # Roteamento interno das páginas
    ├── firebase.ts                    # Inicialização Firebase Auth (Google) + Firestore + tratador de erros
    ├── context/StudioContext.tsx      # Estado global, sincronização Auth/Firestore, Player e cache da API
    ├── services/musicApi.ts           # Cliente tipado e normalizador de Deezer, iTunes, LRCLIB e YouTube
    ├── types/studio.ts                # Tipos TypeScript do domínio (Song, Artist, Studio, Playlist, UserProfile)
    ├── i18n/translations.ts           # Traduções completas pt-BR, en e es
    ├── data/catalogData.ts            # Repertório curado inicial, Studio de exemplo e histórico
    ├── utils/
    │   ├── chords.ts                  # Transposição cromática e dicionário de diagramas
    │   ├── audioEngine.ts             # Motor de áudio (HTMLAudioElement para prévias + Web Audio API)
    │   └── assets.ts                  # Mapeamento dos assets visuais gerados
    ├── components/
    │   ├── Layout.tsx                 # Sidebar responsiva, barra de busca, notificações e avatar do usuário
    │   ├── IntegratedPlayer.tsx       # Barra fixa inferior do player com fila e controles
    │   ├── ChordDiagram.tsx           # Diagramas interativos para violão, teclado e cavaquinho
    │   ├── StaffAndTab.tsx            # Partitura na Clave de Sol clicável + player melódico + tablaturas
    │   ├── Artwork.tsx                # Renderização resiliente de capas e avatares
    │   └── Modals.tsx                 # Modais de Login Google, Playlists, Sessão do Studio e Denúncias
    └── pages/
        ├── HomePage.tsx               # Carrossel 5 slides, Top Artistas, Mais Acessadas, Histórico e Meu Studio
        ├── ExplorePage.tsx            # Busca multi-API em tempo real (artistas, bandas, álbuns, músicas, playlists)
        ├── ArtistPage.tsx             # Perfil do artista/banda, discografia e faixas de álbuns
        ├── SongPage.tsx               # Cifras, Voz/Cantor, Apenas Letra, partitura, notas e vídeo YouTube
        ├── StudioPage.tsx             # Ensaios colaborativos, limite 3 sessões, notas, chat e membros
        ├── CreateSongPage.tsx         # Editor de composições autorais com visibilidade granular
        ├── LibraryPage.tsx            # Playlists personalizadas, favoritos e histórico
        ├── ProfilePage.tsx            # Perfil com foto da conta Google, upload de foto customizada e autorais
        └── SettingsPage.tsx           # Idioma, tema claro/escuro, instrumento padrão e acessibilidade
```

---

## 5. Como Clonar, Executar e Validar Localmente

```bash
# 1. Clonar o repositório oficial
gh repo clone Lukas656/StudioMusic
# ou via Git HTTPS:
git clone https://github.com/Lukas656/StudioMusic.git
cd StudioMusic

# 2. Instalar dependências
npm install

# 3. Iniciar servidor full-stack (Express + Vite na porta 3000)
npm run dev

# 4. Verificar tipagem TypeScript
npm run lint

# 5. Gerar build de produção e iniciar servidor
npm run build
npm start
```

> **Observação de Segurança e Deploy:** Sempre revise o arquivo `firestore.rules` antes de ampliar o acesso público no Firebase Console. Caso publique em um novo domínio próprio, adicione esse domínio em **Firebase Authentication → Settings → Authorized domains** para que o login com Google funcione fora de `localhost`.
