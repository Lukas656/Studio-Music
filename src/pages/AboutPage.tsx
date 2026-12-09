import React from 'react';
import {
  Award,
  ExternalLink,
  Globe,
  Headphones,
  ListMusic,
  Music2,
  PenTool,
  Users,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';

const CREATOR_PORTFOLIO = 'https://portifoliolucas-seven.vercel.app/';

const SOCIAL_LINKS = [
  {
    id: 'linkedin',
    label: 'LinkedIn',
    handle: 'linkedin.com/in/link-lucas-santos',
    href: 'https://www.linkedin.com/in/link-lucas-santos/',
    icon: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
      </svg>
    ),
  },
  {
    id: 'instagram',
    label: 'Instagram',
    handle: '@lucas__santos.nas',
    href: 'https://www.instagram.com/lucas__santos.nas/',
    icon: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
      </svg>
    ),
  },
  {
    id: 'github',
    label: 'GitHub',
    handle: 'github.com/Lukas656',
    href: 'https://github.com/Lukas656',
    icon: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z" />
      </svg>
    ),
  },
];

const HIGHLIGHT_ICONS = [
  <Music2 key="m" className="w-5 h-5 text-violet-500" />,
  <Headphones key="h" className="w-5 h-5 text-violet-500" />,
  <PenTool key="p" className="w-5 h-5 text-violet-500" />,
  <Users key="u" className="w-5 h-5 text-violet-500" />,
];

export const AboutPage: React.FC = () => {
  const { t } = useStudio();

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-zinc-900 dark:text-white">
          {t.about.title}
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">{t.about.subtitle}</p>
      </div>

      {/* Brand Presentation Banner */}
      <section className="rounded-2xl border border-violet-500/30 bg-gradient-to-br from-[#171226] via-[#13101D] to-[#0D0B14] p-6 sm:p-8 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="w-16 h-16 rounded-2xl overflow-hidden shrink-0 bg-[#0B0A12] border border-violet-500/30 shadow-lg">
            <img
              src="/assets/aistudio/synora_simbolo_d2ceaddb.png"
              alt="Synora"
              className="w-full h-full object-cover scale-[1.12]"
            />
          </div>
          <div className="min-w-0">
            <div className="font-display font-extrabold text-2xl sm:text-3xl tracking-wider text-white">
              SYNORA
            </div>
            <p className="text-xs font-semibold tracking-[0.22em] text-violet-300 mt-1">
              {t.about.tagline}
            </p>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-white/10 space-y-2.5">
          <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
            <ListMusic className="w-5 h-5 text-violet-400" />
            <span>{t.about.introTitle}</span>
          </h2>
          <p className="text-sm sm:text-base text-zinc-200 leading-relaxed">
            {t.about.introBody}
          </p>
        </div>
      </section>

      {/* What Synora Delivers */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 sm:p-6 space-y-4">
        <h2 className="font-display font-bold text-lg text-zinc-900 dark:text-white">
          {t.about.highlightsTitle}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {t.about.highlights.map((item, idx) => (
            <div
              key={item.title}
              className="rounded-xl border border-zinc-200/80 dark:border-[#262038] bg-zinc-50 dark:bg-[#191525] p-4 space-y-2"
            >
              <div className="w-9 h-9 rounded-lg bg-violet-600/15 flex items-center justify-center">
                {HIGHLIGHT_ICONS[idx % HIGHLIGHT_ICONS.length]}
              </div>
              <h3 className="font-display font-bold text-sm text-zinc-900 dark:text-white">
                {item.title}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Creator Credits, Rights & Social Links */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-100 dark:border-white/5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-violet-600/15 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {t.about.creditsTitle}
              </div>
              <h2 className="font-display font-bold text-lg text-zinc-900 dark:text-white mt-0.5">
                {t.about.createdByLabel} Lucas Santos Nascimento
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {t.about.rightsNotice}
              </p>
            </div>
          </div>

          <a
            href={CREATOR_PORTFOLIO}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors shrink-0"
          >
            <Globe className="w-4 h-4" />
            <span>{t.about.portfolioLabel}</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {t.about.socialsTitle}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {SOCIAL_LINKS.map((social) => (
              <a
                key={social.id}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-zinc-200 dark:border-[#2A2438] bg-zinc-50 dark:bg-[#191525] hover:border-violet-500 transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-violet-600/15 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                    {social.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-zinc-900 dark:text-white group-hover:text-violet-600 dark:group-hover:text-violet-400">
                      {social.label}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {social.handle}
                    </div>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-zinc-400 group-hover:text-violet-500 shrink-0" />
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
