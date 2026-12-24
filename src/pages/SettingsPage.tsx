import React from 'react';
import { Check, Laptop, LogOut, Moon, ShieldCheck, Smartphone, Sun } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { FontScale, InstrumentType, Locale } from '../types/studio';

const INSTRUMENTS: InstrumentType[] = [
  'voz',
  'violao',
  'guitarra',
  'teclado',
  'baixo',
  'violino',
  'cavaquinho',
];

export const SettingsPage: React.FC = () => {
  const {
    user,
    preferences,
    updatePreferences,
    t,
    showToast,
    localDevice,
    syncDevices,
    sessionMode,
    setAccountSessionMode,
    disconnectSessionDevice,
    disconnectOtherSessions,
  } = useStudio();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-zinc-900 dark:text-white">
          {t.settings.title}
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">{t.settings.subtitle}</p>
      </div>

      {/* Language & Instrument */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2">
              {t.settings.languageLabel}
            </label>
            <select
              value={preferences.locale}
              onChange={(e) => updatePreferences({ locale: e.target.value as Locale })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
            >
              <option value="pt-BR">Português (Brasil)</option>
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2">
              {t.settings.defaultInstrument}
            </label>
            <select
              value={preferences.defaultInstrument}
              onChange={(e) =>
                updatePreferences({ defaultInstrument: e.target.value as InstrumentType })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
            >
              {INSTRUMENTS.map((inst) => (
                <option key={inst} value={inst}>
                  {t.instruments[inst]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Visual Theme Preview Cards (Claro & Escuro) */}
        <div className="pt-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3">
            {t.settings.themeLabel}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => updatePreferences({ theme: 'light' })}
              className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                preferences.theme === 'light'
                  ? 'border-violet-600 ring-2 ring-violet-500/30'
                  : 'border-zinc-200 dark:border-[#2A2438]'
              }`}
            >
              <div className="rounded-xl bg-[#F7F7FA] border border-zinc-200 p-3 mb-3 space-y-2">
                <div className="h-2.5 w-20 rounded bg-violet-600" />
                <div className="h-2 w-full rounded bg-zinc-300" />
                <div className="h-2 w-2/3 rounded bg-zinc-200" />
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
                  <Sun className="w-4 h-4 text-amber-500" />
                  {t.settings.lightTheme}
                </span>
                {preferences.theme === 'light' && <Check className="w-4 h-4 text-violet-600" />}
              </div>
            </button>

            <button
              type="button"
              onClick={() => updatePreferences({ theme: 'dark' })}
              className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                preferences.theme === 'dark'
                  ? 'border-violet-500 ring-2 ring-violet-500/30'
                  : 'border-zinc-200 dark:border-[#2A2438]'
              }`}
            >
              <div className="rounded-xl bg-[#0E0C15] border border-[#262038] p-3 mb-3 space-y-2">
                <div className="h-2.5 w-20 rounded bg-violet-500" />
                <div className="h-2 w-full rounded bg-zinc-700" />
                <div className="h-2 w-2/3 rounded bg-zinc-800" />
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
                  <Moon className="w-4 h-4 text-violet-400" />
                  {t.settings.darkTheme}
                </span>
                {preferences.theme === 'dark' && <Check className="w-4 h-4 text-violet-400" />}
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Account Sessions & Multi-Browser Control */}
      {user?.provider === 'google' && (
        <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-violet-500" />
                <span>Conta e dispositivos conectados</span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Escolha entre usar a mesma conta em vários navegadores/computadores ou desconectar sessões anteriores automaticamente.
              </p>
            </div>
            {syncDevices.filter((d) => d.id !== localDevice.id).length > 0 && (
              <button
                type="button"
                onClick={() => void disconnectOtherSessions()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-500/40 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0 self-start sm:self-auto"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Desconectar outros</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void setAccountSessionMode('multi')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                sessionMode === 'multi'
                  ? 'bg-violet-600 border-violet-600 text-white'
                  : 'border-zinc-200 dark:border-[#2E2740] text-zinc-700 dark:text-zinc-300'
              }`}
            >
              Permitir múltiplos dispositivos
            </button>
            <button
              type="button"
              onClick={() => void setAccountSessionMode('single')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                sessionMode === 'single'
                  ? 'bg-violet-600 border-violet-600 text-white'
                  : 'border-zinc-200 dark:border-[#2E2740] text-zinc-700 dark:text-zinc-300'
              }`}
            >
              Sessão única (desconectar anterior ao entrar)
            </button>
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-white/5 pt-1">
            {syncDevices.map((dev) => {
              const isLocal = dev.id === localDevice.id;
              return (
                <div key={dev.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {dev.type === 'mobile' ? (
                      <Smartphone className="w-4 h-4 text-zinc-400 shrink-0" />
                    ) : (
                      <Laptop className="w-4 h-4 text-zinc-400 shrink-0" />
                    )}
                    <span className="text-xs sm:text-sm font-medium text-zinc-800 dark:text-zinc-200 truncate">
                      {isLocal ? `Este navegador · ${dev.name}` : dev.name}
                    </span>
                  </div>
                  {!isLocal && (
                    <button
                      type="button"
                      onClick={() => void disconnectSessionDevice(dev.id)}
                      className="text-xs font-semibold text-rose-500 hover:underline cursor-pointer shrink-0"
                    >
                      Desconectar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Notifications & Accessibility */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-zinc-900 dark:text-white">
              {t.settings.notifications}
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {t.settings.notificationsDesc}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.notificationsEnabled}
            onClick={() =>
              updatePreferences({ notificationsEnabled: !preferences.notificationsEnabled })
            }
            className={`w-12 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
              preferences.notificationsEnabled ? 'bg-violet-600' : 'bg-zinc-300 dark:bg-zinc-700'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                preferences.notificationsEnabled ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="pt-4 border-t border-zinc-100 dark:border-white/5 space-y-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {t.settings.accessibilityTitle}
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-2">
              {t.settings.fontScaleLabel}
            </label>
            <div className="flex flex-wrap gap-2">
              {(['normal', 'large', 'xlarge'] as FontScale[]).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => updatePreferences({ fontScale: sc })}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    preferences.fontScale === sc
                      ? 'bg-violet-600 border-violet-600 text-white'
                      : 'border-zinc-200 dark:border-[#2E2740] text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {t.settings.scales[sc]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-zinc-900 dark:text-white">
                {t.settings.highContrast}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {t.settings.highContrastDesc}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.highContrast}
              onClick={() => updatePreferences({ highContrast: !preferences.highContrast })}
              className={`w-12 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                preferences.highContrast ? 'bg-violet-600' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  preferences.highContrast ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      <button
        type="button"
        onClick={() => showToast(t.settings.savedToast)}
        className="px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold cursor-pointer"
      >
        {t.settings.saveChanges}
      </button>
    </div>
  );
};
