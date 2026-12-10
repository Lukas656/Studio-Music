import { ContentFormat, InstrumentType, Locale, StudioRole, VisibilityType } from '../types/studio';

export interface TranslationDictionary {
  nav: {
    home: string;
    explore: string;
    myStudio: string;
    create: string;
    favorites: string;
    library: string;
    profile: string;
    settings: string;
    about: string;
    signOut: string;
    signIn: string;
    visitorMode: string;
    searchPlaceholder: string;
  };
  instruments: Record<InstrumentType, string>;
  formats: Record<ContentFormat, string>;
  roles: Record<StudioRole, string>;
  visibility: Record<VisibilityType, string>;
  home: {
    heroSlides: Array<{
      eyebrow: string;
      title: string;
      subtitle: string;
      cta: string;
    }>;
    topArtists: string;
    mostAccessed: string;
    continueFrom: string;
    progressLabel: string;
    myStudioTitle: string;
    myStudioSubtitle: string;
    accessStudio: string;
    activeSessions: string;
    personalPlaylists: string;
    seeAll: string;
  };
  explore: {
    title: string;
    subtitle: string;
    tabs: {
      all: string;
      artists: string;
      songs: string;
      bands: string;
      albums: string;
      playlists: string;
    };
    genreFilter: string;
    allGenres: string;
    formatFilter: string;
    allFormats: string;
    noResults: string;
    artistsSection: string;
    songsSection: string;
    albumsSection: string;
    playlistsSection: string;
    searchingApi: string;
  };
  artist: {
    follow: string;
    following: string;
    verified: string;
    tabs: {
      songs: string;
      about: string;
      playlists: string;
      videos: string;
    };
    albums: string;
    songs: string;
    officialVideos: string;
    promoEyebrow: string;
    promoTitle: string;
    promoSubtitle: string;
    promoCta: string;
    noVideos: string;
  };
  song: {
    originalKey: string;
    activeKey: string;
    capo: string;
    transpose: string;
    autoScroll: string;
    speed: string;
    splitColumns: string;
    readingMode: string;
    exitReadingMode: string;
    chordsStripTitle: string;
    chordHoverHint: string;
    notRegisteredTitle: string;
    notRegisteredDesc: string;
    availableFormatsLabel: string;
    videoTitle: string;
    videoPublicBadge: string;
    videoBlockedTitle: string;
    videoBlockedDesc: string;
    openYoutube: string;
    simulateBlocked: string;
    restoreEmbed: string;
    saveToPlaylist: string;
    addToStudio: string;
    reportIssue: string;
    listenInPlayer: string;
    playChord: string;
    tabTitle: string;
    bassTitle: string;
    sheetTitle: string;
    keyboardTitle: string;
    lyricsOnlyBadge: string;
    lyricsOnlyToggle: string;
    showNotesToggle: string;
    vocalGuideTitle: string;
    melodyNotesTitle: string;
    playMelody: string;
    stopMelody: string;
  };
  studio: {
    invite: string;
    settingsBtn: string;
    tabs: {
      sessions: string;
      playlists: string;
      chat: string;
      members: string;
      settings: string;
    };
    mySessions: string;
    ofMax: string;
    newSession: string;
    limitReachedTitle: string;
    limitReachedDesc: string;
    addSongToSession: string;
    sessionKey: string;
    collaborativeHeadline: string;
    collaborativeDesc: string;
    openForMember: string;
    activeViews: string;
    sharedNotes: string;
    addNotePlaceholder: string;
    sendNote: string;
    chatPlaceholder: string;
    sendMessage: string;
    pendingInvites: string;
    activeMembers: string;
    acceptInviteDemo: string;
    resendInvite: string;
    cancelInvite: string;
    inviteModalTitle: string;
    emailLabel: string;
    roleLabel: string;
    sendInviteBtn: string;
    sharedPlaylistsDesc: string;
    createSharedPlaylist: string;
    studioNameLabel: string;
    studioDescLabel: string;
    saveStudioSettings: string;
    deleteSession: string;
    removeMember: string;
    addMemberBtn: string;
    memberNameLabel: string;
    memberInstrumentLabel: string;
    noSessionsTitle: string;
    noSessionsDesc: string;
    noStudiosTitle: string;
    noStudiosDesc: string;
    createStudioBtn: string;
    createAnotherStudioBtn: string;
    deleteStudioBtn: string;
    leaveStudioBtn: string;
    clearChatBtn: string;
    confirmClearChat: string;
    deleteMessage: string;
    emptyChat: string;
    ownerBadge: string;
  };
  create: {
    title: string;
    editingTitle: string;
    subtitle: string;
    songTitle: string;
    description: string;
    mainAuthor: string;
    collaborators: string;
    genre: string;
    key: string;
    bpm: string;
    youtubeUrl: string;
    visibilityLabel: string;
    targetStudio: string;
    sectionsTitle: string;
    addSection: string;
    sectionLabel: string;
    chordsLineLabel: string;
    lyricsLineLabel: string;
    quickChordInsert: string;
    instrumentExtrasTitle: string;
    tabContentLabel: string;
    publishBtn: string;
    saveChangesBtn: string;
    previewLabel: string;
    visibilityHelp: Record<VisibilityType, string>;
  };
  library: {
    title: string;
    subtitle: string;
    tabs: {
      playlists: string;
      favorites: string;
      history: string;
    };
    newPlaylist: string;
    playlistTitle: string;
    playlistDesc: string;
    createBtn: string;
    playQueue: string;
    editPlaylist: string;
    deletePlaylist: string;
    emptyPlaylists: string;
    emptyFavorites: string;
    emptyHistory: string;
    tracksCount: string;
    moveUp: string;
    moveDown: string;
    removeTrack: string;
    addSongs: string;
  };
  profile: {
    title: string;
    visitorBannerTitle: string;
    visitorBannerDesc: string;
    signInGoogle: string;
    switchToVisitor: string;
    editProfile: string;
    saveProfile: string;
    mainInstrument: string;
    planQuota: string;
    authorialSongs: string;
    newComposition: string;
    followedArtists: string;
    savedPlaylists: string;
    visibilityFilters: {
      all: string;
      public: string;
      studio: string;
      private: string;
    };
    noAuthorial: string;
  };
  settings: {
    title: string;
    subtitle: string;
    languageLabel: string;
    themeLabel: string;
    lightTheme: string;
    darkTheme: string;
    defaultInstrument: string;
    notifications: string;
    notificationsDesc: string;
    accessibilityTitle: string;
    fontScaleLabel: string;
    scales: {
      normal: string;
      large: string;
      xlarge: string;
    };
    highContrast: string;
    highContrastDesc: string;
    saveChanges: string;
    savedToast: string;
  };
  player: {
    emptyTitle: string;
    emptySubtitle: string;
    play: string;
    pause: string;
    previous: string;
    next: string;
    queue: string;
    openSong: string;
    repeatOff: string;
    repeatAll: string;
    repeatOne: string;
    shuffle: string;
  };
  auth: {
    modalTitle: string;
    modalDesc: string;
    continueGoogle: string;
    customSignInTitle: string;
    nameLabel: string;
    emailLabel: string;
    instrumentLabel: string;
    enterBtn: string;
    stayVisitor: string;
  };
  modals: {
    addToPlaylistTitle: string;
    quickCreatePlaylist: string;
    addToStudioTitle: string;
    selectSession: string;
    targetKeyLabel: string;
    reportTitle: string;
    reportReason: string;
    reportReasons: {
      copyright: string;
      chords_error: string;
      inappropriate: string;
      missing_song: string;
      other: string;
    };
    reportDetails: string;
    submitReport: string;
    close: string;
  };
  common: {
    songsCount: string;
    save: string;
    cancel: string;
    edit: string;
    delete: string;
    play: string;
    favorite: string;
    favorited: string;
    share: string;
    copiedLink: string;
    bpm: string;
    min: string;
  };
  about: {
    title: string;
    subtitle: string;
    tagline: string;
    introTitle: string;
    introBody: string;
    highlightsTitle: string;
    highlights: Array<{
      title: string;
      desc: string;
    }>;
    creditsTitle: string;
    createdByLabel: string;
    rightsNotice: string;
    portfolioLabel: string;
    socialsTitle: string;
  };
}

export const TRANSLATIONS: Record<Locale, TranslationDictionary> = {
  'pt-BR': {
    nav: {
      home: 'Início',
      explore: 'Explorar',
      myStudio: 'Meu Studio',
      create: 'Criar',
      favorites: 'Favoritos',
      library: 'Biblioteca',
      profile: 'Perfil',
      settings: 'Configurações',
      about: 'Sobre',
      signOut: 'Sair',
      signIn: 'Entrar com Google',
      visitorMode: 'Visitante',
      searchPlaceholder: 'Buscar músicas, artistas, bandas ou playlists...',
    },
    instruments: {
      voz: 'Voz / Cantor (Letra)',
      violao: 'Violão',
      guitarra: 'Guitarra',
      teclado: 'Teclado',
      baixo: 'Baixo',
      violino: 'Violino',
      cavaquinho: 'Cavaquinho / Ukulele',
    },
    formats: {
      cifra: 'Cifra',
      tablatura: 'Tablatura',
      partitura: 'Partitura',
      letra: 'Letra',
      video: 'Vídeo',
      linha_baixo: 'Linha de baixo',
      solo: 'Solo',
    },
    roles: {
      admin: 'Administrador',
      editor: 'Editor',
      viewer: 'Visualizador',
    },
    visibility: {
      private: 'Rascunho privado',
      studio: 'Compartilhada com Studio',
      public: 'Pública',
    },
    home: {
      heroSlides: [
        {
          eyebrow: 'Synora · Plataforma Colaborativa',
          title: 'Sua próxima música começa aqui.',
          subtitle: 'Cifras, tablaturas, partituras e playlists personalizadas com visualização por instrumento em tempo real.',
          cta: 'Explorar músicas',
        },
        {
          eyebrow: 'Meu Studio · Ensaio em Banda',
          title: 'Na mesma música, cada músico vê o seu instrumento.',
          subtitle: 'Violão vê cifra, guitarra vê tablatura, baixo vê linha e violino acompanha a partitura sincronizada.',
          cta: 'Abrir Meu Studio',
        },
        {
          eyebrow: 'Playlists & Player Integrado',
          title: 'Monte seu repertório e toque sem interrupções.',
          subtitle: 'Crie playlists pessoais ou compartilhadas no Studio e acompanhe a progressão harmônica no player integrado.',
          cta: 'Ir para Biblioteca',
        },
        {
          eyebrow: 'Composições Autorais',
          title: 'Escreva letras, cifras e publique quando estiver pronto.',
          subtitle: 'Mantenha rascunhos privados, compartilhe com sua banda no Studio ou publique para toda a comunidade.',
          cta: 'Criar composição',
        },
        {
          eyebrow: 'Diagramas & Transposição',
          title: 'Transponha o tom e visualize acordes no braço ou teclado.',
          subtitle: 'Ajuste capotraste, rolagem automática e diagramas interativos em qualquer música do catálogo.',
          cta: 'Ver músicas em alta',
        },
      ],
      topArtists: 'Top Artistas',
      mostAccessed: 'Músicas mais acessadas',
      continueFrom: 'Continue de onde paraste',
      progressLabel: 'Progresso',
      myStudioTitle: 'Meu Studio',
      myStudioSubtitle: 'Repertório compartilhado e sessões colaborativas',
      accessStudio: 'Acessar',
      activeSessions: 'sessões ativas',
      personalPlaylists: 'Suas playlists personalizadas',
      seeAll: 'Ver tudo',
    },
    explore: {
      title: 'Explorar',
      subtitle: 'Pesquise por músicas, artistas, bandas ou álbuns reais em tempo real.',
      tabs: {
        all: 'Tudo',
        artists: 'Artistas',
        songs: 'Músicas',
        bands: 'Bandas',
        albums: 'Álbuns',
        playlists: 'Playlists',
      },
      genreFilter: 'Gênero',
      allGenres: 'Todos os gêneros',
      formatFilter: 'Conteúdo disponível',
      allFormats: 'Todos os formatos',
      noResults: 'Nenhum resultado encontrado para os filtros atuais.',
      artistsSection: 'Artistas e Bandas',
      songsSection: 'Músicas encontradas',
      albumsSection: 'Álbuns reais',
      playlistsSection: 'Playlists recomendadas',
      searchingApi: 'Buscando artistas, álbuns e músicas reais...',
    },
    artist: {
      follow: 'Seguir',
      following: 'Seguindo',
      verified: 'Artista verificado',
      tabs: {
        songs: 'Músicas',
        about: 'Sobre',
        playlists: 'Playlists',
        videos: 'Vídeos',
      },
      albums: 'Álbuns',
      songs: 'Músicas',
      officialVideos: 'Vídeos Oficiais',
      promoEyebrow: 'Aprenda música',
      promoTitle: 'Tocando juntos, mais longe',
      promoSubtitle: 'Acesse cifra completa, partitura e playback integrado para ensaiar com sua banda.',
      promoCta: 'Abrir Meu Studio',
      noVideos: 'Nenhum vídeo oficial vinculado a este artista.',
    },
    song: {
      originalKey: 'Tom original',
      activeKey: 'Tom atual',
      capo: 'Capotraste',
      transpose: 'Tom',
      autoScroll: 'Rolagem automática',
      speed: 'Velocidade',
      splitColumns: 'Dividir em colunas',
      readingMode: 'Modo leitura',
      exitReadingMode: 'Sair do modo leitura',
      chordsStripTitle: 'Acordes da música',
      chordHoverHint: 'Passe o cursor ou toque em qualquer acorde para ver o diagrama completo e ouvir.',
      notRegisteredTitle: 'Conteúdo ainda não cadastrado para este instrumento',
      notRegisteredDesc: 'Este arranjo específico ainda não foi publicado para o instrumento selecionado. Você pode consultar a cifra base ou selecionar outro instrumento.',
      availableFormatsLabel: 'Formatos disponíveis neste instrumento',
      videoTitle: 'Vídeo de referência',
      videoPublicBadge: 'Reprodução pública sem login',
      videoBlockedTitle: 'Incorporação indisponível pelo titular',
      videoBlockedDesc: 'O YouTube ou o proprietário bloqueou a reprodução incorporada deste vídeo fora do YouTube.',
      openYoutube: 'Abrir no YouTube',
      simulateBlocked: 'Simular bloqueio de embed',
      restoreEmbed: 'Restaurar player incorporado',
      saveToPlaylist: 'Salvar em playlist',
      addToStudio: 'Adicionar à sessão',
      reportIssue: 'Denunciar / Direitos',
      listenInPlayer: 'Tocar no Player',
      playChord: 'Ouvir acorde',
      tabTitle: 'Tablatura & Solo',
      bassTitle: 'Linha de baixo',
      sheetTitle: 'Partitura e notas da música',
      keyboardTitle: 'Voicings de teclado',
      lyricsOnlyBadge: 'Modo Cantor · Apenas Letra',
      lyricsOnlyToggle: 'Apenas letra',
      showNotesToggle: 'Notas & Partitura',
      vocalGuideTitle: 'Guia vocal para cantores',
      melodyNotesTitle: 'Notas completas da melodia (clique para ouvir)',
      playMelody: 'Ouvir notas',
      stopMelody: 'Parar',
    },
    studio: {
      invite: 'Convidar',
      settingsBtn: 'Definições',
      tabs: {
        sessions: 'Sessões',
        playlists: 'Playlists',
        chat: 'Chat',
        members: 'Integrantes',
        settings: 'Configurações',
      },
      mySessions: 'Minhas Sessões',
      ofMax: 'de',
      newSession: 'Nova Sessão',
      limitReachedTitle: 'Limite de 2 sessões atingido (Plano Free)',
      limitReachedDesc: 'No Plano Free você pode manter até 2 sessões ativas. Faça upgrade para o Plano Pro ou reutilize uma sessão existente.',
      addSongToSession: 'Adicionar música',
      sessionKey: 'Tom definido',
      collaborativeHeadline: 'Na mesma música, cada músico vê o seu instrumento',
      collaborativeDesc: 'Clique em qualquer integrante para abrir a música adaptada ao instrumento e formato dele.',
      openForMember: 'Abrir como',
      activeViews: 'Visualizações da Sessão',
      sharedNotes: 'Anotações partilhadas',
      addNotePlaceholder: 'Deixar orientação de dinâmica, entrada ou virada...',
      sendNote: 'Publicar anotação',
      chatPlaceholder: 'Enviar mensagem para a banda...',
      sendMessage: 'Enviar',
      pendingInvites: 'Convites pendentes',
      activeMembers: 'Integrantes ativos',
      acceptInviteDemo: 'Simular aceite',
      resendInvite: 'Reenviar',
      cancelInvite: 'Cancelar',
      inviteModalTitle: 'Convidar integrante para o Studio',
      emailLabel: 'E-mail do músico',
      roleLabel: 'Permissão',
      sendInviteBtn: 'Enviar convite',
      sharedPlaylistsDesc: 'Playlists acessíveis a todos os integrantes deste Studio para ensaios e cultos/shows.',
      createSharedPlaylist: 'Nova playlist do Studio',
      studioNameLabel: 'Nome do Studio',
      studioDescLabel: 'Descrição do Studio',
      saveStudioSettings: 'Salvar definições do Studio',
      deleteSession: 'Excluir sessão',
      removeMember: 'Remover integrante',
      addMemberBtn: 'Adicionar integrante',
      memberNameLabel: 'Nome do integrante',
      memberInstrumentLabel: 'Instrumento',
      noSessionsTitle: 'Nenhuma sessão criada ainda',
      noSessionsDesc: 'Você pode manter o Studio sem sessões ou criar até 2 sessões de ensaio no Plano Free (ilimitadas no Plano Pro).',
      noStudiosTitle: 'Você ainda não participa de nenhum Studio',
      noStudiosDesc: 'Por privacidade, cada músico vê apenas os Studios que criou ou nos quais foi adicionado como integrante.',
      createStudioBtn: 'Criar Meu Studio',
      createAnotherStudioBtn: 'Novo Studio',
      deleteStudioBtn: 'Excluir Studio',
      leaveStudioBtn: 'Sair do Studio',
      clearChatBtn: 'Limpar conversa',
      confirmClearChat: 'Confirmar limpeza',
      deleteMessage: 'Excluir mensagem',
      emptyChat: 'Nenhuma mensagem no chat ainda. Envie a primeira mensagem para o grupo.',
      ownerBadge: 'Criador',
    },
    create: {
      title: 'Nova composição autoral',
      editingTitle: 'Editar composição autoral',
      subtitle: 'Estruture letra, cifra e arranjos por instrumento e escolha quem pode visualizar.',
      songTitle: 'Título da música',
      description: 'Sinopse ou observações',
      mainAuthor: 'Autor principal',
      collaborators: 'Coautores / Créditos (separados por vírgula)',
      genre: 'Gênero',
      key: 'Tom',
      bpm: 'BPM',
      youtubeUrl: 'Link ou ID do YouTube (opcional)',
      visibilityLabel: 'Visibilidade',
      targetStudio: 'Studio destino',
      sectionsTitle: 'Seções da música',
      addSection: 'Adicionar seção',
      sectionLabel: 'Nome da seção',
      chordsLineLabel: 'Linha de acordes (ex: G   D/F#   Em7   C9)',
      lyricsLineLabel: 'Letra correspondente',
      quickChordInsert: 'Inserir acorde rápido',
      instrumentExtrasTitle: 'Conteúdo complementar por instrumento (opcional)',
      tabContentLabel: 'Tablatura / Notas de arranjo',
      publishBtn: 'Salvar composição',
      saveChangesBtn: 'Atualizar composição',
      previewLabel: 'Pré-visualização da cifra',
      visibilityHelp: {
        private: 'Visível apenas para você no seu perfil.',
        studio: 'Compartilhada apenas com os integrantes do Studio escolhido.',
        public: 'Publicada no seu perfil e disponível na busca de Explorar.',
      },
    },
    library: {
      title: 'Minha Biblioteca',
      subtitle: 'Gerencie suas playlists personalizadas, músicas favoritas e histórico de estudo.',
      tabs: {
        playlists: 'Playlists personalizadas',
        favorites: 'Favoritos',
        history: 'Histórico',
      },
      newPlaylist: 'Nova playlist',
      playlistTitle: 'Nome da playlist',
      playlistDesc: 'Descrição (opcional)',
      createBtn: 'Criar playlist',
      playQueue: 'Tocar fila',
      editPlaylist: 'Editar playlist',
      deletePlaylist: 'Excluir playlist',
      emptyPlaylists: 'Você ainda não criou playlists personalizadas.',
      emptyFavorites: 'Nenhuma música favoritada ainda. Explore o catálogo e marque suas preferidas.',
      emptyHistory: 'Seu histórico de reprodução aparecerá aqui.',
      tracksCount: 'músicas',
      moveUp: 'Subir',
      moveDown: 'Descer',
      removeTrack: 'Remover',
      addSongs: 'Explorar músicas para adicionar',
    },
    profile: {
      title: 'Perfil do Músico',
      visitorBannerTitle: 'Você está navegando no Modo Visitante',
      visitorBannerDesc: 'Visitantes podem explorar o catálogo, ler cifras e assistir vídeos públicos do YouTube. Entre com sua conta Google para salvar favoritos, playlists, composições autorais e acessar o Meu Studio.',
      signInGoogle: 'Entrar com conta Google',
      switchToVisitor: 'Alternar para Modo Visitante',
      editProfile: 'Editar perfil',
      saveProfile: 'Salvar perfil',
      mainInstrument: 'Instrumento principal',
      planQuota: 'Cota de sessões do Studio',
      authorialSongs: 'Composições autorais',
      newComposition: 'Nova composição',
      followedArtists: 'Artistas seguidos',
      savedPlaylists: 'Playlists personalizadas',
      visibilityFilters: {
        all: 'Todas',
        public: 'Públicas',
        studio: 'Studio',
        private: 'Privadas',
      },
      noAuthorial: 'Nenhuma composição neste filtro ainda.',
    },
    settings: {
      title: 'Configurações',
      subtitle: 'Ajuste idioma da interface, tema visual, instrumento padrão e acessibilidade.',
      languageLabel: 'Idioma da interface',
      themeLabel: 'Tema visual',
      lightTheme: 'Claro',
      darkTheme: 'Escuro',
      defaultInstrument: 'Instrumento principal',
      notifications: 'Notificações',
      notificationsDesc: 'Receber avisos de convites, mensagens do Studio e alterações de repertório.',
      accessibilityTitle: 'Acessibilidade',
      fontScaleLabel: 'Tamanho de texto',
      scales: {
        normal: 'Normal',
        large: 'Grande',
        xlarge: 'Extra Grande',
      },
      highContrast: 'Alto contraste',
      highContrastDesc: 'Reforça o contraste entre texto, acordes e plano de fundo.',
      saveChanges: 'Guardar alterações',
      savedToast: 'Preferências guardadas com sucesso.',
    },
    player: {
      emptyTitle: 'Nenhuma música em reprodução',
      emptySubtitle: 'Escolha uma música ou playlist para iniciar o player integrado',
      play: 'Reproduzir',
      pause: 'Pausar',
      previous: 'Anterior',
      next: 'Próxima',
      queue: 'Fila',
      openSong: 'Abrir cifra',
      repeatOff: 'Repetir desativado',
      repeatAll: 'Repetir fila',
      repeatOne: 'Repetir faixa',
      shuffle: 'Ordem aleatória',
    },
    auth: {
      modalTitle: 'Entre na Synora com sua conta',
      modalDesc: 'Para favoritar músicas, criar playlists personalizadas, salvar composições autorais e colaborar no Meu Studio, faça login abaixo.',
      continueGoogle: 'Continuar como Lucas Santos (Google)',
      customSignInTitle: 'Ou entrar com outro perfil de músico',
      nameLabel: 'Nome completo',
      emailLabel: 'E-mail',
      instrumentLabel: 'Instrumento principal',
      enterBtn: 'Entrar na Synora',
      stayVisitor: 'Continuar como visitante',
    },
    modals: {
      addToPlaylistTitle: 'Salvar em playlist personalizada',
      quickCreatePlaylist: 'Criar nova playlist com esta música',
      addToStudioTitle: 'Adicionar música à sessão do Studio',
      selectSession: 'Escolha a sessão',
      targetKeyLabel: 'Tom para o ensaio (opcional)',
      reportTitle: 'Denunciar / Direitos Autorais',
      reportReason: 'Motivo da solicitação',
      reportReasons: {
        copyright: 'Violação de direitos autorais / autoria',
        chords_error: 'Erro grave na cifra ou letra',
        inappropriate: 'Conteúdo inadequado',
        missing_song: 'Solicitar inclusão de música ausente',
        other: 'Outro motivo',
      },
      reportDetails: 'Detalhes para moderação',
      submitReport: 'Enviar denúncia',
      close: 'Fechar',
    },
    common: {
      songsCount: 'músicas',
      save: 'Salvar',
      cancel: 'Cancelar',
      edit: 'Editar',
      delete: 'Excluir',
      play: 'Tocar',
      favorite: 'Favoritar',
      favorited: 'Favoritado',
      share: 'Compartilhar',
      copiedLink: 'Link copiado para a área de transferência.',
      bpm: 'BPM',
      min: 'min',
    },
    about: {
      title: 'Sobre a Synora',
      subtitle: 'Conheça a proposta do projeto, o que ele atende e os direitos de criação.',
      tagline: 'PLAY. CREATE. CONNECT.',
      introTitle: 'Apresentação do Projeto',
      introBody:
        'A Synora é uma plataforma musical colaborativa pensada para aproximar músicos, cantores, bandas, equipes de louvor e estudantes de música em um único espaço. A ideia central é simples: na mesma música, cada integrante consegue acompanhar o que precisa para tocar melhor — seja a letra limpa para cantar, a cifra com transposição de tom, a tablatura ou a partitura com leitura guiada — sem precisar alternar entre vários aplicativos durante o estudo ou o ensaio.',
      highlightsTitle: 'O que a Synora atende',
      highlights: [
        {
          title: 'Visualização por instrumento',
          desc: 'Cifras, letras limpas para voz, tablaturas, linhas de baixo, dicas de teclado e partitura interativa com áudio das notas.',
        },
        {
          title: 'Estudo prático e contínuo',
          desc: 'Transposição rápida de tom, capotraste, diagramas de acordes, rolagem automática, player integrado e histórico de onde você parou.',
        },
        {
          title: 'Criação autoral e repertório',
          desc: 'Monte playlists personalizadas, salve suas músicas favoritas e publique composições próprias de forma privada, em grupo ou aberta.',
        },
        {
          title: 'Ensaio colaborativo no Meu Studio',
          desc: 'Organize sessões de ensaio com sua banda, compartilhe repertórios, troque anotações musicais e converse com os integrantes em um só lugar.',
        },
      ],
      creditsTitle: 'Direitos e Autoria',
      createdByLabel: 'Criado por',
      rightsNotice: '© 2026 Synora · Todos os direitos reservados.',
      portfolioLabel: 'Portfólio oficial',
      socialsTitle: 'Redes sociais e contatos',
    },
  },
  en: {
    nav: {
      home: 'Home',
      explore: 'Explore',
      myStudio: 'My Studio',
      create: 'Create',
      favorites: 'Favorites',
      library: 'Library',
      profile: 'Profile',
      settings: 'Settings',
      about: 'About',
      signOut: 'Sign out',
      signIn: 'Sign in with Google',
      visitorMode: 'Visitor',
      searchPlaceholder: 'Search songs, artists, bands or playlists...',
    },
    instruments: {
      voz: 'Vocals / Singer (Lyrics)',
      violao: 'Acoustic Guitar',
      guitarra: 'Electric Guitar',
      teclado: 'Keyboard',
      baixo: 'Bass',
      violino: 'Violin',
      cavaquinho: 'Cavaquinho / Ukulele',
    },
    formats: {
      cifra: 'Chords',
      tablatura: 'Tablature',
      partitura: 'Sheet Music',
      letra: 'Lyrics',
      video: 'Video',
      linha_baixo: 'Bassline',
      solo: 'Lead Solo',
    },
    roles: {
      admin: 'Administrator',
      editor: 'Editor',
      viewer: 'Viewer',
    },
    visibility: {
      private: 'Private draft',
      studio: 'Shared with Studio',
      public: 'Public',
    },
    home: {
      heroSlides: [
        {
          eyebrow: 'Synora · Collaborative Platform',
          title: 'Your next song starts here.',
          subtitle: 'Chords, tabs, sheet music and custom playlists with live per-instrument views.',
          cta: 'Explore songs',
        },
        {
          eyebrow: 'My Studio · Band Rehearsal',
          title: 'On the same song, every musician sees their instrument.',
          subtitle: 'Acoustic sees chords, electric sees tabs, bass sees bassline, and violin follows sheet music.',
          cta: 'Open My Studio',
        },
        {
          eyebrow: 'Playlists & Integrated Player',
          title: 'Build your setlist and practice seamlessly.',
          subtitle: 'Create personal or Studio playlists and follow chord progressions in the integrated player.',
          cta: 'Open Library',
        },
        {
          eyebrow: 'Original Compositions',
          title: 'Write lyrics, chords and publish when ready.',
          subtitle: 'Keep private drafts, share with your band inside Studio, or publish to the community.',
          cta: 'Create composition',
        },
        {
          eyebrow: 'Diagrams & Transposition',
          title: 'Transpose keys and inspect interactive chord voicings.',
          subtitle: 'Adjust capo, auto-scroll speed and interactive fretboard or keyboard diagrams on every song.',
          cta: 'Browse top songs',
        },
      ],
      topArtists: 'Top Artists',
      mostAccessed: 'Most Accessed Songs',
      continueFrom: 'Continue where you left off',
      progressLabel: 'Progress',
      myStudioTitle: 'My Studio',
      myStudioSubtitle: 'Shared repertoire and collaborative rehearsal sessions',
      accessStudio: 'Open',
      activeSessions: 'active sessions',
      personalPlaylists: 'Your custom playlists',
      seeAll: 'See all',
    },
    explore: {
      title: 'Explore',
      subtitle: 'Search real songs, artists, bands and albums in real time.',
      tabs: {
        all: 'All',
        artists: 'Artists',
        songs: 'Songs',
        bands: 'Bands',
        albums: 'Albums',
        playlists: 'Playlists',
      },
      genreFilter: 'Genre',
      allGenres: 'All genres',
      formatFilter: 'Available format',
      allFormats: 'All formats',
      noResults: 'No matching results for your current filters.',
      artistsSection: 'Artists & Bands',
      songsSection: 'Songs',
      albumsSection: 'Real Albums',
      playlistsSection: 'Recommended Playlists',
      searchingApi: 'Searching real artists, albums & songs...',
    },
    artist: {
      follow: 'Follow',
      following: 'Following',
      verified: 'Verified artist',
      tabs: {
        songs: 'Songs',
        about: 'About',
        playlists: 'Playlists',
        videos: 'Videos',
      },
      albums: 'Albums',
      songs: 'Songs',
      officialVideos: 'Official Videos',
      promoEyebrow: 'Learn music',
      promoTitle: 'Playing together, further',
      promoSubtitle: 'Open chord charts, sheet music and synchronized playback for your band.',
      promoCta: 'Open My Studio',
      noVideos: 'No official video linked to this artist yet.',
    },
    song: {
      originalKey: 'Original key',
      activeKey: 'Current key',
      capo: 'Capo',
      transpose: 'Key',
      autoScroll: 'Auto-scroll',
      speed: 'Speed',
      splitColumns: 'Split columns',
      readingMode: 'Reading mode',
      exitReadingMode: 'Exit reading mode',
      chordsStripTitle: 'Song chords',
      chordHoverHint: 'Hover or tap any chord to inspect its voicing diagram and preview audio.',
      notRegisteredTitle: 'Content not registered for this instrument yet',
      notRegisteredDesc: 'This specific arrangement has not been published for the selected instrument. Check the base chord chart or pick another instrument.',
      availableFormatsLabel: 'Formats available for this instrument',
      videoTitle: 'Reference video',
      videoPublicBadge: 'Public playback without login',
      videoBlockedTitle: 'Embed restricted by rights holder',
      videoBlockedDesc: 'YouTube or the rights holder disabled embedded playback outside YouTube.',
      openYoutube: 'Open on YouTube',
      simulateBlocked: 'Simulate embed restriction',
      restoreEmbed: 'Restore embedded player',
      saveToPlaylist: 'Save to playlist',
      addToStudio: 'Add to session',
      reportIssue: 'Report / Copyright',
      listenInPlayer: 'Play in Player',
      playChord: 'Preview chord',
      tabTitle: 'Tablature & Lead',
      bassTitle: 'Bassline',
      sheetTitle: 'Sheet Music & Song Notes',
      keyboardTitle: 'Keyboard Voicings',
      lyricsOnlyBadge: 'Singer Mode · Lyrics Only',
      lyricsOnlyToggle: 'Lyrics only',
      showNotesToggle: 'Notes & Sheet',
      vocalGuideTitle: 'Vocal guide for singers',
      melodyNotesTitle: 'Full melody notes (tap any note to hear)',
      playMelody: 'Play notes',
      stopMelody: 'Stop',
    },
    studio: {
      invite: 'Invite',
      settingsBtn: 'Settings',
      tabs: {
        sessions: 'Sessions',
        playlists: 'Playlists',
        chat: 'Chat',
        members: 'Members',
        settings: 'Settings',
      },
      mySessions: 'My Sessions',
      ofMax: 'of',
      newSession: 'New Session',
      limitReachedTitle: '2-session limit reached (Free Plan)',
      limitReachedDesc: 'Free Plan supports up to 2 active sessions. Upgrade to Pro or reuse an existing session.',
      addSongToSession: 'Add song',
      sessionKey: 'Session key',
      collaborativeHeadline: 'On the same song, every musician sees their instrument',
      collaborativeDesc: 'Click any band member to open the song tailored to their instrument view.',
      openForMember: 'Open as',
      activeViews: 'Active Session Views',
      sharedNotes: 'Shared rehearsal notes',
      addNotePlaceholder: 'Share dynamics, cue or arrangement notes...',
      sendNote: 'Post note',
      chatPlaceholder: 'Message your band...',
      sendMessage: 'Send',
      pendingInvites: 'Pending invites',
      activeMembers: 'Active members',
      acceptInviteDemo: 'Simulate accept',
      resendInvite: 'Resend',
      cancelInvite: 'Cancel',
      inviteModalTitle: 'Invite musician to Studio',
      emailLabel: 'Musician email',
      roleLabel: 'Role',
      sendInviteBtn: 'Send invite',
      sharedPlaylistsDesc: 'Playlists shared with every member in this Studio.',
      createSharedPlaylist: 'New Studio playlist',
      studioNameLabel: 'Studio name',
      studioDescLabel: 'Studio description',
      saveStudioSettings: 'Save Studio settings',
      deleteSession: 'Delete session',
      removeMember: 'Remove member',
      addMemberBtn: 'Add member',
      memberNameLabel: 'Member name',
      memberInstrumentLabel: 'Instrument',
      noSessionsTitle: 'No sessions created yet',
      noSessionsDesc: 'You can keep your Studio with zero sessions or create up to 2 sessions on the Free Plan (unlimited on Pro).',
      noStudiosTitle: 'You do not participate in any Studio yet',
      noStudiosDesc: 'For privacy, musicians only see Studios they created or participate in as members.',
      createStudioBtn: 'Create My Studio',
      createAnotherStudioBtn: 'New Studio',
      deleteStudioBtn: 'Delete Studio',
      leaveStudioBtn: 'Leave Studio',
      clearChatBtn: 'Clear chat',
      confirmClearChat: 'Confirm clear',
      deleteMessage: 'Delete message',
      emptyChat: 'No messages yet. Send the first message to your band.',
      ownerBadge: 'Owner',
    },
    create: {
      title: 'New original composition',
      editingTitle: 'Edit original composition',
      subtitle: 'Write structured lyrics, chords and instrument notes with granular visibility.',
      songTitle: 'Song title',
      description: 'Description or notes',
      mainAuthor: 'Main author',
      collaborators: 'Co-authors / Credits (comma separated)',
      genre: 'Genre',
      key: 'Key',
      bpm: 'BPM',
      youtubeUrl: 'YouTube link or ID (optional)',
      visibilityLabel: 'Visibility',
      targetStudio: 'Target Studio',
      sectionsTitle: 'Song sections',
      addSection: 'Add section',
      sectionLabel: 'Section name',
      chordsLineLabel: 'Chord line (e.g. G   D/F#   Em7   C9)',
      lyricsLineLabel: 'Matching lyrics',
      quickChordInsert: 'Quick chord insert',
      instrumentExtrasTitle: 'Additional instrument notes (optional)',
      tabContentLabel: 'Tablature / Arrangement notes',
      publishBtn: 'Save composition',
      saveChangesBtn: 'Update composition',
      previewLabel: 'Live chord preview',
      visibilityHelp: {
        private: 'Visible only to you on your profile.',
        studio: 'Shared only with members of the chosen Studio.',
        public: 'Published on your profile and searchable in Explore.',
      },
    },
    library: {
      title: 'My Library',
      subtitle: 'Manage custom playlists, favorite songs and listening history.',
      tabs: {
        playlists: 'Custom playlists',
        favorites: 'Favorites',
        history: 'History',
      },
      newPlaylist: 'New playlist',
      playlistTitle: 'Playlist title',
      playlistDesc: 'Description (optional)',
      createBtn: 'Create playlist',
      playQueue: 'Play queue',
      editPlaylist: 'Edit playlist',
      deletePlaylist: 'Delete playlist',
      emptyPlaylists: 'You have not created any custom playlists yet.',
      emptyFavorites: 'No favorite songs yet.',
      emptyHistory: 'Your listening history will appear here.',
      tracksCount: 'tracks',
      moveUp: 'Move up',
      moveDown: 'Move down',
      removeTrack: 'Remove',
      addSongs: 'Explore songs to add',
    },
    profile: {
      title: 'Musician Profile',
      visitorBannerTitle: 'Browsing in Visitor Mode',
      visitorBannerDesc: 'Visitors can browse, inspect chords and watch public YouTube embeds. Sign in with Google to save favorites, playlists, original songs and access My Studio.',
      signInGoogle: 'Sign in with Google',
      switchToVisitor: 'Switch to Visitor Mode',
      editProfile: 'Edit profile',
      saveProfile: 'Save profile',
      mainInstrument: 'Main instrument',
      planQuota: 'Studio session quota',
      authorialSongs: 'Original compositions',
      newComposition: 'New composition',
      followedArtists: 'Followed artists',
      savedPlaylists: 'Custom playlists',
      visibilityFilters: {
        all: 'All',
        public: 'Public',
        studio: 'Studio',
        private: 'Private',
      },
      noAuthorial: 'No compositions match this visibility filter.',
    },
    settings: {
      title: 'Settings',
      subtitle: 'Configure interface language, visual theme, main instrument and accessibility.',
      languageLabel: 'Interface language',
      themeLabel: 'Theme',
      lightTheme: 'Light',
      darkTheme: 'Dark',
      defaultInstrument: 'Main instrument',
      notifications: 'Notifications',
      notificationsDesc: 'Get alerts for Studio invites, messages and setlist updates.',
      accessibilityTitle: 'Accessibility',
      fontScaleLabel: 'Text size',
      scales: {
        normal: 'Normal',
        large: 'Large',
        xlarge: 'Extra Large',
      },
      highContrast: 'High contrast',
      highContrastDesc: 'Boosts contrast between chords, text and background.',
      saveChanges: 'Save changes',
      savedToast: 'Preferences saved.',
    },
    player: {
      emptyTitle: 'Nothing playing',
      emptySubtitle: 'Select a song or playlist to start the integrated player',
      play: 'Play',
      pause: 'Pause',
      previous: 'Previous',
      next: 'Next',
      queue: 'Queue',
      openSong: 'Open chart',
      repeatOff: 'Repeat off',
      repeatAll: 'Repeat queue',
      repeatOne: 'Repeat track',
      shuffle: 'Shuffle',
    },
    auth: {
      modalTitle: 'Sign in to Synora',
      modalDesc: 'Sign in to favorite songs, build custom playlists, publish original compositions and collaborate in My Studio.',
      continueGoogle: 'Continue as Lucas Santos (Google)',
      customSignInTitle: 'Or sign in with another musician profile',
      nameLabel: 'Full name',
      emailLabel: 'Email',
      instrumentLabel: 'Main instrument',
      enterBtn: 'Enter Synora',
      stayVisitor: 'Continue as visitor',
    },
    modals: {
      addToPlaylistTitle: 'Save to custom playlist',
      quickCreatePlaylist: 'Create new playlist with this song',
      addToStudioTitle: 'Add song to Studio session',
      selectSession: 'Select session',
      targetKeyLabel: 'Rehearsal key (optional)',
      reportTitle: 'Report / Copyright Notice',
      reportReason: 'Reason',
      reportReasons: {
        copyright: 'Copyright / Authorship claim',
        chords_error: 'Major chord or lyric error',
        inappropriate: 'Inappropriate content',
        missing_song: 'Request missing song addition',
        other: 'Other',
      },
      reportDetails: 'Details for moderation',
      submitReport: 'Submit report',
      close: 'Close',
    },
    common: {
      songsCount: 'songs',
      save: 'Save',
      cancel: 'Cancel',
      edit: 'Edit',
      delete: 'Delete',
      play: 'Play',
      favorite: 'Favorite',
      favorited: 'Favorited',
      share: 'Share',
      copiedLink: 'Link copied to clipboard.',
      bpm: 'BPM',
      min: 'min',
    },
    about: {
      title: 'About Synora',
      subtitle: 'Learn about the project vision, who it serves, and creator rights.',
      tagline: 'PLAY. CREATE. CONNECT.',
      introTitle: 'Project Overview',
      introBody:
        'Synora is a collaborative music platform built to bring singers, musicians, bands, worship teams, and learners together in one place. The core idea is straightforward: on the very same song, every band member sees what they need to play with confidence—clean lyrics for vocalists, chord charts with instant key transposition, tablature, basslines, or interactive sheet music—without juggling multiple apps during practice or rehearsal.',
      highlightsTitle: 'What Synora supports',
      highlights: [
        {
          title: 'Per-instrument views',
          desc: 'Chord charts, clean singer lyrics, guitar tabs, basslines, keyboard tips, and interactive sheet music with playable melody notes.',
        },
        {
          title: 'Seamless practice flow',
          desc: 'Instant key transposition, capo support, chord diagrams, auto-scroll, integrated audio playback, and resume-from-where-you-left-off history.',
        },
        {
          title: 'Original songwriting & setlists',
          desc: 'Build custom playlists, save favorite songs, and write original compositions kept private, shared with your band, or published.',
        },
        {
          title: 'Collaborative band rehearsals',
          desc: 'Coordinate rehearsal sessions in My Studio, share group playlists, leave arrangement notes, and chat with your bandmates.',
        },
      ],
      creditsTitle: 'Rights & Creator',
      createdByLabel: 'Created by',
      rightsNotice: '© 2026 Synora · All rights reserved.',
      portfolioLabel: 'Official Portfolio',
      socialsTitle: 'Social Links',
    },
  },
  es: {
    nav: {
      home: 'Inicio',
      explore: 'Explorar',
      myStudio: 'Mi Studio',
      create: 'Crear',
      favorites: 'Favoritos',
      library: 'Biblioteca',
      profile: 'Perfil',
      settings: 'Ajustes',
      about: 'Acerca de',
      signOut: 'Salir',
      signIn: 'Entrar con Google',
      visitorMode: 'Visitante',
      searchPlaceholder: 'Buscar canciones, artistas, bandas o playlists...',
    },
    instruments: {
      voz: 'Voz / Cantante (Letra)',
      violao: 'Guitarra Acústica',
      guitarra: 'Guitarra Eléctrica',
      teclado: 'Teclado',
      baixo: 'Bajo',
      violino: 'Violín',
      cavaquinho: 'Cavaquinho / Ukelele',
    },
    formats: {
      cifra: 'Acordes',
      tablatura: 'Tablatura',
      partitura: 'Partitura',
      letra: 'Letra',
      video: 'Video',
      linha_baixo: 'Línea de bajo',
      solo: 'Solo',
    },
    roles: {
      admin: 'Administrador',
      editor: 'Editor',
      viewer: 'Lector',
    },
    visibility: {
      private: 'Borrador privado',
      studio: 'Compartida con Studio',
      public: 'Pública',
    },
    home: {
      heroSlides: [
        {
          eyebrow: 'Synora · Plataforma Colaborativa',
          title: 'Tu próxima canción empieza aquí.',
          subtitle: 'Acordes, tablaturas, partituras y playlists personalizadas con vista por instrumento.',
          cta: 'Explorar canciones',
        },
        {
          eyebrow: 'Mi Studio · Ensayo en Banda',
          title: 'En la misma canción, cada músico ve su instrumento.',
          subtitle: 'Guitarra ve acordes o tablatura, bajo ve su línea y violín sigue la partitura sincronizada.',
          cta: 'Abrir Mi Studio',
        },
        {
          eyebrow: 'Playlists & Reproductor Integrado',
          title: 'Arma tu repertorio y ensaya sin pausas.',
          subtitle: 'Crea playlists personales o del Studio y escucha la progresión en el reproductor integrado.',
          cta: 'Ir a Biblioteca',
        },
        {
          eyebrow: 'Composiciones Originales',
          title: 'Escribe letras, acordes y publica cuando estés listo.',
          subtitle: 'Guarda borradores privados, comparte con tu banda o publica para la comunidad.',
          cta: 'Crear composición',
        },
        {
          eyebrow: 'Diagramas y Transposición',
          title: 'Transporta la tonalidad y explora diagramas interactivos.',
          subtitle: 'Ajusta cejilla, desplazamiento automático y diagramas en cada tema.',
          cta: 'Ver éxitos',
        },
      ],
      topArtists: 'Top Artistas',
      mostAccessed: 'Canciones más consultadas',
      continueFrom: 'Continúa donde lo dejaste',
      progressLabel: 'Progreso',
      myStudioTitle: 'Mi Studio',
      myStudioSubtitle: 'Repertorio compartido y sesiones colaborativas',
      accessStudio: 'Acceder',
      activeSessions: 'sesiones activas',
      personalPlaylists: 'Tus playlists personalizadas',
      seeAll: 'Ver todo',
    },
    explore: {
      title: 'Explorar',
      subtitle: 'Busca canciones, artistas, bandas y álbumes reales en tiempo real.',
      tabs: {
        all: 'Todo',
        artists: 'Artistas',
        songs: 'Canciones',
        bands: 'Bandas',
        albums: 'Álbumes',
        playlists: 'Playlists',
      },
      genreFilter: 'Género',
      allGenres: 'Todos los géneros',
      formatFilter: 'Contenido disponible',
      allFormats: 'Todos los formatos',
      noResults: 'Sin resultados para los filtros actuales.',
      artistsSection: 'Artistas y Bandas',
      songsSection: 'Canciones',
      albumsSection: 'Álbumes reales',
      playlistsSection: 'Playlists recomendadas',
      searchingApi: 'Buscando artistas, álbumes y canciones reales...',
    },
    artist: {
      follow: 'Seguir',
      following: 'Siguiendo',
      verified: 'Artista verificado',
      tabs: {
        songs: 'Canciones',
        about: 'Sobre',
        playlists: 'Playlists',
        videos: 'Videos',
      },
      albums: 'Álbumes',
      songs: 'Canciones',
      officialVideos: 'Videos Oficiales',
      promoEyebrow: 'Aprende música',
      promoTitle: 'Tocando juntos, más lejos',
      promoSubtitle: 'Accede a acordes, partituras y reproducción integrada para ensayar en banda.',
      promoCta: 'Abrir Mi Studio',
      noVideos: 'No hay videos oficiales vinculados todavía.',
    },
    song: {
      originalKey: 'Tono original',
      activeKey: 'Tono actual',
      capo: 'Cejilla',
      transpose: 'Tono',
      autoScroll: 'Desplazamiento',
      speed: 'Velocidad',
      splitColumns: 'Dividir en columnas',
      readingMode: 'Modo lectura',
      exitReadingMode: 'Salir de lectura',
      chordsStripTitle: 'Acordes de la canción',
      chordHoverHint: 'Pasa el cursor o toca cualquier acorde para ver su diagrama y escucharlo.',
      notRegisteredTitle: 'Contenido aún no registrado para este instrumento',
      notRegisteredDesc: 'Este arreglo específico aún no está disponible para el instrumento elegido.',
      availableFormatsLabel: 'Formatos disponibles en este instrumento',
      videoTitle: 'Video de referencia',
      videoPublicBadge: 'Reproducción pública sin inicio de sesión',
      videoBlockedTitle: 'Inserción deshabilitada por el titular',
      videoBlockedDesc: 'YouTube o el propietario restringió la reproducción integrada fuera de YouTube.',
      openYoutube: 'Abrir en YouTube',
      simulateBlocked: 'Simular bloqueo de embed',
      restoreEmbed: 'Restaurar reproductor',
      saveToPlaylist: 'Guardar en playlist',
      addToStudio: 'Añadir a sesión',
      reportIssue: 'Reportar / Derechos',
      listenInPlayer: 'Escuchar en Reproductor',
      playChord: 'Escuchar acorde',
      tabTitle: 'Tablatura y Solo',
      bassTitle: 'Línea de bajo',
      sheetTitle: 'Partitura y notas de la canción',
      keyboardTitle: 'Voicings de teclado',
      lyricsOnlyBadge: 'Modo Cantante · Solo Letra',
      lyricsOnlyToggle: 'Solo letra',
      showNotesToggle: 'Notas y Partitura',
      vocalGuideTitle: 'Guía vocal para cantantes',
      melodyNotesTitle: 'Notas completas de la melodía (toca para oír)',
      playMelody: 'Oír notas',
      stopMelody: 'Detener',
    },
    studio: {
      invite: 'Invitar',
      settingsBtn: 'Ajustes',
      tabs: {
        sessions: 'Sesiones',
        playlists: 'Playlists',
        chat: 'Chat',
        members: 'Integrantes',
        settings: 'Ajustes',
      },
      mySessions: 'Mis Sesiones',
      ofMax: 'de',
      newSession: 'Nueva Sesión',
      limitReachedTitle: 'Límite de 2 sesiones alcanzado (Plan Free)',
      limitReachedDesc: 'El Plan Free permite hasta 2 sesiones activas. Pasa a Pro o reutiliza una sesión existente.',
      addSongToSession: 'Añadir canción',
      sessionKey: 'Tono definido',
      collaborativeHeadline: 'En la misma canción, cada músico ve su instrumento',
      collaborativeDesc: 'Haz clic en cualquier integrante para abrir la canción adaptada a su instrumento.',
      openForMember: 'Abrir como',
      activeViews: 'Vistas activas',
      sharedNotes: 'Notas compartidas',
      addNotePlaceholder: 'Escribe indicaciones de dinámica o arreglos...',
      sendNote: 'Publicar nota',
      chatPlaceholder: 'Enviar mensaje a la banda...',
      sendMessage: 'Enviar',
      pendingInvites: 'Invitaciones pendientes',
      activeMembers: 'Integrantes activos',
      acceptInviteDemo: 'Simular aceptación',
      resendInvite: 'Reenviar',
      cancelInvite: 'Cancelar',
      inviteModalTitle: 'Invitar músico al Studio',
      emailLabel: 'Correo del músico',
      roleLabel: 'Rol',
      sendInviteBtn: 'Enviar invitación',
      sharedPlaylistsDesc: 'Playlists compartidas con todos los miembros del Studio.',
      createSharedPlaylist: 'Nueva playlist del Studio',
      studioNameLabel: 'Nombre del Studio',
      studioDescLabel: 'Descripción',
      saveStudioSettings: 'Guardar ajustes del Studio',
      deleteSession: 'Eliminar sesión',
      removeMember: 'Eliminar integrante',
      addMemberBtn: 'Agregar integrante',
      memberNameLabel: 'Nombre del integrante',
      memberInstrumentLabel: 'Instrumento',
      noSessionsTitle: 'Aún no hay sesiones creadas',
      noSessionsDesc: 'Puedes mantener el Studio sin sesiones o crear hasta 2 sesiones de ensayo en el Plan Free (ilimitadas en Pro).',
      noStudiosTitle: 'Aún no participas en ningún Studio',
      noStudiosDesc: 'Por privacidad, solo ves los Studios que creaste o en los que eres integrante.',
      createStudioBtn: 'Crear Mi Studio',
      createAnotherStudioBtn: 'Nuevo Studio',
      deleteStudioBtn: 'Eliminar Studio',
      leaveStudioBtn: 'Salir del Studio',
      clearChatBtn: 'Limpiar chat',
      confirmClearChat: 'Confirmar limpieza',
      deleteMessage: 'Eliminar mensaje',
      emptyChat: 'Aún no hay mensajes en el chat.',
      ownerBadge: 'Creador',
    },
    create: {
      title: 'Nueva composición original',
      editingTitle: 'Editar composición original',
      subtitle: 'Organiza letra, acordes e instrumentos y elige la visibilidad.',
      songTitle: 'Título',
      description: 'Descripción',
      mainAuthor: 'Autor principal',
      collaborators: 'Coautores / Créditos',
      genre: 'Género',
      key: 'Tono',
      bpm: 'BPM',
      youtubeUrl: 'Enlace o ID de YouTube (opcional)',
      visibilityLabel: 'Visibilidad',
      targetStudio: 'Studio destino',
      sectionsTitle: 'Secciones',
      addSection: 'Añadir sección',
      sectionLabel: 'Nombre de sección',
      chordsLineLabel: 'Acordes',
      lyricsLineLabel: 'Letra',
      quickChordInsert: 'Insertar acorde rápido',
      instrumentExtrasTitle: 'Notas adicionales por instrumento',
      tabContentLabel: 'Tablatura / Notas',
      publishBtn: 'Guardar composición',
      saveChangesBtn: 'Actualizar composición',
      previewLabel: 'Vista previa',
      visibilityHelp: {
        private: 'Visible solo para ti en tu perfil.',
        studio: 'Compartida solo con los miembros del Studio elegido.',
        public: 'Publicada en tu perfil y en Explorar.',
      },
    },
    library: {
      title: 'Mi Biblioteca',
      subtitle: 'Gestiona playlists personalizadas, favoritos e historial.',
      tabs: {
        playlists: 'Playlists personalizadas',
        favorites: 'Favoritos',
        history: 'Historial',
      },
      newPlaylist: 'Nueva playlist',
      playlistTitle: 'Título de la playlist',
      playlistDesc: 'Descripción (opcional)',
      createBtn: 'Crear playlist',
      playQueue: 'Reproducir cola',
      editPlaylist: 'Editar playlist',
      deletePlaylist: 'Eliminar playlist',
      emptyPlaylists: 'Aún no has creado playlists personalizadas.',
      emptyFavorites: 'Aún no tienes canciones favoritas.',
      emptyHistory: 'Tu historial aparecerá aquí.',
      tracksCount: 'canciones',
      moveUp: 'Subir',
      moveDown: 'Bajar',
      removeTrack: 'Quitar',
      addSongs: 'Explorar canciones',
    },
    profile: {
      title: 'Perfil de Músico',
      visitorBannerTitle: 'Navegando en Modo Visitante',
      visitorBannerDesc: 'Los visitantes pueden explorar acordes y videos públicos de YouTube. Inicia sesión con Google para guardar favoritos, playlists y usar Mi Studio.',
      signInGoogle: 'Entrar con Google',
      switchToVisitor: 'Cambiar a Modo Visitante',
      editProfile: 'Editar perfil',
      saveProfile: 'Guardar perfil',
      mainInstrument: 'Instrumento principal',
      planQuota: 'Límite de sesiones del Studio',
      authorialSongs: 'Composiciones originales',
      newComposition: 'Nueva composición',
      followedArtists: 'Artistas seguidos',
      savedPlaylists: 'Playlists personalizadas',
      visibilityFilters: {
        all: 'Todas',
        public: 'Públicas',
        studio: 'Studio',
        private: 'Privadas',
      },
      noAuthorial: 'No hay composiciones en este filtro.',
    },
    settings: {
      title: 'Configuración',
      subtitle: 'Personaliza idioma, tema, instrumento principal y accesibilidad.',
      languageLabel: 'Idioma de la interfaz',
      themeLabel: 'Tema visual',
      lightTheme: 'Claro',
      darkTheme: 'Oscuro',
      defaultInstrument: 'Instrumento principal',
      notifications: 'Notificaciones',
      notificationsDesc: 'Avisos sobre invitaciones, chat del Studio y repertorio.',
      accessibilityTitle: 'Accesibilidad',
      fontScaleLabel: 'Tamaño de texto',
      scales: {
        normal: 'Normal',
        large: 'Grande',
        xlarge: 'Extra Grande',
      },
      highContrast: 'Alto contraste',
      highContrastDesc: 'Aumenta el contraste de acordes y textos.',
      saveChanges: 'Guardar cambios',
      savedToast: 'Preferencias guardadas.',
    },
    player: {
      emptyTitle: 'Nada reproduciéndose',
      emptySubtitle: 'Elige una canción o playlist para iniciar el reproductor',
      play: 'Reproducir',
      pause: 'Pausar',
      previous: 'Anterior',
      next: 'Siguiente',
      queue: 'Cola',
      openSong: 'Abrir acordes',
      repeatOff: 'No repetir',
      repeatAll: 'Repetir cola',
      repeatOne: 'Repetir tema',
      shuffle: 'Aleatorio',
    },
    auth: {
      modalTitle: 'Inicia sesión en Synora',
      modalDesc: 'Inicia sesión para guardar favoritos, crear playlists, publicar temas propios y colaborar en Mi Studio.',
      continueGoogle: 'Continuar como Lucas Santos (Google)',
      customSignInTitle: 'O entrar con otro perfil',
      nameLabel: 'Nombre completo',
      emailLabel: 'Correo electrónico',
      instrumentLabel: 'Instrumento principal',
      enterBtn: 'Entrar a Synora',
      stayVisitor: 'Continuar como visitante',
    },
    modals: {
      addToPlaylistTitle: 'Guardar en playlist personalizada',
      quickCreatePlaylist: 'Crear nueva playlist con este tema',
      addToStudioTitle: 'Añadir tema a sesión del Studio',
      selectSession: 'Elige la sesión',
      targetKeyLabel: 'Tono para ensayo (opcional)',
      reportTitle: 'Reportar / Derechos de autor',
      reportReason: 'Motivo',
      reportReasons: {
        copyright: 'Derechos de autor / autoría',
        chords_error: 'Error en acordes o letra',
        inappropriate: 'Contenido inadecuado',
        missing_song: 'Solicitar inclusión de canción ausente',
        other: 'Otro',
      },
      reportDetails: 'Detalles',
      submitReport: 'Enviar reporte',
      close: 'Cerrar',
    },
    common: {
      songsCount: 'temas',
      save: 'Guardar',
      cancel: 'Cancelar',
      edit: 'Editar',
      delete: 'Eliminar',
      play: 'Tocar',
      favorite: 'Favorito',
      favorited: 'En favoritos',
      share: 'Compartir',
      copiedLink: 'Enlace copiado.',
      bpm: 'BPM',
      min: 'min',
    },
    about: {
      title: 'Acerca de Synora',
      subtitle: 'Conoce la propuesta del proyecto, lo que resuelve y los derechos de autoría.',
      tagline: 'PLAY. CREATE. CONNECT.',
      introTitle: 'Presentación del Proyecto',
      introBody:
        'Synora es una plataforma musical colaborativa creada para reunir a cantantes, músicos, bandas, equipos de alabanza y estudiantes en un solo lugar. La idea es sencilla: en una misma canción, cada integrante ve exactamente lo que necesita para tocar mejor —letra limpia para cantar, acordes con cambio rápido de tono, tablatura, línea de bajo o partitura interactiva— sin saltar entre distintas aplicaciones durante el estudio o ensayo.',
      highlightsTitle: 'Lo que ofrece Synora',
      highlights: [
        {
          title: 'Vista por instrumento',
          desc: 'Acordes, letra limpia para cantantes, tablaturas, líneas de bajo, guía de teclado y partitura interactiva con sonido de notas.',
        },
        {
          title: 'Estudio práctico y continuo',
          desc: 'Transposición de tonalidad, cejilla, diagramas interactivos, desplazamiento automático, reproductor integrado e historial.',
        },
        {
          title: 'Composiciones y repertorio',
          desc: 'Crea playlists personalizadas, guarda canciones favoritas y escribe temas propios de forma privada, grupal o pública.',
        },
        {
          title: 'Ensayos colaborativos en Mi Studio',
          desc: 'Organiza sesiones de ensayo con tu banda, comparte repertorios, deja notas musicales y conversa en el chat del grupo.',
        },
      ],
      creditsTitle: 'Derechos y Autoría',
      createdByLabel: 'Creado por',
      rightsNotice: '© 2026 Synora · Todos los derechos reservados.',
      portfolioLabel: 'Portafolio oficial',
      socialsTitle: 'Redes sociales',
    },
  },
};
