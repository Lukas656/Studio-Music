import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Clock,
  Compass,
  Heart,
  Home,
  Info,
  Library,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  Music,
  PanelLeftClose,
  PanelLeftOpen,
  PenSquare,
  Search,
  Settings,
  Tv,
  Unlink,
  User,
  Users,
  X,
} from 'lucide-react';
import { TV_CAST_DEVICE_ID, useStudio } from '../context/StudioContext';
import { IntegratedPlayer } from './IntegratedPlayer';
import { StudioModals } from './Modals';
import { SafeArtwork } from './Artwork';
import { Artist, Song } from '../types/studio';
import { matchesFlexibleSearch, searchRealMusic } from '../services/musicApi';

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    isVisitor,
    t,
    route,
    navigate,
    requireAuth,
    setAuthModalOpen,
    switchToVisitor,
    studios,
    studio,
    activeStudioRole,
    incomingInvites,
    acceptIncomingInvite,
    declineIncomingInvite,
    preferences,
    player,
    artists,
    visibleSongs,
    registerExternalArtist,
    registerExternalSong,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
    chatNotifications,
    markChatNotificationsRead,
    clearChatNotifications,
    selectStudio,
    tvCastStatus,
    tvCastRoomId,
    tvCastError,
    tvRoomState,
    isCastingToTv,
    connectToTvRoom,
    disconnectTvRoom,
    switchPlaybackDevice,
    toggleTvLyrics,
    openTvReceiverView,
  } = useStudio();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('synora_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [searchText, setSearchText] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickApiSongs, setQuickApiSongs] = useState<Song[]>([]);
  const [quickApiArtists, setQuickApiArtists] = useState<Artist[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [tvMenuOpen, setTvMenuOpen] = useState(false);
  const [tvCodeInput, setTvCodeInput] = useState('');
  const tvMenuRef = useRef<HTMLDivElement | null>(null);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);
  const searchContainerRef = useRef<HTMLFormElement | null>(null);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('synora_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Lock background page scroll on mobile when side menu drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [mobileMenuOpen]);

  // Close search quick dropdown on Escape or outside click
  useEffect(() => {
    if (!searchDropdownOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchDropdownOpen(false);
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [searchDropdownOpen]);

  // Live debounced search suggestions for top bar
  useEffect(() => {
    const q = searchText.trim();
    if (!searchDropdownOpen || q.length < 2) {
      setQuickApiSongs([]);
      setQuickApiArtists([]);
      setQuickLoading(false);
      return;
    }

    let cancelled = false;
    setQuickLoading(true);
    const timer = window.setTimeout(() => {
      searchRealMusic(q)
        .then((res) => {
          if (cancelled) return;
          res.artists.forEach(registerExternalArtist);
          res.songs.forEach(registerExternalSong);
          setQuickApiArtists(res.artists);
          setQuickApiSongs(res.songs);
        })
        .finally(() => {
          if (!cancelled) setQuickLoading(false);
        });
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchText, searchDropdownOpen, registerExternalArtist, registerExternalSong]);

  const quickMatchingSongs = useMemo(() => {
    const q = searchText.trim();
    if (q.length < 2) return [];
    const merged = new Map<string, Song>();
    for (const s of quickApiSongs) merged.set(s.id, s);
    for (const s of visibleSongs) {
      if (!merged.has(s.id)) merged.set(s.id, s);
    }
    return Array.from(merged.values())
      .filter((s) => matchesFlexibleSearch(q, s.title, s.artistName, s.album, s.genre))
      .slice(0, 7);
  }, [searchText, quickApiSongs, visibleSongs]);

  const quickMatchingArtists = useMemo(() => {
    const q = searchText.trim();
    if (q.length < 2) return [];
    const merged = new Map<string, Artist>();
    for (const a of quickApiArtists) merged.set(a.id, a);
    for (const a of artists) {
      if (!merged.has(a.id)) merged.set(a.id, a);
    }
    return Array.from(merged.values())
      .filter((a) => matchesFlexibleSearch(q, a.name, a.genres.join(' ')))
      .slice(0, 3);
  }, [searchText, quickApiArtists, artists]);

  useEffect(() => {
    if (!notificationsOpen) return;
    // Fecha automaticamente a caixinha após 2 minutos (120.000 ms)
    const timer = window.setTimeout(() => {
      setNotificationsOpen(false);
    }, 120_000);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotificationsOpen(false);
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(e.target as Node)
      ) {
        setNotificationsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [notificationsOpen]);

  useEffect(() => {
    if (!tvMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (tvMenuRef.current && !tvMenuRef.current.contains(e.target as Node)) {
        setTvMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [tvMenuOpen]);

  const collaborativeStudios = useMemo(
    () =>
      user
        ? studios.filter(
            (st) => Math.max(st.members?.length || 0, st.memberUids?.length || 0) > 1
          )
        : [],
    [user, studios]
  );

  const hasUnreadChat = useMemo(
    () =>
      chatNotifications.some(
        (n) => !n.read && collaborativeStudios.some((st) => st.id === n.studioId)
      ) || chatNotifications.some((n) => !n.read),
    [chatNotifications, collaborativeStudios]
  );

  const navItems: Array<{
    id: string;
    label: string;
    icon: React.ReactNode;
    active: boolean;
    badgeDot?: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'home',
      label: t.nav.home,
      icon: <Home className="w-4 h-4" />,
      active: route.page === 'home',
      onClick: () => navigate({ page: 'home' }),
    },
    {
      id: 'explore',
      label: t.nav.explore,
      icon: <Compass className="w-4 h-4" />,
      active: route.page === 'explore',
      onClick: () => navigate({ page: 'explore' }),
    },
    {
      id: 'studio',
      label: t.nav.myStudio,
      icon: <Users className="w-4 h-4" />,
      active:
        route.page === 'studio' &&
        (collaborativeStudios.length !== 1 || route.tab !== 'chat'),
      onClick: () => requireAuth(() => navigate({ page: 'studio' })),
    },
    ...(collaborativeStudios.length > 0
      ? [
          {
            id: 'chat',
            label: t.studio.tabs.chat,
            icon: <MessageCircle className="w-4 h-4" />,
            active: route.page === 'studio' && route.tab === 'chat',
            badgeDot: hasUnreadChat,
            onClick: () =>
              requireAuth(() => {
                if (collaborativeStudios.length === 1) {
                  const targetStudio = collaborativeStudios[0];
                  selectStudio(targetStudio.id);
                  markChatNotificationsRead(targetStudio.id);
                  navigate({ page: 'studio', tab: 'chat' });
                } else {
                  navigate({ page: 'studio' });
                }
              }),
          },
        ]
      : []),
    {
      id: 'create',
      label: t.nav.create,
      icon: <PenSquare className="w-4 h-4" />,
      active: route.page === 'create',
      onClick: () => requireAuth(() => navigate({ page: 'create' })),
    },
    {
      id: 'favorites',
      label: t.nav.favorites,
      icon: <Heart className="w-4 h-4" />,
      active: route.page === 'library' && route.tab === 'favorites',
      onClick: () => requireAuth(() => navigate({ page: 'library', tab: 'favorites' })),
    },
    {
      id: 'library',
      label: t.nav.library,
      icon: <Library className="w-4 h-4" />,
      active: route.page === 'library' && route.tab !== 'favorites',
      onClick: () => requireAuth(() => navigate({ page: 'library', tab: 'playlists' })),
    },
    {
      id: 'profile',
      label: t.nav.profile,
      icon: <User className="w-4 h-4" />,
      active: route.page === 'profile',
      onClick: () => navigate({ page: 'profile' }),
    },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchText.trim();
    if (cleaned.length >= 2) {
      addRecentSearch(cleaned);
    }
    setSearchDropdownOpen(false);
    navigate({ page: 'explore', query: cleaned });
  };

  const renderSidebarContent = (collapsed: boolean) => (
    <div className={`flex flex-col h-full justify-between py-5 ${collapsed ? 'px-2.5' : 'px-3.5'}`}>
      <div>
        {/* Synora Brand Mark */}
        <div
          className={`flex items-center ${
            collapsed ? 'justify-center mb-6' : 'justify-between gap-2 px-1.5 mb-7'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              navigate({ page: 'home' });
              setMobileMenuOpen(false);
            }}
            title="Synora"
            aria-label="Synora"
            className="flex items-center gap-2.5 cursor-pointer min-w-0"
          >
            <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 bg-[#0B0A12]">
              <img
                src="/assets/aistudio/synora_simbolo_d2ceaddb.png"
                alt="Synora"
                className="w-full h-full object-cover scale-[1.12]"
              />
            </div>
            {!collapsed && (
              <span className="font-display font-extrabold text-lg tracking-wider text-zinc-900 dark:text-white truncate">
                Synora
              </span>
            )}
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              className="hidden lg:inline-flex p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              title="Recolher menu lateral"
              aria-label="Recolher menu lateral"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Primary Links */}
        <nav className="space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                item.onClick();
                setMobileMenuOpen(false);
              }}
              title={collapsed ? item.label : undefined}
              aria-label={item.label}
              className={`w-full flex items-center ${
                collapsed ? 'justify-center px-0' : 'gap-3 px-3'
              } py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                item.active
                  ? 'bg-violet-600 text-white'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5'
              }`}
            >
              <span className="relative shrink-0">
                {item.icon}
                {item.badgeDot && (
                  <span
                    aria-label="Mensagens não lidas"
                    className={`w-2.5 h-2.5 rounded-full ring-2 absolute -top-1 -right-1 ${
                      item.active
                        ? 'bg-amber-400 ring-violet-600'
                        : 'bg-violet-500 ring-white dark:ring-[#110F19]'
                    }`}
                  />
                )}
              </span>
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          ))}
        </nav>
      </div>

      {/* Bottom About, Settings & Auth */}
      <div className="pt-4 border-t border-zinc-200 dark:border-[#241F33] space-y-1">
        <button
          type="button"
          onClick={() => {
            navigate({ page: 'about' });
            setMobileMenuOpen(false);
          }}
          title={collapsed ? t.nav.about : undefined}
          aria-label={t.nav.about}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center px-0' : 'gap-3 px-3'
          } py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
            route.page === 'about'
              ? 'bg-violet-600 text-white'
              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5'
          }`}
        >
          <Info className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="truncate">{t.nav.about}</span>}
        </button>

        <button
          type="button"
          onClick={() => {
            navigate({ page: 'settings' });
            setMobileMenuOpen(false);
          }}
          title={collapsed ? t.nav.settings : undefined}
          aria-label={t.nav.settings}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center px-0' : 'gap-3 px-3'
          } py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
            route.page === 'settings'
              ? 'bg-violet-600 text-white'
              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5'
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="truncate">{t.nav.settings}</span>}
        </button>

        {isVisitor ? (
          <button
            type="button"
            onClick={() => {
              setAuthModalOpen(true);
              setMobileMenuOpen(false);
            }}
            title={collapsed ? t.nav.signIn : undefined}
            aria-label={t.nav.signIn}
            className={`w-full flex items-center ${
              collapsed ? 'justify-center px-0' : 'gap-3 px-3'
            } py-2.5 rounded-xl text-sm font-semibold text-violet-600 dark:text-violet-400 hover:bg-violet-500/10 transition-colors cursor-pointer`}
          >
            <LogIn className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">{t.nav.signIn}</span>}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              switchToVisitor();
              setMobileMenuOpen(false);
            }}
            title={collapsed ? t.nav.signOut : undefined}
            aria-label={t.nav.signOut}
            className={`w-full flex items-center ${
              collapsed ? 'justify-center px-0' : 'gap-3 px-3'
            } py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">{t.nav.signOut}</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex bg-[#F7F7FA] dark:bg-[#0B0A10] text-[#111018] dark:text-[#F4F3F8]">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden lg:block ${
          sidebarCollapsed ? 'w-20' : 'w-60'
        } shrink-0 border-r border-zinc-200 dark:border-[#1E1A2B] bg-white dark:bg-[#110F19] fixed inset-y-0 left-0 pb-20 z-20 transition-[width] duration-200`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex overscroll-none">
          <div
            className="fixed inset-0 bg-black/60 touch-none"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white dark:bg-[#110F19] h-full overflow-y-auto overscroll-contain border-r border-zinc-200 dark:border-[#1E1A2B] z-10">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-3 p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10"
              aria-label={t.modals.close}
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 ${
          sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-60'
        } flex flex-col min-h-screen ${
          player.currentSongId ? 'pb-24' : 'pb-6'
        } min-w-0 max-w-full transition-[padding] duration-200`}
      >
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 h-16 border-b border-zinc-200 dark:border-[#1E1A2B] bg-[#F7F7FA]/90 dark:bg-[#0B0A10]/90 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-zinc-200 dark:border-[#2A2438] text-zinc-700 dark:text-zinc-200 shrink-0 cursor-pointer"
              aria-label="Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              className="hidden lg:inline-flex p-2 rounded-xl border border-zinc-200 dark:border-[#2A2438] bg-white dark:bg-[#15121F] text-zinc-600 dark:text-zinc-300 hover:border-violet-500 hover:text-zinc-900 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
              title={sidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
              aria-label={sidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>

            <form
              ref={searchContainerRef}
              onSubmit={handleSearchSubmit}
              className="relative flex-1 min-w-0"
            >
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchText}
                onFocus={() => setSearchDropdownOpen(true)}
                onClick={() => setSearchDropdownOpen(true)}
                onChange={(e) => {
                  setSearchText(e.target.value);
                  setSearchDropdownOpen(true);
                }}
                placeholder={t.nav.searchPlaceholder}
                className="w-full pl-9 sm:pl-10 pr-3 sm:pr-4 py-2 rounded-xl border border-zinc-200 dark:border-[#262038] bg-white dark:bg-[#15121F] text-sm placeholder:text-zinc-400 focus:outline-none focus:border-violet-500"
              />

              {/* Quick-Search Suggestions & Recent Searches Dropdown */}
              {searchDropdownOpen &&
                ((searchText.trim().length === 0 && recentSearches.length > 0) ||
                  searchText.trim().length >= 2) && (
                  <div className="fixed inset-x-3 top-[4.25rem] sm:inset-x-auto sm:absolute sm:left-0 sm:right-0 sm:top-full sm:mt-2 rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#161322] shadow-2xl overflow-hidden z-40">
                    {searchText.trim().length === 0 ? (
                      <div className="p-2.5">
                        <div className="flex items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          <span>Pesquisas recentes</span>
                          <button
                            type="button"
                            onClick={clearRecentSearches}
                            className="text-zinc-400 hover:text-rose-500 normal-case font-medium cursor-pointer"
                          >
                            Limpar
                          </button>
                        </div>
                        <div className="mt-1 space-y-0.5">
                          {recentSearches.map((term) => (
                            <div
                              key={term}
                              className="flex items-center justify-between gap-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-white/5 px-2.5 py-2"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setSearchText(term);
                                  addRecentSearch(term);
                                  setSearchDropdownOpen(false);
                                  navigate({ page: 'explore', query: term });
                                }}
                                className="flex items-center gap-2.5 flex-1 min-w-0 text-left text-sm text-zinc-800 dark:text-zinc-200 cursor-pointer"
                              >
                                <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                <span className="truncate">{term}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => removeRecentSearch(term)}
                                className="p-1 text-zinc-400 hover:text-rose-500 cursor-pointer"
                                aria-label="Remover pesquisa"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100 dark:divide-white/5">
                        {quickLoading && quickMatchingSongs.length === 0 && quickMatchingArtists.length === 0 ? (
                          <div className="px-4 py-4 flex items-center gap-2 text-xs text-zinc-500">
                            <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
                            <span>Buscando músicas e versões...</span>
                          </div>
                        ) : quickMatchingSongs.length === 0 && quickMatchingArtists.length === 0 ? (
                          <div className="px-4 py-3.5 text-xs text-zinc-500 dark:text-zinc-400">
                            Nenhuma sugestão rápida encontrada. Pressione Enter para buscar em todo o catálogo.
                          </div>
                        ) : (
                          <>
                            {quickMatchingArtists.map((a) => (
                              <button
                                key={a.id}
                                type="button"
                                onClick={() => {
                                  addRecentSearch(searchText.trim());
                                  setSearchDropdownOpen(false);
                                  navigate({ page: 'artist', artistId: a.id });
                                }}
                                className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-zinc-50 dark:hover:bg-white/5 text-left cursor-pointer"
                              >
                                <SafeArtwork
                                  src={a.avatarImage}
                                  alt={a.name}
                                  initials={a.initials}
                                  shape="circle"
                                  variant="artist"
                                  className="w-8 h-8 shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                                    {a.name}
                                  </div>
                                  <div className="text-[11px] text-zinc-400">Artista</div>
                                </div>
                              </button>
                            ))}

                            {quickMatchingSongs.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  addRecentSearch(searchText.trim() || s.title);
                                  setSearchDropdownOpen(false);
                                  navigate({ page: 'song', songId: s.id });
                                }}
                                className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-zinc-50 dark:hover:bg-white/5 text-left cursor-pointer"
                              >
                                <SafeArtwork
                                  src={s.coverImage}
                                  alt={s.title}
                                  accentColor={s.coverAccent}
                                  className="w-8 h-8 shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white truncate">
                                    {s.title}
                                  </div>
                                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                                    {s.artistName} · {s.album}
                                  </div>
                                </div>
                                <Music className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                              </button>
                            ))}
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            const cleaned = searchText.trim();
                            if (cleaned.length >= 2) addRecentSearch(cleaned);
                            setSearchDropdownOpen(false);
                            navigate({ page: 'explore', query: cleaned });
                          }}
                          className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-white/[0.03] hover:bg-violet-500/10 text-xs font-semibold text-violet-600 dark:text-violet-400 text-left cursor-pointer"
                        >
                          Ver todos os resultados para “{searchText.trim()}”
                        </button>
                      </div>
                    )}
                  </div>
                )}
            </form>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Transmitir na TV (same Wi-Fi / pairing) */}
            <div ref={tvMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen(false);
                  setTvMenuOpen((v) => !v);
                }}
                className={`relative inline-flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-2 rounded-xl border transition-colors cursor-pointer ${
                  isCastingToTv || tvCastStatus === 'connected'
                    ? 'border-violet-500/50 bg-violet-600/15 text-violet-600 dark:text-violet-300'
                    : 'border-zinc-200 dark:border-[#262038] bg-white dark:bg-[#15121F] text-zinc-600 dark:text-zinc-300 hover:border-violet-500'
                }`}
                title="Transmitir vídeo na TV e controlar pelo celular/PC"
                aria-label="Transmitir na TV"
              >
                <Tv className="w-4 h-4" />
                <span className="hidden md:inline text-xs font-medium">
                  {tvCastStatus === 'connected' && tvCastRoomId ? `TV · ${tvCastRoomId}` : 'TV'}
                </span>
                {tvCastStatus === 'connected' && (
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                )}
              </button>

              {tvMenuOpen && (
                <div className="fixed right-3 top-[4.25rem] w-[min(21rem,calc(100vw-1.5rem))] sm:absolute sm:right-0 sm:top-full sm:mt-2 sm:w-80 rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#161322] shadow-xl p-3.5 z-40 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-white flex items-center gap-1.5">
                        <Tv className="w-3.5 h-3.5 text-violet-500" />
                        <span>Transmitir na TV</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Controle o vídeo e a playlist na mesma rede Wi-Fi
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTvMenuOpen(false)}
                      className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-white cursor-pointer"
                      aria-label={t.modals.close}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {tvCastStatus === 'connected' && tvCastRoomId ? (
                    <div className="rounded-xl border border-violet-500/35 bg-violet-500/10 p-3 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-zinc-900 dark:text-white truncate">
                          {tvRoomState?.tvDeviceName || 'TV conectada'}
                        </span>
                        <span className="font-mono-chord font-bold text-violet-600 dark:text-violet-300">
                          {tvCastRoomId}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!isCastingToTv && (
                          <button
                            type="button"
                            onClick={() => {
                              switchPlaybackDevice(TV_CAST_DEVICE_ID);
                              setTvMenuOpen(false);
                            }}
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-semibold text-[11px] cursor-pointer"
                          >
                            Enviar para TV
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={toggleTvLyrics}
                          className={`flex-1 px-2.5 py-1.5 rounded-lg font-medium text-[11px] cursor-pointer ${
                            tvRoomState?.showLyricsOnTv
                              ? 'bg-violet-600 text-white'
                              : 'bg-white/70 dark:bg-white/10 text-zinc-700 dark:text-zinc-200'
                          }`}
                        >
                          {tvRoomState?.showLyricsOnTv ? 'Letra na TV: On' : 'Letra na TV: Off'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            disconnectTvRoom();
                            setTvMenuOpen(false);
                          }}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          title="Desconectar da TV"
                        >
                          <Unlink className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!tvCodeInput.trim()) return;
                        connectToTvRoom(tvCodeInput);
                      }}
                      className="space-y-2"
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={8}
                          value={tvCodeInput}
                          onChange={(e) => setTvCodeInput(e.target.value.toUpperCase())}
                          placeholder="Código da TV (6 dígitos)"
                          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#100D1A] text-xs font-mono-chord tracking-wider focus:outline-none focus:border-violet-500"
                        />
                        <button
                          type="submit"
                          disabled={tvCastStatus === 'connecting' || tvCodeInput.trim().length < 4}
                          className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                        >
                          {tvCastStatus === 'connecting' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <span>Conectar</span>
                          )}
                        </button>
                      </div>
                      {tvCastError && <p className="text-[11px] text-rose-500">{tvCastError}</p>}
                    </form>
                  )}

                  <div className="pt-2 border-t border-zinc-200 dark:border-[#2A2438]">
                    <button
                      type="button"
                      onClick={() => {
                        setTvMenuOpen(false);
                        openTvReceiverView();
                      }}
                      className="w-full py-2 px-3 rounded-xl border border-zinc-200 dark:border-[#2E2740] hover:border-violet-500 text-xs font-semibold text-zinc-700 dark:text-zinc-200 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Tv className="w-3.5 h-3.5 text-violet-500" />
                      <span>Abrir tela de Receptor TV aqui</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Notifications */}
            <div ref={notifContainerRef} className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((v) => !v)}
                className="relative p-2 rounded-xl border border-zinc-200 dark:border-[#262038] bg-white dark:bg-[#15121F] text-zinc-600 dark:text-zinc-300 hover:border-violet-500 transition-colors cursor-pointer"
                aria-label={t.settings.notifications}
              >
                <Bell className="w-4 h-4" />
                {(incomingInvites.length > 0 ||
                  chatNotifications.some((n) => !n.read) ||
                  (preferences.notificationsEnabled &&
                    studio &&
                    activeStudioRole === 'admin' &&
                    studio.invites.length > 0)) && (
                  <span className="w-2.5 h-2.5 rounded-full bg-violet-500 ring-2 ring-white dark:ring-[#15121F] absolute top-1 right-1" />
                )}
              </button>

              {notificationsOpen && (
                <div className="fixed right-3 top-[4.25rem] w-[min(20rem,calc(100vw-1.5rem))] sm:absolute sm:right-0 sm:top-full sm:mt-2 sm:w-80 rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#161322] shadow-xl p-3.5 z-40">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      {t.settings.notifications}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {chatNotifications.length > 0 && (
                        <button
                          type="button"
                          onClick={clearChatNotifications}
                          className="text-[11px] font-medium text-zinc-400 hover:text-rose-500 cursor-pointer"
                        >
                          Limpar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen(false)}
                        className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        aria-label={t.modals.close}
                        title={t.modals.close}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5 max-h-80 overflow-y-auto text-xs">
                    {chatNotifications.map((msg) => (
                      <button
                        key={msg.id}
                        type="button"
                        onClick={() => {
                          selectStudio(msg.studioId);
                          markChatNotificationsRead(msg.studioId);
                          setNotificationsOpen(false);
                          navigate({ page: 'studio', tab: 'chat' });
                        }}
                        className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                          msg.read
                            ? 'border-zinc-200/70 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.03]'
                            : 'border-violet-500/40 bg-violet-500/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-white truncate">
                            <MessageCircle className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                            <span className="truncate">
                              {msg.senderName} · {msg.studioName}
                            </span>
                          </span>
                          <span className="text-[10px] font-mono-chord text-zinc-400 shrink-0">
                            {msg.timestamp}
                          </span>
                        </div>
                        <p className="text-zinc-600 dark:text-zinc-300 mt-1 line-clamp-2 break-words">
                          {msg.text}
                        </p>
                      </button>
                    ))}

                    {incomingInvites.map((inv) => (
                      <div
                        key={inv.id}
                        className="p-3 rounded-xl border border-violet-500/35 bg-violet-500/10 space-y-2.5"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <SafeArtwork
                            src={inv.studioCover}
                            alt={inv.studioName}
                            initials={inv.studioName.slice(0, 2).toUpperCase()}
                            variant="artist"
                            className="w-9 h-9 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-zinc-900 dark:text-white truncate">
                              Convite para Studio: {inv.studioName}
                            </p>
                            <p className="text-zinc-600 dark:text-zinc-300 mt-0.5 leading-snug">
                              {inv.inviterName} convidou você como{' '}
                              <span className="font-semibold text-violet-600 dark:text-violet-300">
                                {t.roles[inv.role]}
                              </span>
                              .
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              void acceptIncomingInvite(inv);
                              setNotificationsOpen(false);
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-semibold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Aceitar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void declineIncomingInvite(inv);
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-[#2E2740] text-zinc-600 dark:text-zinc-300 hover:text-rose-500 cursor-pointer"
                          >
                            Recusar
                          </button>
                        </div>
                      </div>
                    ))}

                    {studio ? (
                      <>
                        <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-white/5">
                          <p className="font-semibold text-zinc-900 dark:text-white truncate">
                            {studio.name}
                          </p>
                          <p className="text-zinc-500 dark:text-zinc-400 mt-0.5">
                            {studio.sessions[0]
                              ? `${studio.sessions[0].name}: ${studio.sessions[0].songs.length} ${t.common.songsCount}.`
                              : 'Nenhuma sessão ativa no momento.'}
                          </p>
                        </div>
                        {activeStudioRole === 'admin' && studio.invites.length > 0 && (
                          <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-white/5">
                            <p className="font-semibold text-zinc-900 dark:text-white">
                              Convites enviados ({studio.invites.length})
                            </p>
                            <p className="text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                              {studio.invites[0].email} aguardando aceite.
                            </p>
                          </div>
                        )}
                      </>
                    ) : incomingInvites.length === 0 && chatNotifications.length === 0 ? (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 p-2">
                        Nenhuma notificação de Studio pendente.
                      </p>
                    ) : null}
                  </div>
                </div>
              )}
            </div>

            {/* User / Visitor Control */}
            {user ? (
              <button
                type="button"
                onClick={() => navigate({ page: 'profile' })}
                className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-xl border border-zinc-200 dark:border-[#262038] bg-white dark:bg-[#15121F] hover:border-violet-500 transition-colors cursor-pointer"
              >
                <SafeArtwork
                  src={user.avatarImage}
                  alt={user.name}
                  initials={user.initials}
                  shape="circle"
                  variant="artist"
                  className="w-7 h-7"
                />
                <div className="hidden sm:block text-left">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-white leading-tight">
                    {user.name.split(' ')[0]}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight">
                    {t.instruments[user.mainInstrument]}
                  </div>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>
                  <span className="hidden sm:inline">{t.nav.visitorMode} · </span>
                  {t.nav.signIn}
                </span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1540px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-6 min-w-0 overflow-x-clip">
          {children}
        </main>
      </div>

      <IntegratedPlayer />
      <StudioModals />
    </div>
  );
};
