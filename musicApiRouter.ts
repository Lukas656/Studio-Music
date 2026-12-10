import express from 'express';
import type { Request, Response } from 'express';

const USER_AGENT = 'Synora-MusicPlatform/1.0 (+https://synora.app)';

interface NormalizedSong {
  id: string;
  deezerId?: number;
  itunesId?: number;
  title: string;
  artistId: string;
  artistName: string;
  album: string;
  albumId?: string;
  genre: string;
  durationSec: number;
  bpm: number;
  coverImage?: string;
  previewUrl?: string;
  releaseDate?: string;
  rank?: number;
  source: 'deezer' | 'itunes';
}

interface NormalizedArtist {
  id: string;
  deezerId?: number;
  name: string;
  type: 'artist' | 'band';
  verified: boolean;
  genres: string[];
  avatarImage?: string;
  coverImage?: string;
  fans?: number;
  source: 'deezer' | 'itunes';
}

interface NormalizedAlbum {
  id: string;
  deezerId?: number;
  title: string;
  artistName: string;
  artistId?: string;
  coverImage?: string;
  trackCount?: number;
  releaseDate?: string;
}

const youtubeCache = new Map<
  string,
  { videoId: string; title: string; author: string; embedAllowed: boolean; fallbackIds: string[] } | null
>();

async function fetchJson<T>(url: string, timeoutMs = 7000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function checkYoutubeOembed(
  videoId: string
): Promise<{ ok: boolean; title?: string; author?: string }> {
  const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(
    `https://www.youtube.com/watch?v=${videoId}`
  )}&format=json`;
  const data = await fetchJson<{ title?: string; author_name?: string }>(url, 4000);
  if (!data) return { ok: false };
  return { ok: true, title: data.title, author: data.author_name };
}

async function fetchYoutubeSearchIds(query: string): Promise<string[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    const res = await fetch(searchUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
      },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const matches = Array.from(html.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)).map(
      (m) => m[1]
    );
    return Array.from(new Set(matches)).slice(0, 6);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function findVerifiedYoutubeVideo(query: string, alternateQuery?: string) {
  const cacheKey = `${query}__${alternateQuery || ''}`.toLowerCase().trim();
  if (youtubeCache.has(cacheKey)) {
    return youtubeCache.get(cacheKey) || null;
  }

  try {
    const [primaryIds, altIds] = await Promise.all([
      fetchYoutubeSearchIds(query),
      alternateQuery ? fetchYoutubeSearchIds(alternateQuery) : Promise.resolve([]),
    ]);

    const uniqueIds = Array.from(new Set([...primaryIds, ...altIds])).slice(0, 8);

    if (uniqueIds.length === 0) {
      youtubeCache.set(cacheKey, null);
      return null;
    }

    const checks = await Promise.all(
      uniqueIds.map(async (id) => {
        const oembed = await checkYoutubeOembed(id);
        return { id, ...oembed };
      })
    );

    const embeddableList = checks.filter((c) => c.ok);
    const primary = embeddableList[0];
    const chosen = primary
      ? {
          videoId: primary.id,
          title: primary.title || query,
          author: primary.author || 'YouTube',
          embedAllowed: true,
          fallbackIds: embeddableList.slice(1).map((c) => c.id),
        }
      : {
          videoId: uniqueIds[0],
          title: query,
          author: 'YouTube',
          embedAllowed: false,
          fallbackIds: uniqueIds.slice(1),
        };

    youtubeCache.set(cacheKey, chosen);
    return chosen;
  } catch {
    return null;
  }
}

function mapGenreToCategory(raw?: string): string {
  if (!raw) return 'Pop';
  const g = raw.toLowerCase();
  if (g.includes('gospel') || g.includes('christian') || g.includes('worship') || g.includes('relig'))
    return 'Gospel';
  if (g.includes('rock') || g.includes('metal') || g.includes('punk') || g.includes('alt'))
    return 'Rock';
  if (g.includes('reggae') || g.includes('ska') || g.includes('dub')) return 'Reggae';
  if (g.includes('mpb') || g.includes('bossa') || g.includes('samba') || g.includes('brazil'))
    return 'MPB';
  if (g.includes('pop') || g.includes('dance') || g.includes('indie')) return 'Pop';
  return raw;
}

function stripLrcTimestamps(syncedLyrics: string): string {
  return syncedLyrics
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, '').trim())
    .filter(Boolean)
    .join('\n');
}

function cleanTrackTitle(rawTitle: string): string {
  return rawTitle
    .replace(/\s*[\(\[](?:Ao Vivo|Live|Remastered|Acoustic|Acústico|Deluxe|Version|Versão|Pot-Pourri|feat\.?|ft\.?)[^)\]]*[\)\]]/gi, '')
    .replace(/\s*[-–—]\s*(?:Ao Vivo|Live|Acoustic|Acústico|Remastered|Radio Edit).*$/gi, '')
    .replace(/\s+(?:feat\.?|ft\.?)\s+.*$/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function pickBestLrcLyrics(
  items: Array<{
    plainLyrics?: string;
    syncedLyrics?: string;
    trackName?: string;
    artistName?: string;
  }> | null,
  targetArtist: string
): string {
  if (!items || items.length === 0) return '';
  const artistLow = targetArtist.toLowerCase().trim();
  const scored = items
    .map((item) => {
      const text =
        item.plainLyrics?.trim() ||
        (item.syncedLyrics ? stripLrcTimestamps(item.syncedLyrics) : '');
      if (!text) return null;
      const itemArtist = (item.artistName || '').toLowerCase();
      let score = item.plainLyrics?.trim() ? 2 : 1;
      if (artistLow && (itemArtist.includes(artistLow) || artistLow.includes(itemArtist))) {
        score += 10;
      }
      return { text, score };
    })
    .filter((x): x is { text: string; score: number } => Boolean(x))
    .sort((a, b) => b.score - a.score);

  return scored[0]?.text || '';
}

function parsePlainLyricsToSections(plainLyrics: string) {
  const clean = plainLyrics.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];
  let blocks = clean.split(/\n{2,}/).filter((b) => b.trim().length > 0);

  // If the whole song came back as one giant single block, split into clean 4-line stanzas
  if (blocks.length === 1) {
    const singleLines = blocks[0]
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (singleLines.length > 8) {
      blocks = [];
      for (let i = 0; i < singleLines.length; i += 4) {
        blocks.push(singleLines.slice(i, i + 4).join('\n'));
      }
    }
  }

  return blocks.map((block, idx) => {
    const rawLines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    let label = idx === 0 ? 'Verso 1' : idx === 1 ? 'Refrão' : `Parte ${idx + 1}`;

    if (rawLines[0]?.startsWith('[') && rawLines[0]?.endsWith(']')) {
      label = rawLines[0].slice(1, -1);
      rawLines.shift();
    }

    return {
      id: `lrc-sec-${idx}`,
      label,
      lines: rawLines.map((lyrics) => ({ lyrics })),
    };
  });
}

export function createMusicApiRouter() {
  const router = express.Router();

  // 1. Live Charts / Discovery (Deezer real chart + curated Brazilian top queries)
  router.get('/music/charts', async (_req: Request, res: Response) => {
    const [chartArtists, chartTracks, brWorship, brRock] = await Promise.all([
      fetchJson<{ data?: Array<Record<string, unknown>> }>(
        'https://api.deezer.com/chart/0/artists?limit=12'
      ),
      fetchJson<{ data?: Array<Record<string, unknown>> }>(
        'https://api.deezer.com/chart/0/tracks?limit=12'
      ),
      fetchJson<{ data?: Array<Record<string, unknown>> }>(
        'https://api.deezer.com/search?q=Morada%20Fernandinho%20Gabriela%20Rocha&limit=6'
      ),
      fetchJson<{ data?: Array<Record<string, unknown>> }>(
        'https://api.deezer.com/search?q=Legiao%20Urbana%20Natiruts&limit=6'
      ),
    ]);

    const artistsMap = new Map<string, NormalizedArtist>();
    for (const item of chartArtists?.data || []) {
      const id = `dz-art-${item.id}`;
      artistsMap.set(id, {
        id,
        deezerId: Number(item.id),
        name: String(item.name || ''),
        type: 'artist',
        verified: true,
        genres: ['Pop'],
        avatarImage: String(
          item.picture_xl || item.picture_big || item.picture_medium || ''
        ),
        coverImage: String(item.picture_xl || item.picture_big || ''),
        source: 'deezer',
      });
    }

    const mapDeezerTrack = (item: Record<string, unknown>): NormalizedSong => {
      const artistObj = (item.artist as Record<string, unknown>) || {};
      const albumObj = (item.album as Record<string, unknown>) || {};
      const artId = `dz-art-${artistObj.id}`;
      if (!artistsMap.has(artId) && artistObj.name) {
        artistsMap.set(artId, {
          id: artId,
          deezerId: Number(artistObj.id),
          name: String(artistObj.name),
          type: 'band',
          verified: true,
          genres: ['Gospel', 'Rock'],
          avatarImage: String(
            artistObj.picture_xl || artistObj.picture_big || albumObj.cover_big || ''
          ),
          coverImage: String(albumObj.cover_xl || artistObj.picture_xl || ''),
          source: 'deezer',
        });
      }
      return {
        id: `dz-${item.id}`,
        deezerId: Number(item.id),
        title: String(item.title || ''),
        artistId: artId,
        artistName: String(artistObj.name || ''),
        album: String(albumObj.title || ''),
        albumId: albumObj.id ? `dz-alb-${albumObj.id}` : undefined,
        genre: 'Pop',
        durationSec: Number(item.duration || 210),
        bpm: Number(item.bpm || 0),
        coverImage: String(
          albumObj.cover_xl || albumObj.cover_big || albumObj.cover_medium || ''
        ),
        previewUrl: item.preview ? String(item.preview) : undefined,
        rank: Number(item.rank || 0),
        source: 'deezer',
      };
    };

    const brTracks = [...(brWorship?.data || []), ...(brRock?.data || [])].map(
      mapDeezerTrack
    );
    const globalTracks = (chartTracks?.data || []).map(mapDeezerTrack);

    const seenTrackIds = new Set<string>();
    const combinedTracks: NormalizedSong[] = [];
    for (const tr of [...brTracks, ...globalTracks]) {
      if (!seenTrackIds.has(tr.id)) {
        seenTrackIds.add(tr.id);
        combinedTracks.push(tr);
      }
    }

    res.json({
      artists: Array.from(artistsMap.values()).slice(0, 14),
      songs: combinedTracks.slice(0, 16),
    });
  });

  // 2. Real Multi-API Search (Deezer + iTunes Brazil, preserving Ao Vivo / Medley / Acoustic versions)
  router.get('/music/search', async (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.json({ artists: [], songs: [], albums: [] });
    }

    const normText = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[()[\]{}\-–—/:,;!?'"`~.]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const cleanedQ = cleanTrackTitle(q);
    const strippedParensQ = q.replace(/[()[\]]/g, ' ').replace(/\s{2,}/g, ' ').trim();
    const medleyFirst = q.includes('/') ? q.split('/')[0].trim() : '';

    const encoded = encodeURIComponent(q);
    const extraTrackQuery =
      cleanedQ && cleanedQ.toLowerCase() !== q.toLowerCase()
        ? cleanedQ
        : strippedParensQ && strippedParensQ.toLowerCase() !== q.toLowerCase()
        ? strippedParensQ
        : medleyFirst && medleyFirst.length >= 3
        ? medleyFirst
        : '';

    const [dzTracks, dzExtraTracks, dzArtists, dzAlbums, itunesSongs] = await Promise.all([
      fetchJson<{ data?: Array<Record<string, unknown>> }>(
        `https://api.deezer.com/search/track?q=${encoded}&limit=25`
      ),
      extraTrackQuery
        ? fetchJson<{ data?: Array<Record<string, unknown>> }>(
            `https://api.deezer.com/search/track?q=${encodeURIComponent(extraTrackQuery)}&limit=15`
          )
        : Promise.resolve(null),
      fetchJson<{ data?: Array<Record<string, unknown>> }>(
        `https://api.deezer.com/search/artist?q=${encoded}&limit=12`
      ),
      fetchJson<{ data?: Array<Record<string, unknown>> }>(
        `https://api.deezer.com/search/album?q=${encoded}&limit=10`
      ),
      fetchJson<{ results?: Array<Record<string, unknown>> }>(
        `https://itunes.apple.com/search?term=${encoded}&entity=song&country=BR&limit=20`
      ),
    ]);

    const artists: NormalizedArtist[] = (dzArtists?.data || []).map((a) => ({
      id: `dz-art-${a.id}`,
      deezerId: Number(a.id),
      name: String(a.name || ''),
      type: Number(a.nb_album || 0) > 1 ? 'band' : 'artist',
      verified: true,
      genres: ['Música'],
      avatarImage: String(a.picture_xl || a.picture_big || a.picture_medium || ''),
      coverImage: String(a.picture_xl || a.picture_big || ''),
      fans: Number(a.nb_fan || 0),
      source: 'deezer',
    }));

    const songs: NormalizedSong[] = [];
    const seenIds = new Set<string>();
    const seenVersions = new Set<string>();

    const pushDeezerTrack = (t: Record<string, unknown>) => {
      const id = `dz-${t.id}`;
      if (seenIds.has(id)) return;
      seenIds.add(id);
      const artistObj = (t.artist as Record<string, unknown>) || {};
      const albumObj = (t.album as Record<string, unknown>) || {};
      const durationSec = Number(t.duration || 210);
      const versionKey = `${normText(String(t.title || ''))}::${normText(
        String(artistObj.name || '')
      )}::${Math.round(durationSec / 10)}`;
      if (seenVersions.has(versionKey)) return;
      seenVersions.add(versionKey);

      songs.push({
        id,
        deezerId: Number(t.id),
        title: String(t.title || ''),
        artistId: `dz-art-${artistObj.id}`,
        artistName: String(artistObj.name || ''),
        album: String(albumObj.title || ''),
        albumId: albumObj.id ? `dz-alb-${albumObj.id}` : undefined,
        genre: 'Pop',
        durationSec,
        bpm: Number(t.bpm || 0),
        coverImage: String(
          albumObj.cover_xl || albumObj.cover_big || albumObj.cover_medium || ''
        ),
        previewUrl: t.preview ? String(t.preview) : undefined,
        rank: Number(t.rank || 0),
        source: 'deezer',
      });
    };

    for (const t of dzTracks?.data || []) pushDeezerTrack(t);
    for (const t of dzExtraTracks?.data || []) pushDeezerTrack(t);

    for (const it of itunesSongs?.results || []) {
      const id = `it-${it.trackId}`;
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      const title = String(it.trackName || '');
      const artistName = String(it.artistName || '');
      const durationSec = Math.round(Number(it.trackTimeMillis || 210000) / 1000);
      const versionKey = `${normText(title)}::${normText(artistName)}::${Math.round(
        durationSec / 10
      )}`;
      if (seenVersions.has(versionKey)) continue;
      seenVersions.add(versionKey);
      const artUrl = String(it.artworkUrl100 || '').replace('100x100bb', '600x600bb');
      songs.push({
        id,
        itunesId: Number(it.trackId),
        title,
        artistId: `it-art-${it.artistId}`,
        artistName,
        album: String(it.collectionName || ''),
        genre: mapGenreToCategory(String(it.primaryGenreName || '')),
        durationSec,
        bpm: 0,
        coverImage: artUrl,
        previewUrl: it.previewUrl ? String(it.previewUrl) : undefined,
        releaseDate: it.releaseDate ? String(it.releaseDate).slice(0, 10) : undefined,
        source: 'itunes',
      });
    }

    const albums: NormalizedAlbum[] = (dzAlbums?.data || []).map((al) => {
      const artistObj = (al.artist as Record<string, unknown>) || {};
      return {
        id: `dz-alb-${al.id}`,
        deezerId: Number(al.id),
        title: String(al.title || ''),
        artistName: String(artistObj.name || ''),
        artistId: artistObj.id ? `dz-art-${artistObj.id}` : undefined,
        coverImage: String(al.cover_xl || al.cover_big || al.cover_medium || ''),
        trackCount: Number(al.nb_tracks || 0),
      };
    });

    res.json({ artists, songs, albums });
  });

  // 3. Real Artist Profile + Top Tracks + Albums + MusicBrainz Bio
  router.get('/music/artist/:id', async (req: Request, res: Response) => {
    const rawId = String(req.params.id);
    const nameQuery = String(req.query.name || '').trim();
    const numericId = rawId.startsWith('dz-art-') ? rawId.replace('dz-art-', '') : rawId;

    let artistData: Record<string, unknown> | null = null;
    if (/^\d+$/.test(numericId)) {
      artistData = await fetchJson<Record<string, unknown>>(
        `https://api.deezer.com/artist/${numericId}`
      );
    } else if (nameQuery) {
      const search = await fetchJson<{ data?: Array<Record<string, unknown>> }>(
        `https://api.deezer.com/search/artist?q=${encodeURIComponent(nameQuery)}&limit=1`
      );
      artistData = search?.data?.[0] || null;
    }

    if (!artistData || artistData.error) {
      return res.status(404).json({ error: 'Artista não encontrado nas APIs de música.' });
    }

    const dzId = Number(artistData.id);
    const artistName = String(artistData.name || nameQuery);

    const normSimple = (val: string) =>
      val
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[()[\]{}\-–—/:,;!?'"`~.]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const normArtistTarget = normSimple(artistName);
    const artistMatches = (candidate: string) => {
      const nc = normSimple(candidate);
      if (!nc || !normArtistTarget) return false;
      return nc === normArtistTarget || nc.includes(normArtistTarget) || normArtistTarget.includes(nc);
    };

    const [topRes, albumsRes, dzSearchRes, itunesArtistRes, mbRes] = await Promise.all([
      fetchJson<{ data?: Array<Record<string, unknown>> }>(
        `https://api.deezer.com/artist/${dzId}/top?limit=100`
      ),
      fetchJson<{ data?: Array<Record<string, unknown>> }>(
        `https://api.deezer.com/artist/${dzId}/albums?limit=30`
      ),
      fetchJson<{ data?: Array<Record<string, unknown>> }>(
        `https://api.deezer.com/search/track?q=${encodeURIComponent(`artist:"${artistName}"`)}&limit=60`
      ),
      fetchJson<{ results?: Array<Record<string, unknown>> }>(
        `https://itunes.apple.com/search?term=${encodeURIComponent(artistName)}&entity=song&attribute=artistTerm&country=BR&limit=60`
      ),
      fetchJson<{ artists?: Array<Record<string, unknown>> }>(
        `https://musicbrainz.org/ws/2/artist/?query=artist:${encodeURIComponent(
          `"${artistName}"`
        )}&fmt=json&limit=1`
      ),
    ]);

    const rawAlbums = albumsRes?.data || [];
    const albumTrackLists = await Promise.all(
      rawAlbums.slice(0, 12).map(async (al) => {
        const resTracks = await fetchJson<{ data?: Array<Record<string, unknown>> }>(
          `https://api.deezer.com/album/${al.id}/tracks?limit=50`
        );
        return { album: al, tracks: resTracks?.data || [] };
      })
    );

    const mbArtist = mbRes?.artists?.[0];
    const mbTags = ((mbArtist?.tags as Array<{ name: string }>) || [])
      .slice(0, 3)
      .map((t) => mapGenreToCategory(t.name));
    const country = mbArtist?.country ? String(mbArtist.country) : '';
    const disambiguation = mbArtist?.disambiguation ? String(mbArtist.disambiguation) : '';
    const lifeSpan = mbArtist?.['life-span'] as { begin?: string } | undefined;

    const bioParts = [
      mbArtist?.type === 'Group' ? 'Banda / Grupo musical' : 'Artista solo',
      country ? `Origem: ${country}` : '',
      lifeSpan?.begin ? `Em atividade desde ${lifeSpan.begin}` : '',
      disambiguation ? disambiguation : '',
      `${Number(artistData.nb_fan || 0).toLocaleString('pt-BR')} fãs no catálogo global.`,
    ].filter(Boolean);

    const collectedTracks: NormalizedSong[] = [];
    const seenTrackIds = new Set<string>();
    const seenVersionKeys = new Set<string>();

    const pushDzTrack = (t: Record<string, unknown>, fallbackAlbum?: Record<string, unknown>) => {
      const id = `dz-${t.id}`;
      if (seenTrackIds.has(id)) return;
      const trackArtistObj = (t.artist as Record<string, unknown>) || {};
      const trackArtistName = String(trackArtistObj.name || artistName);
      if (trackArtistObj.id && Number(trackArtistObj.id) !== dzId && !artistMatches(trackArtistName)) {
        return;
      }
      const title = String(t.title || '').trim();
      if (!title) return;
      const durationSec = Number(t.duration || 210);
      const versionKey = `${normSimple(title)}::${Math.round(durationSec / 10)}`;
      if (seenVersionKeys.has(versionKey)) return;

      seenTrackIds.add(id);
      seenVersionKeys.add(versionKey);
      const albumObj = (t.album as Record<string, unknown>) || fallbackAlbum || {};
      collectedTracks.push({
        id,
        deezerId: Number(t.id),
        title,
        artistId: `dz-art-${dzId}`,
        artistName,
        album: String(albumObj.title || ''),
        albumId: albumObj.id ? `dz-alb-${albumObj.id}` : undefined,
        genre: mbTags[0] || 'Pop',
        durationSec,
        bpm: Number(t.bpm || 0),
        coverImage: String(
          albumObj.cover_xl || albumObj.cover_big || albumObj.cover_medium || artistData?.picture_xl || ''
        ),
        previewUrl: t.preview ? String(t.preview) : undefined,
        rank: Number(t.rank || 0),
        source: 'deezer',
      });
    };

    for (const t of topRes?.data || []) pushDzTrack(t);
    for (const t of dzSearchRes?.data || []) pushDzTrack(t);
    for (const entry of albumTrackLists) {
      for (const t of entry.tracks) {
        pushDzTrack(t, entry.album);
      }
    }

    for (const it of itunesArtistRes?.results || []) {
      const trackArtistName = String(it.artistName || '');
      if (!artistMatches(trackArtistName)) continue;
      const id = `it-${it.trackId}`;
      if (seenTrackIds.has(id)) continue;
      const title = String(it.trackName || '').trim();
      if (!title) continue;
      const durationSec = Math.round(Number(it.trackTimeMillis || 210000) / 1000);
      const versionKey = `${normSimple(title)}::${Math.round(durationSec / 10)}`;
      if (seenVersionKeys.has(versionKey)) continue;

      seenTrackIds.add(id);
      seenVersionKeys.add(versionKey);
      const artUrl = String(it.artworkUrl100 || '').replace('100x100bb', '600x600bb');
      collectedTracks.push({
        id,
        itunesId: Number(it.trackId),
        title,
        artistId: `dz-art-${dzId}`,
        artistName,
        album: String(it.collectionName || ''),
        genre: mbTags[0] || mapGenreToCategory(String(it.primaryGenreName || '')),
        durationSec,
        bpm: 0,
        coverImage: artUrl || String(artistData?.picture_xl || ''),
        previewUrl: it.previewUrl ? String(it.previewUrl) : undefined,
        releaseDate: it.releaseDate ? String(it.releaseDate).slice(0, 10) : undefined,
        source: 'itunes',
      });
    }

    const albums: NormalizedAlbum[] = rawAlbums.map((al) => ({
      id: `dz-alb-${al.id}`,
      deezerId: Number(al.id),
      title: String(al.title || ''),
      artistName,
      artistId: `dz-art-${dzId}`,
      coverImage: String(al.cover_xl || al.cover_big || ''),
      releaseDate: al.release_date ? String(al.release_date) : undefined,
    }));

    res.json({
      artist: {
        id: `dz-art-${dzId}`,
        deezerId: dzId,
        name: artistName,
        type: mbArtist?.type === 'Group' ? 'band' : 'artist',
        verified: true,
        genres: mbTags.length > 0 ? mbTags : ['Música'],
        bio: bioParts.join(' · '),
        albumCount: Number(artistData.nb_album || albums.length || 1),
        songCount: collectedTracks.length,
        monthlyListeners: `${Number(artistData.nb_fan || 0).toLocaleString('pt-BR')} seguidores`,
        avatarImage: String(artistData.picture_xl || artistData.picture_big || ''),
        coverImage: String(artistData.picture_xl || albums[0]?.coverImage || ''),
      },
      songs: collectedTracks,
      albums,
    });
  });

  // 4. Real Album Details & Tracklist
  router.get('/music/album/:id', async (req: Request, res: Response) => {
    const rawId = String(req.params.id).replace('dz-alb-', '');
    if (!/^\d+$/.test(rawId)) {
      return res.status(400).json({ error: 'Invalid album id' });
    }
    const data = await fetchJson<Record<string, unknown>>(`https://api.deezer.com/album/${rawId}`);
    if (!data || data.error) {
      return res.status(404).json({ error: 'Album not found' });
    }
    const artistObj = (data.artist as Record<string, unknown>) || {};
    const tracksData = ((data.tracks as { data?: Array<Record<string, unknown>> })?.data || []).map(
      (t) => ({
        id: `dz-${t.id}`,
        deezerId: Number(t.id),
        title: String(t.title || ''),
        artistId: artistObj.id ? `dz-art-${artistObj.id}` : '',
        artistName: String(artistObj.name || ''),
        album: String(data.title || ''),
        albumId: `dz-alb-${rawId}`,
        genre: 'Pop',
        durationSec: Number(t.duration || 210),
        bpm: 0,
        coverImage: String(data.cover_xl || data.cover_big || ''),
        previewUrl: t.preview ? String(t.preview) : undefined,
        source: 'deezer' as const,
      })
    );
    res.json({
      album: {
        id: `dz-alb-${rawId}`,
        title: String(data.title || ''),
        artistName: String(artistObj.name || ''),
        coverImage: String(data.cover_xl || data.cover_big || ''),
        releaseDate: data.release_date ? String(data.release_date) : undefined,
      },
      tracks: tracksData,
    });
  });

  // 5. Complete Real Song Details: Deezer Track + Real Lyrics (LRCLIB + lyrics.ovh) + Verified Real YouTube Video
  router.get('/music/song-details', async (req: Request, res: Response) => {
    const title = String(req.query.title || '').trim();
    const artist = String(req.query.artist || '').trim();
    const deezerId = String(req.query.deezerId || '').trim();

    const cleanTitle = cleanTrackTitle(title);
    const medleyFirstPart = cleanTitle.includes('/')
      ? cleanTitle.split('/')[0].trim()
      : '';

    const [dzTrackDirect, dzTrackFallbackSearch, lrcDirect, lrcSearch, lyricsOvh, ytResult] =
      await Promise.all([
        /^\d+$/.test(deezerId)
          ? fetchJson<Record<string, unknown>>(`https://api.deezer.com/track/${deezerId}`)
          : Promise.resolve(null),
        !/^\d+$/.test(deezerId) && title && artist
          ? fetchJson<{ data?: Array<Record<string, unknown>> }>(
              `https://api.deezer.com/search/track?q=${encodeURIComponent(
                `${artist} ${cleanTitle || title}`
              )}&limit=1`
            )
          : Promise.resolve(null),
        title && artist
          ? fetchJson<{
              plainLyrics?: string;
              syncedLyrics?: string;
            }>(
              `https://lrclib.net/api/get?artist_name=${encodeURIComponent(
                artist
              )}&track_name=${encodeURIComponent(cleanTitle || title)}`
            )
          : Promise.resolve(null),
        title
          ? fetchJson<
              Array<{
                plainLyrics?: string;
                syncedLyrics?: string;
                trackName?: string;
                artistName?: string;
              }>
            >(
              `https://lrclib.net/api/search?q=${encodeURIComponent(
                `${cleanTitle || title} ${artist}`
              )}`
            )
          : Promise.resolve(null),
        title && artist
          ? fetchJson<{ lyrics?: string }>(
              `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(
                cleanTitle || title
              )}`,
              4500
            )
          : Promise.resolve(null),
        title
          ? findVerifiedYoutubeVideo(
              `${artist} ${cleanTitle || title} oficial`,
              cleanTitle && cleanTitle !== title
                ? `${artist} ${title}`
                : `${artist} ${cleanTitle || title} audio`
            )
          : Promise.resolve(null),
      ]);

    const dzTrack = dzTrackDirect || dzTrackFallbackSearch?.data?.[0] || null;

    let plainLyrics =
      lrcDirect?.plainLyrics?.trim() ||
      (lrcDirect?.syncedLyrics ? stripLrcTimestamps(lrcDirect.syncedLyrics) : '') ||
      pickBestLrcLyrics(lrcSearch, artist) ||
      lyricsOvh?.lyrics?.trim() ||
      '';

    // Retry for medleys (e.g. "Tributo a Iehovah / Santo, Santo, Santo") using first song name
    if (!plainLyrics && medleyFirstPart && medleyFirstPart.length >= 3) {
      const medleyRes = await fetchJson<
        Array<{
          plainLyrics?: string;
          syncedLyrics?: string;
          trackName?: string;
          artistName?: string;
        }>
      >(
        `https://lrclib.net/api/search?q=${encodeURIComponent(
          `${medleyFirstPart} ${artist}`
        )}`
      );
      plainLyrics = pickBestLrcLyrics(medleyRes, artist);
    }

    const sections = parsePlainLyricsToSections(plainLyrics);

    const dzAlbum = (dzTrack?.album as Record<string, unknown>) || {};
    const dzArtist = (dzTrack?.artist as Record<string, unknown>) || {};

    res.json({
      bpm:
        dzTrack?.bpm && Number(dzTrack.bpm) > 0 ? Math.round(Number(dzTrack.bpm)) : undefined,
      durationSec: dzTrack?.duration ? Number(dzTrack.duration) : undefined,
      previewUrl: dzTrack?.preview ? String(dzTrack.preview) : undefined,
      coverImage:
        dzAlbum.cover_xl || dzAlbum.cover_big
          ? String(dzAlbum.cover_xl || dzAlbum.cover_big)
          : undefined,
      album: dzAlbum.title ? String(dzAlbum.title) : undefined,
      artistId: dzArtist.id ? `dz-art-${dzArtist.id}` : undefined,
      releaseDate: dzTrack?.release_date ? String(dzTrack.release_date) : undefined,
      lyricsFound: sections.length > 0,
      sections,
      youtube: ytResult,
    });
  });

  // 6. Direct YouTube verified video search
  router.get('/youtube/search', async (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ video: null });
    const video = await findVerifiedYoutubeVideo(q);
    res.json({ video });
  });

  return router;
}
