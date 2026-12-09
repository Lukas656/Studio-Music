import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Compass,
  Heart,
  Home,
  Info,
  Library,
  LogIn,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PenSquare,
  Search,
  Settings,
  User,
  Users,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { IntegratedPlayer } from './IntegratedPlayer';
import { StudioModals } from './Modals';
import { SafeArtwork } from './Artwork';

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
    studio,
    activeStudioRole,
    incomingInvites,
    acceptIncomingInvite,
    declineIncomingInvite,
    preferences,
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
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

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

  const navItems: Array<{
    id: string;
    label: string;
    icon: React.ReactNode;
    active: boolean;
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
      active: route.page === 'studio',
      onClick: () => requireAuth(() => navigate({ page: 'studio' })),
    },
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
    navigate({ page: 'explore', query: searchText.trim() });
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
              <span className="shrink-0">{item.icon}</span>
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
        className={`hidden lg:block ${
          sidebarCollapsed ? 'w-20' : 'w-60'
        } shrink-0 border-r border-zinc-200 dark:border-[#1E1A2B] bg-white dark:bg-[#110F19] fixed inset-y-0 left-0 pb-20 z-20 transition-[width] duration-200`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white dark:bg-[#110F19] h-full border-r border-zinc-200 dark:border-[#1E1A2B] z-10">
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
        } flex flex-col min-h-screen pb-24 min-w-0 max-w-full transition-[padding] duration-200`}
      >
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 border-b border-zinc-200 dark:border-[#1E1A2B] bg-[#F7F7FA]/90 dark:bg-[#0B0A10]/90 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 min-w-0">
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

            <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t.nav.searchPlaceholder}
                className="w-full pl-9 sm:pl-10 pr-3 sm:pr-4 py-2 rounded-xl border border-zinc-200 dark:border-[#262038] bg-white dark:bg-[#15121F] text-sm placeholder:text-zinc-400 focus:outline-none focus:border-violet-500"
              />
            </form>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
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
                  (preferences.notificationsEnabled &&
                    studio &&
                    activeStudioRole === 'admin' &&
                    studio.invites.length > 0)) && (
                  <span className="w-2.5 h-2.5 rounded-full bg-violet-500 ring-2 ring-white dark:ring-[#15121F] absolute top-1 right-1" />
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#161322] shadow-xl p-3.5 z-40">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      {t.settings.notifications}
                    </div>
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

                  <div className="space-y-2.5 max-h-80 overflow-y-auto text-xs">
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
                    ) : incomingInvites.length === 0 ? (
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
