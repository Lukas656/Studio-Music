import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Check,
  Copy,
  FileText,
  ListMusic,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  QrCode,
  RefreshCw,
  SkipBack,
  SkipForward,
  Smartphone,
  Tv,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { youtubePlayer } from '../utils/youtubePlayer';
import { SafeArtwork } from '../components/Artwork';
import {
  buildTvSongSnapshot,
  buildTvWsUrl,
  makeTvCommandId,
  snapshotToTvSong,
  TvRoomState,
  TvServerMessage,
} from '../utils/tvCastClient';
import { buildTimedLyricsTimeline, findActiveSyncedLineIndex } from '../utils/lyricsSync';
import { Song } from '../types/studio';

const TV_RECEIVER_ROOM_KEY = 'synora_tv_receiver_room_v1';

function detectTvDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Smart TV';
  const ua = navigator.userAgent || '';
  if (/Tizen/i.test(ua)) return 'Samsung Smart TV';
  if (/Web0S|webOS/i.test(ua)) return 'LG Smart TV';
  if (/Android TV|BRAVIA|SHIELD|GoogleTV|AFT/i.test(ua)) return 'Android TV';
  if (/CrKey/i.test(ua)) return 'Chromecast / TV';
  return 'TV Synora';
}

function formatSec(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const TvReceiverPage: React.FC<{ roomCode?: string }> = ({ roomCode }) => {
  const { getSongById, ensureSongDetails, registerExternalSong, navigate, showToast } = useStudio();

  const [roomState, setRoomState] = useState<TvRoomState | null>(null);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [lanInfo, setLanInfo] = useState<{ port: number; localIps: string[]; lanUrls: string[] } | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [audioUnlockNeeded, setAudioUnlockNeeded] = useState(false);
  const [localTimeSec, setLocalTimeSec] = useState(0);
  const [localDurationSec, setLocalDurationSec] = useState(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const roomStateRef = useRef<TvRoomState | null>(null);
  roomStateRef.current = roomState;

  const lastLoadedSongKeyRef = useRef<string>('');
  const lastRevisionAppliedRef = useRef<number>(0);
  const fallbackRef = useRef<{ songId: string; candidates: string[]; index: number }>({
    songId: '',
    candidates: [],
    index: 0,
  });
  const enrichingIdsRef = useRef<Set<string>>(new Set());
  const activeLineRef = useRef<HTMLDivElement | null>(null);
  const tvName = useMemo(() => detectTvDeviceLabel(), []);

  // Stop any phone/desktop mini-player instance when entering TV Receiver mode
  useEffect(() => {
    youtubePlayer.pauseInline();
    youtubePlayer.stop();
    return () => {
      youtubePlayer.stop();
    };
  }, []);

  // Fetch LAN network info so local Wi-Fi deployments display exact IP QR codes
  useEffect(() => {
    fetch('/api/tv/network-info')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.lanUrls)) {
          setLanInfo(data);
        }
      })
      .catch(() => {});
  }, []);

  // Connect & maintain authoritative TV WebSocket registration
  const registerRoom = useCallback(
    (forcedCode?: string) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(
        JSON.stringify({
          type: 'tv:register',
          roomId: forcedCode,
          deviceName: tvName,
        })
      );
    },
    [tvName]
  );

  useEffect(() => {
    let cancelled = false;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let retryDelay = 1000;

    let initialRoom = roomCode?.trim().toUpperCase() || '';
    if (!initialRoom) {
      try {
        initialRoom = window.sessionStorage.getItem(TV_RECEIVER_ROOM_KEY) || '';
      } catch {
        initialRoom = '';
      }
    }

    const connect = () => {
      if (cancelled) return;
      setWsStatus('connecting');
      const ws = new WebSocket(buildTvWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        retryDelay = 1000;
        setWsStatus('connected');
        const activeRoomCode = roomStateRef.current?.roomId || initialRoom || undefined;
        ws.send(
          JSON.stringify({
            type: 'tv:register',
            roomId: activeRoomCode,
            deviceName: tvName,
          })
        );
        if (pingTimer) window.clearInterval(pingTimer);
        pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25_000);
      };

      ws.onmessage = (event) => {
        let msg: TvServerMessage | null = null;
        try {
          msg = JSON.parse(String(event.data)) as TvServerMessage;
        } catch {
          return;
        }
        if (!msg || msg.type !== 'room:state') return;
        const nextState = msg.state;
        try {
          window.sessionStorage.setItem(TV_RECEIVER_ROOM_KEY, nextState.roomId);
        } catch {
          // ignore
        }
        // Hydrate song snapshots into StudioContext cache
        for (const snap of Object.values(nextState.songSnapshots || {})) {
          registerExternalSong(snapshotToTvSong(snap));
        }
        setRoomState(nextState);
      };

      ws.onclose = () => {
        if (pingTimer) {
          window.clearInterval(pingTimer);
          pingTimer = null;
        }
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (cancelled) return;
        setWsStatus('reconnecting');
        reconnectTimer = window.setTimeout(connect, retryDelay);
        retryDelay = Math.min(5000, Math.round(retryDelay * 1.5));
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (pingTimer) window.clearInterval(pingTimer);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [roomCode, tvName, registerExternalSong]);

  const sendTvControl = useCallback(
    (command: Parameters<typeof makeTvCommandId>[0] extends never ? never : Record<string, unknown>) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(
        JSON.stringify({
          type: 'playback:command',
          commandId: makeTvCommandId('tv'),
          command,
        })
      );
    },
    []
  );

  // Build pairing URL (using real Wi-Fi LAN IP when running locally on localhost)
  const pairOrigin = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const loc = window.location;
    const isLocalHost = loc.hostname === 'localhost' || loc.hostname === '127.0.0.1';
    if (isLocalHost && lanInfo?.lanUrls && lanInfo.lanUrls.length > 0) {
      return lanInfo.lanUrls[0];
    }
    return loc.origin;
  }, [lanInfo]);

  const pairUrl = useMemo(() => {
    if (!roomState?.roomId || !pairOrigin) return '';
    return `${pairOrigin}/?pairTv=${encodeURIComponent(roomState.roomId)}#home`;
  }, [pairOrigin, roomState?.roomId]);

  useEffect(() => {
    if (!pairUrl) return;
    let active = true;
    QRCode.toDataURL(pairUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#111018', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pairUrl]);

  // Resolve current Song (from snapshot, context, or dynamic backend fetch)
  const currentSong: Song | undefined = useMemo(() => {
    if (!roomState?.currentSongId) return undefined;
    const snap = roomState.songSnapshots[roomState.currentSongId];
    const fromCtx = getSongById(roomState.currentSongId);
    if (fromCtx && snap) {
      return {
        ...fromCtx,
        youtubeId: fromCtx.youtubeId || snap.youtubeId,
        youtubeFallbackIds: fromCtx.youtubeFallbackIds || snap.youtubeFallbackIds,
        sections: fromCtx.sections?.length ? fromCtx.sections : snap.sections || [],
      };
    }
    return fromCtx || (snap ? snapshotToTvSong(snap) : undefined);
  }, [roomState?.currentSongId, roomState?.songSnapshots, getSongById]);

  // Enrich active song on TV if youtubeId or lyrics sections are missing
  useEffect(() => {
    if (!currentSong || currentSong.isAuthorial) return;
    if (currentSong.youtubeId && currentSong.sections.length > 0) return;
    if (enrichingIdsRef.current.has(currentSong.id)) return;
    enrichingIdsRef.current.add(currentSong.id);

    void ensureSongDetails(currentSong.id).then((enriched) => {
      if (!enriched) return;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'playback:command',
            commandId: makeTvCommandId('enrich'),
            command: {
              action: 'update_song_snapshot',
              snapshot: buildTvSongSnapshot(enriched, true),
            },
          })
        );
      }
    });
  }, [currentSong, ensureSongDetails]);

  // Drive YouTube video playback on TV when roomState changes
  useEffect(() => {
    if (!roomState) return;
    if (!roomState.currentSongId || !currentSong) {
      lastLoadedSongKeyRef.current = '';
      youtubePlayer.stop();
      setLocalTimeSec(0);
      setLocalDurationSec(0);
      setAudioUnlockNeeded(false);
      return;
    }

    const candidates = [
      ...(currentSong.youtubeId && currentSong.youtubeEmbedAllowed !== false
        ? [currentSong.youtubeId]
        : []),
      ...(currentSong.youtubeFallbackIds || []),
    ].filter((id, idx, arr) => Boolean(id) && arr.indexOf(id) === idx);

    if (candidates.length === 0) return;

    const songKey = `${currentSong.id}:${candidates[0]}`;
    const isNewTrack = lastLoadedSongKeyRef.current !== songKey;

    if (isNewTrack) {
      lastLoadedSongKeyRef.current = songKey;
      lastRevisionAppliedRef.current = roomState.revision;
      fallbackRef.current = { songId: currentSong.id, candidates, index: 0 };
      setLocalTimeSec(roomState.positionSec || 0);
      setLocalDurationSec(roomState.durationSec || currentSong.durationSec || 240);

      const launchCandidate = (vid: string) => {
        void youtubePlayer.loadAndPlay(
          vid,
          roomState.volume,
          roomState.muted,
          {
            onDuration: (dur) => {
              if (dur > 0) setLocalDurationSec(dur);
            },
            onStateChange: (st) => {
              if (st === 'playing') {
                setAudioUnlockNeeded(false);
              }
            },
            onEnded: () => {
              const ws = wsRef.current;
              if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'tv:track_ended',
                    songId: currentSong.id,
                  })
                );
              }
            },
            onError: () => {
              const nextIdx = fallbackRef.current.index + 1;
              if (
                fallbackRef.current.songId === currentSong.id &&
                nextIdx < fallbackRef.current.candidates.length
              ) {
                fallbackRef.current.index = nextIdx;
                launchCandidate(fallbackRef.current.candidates[nextIdx]);
              } else {
                showToast(`Vídeo indisponível para "${currentSong.title}". Avançando...`, 3500);
                const ws = wsRef.current;
                if (ws && ws.readyState === WebSocket.OPEN) {
                  ws.send(
                    JSON.stringify({
                      type: 'tv:track_ended',
                      songId: currentSong.id,
                    })
                  );
                }
              }
            },
          },
          roomState.positionSec || 0,
          'tv-yt-player-slot'
        );
      };

      launchCandidate(candidates[0]);
      if (!roomState.isPlaying) {
        window.setTimeout(() => {
          if (!roomStateRef.current?.isPlaying) youtubePlayer.pause();
        }, 450);
      } else {
        window.setTimeout(() => {
          if (
            roomStateRef.current?.isPlaying &&
            youtubePlayer.isActive() &&
            youtubePlayer.getCurrentTime() < 0.5
          ) {
            setAudioUnlockNeeded(true);
          }
        }, 2200);
      }
      return;
    }

    // Apply incremental remote transport commands (play/pause/seek/volume)
    if (roomState.revision !== lastRevisionAppliedRef.current) {
      lastRevisionAppliedRef.current = roomState.revision;
      youtubePlayer.setVolume(roomState.volume, roomState.muted);

      const currentYtPos = youtubePlayer.isActive() ? youtubePlayer.getCurrentTime() : localTimeSec;
      if (Math.abs(currentYtPos - roomState.positionSec) > 2.5) {
        youtubePlayer.seekTo(roomState.positionSec);
        setLocalTimeSec(roomState.positionSec);
      }

      if (roomState.isPlaying) {
        youtubePlayer.play();
      } else {
        youtubePlayer.pause();
      }
    }
  }, [roomState, currentSong, localTimeSec, showToast]);

  // Report live playback progress from TV back to connected controllers
  useEffect(() => {
    if (!roomState?.currentSongId) return;
    const timer = window.setInterval(() => {
      if (!youtubePlayer.isActive()) return;
      const t = Math.floor(youtubePlayer.getCurrentTime());
      const d = Math.round(youtubePlayer.getDuration()) || roomStateRef.current?.durationSec || 240;
      setLocalTimeSec(t);
      if (d > 0) setLocalDurationSec(d);

      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && roomStateRef.current?.isPlaying) {
        ws.send(
          JSON.stringify({
            type: 'tv:progress',
            songId: roomStateRef.current.currentSongId,
            currentTimeSec: t,
            durationSec: d,
            isPlaying: roomStateRef.current.isPlaying,
          })
        );
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [roomState?.currentSongId]);

  // Synced lyrics calculation on TV
  const lyricsTimeline = useMemo(() => {
    if (!currentSong || !currentSong.sections || currentSong.sections.length === 0) return null;
    return buildTimedLyricsTimeline(currentSong.sections, localDurationSec || currentSong.durationSec || 210);
  }, [currentSong, localDurationSec]);

  const activeLineIndex = useMemo(() => {
    if (!lyricsTimeline) return -1;
    return findActiveSyncedLineIndex(lyricsTimeline, localTimeSec);
  }, [lyricsTimeline, localTimeSec]);

  useEffect(() => {
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLineIndex]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else if (stageRef.current?.requestFullscreen) {
      void stageRef.current.requestFullscreen().catch(() => {});
    }
  };

  const handleCopyCode = () => {
    if (!roomState?.roomId) return;
    navigator.clipboard?.writeText(roomState.roomId).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  const nextSongTitle = useMemo(() => {
    if (!roomState || roomState.queueSongIds.length <= 1) return null;
    const nextIdx = roomState.queueIndex + 1;
    if (nextIdx >= roomState.queueSongIds.length) {
      if (roomState.repeat === 'all') {
        const firstId = roomState.queueSongIds[0];
        return roomState.songSnapshots[firstId]?.title || getSongById(firstId)?.title || null;
      }
      return null;
    }
    const nextId = roomState.queueSongIds[nextIdx];
    return roomState.songSnapshots[nextId]?.title || getSongById(nextId)?.title || null;
  }, [roomState, getSongById]);

  const hasLyricsPanel = Boolean(
    roomState?.showLyricsOnTv && currentSong && currentSong.sections && currentSong.sections.length > 0
  );

  return (
    <div
      ref={stageRef}
      className="min-h-screen w-full bg-[#09080F] text-white flex flex-col justify-between select-none"
    >
      {/* Top TV Status & Pairing Header */}
      <header className="px-4 sm:px-8 py-4 border-b border-white/10 bg-[#0E0C17]/90 backdrop-blur-md flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate({ page: 'home' })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-200 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar ao Synora</span>
          </button>

          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg overflow-hidden bg-[#141122] border border-white/10 shrink-0">
              <img
                src="/assets/aistudio/synora_simbolo_d2ceaddb.png"
                alt="Synora"
                className="w-full h-full object-cover scale-[1.12]"
              />
            </div>
            <div>
              <div className="font-display font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
                <span>Synora TV</span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                    wsStatus === 'connected'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  <Wifi className="w-3 h-3" />
                  {wsStatus === 'connected' ? 'Pronta na rede' : 'Reconectando...'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                {roomState && roomState.controllers.length > 0
                  ? `${roomState.controllers.length} controle${roomState.controllers.length > 1 ? 's' : ''} conectado${roomState.controllers.length > 1 ? 's' : ''} (${roomState.controllers.map((c) => c.name).join(', ')})`
                  : 'Aguardando celular ou computador parear'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          {roomState?.roomId && (
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-violet-600/20 border border-violet-500/40 text-violet-200 hover:bg-violet-600/30 transition-colors cursor-pointer"
              title="Copiar código da TV"
            >
              <Tv className="w-4 h-4 text-violet-300" />
              <span className="text-xs text-zinc-300">Código:</span>
              <span className="font-mono-chord font-bold text-sm sm:text-base tracking-widest text-white">
                {roomState.roomId}
              </span>
              {copiedCode ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-violet-300" />
              )}
            </button>
          )}

          {currentSong && (
            <>
              <button
                type="button"
                onClick={() => sendTvControl({ action: 'toggle_lyrics' })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                  roomState?.showLyricsOnTv
                    ? 'bg-violet-600 border-violet-500 text-white'
                    : 'bg-white/5 border-white/15 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Letra</span>
              </button>

              <button
                type="button"
                onClick={() => setShowQrModal((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-200 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Parear outro</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-200 cursor-pointer"
            title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia na TV'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            <span className="hidden sm:inline">{isFullscreen ? 'Restaurar' : 'Tela cheia'}</span>
          </button>
        </div>
      </header>

      {/* Main Stage: Either Pairing Screen OR Active Video + Optional Synced Lyrics */}
      <main className="flex-1 flex flex-col justify-center px-4 sm:px-8 py-6 min-h-0">
        {!currentSong ? (
          <div className="max-w-4xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-300 text-xs font-semibold">
                <Tv className="w-4 h-4" />
                <span>Receptor de TV Synora</span>
              </div>
              <h1 className="font-display font-extrabold text-3xl sm:text-4xl leading-tight">
                Reproduza o vídeo na TV e controle a playlist pelo celular
              </h1>
              <p className="text-zinc-400 text-sm sm:text-base leading-relaxed">
                Deixe esta tela aberta na sua Smart TV (ou TV conectada ao notebook/Chromecast) e pareie seu celular ou outro computador na mesma rede Wi-Fi.
              </p>

              <div className="rounded-2xl border border-white/10 bg-[#13111E] p-5 space-y-3">
                <div className="text-xs uppercase tracking-wider text-zinc-400 font-semibold">
                  Código de pareamento da TV
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono-chord font-extrabold text-4xl sm:text-5xl tracking-[0.18em] text-violet-300">
                    {roomState?.roomId || '------'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 cursor-pointer"
                      title="Copiar código"
                    >
                      {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const freshCode = String(Math.floor(100000 + Math.random() * 900000));
                        registerRoom(freshCode);
                      }}
                      className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 cursor-pointer"
                      title="Gerar novo código"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {lanInfo && lanInfo.lanUrls.length > 0 && (
                  <p className="text-xs text-zinc-400 pt-1 border-t border-white/10">
                    Endereço na rede Wi-Fi local:{' '}
                    <span className="font-mono-chord text-zinc-200">{lanInfo.lanUrls[0]}/#tv</span>
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-[#13111E] p-6 sm:p-8 flex flex-col items-center text-center space-y-5 shadow-2xl">
              {qrDataUrl ? (
                <div className="p-3.5 rounded-2xl bg-white shadow-xl">
                  <img src={qrDataUrl} alt="QR Code para parear TV" className="w-48 h-48 sm:w-52 sm:h-52" />
                </div>
              ) : (
                <div className="w-52 h-52 rounded-2xl bg-white/5 animate-pulse" />
              )}
              <div className="space-y-2 text-left w-full text-xs sm:text-sm text-zinc-300">
                <div className="flex items-start gap-2.5">
                  <Smartphone className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Pelo celular:</strong> escaneie o QR Code com a câmera ou abra a Synora, toque no ícone de dispositivo e digite o código acima.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <ListMusic className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
                  <span>
                    Depois de parear, qualquer música ou playlist que você iniciar tocará aqui em tela grande.
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            className={`max-w-[1440px] mx-auto w-full grid gap-6 items-stretch ${
              hasLyricsPanel ? 'grid-cols-1 lg:grid-cols-[1fr_420px]' : 'grid-cols-1'
            }`}
          >
            {/* Large Compliant YouTube Video Stage */}
            <div className="flex flex-col justify-center">
              <div className="relative w-full aspect-video rounded-2xl overflow-hidden border border-white/15 bg-black shadow-2xl">
                <div id="tv-yt-player-slot" className="w-full h-full" />

                {audioUnlockNeeded && (
                  <div className="absolute inset-x-4 bottom-16 flex justify-center z-20">
                    <button
                      type="button"
                      onClick={() => {
                        youtubePlayer.setVolume(roomStateRef.current?.volume ?? 0.85, false);
                        youtubePlayer.play();
                        setAudioUnlockNeeded(false);
                      }}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm shadow-2xl cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>Ativar vídeo e áudio na TV</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Optional Synced Lyrics Panel on TV */}
            {hasLyricsPanel && currentSong && (
              <div className="rounded-2xl border border-white/10 bg-[#12101C] p-5 flex flex-col max-h-[68vh] min-h-[300px]">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10 shrink-0">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold uppercase tracking-wider text-violet-400">
                      Letra sincronizada
                    </div>
                    <div className="text-sm font-bold truncate text-white">{currentSong.title}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 font-mono-chord text-xs text-violet-300 shrink-0">
                    Tom {currentSong.originalKey}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto py-4 space-y-5 pr-1">
                  {currentSong.sections.map((sec, secIdx) => (
                    <div key={sec.id || secIdx} className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                        {sec.label}
                      </div>
                      {sec.lines.map((line, lineIdx) => {
                        const flatLine = lyricsTimeline?.lines.find(
                          (l) => l.sectionIndex === secIdx && l.lineIndex === lineIdx
                        );
                        const flatPos = flatLine ? lyricsTimeline?.lines.indexOf(flatLine) : -1;
                        const isActive = flatPos !== undefined && flatPos === activeLineIndex;
                        return (
                          <div
                            key={`${sec.id}-${lineIdx}`}
                            ref={isActive ? activeLineRef : undefined}
                            className={`text-lg sm:text-xl leading-snug transition-all duration-300 rounded-lg px-2 py-1 ${
                              isActive
                                ? 'text-white font-bold bg-violet-600/25 border-l-2 border-violet-400'
                                : 'text-zinc-400 font-medium'
                            }`}
                          >
                            {line.lyrics}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Bottom Now-Playing & TV Transport Strip */}
      {currentSong && roomState && (
        <footer className="px-4 sm:px-8 py-3.5 border-t border-white/10 bg-[#0E0C17]/95 backdrop-blur-md flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <SafeArtwork
              src={currentSong.coverImage}
              alt={currentSong.title}
              accentColor={currentSong.coverAccent}
              className="w-12 h-12 shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display font-bold text-sm sm:text-base text-white truncate">
                {currentSong.title}
              </div>
              <div className="text-xs text-zinc-400 truncate flex items-center gap-2">
                <span>{currentSong.artistName}</span>
                {roomState.queueSongIds.length > 0 && (
                  <span>
                    · {roomState.queueLabel || 'Playlist'} ({roomState.queueIndex + 1}/
                    {roomState.queueSongIds.length})
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => sendTvControl({ action: 'prev' })}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-200 cursor-pointer"
              aria-label="Anterior"
            >
              <SkipBack className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => sendTvControl({ action: 'toggle' })}
              className="w-11 h-11 rounded-full bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center cursor-pointer shadow-lg"
              aria-label={roomState.isPlaying ? 'Pausar' : 'Tocar'}
            >
              {roomState.isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => sendTvControl({ action: 'next' })}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-200 cursor-pointer"
              aria-label="Próxima"
            >
              <SkipForward className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => sendTvControl({ action: 'set_mute', muted: !roomState.muted })}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-200 cursor-pointer"
              aria-label={roomState.muted ? 'Ativar som' : 'Silenciar'}
            >
              {roomState.muted || roomState.volume === 0 ? (
                <VolumeX className="w-5 h-5" />
              ) : (
                <Volume2 className="w-5 h-5" />
              )}
            </button>
          </div>

          <div className="hidden md:flex items-center gap-4 text-xs text-zinc-400">
            <span className="font-mono-chord">
              {formatSec(localTimeSec)} / {formatSec(localDurationSec || currentSong.durationSec)}
            </span>
            {nextSongTitle && (
              <div className="flex items-center gap-1.5 max-w-[240px] truncate text-zinc-300">
                <Music className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                <span className="truncate">A seguir: {nextSongTitle}</span>
              </div>
            )}
          </div>
        </footer>
      )}

      {/* Quick QR Modal while Video is Playing */}
      {showQrModal && roomState?.roomId && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="rounded-3xl border border-white/15 bg-[#151222] p-6 max-w-sm w-full text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-center gap-2 text-violet-300 font-semibold text-sm">
              <QrCode className="w-4 h-4" />
              <span>Conectar outro celular ou PC</span>
            </div>
            {qrDataUrl && (
              <div className="inline-block p-3 rounded-2xl bg-white">
                <img src={qrDataUrl} alt="QR Code da TV" className="w-44 h-44" />
              </div>
            )}
            <div className="font-mono-chord font-bold text-3xl tracking-widest text-white">
              {roomState.roomId}
            </div>
            <p className="text-xs text-zinc-400">
              Escaneie ou digite este código no menu de Dispositivos / TV da Synora na mesma rede Wi-Fi.
            </p>
            <button
              type="button"
              onClick={() => setShowQrModal(false)}
              className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
