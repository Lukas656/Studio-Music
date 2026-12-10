import React, { useState } from 'react';
import { Crown, Globe, Lock, Plus, Save, Trash2, Users } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { buildCompleteArrangements } from '../services/musicApi';
import { GenreType, SongSection, StaffNote, VisibilityType } from '../types/studio';

const GENRES: GenreType[] = ['Gospel', 'Rock', 'Pop', 'Reggae', 'MPB', 'Outro'];
const QUICK_CHORDS = ['G', 'D/F#', 'Em7', 'C9', 'Am7', 'F7M', 'Bm7', 'A', 'E'];

function extractYoutubeId(input: string): string | undefined {
  const clean = input.trim();
  if (!clean) return undefined;
  const match = clean.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{6,})/);
  return match ? match[1] : clean.length >= 6 && !clean.includes(' ') ? clean : undefined;
}

function parseStaffPitches(input: string): StaffNote[] | undefined {
  const tokens = input
    .split(/[\s,;]+/)
    .map((x) => x.trim())
    .filter((x) => /^[A-G][#b]?\d$/.test(x))
    .slice(0, 32);
  if (tokens.length === 0) return undefined;
  return tokens.map((pitch) => ({ pitch, duration: 'q' }));
}

export const CreateSongPage: React.FC<{ editSongId?: string }> = ({ editSongId }) => {
  const {
    t,
    user,
    isPro,
    planQuotas,
    openUpgradeModal,
    visibleSongs,
    studios,
    studio,
    getUserRoleInStudio,
    getSongById,
    saveAuthorialSong,
    navigate,
  } = useStudio();

  const editableStudios = studios.filter((st) => getUserRoleInStudio(st.id) !== 'viewer');
  const existing = editSongId ? getSongById(editSongId) : undefined;
  const userAuthorialCount = user
    ? visibleSongs.filter((s) => s.isAuthorial && s.authorId === user.id).length
    : 0;
  const [targetStudioId, setTargetStudioId] = useState(
    existing?.sharedStudioId ||
      (studio && getUserRoleInStudio(studio.id) !== 'viewer' ? studio.id : editableStudios[0]?.id || '')
  );

  const [title, setTitle] = useState(existing?.title || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [mainAuthor, setMainAuthor] = useState(existing?.artistName || user?.name || '');
  const [collaborators, setCollaborators] = useState(
    existing?.collaborators?.join(', ') || ''
  );
  const [genre, setGenre] = useState<GenreType>(existing?.genre || 'Gospel');
  const [originalKey, setOriginalKey] = useState(existing?.originalKey || 'G');
  const [bpm, setBpm] = useState(existing?.bpm || 76);
  const [youtubeInput, setYoutubeInput] = useState(existing?.youtubeId || '');
  const [visibility, setVisibility] = useState<VisibilityType>(
    existing?.visibility || 'private'
  );
  const [guitarTab, setGuitarTab] = useState(
    existing?.arrangements.guitarra?.tablature || ''
  );
  const [basslineTab, setBasslineTab] = useState(
    existing?.arrangements.baixo?.basslineTab || ''
  );
  const [soloTab, setSoloTab] = useState(
    existing?.arrangements.guitarra?.soloTab || ''
  );
  const [staffNotesInput, setStaffNotesInput] = useState(
    existing?.arrangements.voz?.staffNotes?.map((n) => n.pitch).join(', ') || ''
  );

  const [sections, setSections] = useState<SongSection[]>(
    existing?.sections || [
      {
        id: 'sec-1',
        label: 'Verso 1',
        lines: [
          {
            chords: 'G                 D/F#',
            lyrics: 'Escreva aqui os primeiros versos da sua composição',
          },
          {
            chords: 'Em7               C9',
            lyrics: 'Alinhe os acordes acima da linha correspondente',
          },
        ],
      },
      {
        id: 'sec-2',
        label: 'Refrão',
        lines: [
          {
            chords: 'G        D/F#     Em7       C9',
            lyrics: 'Refrão marcante da nova música autoral',
          },
        ],
      },
    ]
  );

  const updateLine = (
    secIdx: number,
    lineIdx: number,
    field: 'chords' | 'lyrics',
    value: string
  ) => {
    setSections((prev) =>
      prev.map((sec, i) =>
        i !== secIdx
          ? sec
          : {
              ...sec,
              lines: sec.lines.map((ln, li) =>
                li !== lineIdx ? ln : { ...ln, [field]: value }
              ),
            }
      )
    );
  };

  const appendChordToLastLine = (chord: string) => {
    setSections((prev) => {
      if (prev.length === 0) return prev;
      const copy = [...prev];
      const lastSec = { ...copy[0] };
      const lastLines = [...lastSec.lines];
      lastLines[0] = {
        ...lastLines[0],
        chords: `${lastLines[0].chords || ''}  ${chord}`.trimStart(),
      };
      lastSec.lines = lastLines;
      copy[0] = lastSec;
      return copy;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ytId = extractYoutubeId(youtubeInput);
    const customStaff = isPro ? parseStaffPitches(staffNotesInput) : undefined;
    const baseExistingArrangements = { ...(existing?.arrangements || {}) };
    if (isPro) {
      if (basslineTab.trim()) {
        baseExistingArrangements.baixo = {
          ...(baseExistingArrangements.baixo || {}),
          instrument: 'baixo',
          availableFormats: baseExistingArrangements.baixo?.availableFormats || ['cifra', 'tablatura'],
          basslineTab: basslineTab.trim(),
        };
      }
      if (soloTab.trim()) {
        baseExistingArrangements.guitarra = {
          ...(baseExistingArrangements.guitarra || {}),
          instrument: 'guitarra',
          availableFormats: baseExistingArrangements.guitarra?.availableFormats || ['cifra', 'tablatura'],
          soloTab: soloTab.trim(),
        };
      }
      if (customStaff && customStaff.length > 0) {
        baseExistingArrangements.voz = {
          ...(baseExistingArrangements.voz || {}),
          instrument: 'voz',
          availableFormats: baseExistingArrangements.voz?.availableFormats || ['letra', 'partitura'],
          staffNotes: customStaff,
        };
      }
    }

    const saved = saveAuthorialSong(
      {
        title: title.trim() || 'Nova Composição',
        artistId: user?.id || 'user-lucas',
        artistName: mainAuthor.trim() || user?.name || 'Autor',
        album: 'Composições Autorais',
        genre,
        originalKey: originalKey.trim() || 'G',
        bpm: Number(bpm) || 80,
        durationSec: 220,
        coverAccent: '#7C3AED',
        collaborators: collaborators
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
        visibility: visibility === 'studio' && !targetStudioId && !studio ? 'private' : visibility,
        sharedStudioId:
          visibility === 'studio' ? targetStudioId || studio?.id || undefined : undefined,
        description: description.trim(),
        youtubeId: ytId,
        youtubeEmbedAllowed: true,
        audioDemoPattern: [originalKey.trim() || 'G', 'D', 'Em', 'C'],
        sections,
        arrangements: buildCompleteArrangements({
          title: title.trim() || 'Nova Composição',
          key: originalKey.trim() || 'G',
          bpm: Number(bpm) || 80,
          lyricsFound: true,
          existingArrangements: baseExistingArrangements,
          existingGuitarTab: guitarTab,
        }),
      },
      existing?.id
    );
    if (saved) {
      navigate({ page: 'song', songId: saved.id });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-zinc-900 dark:text-white">
            {existing ? t.create.editingTitle : t.create.title}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">{t.create.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => openUpgradeModal()}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
            isPro
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-500'
              : 'border-zinc-200 dark:border-[#2A2438] bg-white dark:bg-[#14111E] text-zinc-700 dark:text-zinc-200 hover:border-violet-500'
          }`}
        >
          <Crown className="w-3.5 h-3.5 text-amber-500" />
          <span>
            {isPro
              ? 'Plano Pro · Criações ilimitadas + Destaque no catálogo'
              : `Plano Free · ${userAuthorialCount}/${planQuotas.maxAuthorialSongs} músicas autorais`}
          </span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Editor */}
        <div className="xl:col-span-7 space-y-6">
          <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  {t.create.songTitle}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Novo Dia em Si"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  {t.create.mainAuthor}
                </label>
                <input
                  type="text"
                  required
                  value={mainAuthor}
                  onChange={(e) => setMainAuthor(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  {t.create.collaborators}
                </label>
                <input
                  type="text"
                  value={collaborators}
                  onChange={(e) => setCollaborators(e.target.value)}
                  placeholder="Pedro, Ana"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <div>
                  <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {t.create.genre}
                  </label>
                  <select
                    value={genre}
                    onChange={(e) => setGenre(e.target.value as GenreType)}
                    className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                  >
                    {GENRES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {t.create.key}
                  </label>
                  <input
                    type="text"
                    value={originalKey}
                    onChange={(e) => setOriginalKey(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm font-mono-chord"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {t.create.bpm}
                  </label>
                  <input
                    type="number"
                    min={40}
                    max={220}
                    value={bpm}
                    onChange={(e) => setBpm(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm font-mono-chord"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  {t.create.description}
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  {t.create.youtubeUrl}
                </label>
                <input
                  type="text"
                  value={youtubeInput}
                  onChange={(e) => setYoutubeInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] text-sm"
                />
              </div>
            </div>
          </section>

          {/* Sections & Chords Builder */}
          <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-base text-zinc-900 dark:text-white">
                {t.create.sectionsTitle}
              </h2>
              <button
                type="button"
                onClick={() =>
                  setSections((prev) => [
                    ...prev,
                    {
                      id: `sec-${Date.now()}`,
                      label: `Seção ${prev.length + 1}`,
                      lines: [{ chords: 'G   D   Em   C', lyrics: 'Nova linha da composição' }],
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600/15 text-violet-600 dark:text-violet-300 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.create.addSection}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pb-2">
              <span className="text-xs text-zinc-500 mr-1">{t.create.quickChordInsert}:</span>
              {QUICK_CHORDS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => appendChordToLastLine(ch)}
                  className="px-2 py-1 rounded-lg border border-zinc-200 dark:border-[#2E2740] font-mono-chord text-xs font-semibold text-violet-600 dark:text-violet-400 hover:border-violet-500 cursor-pointer"
                >
                  {ch}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              {sections.map((sec, secIdx) => (
                <div
                  key={sec.id}
                  className="p-4 rounded-xl border border-zinc-200 dark:border-[#262038] bg-zinc-50 dark:bg-[#191525] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={sec.label}
                      onChange={(e) =>
                        setSections((prev) =>
                          prev.map((s, i) => (i === secIdx ? { ...s, label: e.target.value } : s))
                        )
                      }
                      className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#0E0C15] text-xs font-bold uppercase text-violet-600 dark:text-violet-400"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSections((prev) =>
                            prev.map((s, i) =>
                              i === secIdx
                                ? { ...s, lines: [...s.lines, { chords: '', lyrics: '' }] }
                                : s
                            )
                          )
                        }
                        className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                      >
                        + Linha
                      </button>
                      {sections.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSections((prev) => prev.filter((_, i) => i !== secIdx))
                          }
                          className="text-zinc-400 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {sec.lines.map((ln, lineIdx) => (
                    <div key={lineIdx} className="space-y-1.5">
                      <input
                        type="text"
                        value={ln.chords || ''}
                        onChange={(e) => updateLine(secIdx, lineIdx, 'chords', e.target.value)}
                        placeholder={t.create.chordsLineLabel}
                        className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#0E0C15] font-mono-chord text-xs font-bold text-violet-600 dark:text-violet-400"
                      />
                      <input
                        type="text"
                        value={ln.lyrics}
                        onChange={(e) => updateLine(secIdx, lineIdx, 'lyrics', e.target.value)}
                        placeholder={t.create.lyricsLineLabel}
                        className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-[#2E2740] bg-white dark:bg-[#0E0C15] text-sm"
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                {t.create.tabContentLabel}
              </label>
              <textarea
                rows={3}
                value={guitarTab}
                onChange={(e) => setGuitarTab(e.target.value)}
                placeholder="e|---10--12--10---|"
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] font-mono-chord text-xs"
              />
            </div>

            {/* Notação & Arranjo Avançado (Pro) */}
            <div className="pt-4 border-t border-zinc-100 dark:border-white/5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-200">
                  <Crown className="w-3.5 h-3.5 text-amber-500" />
                  <span>Notação e Tablaturas Avançadas (Pro)</span>
                </div>
                {!isPro && (
                  <button
                    type="button"
                    onClick={() =>
                      openUpgradeModal(
                        'A edição de partitura melódica, tablatura de baixo e solo de guitarra faz parte do Plano Pro.'
                      )
                    }
                    className="text-xs font-semibold text-amber-500 hover:underline cursor-pointer"
                  >
                    Desbloquear no Pro
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    Tablatura de Baixo (Pro)
                  </label>
                  <textarea
                    rows={3}
                    readOnly={!isPro}
                    onClick={() => {
                      if (!isPro) {
                        openUpgradeModal(
                          'A edição avançada de tablatura de baixo faz parte do Plano Pro.'
                        );
                      }
                    }}
                    value={basslineTab}
                    onChange={(e) => setBasslineTab(e.target.value)}
                    placeholder="G|---5--7---|"
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] font-mono-chord text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    Tablatura de Solo / Guitarra (Pro)
                  </label>
                  <textarea
                    rows={3}
                    readOnly={!isPro}
                    onClick={() => {
                      if (!isPro) {
                        openUpgradeModal(
                          'A edição de tablatura solo de guitarra faz parte do Plano Pro.'
                        );
                      }
                    }}
                    value={soloTab}
                    onChange={(e) => setSoloTab(e.target.value)}
                    placeholder="B|---8--10--12---|"
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] font-mono-chord text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Notas da Partitura Melódica (Pro · ex: G4, A4, B4, D5, E5)
                </label>
                <input
                  type="text"
                  readOnly={!isPro}
                  onClick={() => {
                    if (!isPro) {
                      openUpgradeModal(
                        'A edição manual de notas da partitura faz parte do Plano Pro.'
                      );
                    }
                  }}
                  value={staffNotesInput}
                  onChange={(e) => setStaffNotesInput(e.target.value)}
                  placeholder="G4, A4, B4, D5, D5, C5, B4, A4"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-[#2E2740] bg-zinc-50 dark:bg-[#0E0C15] font-mono-chord text-xs"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Visibility & Live Preview */}
        <div className="xl:col-span-5 space-y-6 xl:sticky xl:top-22">
          <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-4">
            <h2 className="font-display font-bold text-base text-zinc-900 dark:text-white">
              {t.create.visibilityLabel}
            </h2>
            <div className="space-y-2.5">
              {(
                [
                  { id: 'private', icon: <Lock className="w-4 h-4" /> },
                  { id: 'studio', icon: <Users className="w-4 h-4" /> },
                  { id: 'public', icon: <Globe className="w-4 h-4" /> },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVisibility(opt.id)}
                  className={`w-full p-3.5 rounded-xl border text-left flex items-start gap-3 transition-colors cursor-pointer ${
                    visibility === opt.id
                      ? 'border-violet-500 bg-violet-500/10'
                      : 'border-zinc-200 dark:border-[#262038] hover:border-violet-500/50'
                  }`}
                >
                  <div className="text-violet-500 mt-0.5">{opt.icon}</div>
                  <div>
                    <div className="text-sm font-semibold text-zinc-900 dark:text-white">
                      {t.visibility[opt.id]}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {t.create.visibilityHelp[opt.id]}
                    </div>
                    {opt.id === 'studio' && visibility === 'studio' && (
                      <div className="text-xs font-semibold text-violet-500 mt-1.5">
                        {editableStudios.length > 0 ? (
                          <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-2">
                            <span>{t.create.targetStudio}:</span>
                            <select
                              value={targetStudioId || editableStudios[0].id}
                              onChange={(e) => setTargetStudioId(e.target.value)}
                              className="px-2 py-1 rounded-lg border border-violet-500/40 bg-white dark:bg-[#0E0C15] text-xs"
                            >
                              {editableStudios.map((st) => (
                                <option key={st.id} value={st.id}>
                                  {st.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <span className="text-amber-500">
                            Você ainda não é Editor ou Administrador de um Studio (será salva como privada até criar ou receber permissão).
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{existing ? t.create.saveChangesBtn : t.create.publishBtn}</span>
            </button>
          </section>

          <section className="rounded-2xl border border-zinc-200 dark:border-[#241F33] bg-white dark:bg-[#14111E] p-5 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.create.previewLabel}
            </div>
            <div className="font-display font-bold text-lg text-zinc-900 dark:text-white">
              {title || 'Título da composição'} ·{' '}
              <span className="font-mono-chord text-violet-500">{originalKey}</span>
            </div>
            <div className="space-y-3 pt-2">
              {sections.map((sec) => (
                <div key={sec.id}>
                  <div className="text-xs font-bold uppercase text-violet-500 mb-1">{sec.label}</div>
                  {sec.lines.map((ln, idx) => (
                    <div key={idx} className="mb-1.5">
                      {ln.chords && (
                        <pre className="font-mono-chord text-xs font-bold text-violet-600 dark:text-violet-400 whitespace-pre-wrap">
                          {ln.chords}
                        </pre>
                      )}
                      <p className="text-sm text-zinc-700 dark:text-zinc-200">{ln.lyrics}</p>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </section>
        </div>
      </form>
    </div>
  );
};
