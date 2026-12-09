import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Compass,
  Heart,
  Home,
  Library,
  LogIn,
  LogOut,
  Menu,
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
    preferences,
  } = useStudio();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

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

  const SidebarContent = (
    <div className="flex flex-col h-full justify-between py-5 px-3.5">
      <div>
        {/* STUDIO Brand Mark */}
        <button
          type="button"
          onClick={() => {
            navigate({ page: 'home' });
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2.5 px-2.5 mb-7 cursor-pointer"
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center font-display font-extrabold text-sm tracking-tight">
            S
          </div>
          <span className="font-display font-extrabold text-lg tracking-wider text-zinc-900 dark:text-white">
            STUDIO
          </span>
        </button>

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
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                item.active
                  ? 'bg-violet-600 text-white'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Bottom Settings & Auth */}
      <div className="pt-4 border-t border-zinc-200 dark:border-[#241F33] space-y-1">
        <button
          type="button"
          onClick={() => {
            navigate({ page: 'settings' });
            setMobileMenuOpen(false);
          }}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
            route.page === 'settings'
              ? 'bg-violet-600 text-white'
              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>{t.nav.settings}</span>
        </button>

        {isVisitor ? (
          <button
            type="button"
            onClick={() => {
              setAuthModalOpen(true);
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-violet-600 dark:text-violet-400 hover:bg-violet-500/10 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{t.nav.signIn}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              switchToVisitor();
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.nav.signOut}</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex bg-[#F7F7FA] dark:bg-[#0B0A10] text-[#111018] dark:text-[#F4F3F8]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-zinc-200 dark:border-[#1E1A2B] bg-white dark:bg-[#110F19] fixed inset-y-0 left-0 pb-20 z-20">
        {SidebarContent}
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
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-60 flex flex-col min-h-screen pb-24 min-w-0 max-w-full">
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
                {preferences.notificationsEnabled && studio && studio.invites.length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-violet-500 absolute top-1.5 right-1.5" />
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#161322] shadow-xl p-3 z-40">
                  <div className="flex items-center justify-between gap-2 mb-2">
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
                  {studio ? (
                    <div className="space-y-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-white/5">
                        <p className="font-semibold text-zinc-900 dark:text-white">
                          {studio.name}
                        </p>
                        <p className="text-zinc-500 dark:text-zinc-400 mt-0.5">
                          {studio.sessions[0]
                            ? `${studio.sessions[0].name}: ${studio.sessions[0].songs.length} ${t.common.songsCount}.`
                            : 'Nenhuma sessão ativa no momento.'}
                        </p>
                      </div>
                      {studio.invites.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-white/5">
                          <p className="font-semibold text-zinc-900 dark:text-white">
                            Convite pendente
                          </p>
                          <p className="text-zinc-500 dark:text-zinc-400 mt-0.5">
                            {studio.invites[0].email} aguardando aceite.
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 p-2">
                      Nenhuma notificação de Studio pendente.
                    </p>
                  )}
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

        <main className="flex-1 w-full max-w-[1380px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-6 min-w-0 overflow-x-clip">
          {children}
        </main>
      </div>

      <IntegratedPlayer />
      <StudioModals />
    </div>
  );
};
