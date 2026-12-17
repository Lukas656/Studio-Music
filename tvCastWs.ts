import type { IncomingMessage, Server as HttpServer } from 'http';
import os from 'os';
import { WebSocket, WebSocketServer } from 'ws';

export interface TvRoomSongSection {
  id: string;
  label: string;
  lines: Array<{ chords?: string; lyrics: string; timeSec?: number }>;
}

export interface TvRoomSongSnapshot {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  album: string;
  genre: string;
  originalKey: string;
  bpm: number;
  durationSec: number;
  coverAccent: string;
  coverImage?: string;
  youtubeId?: string;
  youtubeEmbedAllowed?: boolean;
  youtubeFallbackIds?: string[];
  lyricsSynced?: boolean;
  sections?: TvRoomSongSection[];
}

export interface TvRoomState {
  roomId: string;
  revision: number;
  lastCommandId: string;
  tvConnected: boolean;
  tvDeviceName: string;
  controllers: Array<{ id: string; name: string }>;
  currentSongId: string | null;
  queueSongIds: string[];
  queueIndex: number;
  queueLabel: string;
  songSnapshots: Record<string, TvRoomSongSnapshot>;
  isPlaying: boolean;
  positionSec: number;
  positionUpdatedAtMs: number;
  durationSec: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
  activeInstrument: string;
  transposeSteps: number;
  showLyricsOnTv: boolean;
  updatedAtMs: number;
}

interface InternalClient {
  ws: WebSocket;
  clientId: string;
  role: 'tv' | 'controller';
  name: string;
  roomId: string;
}

interface InternalRoom {
  state: TvRoomState;
  tvClientId: string | null;
  clients: Map<string, InternalClient>;
  lastEndedKey: string;
  lastEndedAtMs: number;
  lastActivityMs: number;
}

export type TvCastCommandPayload =
  | {
      action: 'play_queue';
      songId: string;
      queueSongIds: string[];
      queueLabel?: string;
      songSnapshots?: TvRoomSongSnapshot[];
      activeInstrument?: string;
      transposeSteps?: number;
      startSec?: number;
      isPlaying?: boolean;
    }
  | { action: 'play' }
  | { action: 'pause' }
  | { action: 'toggle' }
  | { action: 'next' }
  | { action: 'prev' }
  | { action: 'seek'; positionSec: number }
  | { action: 'set_volume'; volume: number }
  | { action: 'set_mute'; muted: boolean }
  | { action: 'toggle_shuffle'; shuffle?: boolean }
  | { action: 'cycle_repeat'; repeat?: 'off' | 'all' | 'one' }
  | { action: 'toggle_lyrics'; show?: boolean }
  | { action: 'set_instrument'; instrument: string }
  | { action: 'set_transpose'; steps: number }
  | { action: 'update_song_snapshot'; snapshot: TvRoomSongSnapshot }
  | { action: 'stop' };

export type TvClientMessage =
  | { type: 'tv:register'; roomId?: string; deviceName?: string }
  | { type: 'controller:join'; roomId: string; deviceName?: string }
  | { type: 'playback:command'; commandId: string; command: TvCastCommandPayload }
  | {
      type: 'tv:progress';
      currentTimeSec: number;
      durationSec?: number;
      isPlaying?: boolean;
      songId?: string;
    }
  | { type: 'tv:track_ended'; songId: string }
  | { type: 'ping' };

const ROOM_TTL_MS = 30 * 60 * 1000;

function sanitizeCode(raw?: string): string {
  if (!raw) return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

function generateRoomCode(existing: Map<string, InternalRoom>): string {
  for (let i = 0; i < 20; i++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    if (!existing.has(code)) return code;
  }
  return String(Date.now()).slice(-6);
}

function sanitizeSnapshot(raw: TvRoomSongSnapshot): TvRoomSongSnapshot | null {
  if (!raw || !raw.id) return null;
  const sections = Array.isArray(raw.sections)
    ? raw.sections.slice(0, 35).map((sec) => ({
        id: String(sec.id || '').slice(0, 64),
        label: String(sec.label || '').slice(0, 64),
        lines: Array.isArray(sec.lines)
          ? sec.lines.slice(0, 80).map((ln) => ({
              ...(ln.chords ? { chords: String(ln.chords).slice(0, 180) } : {}),
              lyrics: String(ln.lyrics || '').slice(0, 220),
              ...(typeof ln.timeSec === 'number' && Number.isFinite(ln.timeSec)
                ? { timeSec: Math.round(ln.timeSec * 100) / 100 }
                : {}),
            }))
          : [],
      }))
    : undefined;

  return {
    id: String(raw.id).slice(0, 128),
    title: String(raw.title || 'Música').slice(0, 160),
    artistId: String(raw.artistId || 'artist-synora').slice(0, 128),
    artistName: String(raw.artistName || 'Artista').slice(0, 140),
    album: String(raw.album || 'Single').slice(0, 140),
    genre: String(raw.genre || 'Outro').slice(0, 48),
    originalKey: String(raw.originalKey || 'C').slice(0, 16),
    bpm: Math.max(1, Math.min(500, Math.round(Number(raw.bpm) || 120))),
    durationSec: Math.max(0, Math.min(14400, Math.round(Number(raw.durationSec) || 240))),
    coverAccent: String(raw.coverAccent || '#7C3AED').slice(0, 24),
    coverImage:
      raw.coverImage && !raw.coverImage.startsWith('data:') && raw.coverImage.length <= 900
        ? raw.coverImage
        : undefined,
    youtubeId: raw.youtubeId ? String(raw.youtubeId).slice(0, 64) : undefined,
    youtubeEmbedAllowed: raw.youtubeEmbedAllowed !== false,
    youtubeFallbackIds: Array.isArray(raw.youtubeFallbackIds)
      ? raw.youtubeFallbackIds.filter((x) => typeof x === 'string' && x.length <= 64).slice(0, 4)
      : undefined,
    lyricsSynced: Boolean(raw.lyricsSynced),
    ...(sections && sections.length > 0 ? { sections } : {}),
  };
}

export function getLanNetworkInfo(port: number) {
  const interfaces = os.networkInterfaces();
  const localIps: string[] = [];

  for (const netList of Object.values(interfaces)) {
    if (!netList) continue;
    for (const iface of netList) {
      if (iface.family === 'IPv4' && !iface.internal && iface.address) {
        if (!localIps.includes(iface.address)) {
          localIps.push(iface.address);
        }
      }
    }
  }

  return {
    port,
    localIps,
    lanUrls: localIps.map((ip) => `http://${ip}:${port}`),
  };
}

export function attachTvCastWebSocket(httpServer: HttpServer) {
  const wss = new WebSocketServer({ noServer: true });
  const rooms = new Map<string, InternalRoom>();
  const socketClientMap = new WeakMap<WebSocket, InternalClient>();

  const sendJson = (ws: WebSocket, payload: unknown) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const broadcastState = (room: InternalRoom) => {
    room.state.controllers = Array.from(room.clients.values())
      .filter((c) => c.role === 'controller')
      .map((c) => ({ id: c.clientId, name: c.name }));
    room.state.tvConnected = Boolean(room.tvClientId && room.clients.has(room.tvClientId));
    room.state.updatedAtMs = Date.now();
    const payload = JSON.stringify({ type: 'room:state', state: room.state });
    for (const client of room.clients.values()) {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(payload);
      }
    }
  };

  const broadcastProgress = (room: InternalRoom) => {
    const payload = JSON.stringify({
      type: 'room:progress',
      roomId: room.state.roomId,
      songId: room.state.currentSongId,
      positionSec: room.state.positionSec,
      positionUpdatedAtMs: room.state.positionUpdatedAtMs,
      durationSec: room.state.durationSec,
      isPlaying: room.state.isPlaying,
    });
    for (const client of room.clients.values()) {
      if (client.role === 'controller' && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(payload);
      }
    }
  };

  const advanceNextTrackOnRoom = (room: InternalRoom, direction: 1 | -1) => {
    const st = room.state;
    const queue = st.queueSongIds;
    if (queue.length === 0) return;

    let nextIdx = st.queueIndex + direction;
    if (direction === 1) {
      if (st.shuffle && queue.length > 1) {
        let candidate = Math.floor(Math.random() * queue.length);
        if (candidate === st.queueIndex) {
          candidate = (candidate + 1) % queue.length;
        }
        nextIdx = candidate;
      } else if (nextIdx >= queue.length) {
        if (st.repeat === 'all') {
          nextIdx = 0;
        } else {
          st.isPlaying = false;
          st.positionSec = 0;
          st.positionUpdatedAtMs = Date.now();
          return;
        }
      }
    } else {
      if (nextIdx < 0) {
        nextIdx = queue.length - 1;
      }
    }

    const nextId = queue[nextIdx];
    const snap = st.songSnapshots[nextId];
    st.currentSongId = nextId;
    st.queueIndex = nextIdx;
    st.positionSec = 0;
    st.positionUpdatedAtMs = Date.now();
    st.durationSec = snap?.durationSec || 240;
    st.isPlaying = true;
  };

  const createEmptyRoom = (roomId: string, tvName: string): InternalRoom => {
    const now = Date.now();
    return {
      state: {
        roomId,
        revision: 1,
        lastCommandId: `init-${now}`,
        tvConnected: true,
        tvDeviceName: tvName,
        controllers: [],
        currentSongId: null,
        queueSongIds: [],
        queueIndex: 0,
        queueLabel: '',
        songSnapshots: {},
        isPlaying: false,
        positionSec: 0,
        positionUpdatedAtMs: now,
        durationSec: 0,
        volume: 0.85,
        muted: false,
        shuffle: false,
        repeat: 'off',
        activeInstrument: 'violao',
        transposeSteps: 0,
        showLyricsOnTv: true,
        updatedAtMs: now,
      },
      tvClientId: null,
      clients: new Map(),
      lastEndedKey: '',
      lastEndedAtMs: 0,
      lastActivityMs: now,
    };
  };

  const detachClient = (ws: WebSocket) => {
    const client = socketClientMap.get(ws);
    if (!client) return;
    socketClientMap.delete(ws);
    const room = rooms.get(client.roomId);
    if (!room) return;
    room.clients.delete(client.clientId);
    if (room.tvClientId === client.clientId) {
      room.tvClientId = null;
      room.state.tvConnected = false;
    }
    room.lastActivityMs = Date.now();
    broadcastState(room);
  };

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [roomId, room] of rooms.entries()) {
      if (room.clients.size === 0 && now - room.lastActivityMs > ROOM_TTL_MS) {
        rooms.delete(roomId);
      }
    }
  }, 60_000);
  cleanupTimer.unref?.();

  httpServer.on('upgrade', (req: IncomingMessage, socket, head) => {
    try {
      const host = req.headers.host || 'localhost:3000';
      const parsed = new URL(req.url || '/', `http://${host}`);
      if (parsed.pathname !== '/ws/tv-cast') {
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    ws.on('message', (rawData) => {
      let msg: TvClientMessage | null = null;
      try {
        msg = JSON.parse(String(rawData)) as TvClientMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'ping') {
        sendJson(ws, { type: 'pong', serverTimeMs: Date.now() });
        return;
      }

      if (msg.type === 'tv:register') {
        detachClient(ws);
        const requestedCode = sanitizeCode(msg.roomId);
        const roomId =
          requestedCode && requestedCode.length >= 4
            ? requestedCode
            : generateRoomCode(rooms);
        const tvName = String(msg.deviceName || 'Smart TV').slice(0, 60);
        let room = rooms.get(roomId);
        if (!room) {
          room = createEmptyRoom(roomId, tvName);
          rooms.set(roomId, room);
        }
        const clientId = `tv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const client: InternalClient = {
          ws,
          clientId,
          role: 'tv',
          name: tvName,
          roomId,
        };
        room.tvClientId = clientId;
        room.state.tvDeviceName = tvName;
        room.state.tvConnected = true;
        room.clients.set(clientId, client);
        room.lastActivityMs = Date.now();
        socketClientMap.set(ws, client);
        broadcastState(room);
        return;
      }

      if (msg.type === 'controller:join') {
        const roomId = sanitizeCode(msg.roomId);
        if (!roomId || !rooms.has(roomId)) {
          sendJson(ws, {
            type: 'error',
            code: 'ROOM_NOT_FOUND',
            message: 'Código da TV não encontrado. Verifique se a tela da TV está aberta.',
          });
          return;
        }
        detachClient(ws);
        const room = rooms.get(roomId)!;
        const devName = String(msg.deviceName || 'Controle Remoto').slice(0, 60);
        const clientId = `ctrl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const client: InternalClient = {
          ws,
          clientId,
          role: 'controller',
          name: devName,
          roomId,
        };
        room.clients.set(clientId, client);
        room.lastActivityMs = Date.now();
        socketClientMap.set(ws, client);
        broadcastState(room);
        return;
      }

      const client = socketClientMap.get(ws);
      if (!client) return;
      const room = rooms.get(client.roomId);
      if (!room) return;
      room.lastActivityMs = Date.now();

      if (msg.type === 'tv:progress' && client.role === 'tv') {
        const st = room.state;
        if (msg.songId && st.currentSongId && msg.songId !== st.currentSongId) {
          return;
        }
        st.positionSec = Math.max(0, Math.floor(Number(msg.currentTimeSec) || 0));
        st.positionUpdatedAtMs = Date.now();
        if (typeof msg.durationSec === 'number' && msg.durationSec > 0) {
          st.durationSec = Math.round(msg.durationSec);
        }
        if (typeof msg.isPlaying === 'boolean') {
          st.isPlaying = msg.isPlaying;
        }
        broadcastProgress(room);
        return;
      }

      if (msg.type === 'tv:track_ended' && client.role === 'tv') {
        const now = Date.now();
        if (
          room.state.currentSongId !== msg.songId ||
          (room.lastEndedKey === `${msg.songId}:${room.state.queueIndex}` &&
            now - room.lastEndedAtMs < 2500)
        ) {
          return;
        }
        room.lastEndedKey = `${msg.songId}:${room.state.queueIndex}`;
        room.lastEndedAtMs = now;

        if (room.state.repeat === 'one') {
          room.state.positionSec = 0;
          room.state.positionUpdatedAtMs = now;
          room.state.isPlaying = true;
        } else {
          advanceNextTrackOnRoom(room, 1);
        }
        room.state.revision += 1;
        room.state.lastCommandId = `ended-${now}`;
        broadcastState(room);
        return;
      }

      if (msg.type === 'playback:command') {
        const commandId = String(msg.commandId || `cmd-${Date.now()}`);
        if (commandId === room.state.lastCommandId) {
          return;
        }
        const cmd = msg.command;
        const st = room.state;
        const now = Date.now();

        switch (cmd.action) {
          case 'play_queue': {
            const queueIds = Array.isArray(cmd.queueSongIds)
              ? cmd.queueSongIds.filter((id) => typeof id === 'string' && id.length > 0).slice(0, 120)
              : [cmd.songId];
            const idx = Math.max(0, queueIds.indexOf(cmd.songId));
            const nextSnapshots: Record<string, TvRoomSongSnapshot> = { ...st.songSnapshots };
            if (Array.isArray(cmd.songSnapshots)) {
              for (const rawSnap of cmd.songSnapshots) {
                const clean = sanitizeSnapshot(rawSnap);
                if (clean) nextSnapshots[clean.id] = clean;
              }
            }
            // Keep snapshots bounded to active queue + current song
            const keepSet = new Set<string>([cmd.songId, ...queueIds]);
            for (const key of Object.keys(nextSnapshots)) {
              if (!keepSet.has(key)) delete nextSnapshots[key];
            }
            st.songSnapshots = nextSnapshots;
            st.currentSongId = cmd.songId;
            st.queueSongIds = queueIds;
            st.queueIndex = idx;
            st.queueLabel = String(cmd.queueLabel || 'Playlist na TV').slice(0, 100);
            st.isPlaying = cmd.isPlaying !== false;
            st.positionSec = Math.max(0, Math.floor(Number(cmd.startSec) || 0));
            st.positionUpdatedAtMs = now;
            st.durationSec = nextSnapshots[cmd.songId]?.durationSec || 240;
            if (cmd.activeInstrument) st.activeInstrument = cmd.activeInstrument;
            if (typeof cmd.transposeSteps === 'number') st.transposeSteps = cmd.transposeSteps;
            break;
          }
          case 'play':
            if (st.currentSongId) {
              st.isPlaying = true;
              st.positionUpdatedAtMs = now;
            }
            break;
          case 'pause':
            st.isPlaying = false;
            st.positionUpdatedAtMs = now;
            break;
          case 'toggle':
            if (st.currentSongId) {
              st.isPlaying = !st.isPlaying;
              st.positionUpdatedAtMs = now;
            }
            break;
          case 'next':
            advanceNextTrackOnRoom(room, 1);
            break;
          case 'prev':
            if (st.positionSec > 4) {
              st.positionSec = 0;
              st.positionUpdatedAtMs = now;
            } else {
              advanceNextTrackOnRoom(room, -1);
            }
            break;
          case 'seek':
            st.positionSec = Math.max(
              0,
              Math.min(st.durationSec || 14400, Math.floor(Number(cmd.positionSec) || 0))
            );
            st.positionUpdatedAtMs = now;
            break;
          case 'set_volume':
            st.volume = Math.max(0, Math.min(1, Number(cmd.volume) || 0));
            if (st.volume > 0 && st.muted) st.muted = false;
            break;
          case 'set_mute':
            st.muted = Boolean(cmd.muted);
            break;
          case 'toggle_shuffle':
            st.shuffle = typeof cmd.shuffle === 'boolean' ? cmd.shuffle : !st.shuffle;
            break;
          case 'cycle_repeat':
            st.repeat =
              cmd.repeat ||
              (st.repeat === 'off' ? 'all' : st.repeat === 'all' ? 'one' : 'off');
            break;
          case 'toggle_lyrics':
            st.showLyricsOnTv =
              typeof cmd.show === 'boolean' ? cmd.show : !st.showLyricsOnTv;
            break;
          case 'set_instrument':
            st.activeInstrument = String(cmd.instrument || 'violao');
            break;
          case 'set_transpose':
            st.transposeSteps = Math.max(-11, Math.min(11, Math.round(Number(cmd.steps) || 0)));
            break;
          case 'update_song_snapshot': {
            const clean = sanitizeSnapshot(cmd.snapshot);
            if (clean) {
              st.songSnapshots = { ...st.songSnapshots, [clean.id]: clean };
              if (st.currentSongId === clean.id && clean.durationSec > 0) {
                st.durationSec = clean.durationSec;
              }
            }
            break;
          }
          case 'stop':
            st.currentSongId = null;
            st.queueSongIds = [];
            st.queueIndex = 0;
            st.queueLabel = '';
            st.isPlaying = false;
            st.positionSec = 0;
            st.durationSec = 0;
            st.positionUpdatedAtMs = now;
            break;
          default:
            break;
        }

        st.revision += 1;
        st.lastCommandId = commandId;
        broadcastState(room);
      }
    });

    ws.on('close', () => {
      detachClient(ws);
    });
    ws.on('error', () => {
      detachClient(ws);
    });
  });
}
