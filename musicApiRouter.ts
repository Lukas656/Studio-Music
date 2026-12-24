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

interface ArtistAward {
  title: string;
  year?: string;
  category?: string;
}

interface ArtistGalleryImage {
  url: string;
  caption?: string;
  source?: 'wikipedia' | 'deezer' | 'album';
}

interface ArtistExternalLink {
  label: string;
  url: string;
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
  bio?: string;
  synopsis?: string;
  trajectory?: string;
  origin?: string;
  activeSince?: string;
  awards?: ArtistAward[];
  galleryImages?: ArtistGalleryImage[];
  externalLinks?: ArtistExternalLink[];
  wikipediaUrl?: string;
  wikipediaLang?: 'pt' | 'en';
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

interface ArtistEnrichmentData {
  synopsis?: string;
  trajectory?: string;
  origin?: string;
  activeSince?: string;
  awards: ArtistAward[];
  wikiPhotos: ArtistGalleryImage[];
  externalLinks: ArtistExternalLink[];
  wikipediaUrl?: string;
  wikipediaLang?: 'pt' | 'en';
  mbGenres: string[];
  mbType?: 'artist' | 'band';
  disambiguation?: string;
}

const artistEnrichmentCache = new Map<string, { expiresAt: number; data: ArtistEnrichmentData }>();

function cleanWikiText(raw: string): string {
  return raw
    .replace(/\[(?:nota\s*\d+|\d+|carece de fontes|esclarecer|quando\?)\]/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function truncateAtSentence(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const slice = text.slice(0, maxChars);
  const lastPeriod = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('.\n'));
  if (lastPeriod > maxChars * 0.45) {
    return slice.slice(0, lastPeriod + 1).trim();
  }
  return `${slice.trim()}...`;
}

function isMusicRelatedText(text: string): boolean {
  const low = text.toLowerCase();
  return /(cantor|cantora|banda|músic|music|álbum|album|canção|canções|compositor|gospel|rock|pop|mpb|reggae|sertanejo|discografia|gravadora|vocalista|guitarrista|singer|band|musician|songwriter|rapper|dj|duo|dupla|grupo musical)/i.test(
    low
  );
}

function isNonArtistArticle(extract: string): boolean {
  const firstPara = extract.slice(0, 320).toLowerCase();
  return /(?:é uma? (?:canção|música|single|álbum|disco|ep|filme|turnê|livro|município|cidade|bairro|vila)|is a (?:song|single|album|ep|film|movie|tour|book|city|town))/.test(
    firstPara
  );
}

function parseWikipediaExtract(extract: string): {
  synopsis?: string;
  trajectory?: string;
  wikiAwards: ArtistAward[];
} {
  const cleaned = extract.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return { wikiAwards: [] };

  const headingRegex = /^==\s*([^=]+?)\s*==$/gm;
  const sections: Array<{ heading: string; body: string }> = [];
  let lastIndex = 0;
  let currentHeading = '__intro__';
  let match: RegExpExecArray | null;

  while ((match = headingRegex.exec(cleaned)) !== null) {
    const body = cleaned.slice(lastIndex, match.index).trim();
    if (body) sections.push({ heading: currentHeading, body });
    currentHeading = match[1].trim();
    lastIndex = match.index + match[0].length;
  }
  const tailBody = cleaned.slice(lastIndex).trim();
  if (tailBody) sections.push({ heading: currentHeading, body: tailBody });

  const introRaw = sections.find((s) => s.heading === '__intro__')?.body || '';
  const introParagraphs = introRaw
    .split(/\n{2,}/)
    .map((p) => cleanWikiText(p.replace(/\n/g, ' ')))
    .filter((p) => p.length > 30);

  const synopsis =
    introParagraphs.length > 0
      ? truncateAtSentence(introParagraphs.slice(0, 2).join('\n\n'), 680)
      : undefined;

  const trajectorySections = sections.filter((s) =>
    /(história|historia|biografia|carreira|trajetória|trajetoria|formação|formacao|início|inicio|history|career|biography|background|formation)/i.test(
      s.heading
    )
  );

  let trajectory: string | undefined;
  if (trajectorySections.length > 0) {
    const subCleaned = trajectorySections
      .flatMap((sec) =>
        sec.body
          .replace(/^===+\s*([^=]+?)\s*===+$/gm, '')
          .split(/\n+/)
          .map((p) => cleanWikiText(p))
          .filter((p) => p.length > 45)
      );
    if (subCleaned.length > 0) {
      trajectory = truncateAtSentence(subCleaned.slice(0, 4).join('\n\n'), 1550);
    }
  } else if (introParagraphs.length > 2) {
    trajectory = truncateAtSentence(introParagraphs.slice(1, 4).join('\n\n'), 1200);
  }

  const awardsSection = sections.find((s) =>
    /(prêmios|premios|premiaç|premiac|indicaç|indicac|reconhecimento|awards|accolades|honors|certificaç|certificac)/i.test(
      s.heading
    )
  );
  const wikiAwards: ArtistAward[] = [];
  if (awardsSection) {
    const rawLines = awardsSection.body
      .replace(/^===+\s*([^=]+?)\s*===+$/gm, '')
      .split('\n')
      .map((l) => cleanWikiText(l.replace(/^[\-*•\d.)]+\s*/, '')))
      .filter(
        (l) =>
          l.length >= 12 &&
          !l.toLowerCase().startsWith('ver artigo') &&
          !l.toLowerCase().startsWith('artigo principal') &&
          !l.toLowerCase().startsWith('ano')
      );

    const candidates: string[] = [];
    for (const line of rawLines) {
      if (line.length <= 240) {
        candidates.push(line);
      } else {
        // Split prose paragraph into clean sentences
        const sentences = line
          .split(/(?<=[.!?])\s+/)
          .map((s) => s.trim())
          .filter((s) => s.length >= 20 && s.length <= 260);
        candidates.push(...sentences.slice(0, 4));
      }
    }

    for (const item of candidates.slice(0, 10)) {
      const yearMatch = item.match(/\b(19\d{2}|20[0-3]\d)\b/);
      wikiAwards.push({
        title: item,
        year: yearMatch ? yearMatch[1] : undefined,
      });
    }
  }

  return { synopsis, trajectory, wikiAwards };
}

function cleanCommonsCaption(fileTitle: string, artistName: string): string {
  const base = fileTitle
    .replace(/^(File|Ficheiro|Arquivo):/i, '')
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!base || base.length < 4) return artistName;
  return base.length > 72 ? `${base.slice(0, 69).trim()}...` : base;
}

async function fetchWikidataAwards(
  wikidataId: string,
  mbType?: 'artist' | 'band'
): Promise<{
  ptTitle?: string;
  enTitle?: string;
  description?: string;
  origin?: string;
  activeSince?: string;
  externalLinks: ArtistExternalLink[];
  awards: ArtistAward[];
}> {
  const wdRes = await fetchJson<{
    entities?: Record<
      string,
      {
        descriptions?: Record<string, { value: string }>;
        sitelinks?: Record<string, { title: string }>;
        claims?: Record<
          string,
          Array<{
            mainsnak?: { datavalue?: { value?: unknown } };
            qualifiers?: Record<
              string,
              Array<{ datavalue?: { value?: { time?: string } } }>
            >;
          }>
        >;
      }
    >;
  }>(
    `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
      wikidataId
    )}&props=sitelinks|claims|descriptions&languages=pt|pt-br|en&format=json`,
    5000
  );

  const entity = wdRes?.entities?.[wikidataId];
  if (!entity) return { awards: [], externalLinks: [] };

  const ptTitle = entity.sitelinks?.ptwiki?.title;
  const enTitle = entity.sitelinks?.enwiki?.title;
  const description =
    entity.descriptions?.['pt-br']?.value ||
    entity.descriptions?.pt?.value ||
    entity.descriptions?.en?.value;

  const claims = entity.claims || {};
  const externalLinks: ArtistExternalLink[] = [];
  const siteUrl = (claims.P856?.[0]?.mainsnak?.datavalue?.value as string | undefined) || '';
  if (siteUrl.startsWith('http')) {
    externalLinks.push({ label: 'Site oficial', url: siteUrl.replace(/^http:\/\//, 'https://') });
  }
  const igUser = (claims.P2003?.[0]?.mainsnak?.datavalue?.value as string | undefined) || '';
  if (igUser) {
    externalLinks.push({ label: 'Instagram', url: `https://www.instagram.com/${igUser}` });
  }
  const ytChan = (claims.P2397?.[0]?.mainsnak?.datavalue?.value as string | undefined) || '';
  if (ytChan) {
    externalLinks.push({ label: 'YouTube', url: `https://www.youtube.com/channel/${ytChan}` });
  }
  const spotifyId = (claims.P1902?.[0]?.mainsnak?.datavalue?.value as string | undefined) || '';
  if (spotifyId) {
    externalLinks.push({ label: 'Spotify', url: `https://open.spotify.com/artist/${spotifyId}` });
  }

  const inceptionTime =
    ((claims.P571?.[0]?.mainsnak?.datavalue?.value as { time?: string } | undefined)?.time || '').match(/(\d{4})/)?.[1];
  const dissolvedTime =
    ((claims.P576?.[0]?.mainsnak?.datavalue?.value as { time?: string } | undefined)?.time || '').match(/(\d{4})/)?.[1];
  const birthTime =
    ((claims.P569?.[0]?.mainsnak?.datavalue?.value as { time?: string } | undefined)?.time || '').match(/(\d{4})/)?.[1];

  let activeSince: string | undefined;
  if (inceptionTime) {
    activeSince = dissolvedTime ? `${inceptionTime} – ${dissolvedTime}` : `Desde ${inceptionTime}`;
  } else if (birthTime && mbType !== 'band') {
    activeSince = `Nasc. ${birthTime}`;
  }

  const originQids = [
    (claims.P740?.[0]?.mainsnak?.datavalue?.value as { id?: string } | undefined)?.id,
    (claims.P19?.[0]?.mainsnak?.datavalue?.value as { id?: string } | undefined)?.id,
    (claims.P495?.[0]?.mainsnak?.datavalue?.value as { id?: string } | undefined)?.id,
    (claims.P27?.[0]?.mainsnak?.datavalue?.value as { id?: string } | undefined)?.id,
  ].filter((id): id is string => Boolean(id));

  const p166 = claims.P166 || [];
  const rawAwardRefs = p166
    .map((claim) => {
      const id = (claim.mainsnak?.datavalue?.value as { id?: string } | undefined)?.id;
      const time = claim.qualifiers?.P585?.[0]?.datavalue?.value?.time || '';
      const yearMatch = time.match(/(\d{4})/);
      return id ? { id, year: yearMatch ? yearMatch[1] : undefined } : null;
    })
    .filter((x): x is { id: string; year: string | undefined } => Boolean(x))
    .slice(0, 12);

  const idsToFetch = Array.from(new Set([...originQids, ...rawAwardRefs.map((a) => a.id)]));
  if (idsToFetch.length === 0) {
    return { ptTitle, enTitle, description, activeSince, externalLinks, awards: [] };
  }

  const labelsRes = await fetchJson<{
    entities?: Record<
      string,
      {
        labels?: Record<string, { value: string }>;
        descriptions?: Record<string, { value: string }>;
      }
    >;
  }>(
    `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
      idsToFetch.join('|')
    )}&props=labels|descriptions&languages=pt|pt-br|en&format=json`,
    4500
  );

  const originNames = Array.from(
    new Set(
      originQids
        .map((qid) => {
          const ent = labelsRes?.entities?.[qid];
          return ent?.labels?.['pt-br']?.value || ent?.labels?.pt?.value || ent?.labels?.en?.value;
        })
        .filter((v): v is string => Boolean(v))
    )
  ).slice(0, 2);

  const awards: ArtistAward[] = [];
  const seenTitles = new Set<string>();
  for (const ref of rawAwardRefs) {
    const ent = labelsRes?.entities?.[ref.id];
    const title =
      ent?.labels?.['pt-br']?.value ||
      ent?.labels?.pt?.value ||
      ent?.labels?.en?.value;
    if (!title) continue;
    const dedupeKey = `${title.toLowerCase()}::${ref.year || ''}`;
    if (seenTitles.has(dedupeKey)) continue;
    seenTitles.add(dedupeKey);
    const category =
      ent?.descriptions?.['pt-br']?.value ||
      ent?.descriptions?.pt?.value ||
      ent?.descriptions?.en?.value;
    awards.push({ title, year: ref.year, category });
  }

  return {
    ptTitle,
    enTitle,
    description,
    origin: originNames.length > 0 ? originNames.join(', ') : undefined,
    activeSince,
    externalLinks,
    awards,
  };
}

async function lookupDirectWikipediaTitle(
  artistName: string,
  lang: 'pt' | 'en'
): Promise<string | undefined> {
  const candidates =
    lang === 'pt'
      ? [
          artistName,
          `${artistName} (banda)`,
          `${artistName} (cantor)`,
          `${artistName} (cantora)`,
          `${artistName} (grupo musical)`,
          `${artistName} (dupla)`,
        ]
      : [
          artistName,
          `${artistName} (band)`,
          `${artistName} (singer)`,
          `${artistName} (musician)`,
        ];

  const res = await fetchJson<{
    query?: {
      pages?: Record<
        string,
        {
          missing?: string;
          title?: string;
          extract?: string;
        }
      >;
    };
  }>(
    `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&redirects=1&titles=${encodeURIComponent(
      candidates.join('|')
    )}&prop=extracts&exintro=true&explaintext=true`,
    4500
  );

  const pages = Object.values(res?.query?.pages || {}).filter(
    (p) =>
      p.missing === undefined &&
      p.title &&
      p.extract &&
      p.extract.length > 60 &&
      !isNonArtistArticle(p.extract) &&
      isMusicRelatedText(p.extract)
  );
  if (pages.length === 0) return undefined;

  const qualified = pages.find((p) =>
    /\((?:banda|cantor|cantora|grupo musical|dupla|band|singer|musician)\)/i.test(p.title || '')
  );
  return (qualified || pages[0])?.title;
}

async function searchBestWikipediaTitle(
  artistName: string,
  lang: 'pt' | 'en'
): Promise<string | undefined> {
  const normTarget = artistName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  const queryText =
    lang === 'pt'
      ? `"${artistName}" (banda OR cantor OR cantora OR músico OR música)`
      : `"${artistName}" (band OR singer OR musician OR songwriter)`;

  const searchRes = await fetchJson<{
    query?: { search?: Array<{ title: string; snippet?: string }> };
  }>(
    `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      queryText
    )}&srlimit=6&format=json`,
    4500
  );

  const items = searchRes?.query?.search || [];
  if (items.length === 0) return undefined;

  const scored = items
    .map((item) => {
      const strippedTitle = item.title
        .replace(/\s*\([^)]+\)\s*$/, '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
      const titleMatches =
        strippedTitle === normTarget ||
        strippedTitle.includes(normTarget) ||
        (normTarget.length >= 5 && normTarget.includes(strippedTitle) && strippedTitle.length >= 4);
      const plainSnippet = item.snippet?.replace(/<[^>]+>/g, ' ') || '';
      const combined = `${item.title} ${plainSnippet}`;
      let score = 0;
      if (!titleMatches) score -= 100;
      else if (strippedTitle === normTarget) score += 25;
      else score += 12;
      if (/\((?:canção|música|álbum|album|single|ep|song|filme|film|turnê|tour|dvd|desambiguação|disambiguation)\)/i.test(item.title)) {
        score -= 60;
      }
      if (/\((?:banda|cantor|cantora|músico|grupo|dupla|band|singer|musician)\)/i.test(item.title)) {
        score += 15;
      }
      if (isMusicRelatedText(combined)) score += 10;
      return { title: item.title, score, isMusic: isMusicRelatedText(combined), titleMatches };
    })
    .filter((c) => c.titleMatches && c.score >= 15 && c.isMusic)
    .sort((a, b) => b.score - a.score);

  return scored[0]?.title;
}

async function fetchArtistEnrichment(
  artistName: string,
  mbArtists: Array<Record<string, unknown>>
): Promise<ArtistEnrichmentData> {
  const cacheKey = artistName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  const cached = artistEnrichmentCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const bestMb =
    mbArtists.find(
      (a) => String(a.name || '').toLowerCase().trim() === artistName.toLowerCase().trim()
    ) || mbArtists[0];

  let mbDetail: Record<string, unknown> | null = null;
  if (bestMb?.id) {
    mbDetail = await fetchJson<Record<string, unknown>>(
      `https://musicbrainz.org/ws/2/artist/${encodeURIComponent(String(bestMb.id))}?inc=url-rels+tags+genres&fmt=json`,
      4500
    );
  }

  const mbSource = mbDetail || bestMb;
  const mbGenres = (
    ((mbSource?.genres as Array<{ name: string }>) || []).length > 0
      ? ((mbSource?.genres as Array<{ name: string }>) || [])
      : ((mbSource?.tags as Array<{ name: string }>) || [])
  )
    .slice(0, 4)
    .map((t) => mapGenreToCategory(t.name));

  const mbArea = (mbSource?.area as { name?: string } | undefined)?.name;
  const mbBeginArea = (mbSource?.['begin-area'] as { name?: string } | undefined)?.name;
  const mbCountry = mbSource?.country ? String(mbSource.country) : '';
  const originParts = Array.from(new Set([mbBeginArea, mbArea || mbCountry].filter(Boolean)));
  const origin = originParts.length > 0 ? originParts.join(', ') : undefined;

  const disambiguation = mbSource?.disambiguation ? String(mbSource.disambiguation) : undefined;
  const mbType: 'artist' | 'band' | undefined =
    mbSource?.type === 'Group' ? 'band' : mbSource?.type ? 'artist' : undefined;

  const lifeSpan = mbSource?.['life-span'] as
    | { begin?: string; end?: string; ended?: boolean }
    | undefined;
  const activeSince = lifeSpan?.begin
    ? mbType === 'band'
      ? lifeSpan.ended && lifeSpan.end
        ? `${lifeSpan.begin.slice(0, 4)} – ${lifeSpan.end.slice(0, 4)}`
        : `Desde ${lifeSpan.begin.slice(0, 4)}`
      : lifeSpan.ended && lifeSpan.end
        ? `${lifeSpan.begin.slice(0, 4)} – ${lifeSpan.end.slice(0, 4)}`
        : `Nasc. ${lifeSpan.begin.slice(0, 4)}`
    : undefined;

  let wikidataId: string | undefined;
  let ptWikiTitle: string | undefined;
  let enWikiTitle: string | undefined;
  const externalLinks: ArtistExternalLink[] = [];
  const seenUrls = new Set<string>();

  const relations = (mbDetail?.relations as Array<Record<string, unknown>>) || [];
  for (const rel of relations) {
    const relType = String(rel.type || '').toLowerCase();
    const resUrl = String((rel.url as { resource?: string } | undefined)?.resource || '').trim();
    if (!resUrl) continue;

    const wdMatch = resUrl.match(/wikidata\.org\/wiki\/(Q\d+)/i);
    if (wdMatch) {
      wikidataId = wdMatch[1];
      continue;
    }
    const ptMatch = resUrl.match(/pt\.wikipedia\.org\/wiki\/([^?#]+)/i);
    if (ptMatch) {
      ptWikiTitle = decodeURIComponent(ptMatch[1].replace(/_/g, ' '));
      continue;
    }
    const enMatch = resUrl.match(/en\.wikipedia\.org\/wiki\/([^?#]+)/i);
    if (enMatch) {
      enWikiTitle = decodeURIComponent(enMatch[1].replace(/_/g, ' '));
      continue;
    }

    if (!resUrl.startsWith('https://')) continue;
    let label = '';
    if (relType.includes('official homepage')) label = 'Site oficial';
    else if (resUrl.includes('youtube.com')) label = 'YouTube';
    else if (resUrl.includes('instagram.com')) label = 'Instagram';
    else if (resUrl.includes('spotify.com')) label = 'Spotify';
    if (label && !seenUrls.has(label)) {
      seenUrls.add(label);
      externalLinks.push({ label, url: resUrl });
    }
  }

  let awards: ArtistAward[] = [];
  let wikiDesc: string | undefined;

  let originMut = origin;
  let activeSinceMut = activeSince;

  if (wikidataId) {
    const wdInfo = await fetchWikidataAwards(wikidataId, mbType);
    if (wdInfo.ptTitle && !ptWikiTitle) ptWikiTitle = wdInfo.ptTitle;
    if (wdInfo.enTitle && !enWikiTitle) enWikiTitle = wdInfo.enTitle;
    wikiDesc = wdInfo.description;
    awards = wdInfo.awards;
    if (!originMut && wdInfo.origin) originMut = wdInfo.origin;
    if (!activeSinceMut && wdInfo.activeSince) activeSinceMut = wdInfo.activeSince;
    for (const l of wdInfo.externalLinks) {
      if (!seenUrls.has(l.label)) {
        seenUrls.add(l.label);
        externalLinks.push(l);
      }
    }
  }

  let chosenLang: 'pt' | 'en' | undefined;
  let chosenTitle: string | undefined;
  let fromSearchFallback = false;

  if (ptWikiTitle) {
    chosenLang = 'pt';
    chosenTitle = ptWikiTitle;
  } else {
    const directPt = await lookupDirectWikipediaTitle(artistName, 'pt');
    if (directPt) {
      chosenLang = 'pt';
      chosenTitle = directPt;
    } else {
      const searchedPt = await searchBestWikipediaTitle(artistName, 'pt');
      if (searchedPt) {
        chosenLang = 'pt';
        chosenTitle = searchedPt;
        fromSearchFallback = true;
      } else if (enWikiTitle) {
        chosenLang = 'en';
        chosenTitle = enWikiTitle;
      } else {
        const directEn = await lookupDirectWikipediaTitle(artistName, 'en');
        if (directEn) {
          chosenLang = 'en';
          chosenTitle = directEn;
        } else {
          const searchedEn = await searchBestWikipediaTitle(artistName, 'en');
          if (searchedEn) {
            chosenLang = 'en';
            chosenTitle = searchedEn;
            fromSearchFallback = true;
          }
        }
      }
    }
  }

  let synopsis: string | undefined;
  let trajectory: string | undefined;
  let wikipediaUrl: string | undefined;
  const wikiPhotos: ArtistGalleryImage[] = [];

  if (chosenLang && chosenTitle) {
    const [textRes, imagesRes] = await Promise.all([
      fetchJson<{
        query?: {
          pages?: Record<
            string,
            {
              missing?: string;
              title?: string;
              fullurl?: string;
              extract?: string;
              original?: { source?: string; width?: number; height?: number };
              thumbnail?: { source?: string; width?: number; height?: number };
              pageprops?: { wikibase_item?: string };
            }
          >;
        };
      }>(
        `https://${chosenLang}.wikipedia.org/w/api.php?action=query&format=json&redirects=1&titles=${encodeURIComponent(
          chosenTitle
        )}&prop=extracts|pageimages|pageprops|info&inprop=url&explaintext=true&piprop=original|thumbnail&pithumbsize=1000`,
        5500
      ),
      fetchJson<{
        query?: {
          pages?: Record<
            string,
            {
              title?: string;
              imageinfo?: Array<{ url?: string; width?: number; height?: number; mime?: string }>;
            }
          >;
        };
      }>(
        `https://${chosenLang}.wikipedia.org/w/api.php?action=query&format=json&redirects=1&titles=${encodeURIComponent(
          chosenTitle
        )}&generator=images&gimlimit=15&prop=imageinfo&iiprop=url|size|mime`,
        5500
      ),
    ]);

    const pages = Object.values(textRes?.query?.pages || {});
    const page = pages[0];
    const extract = page?.extract || '';
    const validArticle =
      page &&
      !page.missing &&
      extract.length > 80 &&
      !isNonArtistArticle(extract) &&
      (!fromSearchFallback || isMusicRelatedText(extract));

    if (validArticle && page) {
      wikipediaUrl = page.fullurl;
      const parsed = parseWikipediaExtract(extract);
      synopsis = parsed.synopsis;
      trajectory = parsed.trajectory;

      if (!wikidataId && page.pageprops?.wikibase_item) {
        const wdFromWiki = await fetchWikidataAwards(page.pageprops.wikibase_item, mbType);
        if (wdFromWiki.awards.length > 0) {
          awards = wdFromWiki.awards;
        }
        if (!wikiDesc && wdFromWiki.description) {
          wikiDesc = wdFromWiki.description;
        }
        if (!originMut && wdFromWiki.origin) originMut = wdFromWiki.origin;
        if (!activeSinceMut && wdFromWiki.activeSince) activeSinceMut = wdFromWiki.activeSince;
        for (const l of wdFromWiki.externalLinks) {
          if (!seenUrls.has(l.label)) {
            seenUrls.add(l.label);
            externalLinks.push(l);
          }
        }
      }

      if (awards.length === 0 && parsed.wikiAwards.length > 0) {
        awards = parsed.wikiAwards;
      }

      const seenImgUrls = new Set<string>();
      const primaryPhotoUrl = page.thumbnail?.source || page.original?.source;
      if (primaryPhotoUrl && !/\.(svg|gif)$/i.test(primaryPhotoUrl)) {
        seenImgUrls.add(primaryPhotoUrl);
        wikiPhotos.push({
          url: primaryPhotoUrl,
          caption: `${artistName} — Imagem principal`,
          source: 'wikipedia',
        });
      }

      const imgPages = Object.values(imagesRes?.query?.pages || {});
      for (const imgPage of imgPages) {
        if (wikiPhotos.length >= 6) break;
        const info = imgPage.imageinfo?.[0];
        const url = info?.url || '';
        const mime = info?.mime || '';
        const w = info?.width || 0;
        const h = info?.height || 0;
        if (!url || !/(image\/jpeg|image\/png|image\/webp)/i.test(mime)) continue;
        if (w < 320 || h < 200) continue;
        if (
          /logo|icon|flag|commons|ambox|symbol|padlock|edit|question|replace|sound|speaker|music_note|clef|star|ribbon|wiki|stub|disambig|map|locator|signature|autograph|trophy_svg/i.test(
            `${imgPage.title || ''} ${url}`
          )
        ) {
          continue;
        }
        if (seenImgUrls.has(url)) continue;
        seenImgUrls.add(url);
        wikiPhotos.push({
          url,
          caption: cleanCommonsCaption(imgPage.title || artistName, artistName),
          source: 'wikipedia',
        });
      }
    }
  }

  if (!synopsis && wikiDesc) {
    synopsis = wikiDesc;
  }

  let inferredType: 'artist' | 'band' | undefined = mbType;
  if (!inferredType && synopsis) {
    const lowSyn = synopsis.slice(0, 220).toLowerCase();
    if (/(?:é uma? (?:banda|grupo|dupla)|foi uma? (?:banda|grupo|dupla)|is a (?:[\w\s]* )?band|was a (?:[\w\s]* )?band)/.test(lowSyn)) {
      inferredType = 'band';
    } else if (/(?:é uma? (?:cantor|cantora|músic|compositor)|is a (?:[\w\s]* )?(?:singer|musician|songwriter))/.test(lowSyn)) {
      inferredType = 'artist';
    }
  }

  const result: ArtistEnrichmentData = {
    synopsis,
    trajectory,
    origin: originMut,
    activeSince: activeSinceMut,
    awards: awards.slice(0, 12),
    wikiPhotos,
    externalLinks: externalLinks.slice(0, 4),
    wikipediaUrl,
    wikipediaLang: wikipediaUrl ? chosenLang : undefined,
    mbGenres: Array.from(new Set(mbGenres)),
    mbType: inferredType,
    disambiguation,
  };

  artistEnrichmentCache.set(cacheKey, {
    expiresAt: Date.now() + 6 * 60 * 60 * 1000,
    data: result,
  });

  return result;
}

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
    .map((line) => line.replace(/\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]/g, '').trim())
    .filter(Boolean)
    .join('\n');
}

function parseSyncedLrcToSections(syncedLyrics: string) {
  const rawLines = syncedLyrics.replace(/\r\n/g, '\n').split('\n');
  const entries: Array<{ timeSec: number; lyrics: string; breakBefore: boolean }> = [];
  let pendingBreak = false;

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (entries.length > 0) pendingBreak = true;
      continue;
    }

    const timeMatches = Array.from(
      trimmed.matchAll(/\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g)
    );
    if (timeMatches.length === 0) continue;

    const lyricText = trimmed
      .replace(/\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]/g, '')
      .trim();

    if (!lyricText) {
      if (entries.length > 0) pendingBreak = true;
      continue;
    }

    for (const m of timeMatches) {
      const mins = Number(m[1]);
      const secs = Number(m[2]);
      const frac = m[3] ? Number(`0.${m[3]}`) : 0;
      const timeSec = Math.round((mins * 60 + secs + frac) * 100) / 100;
      entries.push({ timeSec, lyrics: lyricText, breakBefore: pendingBreak });
      pendingBreak = false;
    }
  }

  if (entries.length === 0) return [];
  entries.sort((a, b) => a.timeSec - b.timeSec);

  const blocks: Array<Array<{ lyrics: string; timeSec: number }>> = [];
  let currentBlock: Array<{ lyrics: string; timeSec: number }> = [];

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const prev = entries[i - 1];
    const largeTimeGap = prev && entry.timeSec - prev.timeSec >= 6.5;

    if (currentBlock.length > 0 && (entry.breakBefore || largeTimeGap)) {
      blocks.push(currentBlock);
      currentBlock = [];
    }
    currentBlock.push({ lyrics: entry.lyrics, timeSec: entry.timeSec });
  }
  if (currentBlock.length > 0) blocks.push(currentBlock);

  // Split a single giant block into 4-line stanzas for readability
  const normalizedBlocks =
    blocks.length === 1 && blocks[0].length > 8
      ? Array.from({ length: Math.ceil(blocks[0].length / 4) }, (_, idx) =>
          blocks[0].slice(idx * 4, idx * 4 + 4)
        )
      : blocks;

  return normalizedBlocks.map((lines, idx) => ({
    id: `lrc-sec-${idx}`,
    label: idx === 0 ? 'Verso 1' : idx === 1 ? 'Refrão' : `Parte ${idx + 1}`,
    lines,
  }));
}

function cleanTrackTitle(rawTitle: string): string {
  return rawTitle
    .replace(/\s*[\(\[](?:Ao Vivo|Live|Remastered|Acoustic|Acústico|Deluxe|Version|Versão|Pot-Pourri|feat\.?|ft\.?)[^)\]]*[\)\]]/gi, '')
    .replace(/\s*[-–—]\s*(?:Ao Vivo|Live|Acoustic|Acústico|Remastered|Radio Edit).*$/gi, '')
    .replace(/\s+(?:feat\.?|ft\.?)\s+.*$/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

interface LrcSearchItem {
  plainLyrics?: string;
  syncedLyrics?: string;
  trackName?: string;
  artistName?: string;
}

function pickBestLrcCandidate(
  items: LrcSearchItem[] | null,
  targetArtist: string
): { syncedLyrics: string; plainLyrics: string } {
  if (!items || items.length === 0) return { syncedLyrics: '', plainLyrics: '' };
  const artistLow = targetArtist.toLowerCase().trim();
  const scored = items
    .map((item) => {
      const synced = item.syncedLyrics?.trim() || '';
      const plain =
        item.plainLyrics?.trim() ||
        (synced ? stripLrcTimestamps(synced) : '');
      if (!synced && !plain) return null;
      const itemArtist = (item.artistName || '').toLowerCase();
      let score = synced ? 8 : 2;
      if (artistLow && (itemArtist.includes(artistLow) || artistLow.includes(itemArtist))) {
        score += 12;
      }
      return { synced, plain, score };
    })
    .filter((x): x is { synced: string; plain: string; score: number } => Boolean(x))
    .sort((a, b) => b.score - a.score);

  return {
    syncedLyrics: scored[0]?.synced || '',
    plainLyrics: scored[0]?.plain || '',
  };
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
        )}&fmt=json&limit=3`
      ),
    ]);

    const rawAlbums = albumsRes?.data || [];
    const [albumTrackLists, enrichment] = await Promise.all([
      Promise.all(
        rawAlbums.slice(0, 12).map(async (al) => {
          const resTracks = await fetchJson<{ data?: Array<Record<string, unknown>> }>(
            `https://api.deezer.com/album/${al.id}/tracks?limit=50`
          );
          return { album: al, tracks: resTracks?.data || [] };
        })
      ),
      fetchArtistEnrichment(artistName, mbRes?.artists || []),
    ]);

    const mbTags = enrichment.mbGenres;
    const bioParts = [
      enrichment.mbType === 'band' ? 'Banda / Grupo musical' : 'Artista solo',
      enrichment.origin ? `Origem: ${enrichment.origin}` : '',
      enrichment.activeSince ? `Atuação: ${enrichment.activeSince}` : '',
      enrichment.disambiguation || '',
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

    const galleryMap = new Map<string, ArtistGalleryImage>();
    for (const wp of enrichment.wikiPhotos) {
      if (wp.url && !galleryMap.has(wp.url)) galleryMap.set(wp.url, wp);
    }
    const dzPortrait = String(artistData.picture_xl || artistData.picture_big || '');
    if (dzPortrait && !galleryMap.has(dzPortrait)) {
      galleryMap.set(dzPortrait, {
        url: dzPortrait,
        caption: `${artistName} — Foto de perfil`,
        source: 'deezer',
      });
    }
    for (const alb of albums.slice(0, 6)) {
      if (galleryMap.size >= 8) break;
      if (alb.coverImage && !galleryMap.has(alb.coverImage)) {
        galleryMap.set(alb.coverImage, {
          url: alb.coverImage,
          caption: alb.releaseDate
            ? `Álbum: ${alb.title} (${alb.releaseDate.slice(0, 4)})`
            : `Álbum: ${alb.title}`,
          source: 'album',
        });
      }
    }

    const fallbackSynopsis =
      enrichment.synopsis ||
      `${artistName} reúne ${albums.length || Number(artistData.nb_album || 1)} lançamentos e ${
        collectedTracks.length
      } faixas catalogadas na Synora.${
        enrichment.origin ? ` Origem: ${enrichment.origin}.` : ''
      }${enrichment.activeSince ? ` Atuação: ${enrichment.activeSince}.` : ''}`;

    res.json({
      artist: {
        id: `dz-art-${dzId}`,
        deezerId: dzId,
        name: artistName,
        type: enrichment.mbType || 'artist',
        verified: true,
        genres: mbTags.length > 0 ? mbTags : ['Música'],
        bio: bioParts.join(' · '),
        synopsis: fallbackSynopsis,
        trajectory: enrichment.trajectory,
        origin: enrichment.origin,
        activeSince: enrichment.activeSince,
        awards: enrichment.awards,
        galleryImages: Array.from(galleryMap.values()),
        externalLinks: enrichment.externalLinks,
        wikipediaUrl: enrichment.wikipediaUrl,
        wikipediaLang: enrichment.wikipediaLang,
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
    let resolvedPreviewUrl = dzTrack?.preview ? String(dzTrack.preview) : undefined;

    if (!resolvedPreviewUrl && title) {
      const itFallback = await fetchJson<{
        results?: Array<{ previewUrl?: string }>;
      }>(
        `https://itunes.apple.com/search?term=${encodeURIComponent(
          `${artist} ${cleanTitle || title}`
        )}&entity=song&limit=1`,
        3500
      );
      const itPrev = itFallback?.results?.[0]?.previewUrl;
      if (itPrev) resolvedPreviewUrl = String(itPrev);
    }

    const bestSearchLrc = pickBestLrcCandidate(lrcSearch, artist);
    let syncedLyrics =
      lrcDirect?.syncedLyrics?.trim() ||
      bestSearchLrc.syncedLyrics ||
      '';
    let plainLyrics =
      lrcDirect?.plainLyrics?.trim() ||
      bestSearchLrc.plainLyrics ||
      lyricsOvh?.lyrics?.trim() ||
      '';

    // Retry for medleys (e.g. "Tributo a Iehovah / Santo, Santo, Santo") using first song name
    if (!syncedLyrics && !plainLyrics && medleyFirstPart && medleyFirstPart.length >= 3) {
      const medleyRes = await fetchJson<LrcSearchItem[]>(
        `https://lrclib.net/api/search?q=${encodeURIComponent(
          `${medleyFirstPart} ${artist}`
        )}`
      );
      const bestMedley = pickBestLrcCandidate(medleyRes, artist);
      syncedLyrics = bestMedley.syncedLyrics;
      plainLyrics = bestMedley.plainLyrics;
    }

    const syncedSections = syncedLyrics ? parseSyncedLrcToSections(syncedLyrics) : [];
    const sections =
      syncedSections.length > 0
        ? syncedSections
        : parsePlainLyricsToSections(plainLyrics);
    const lyricsSynced = syncedSections.length > 0;

    const dzAlbum = (dzTrack?.album as Record<string, unknown>) || {};
    const dzArtist = (dzTrack?.artist as Record<string, unknown>) || {};

    res.json({
      bpm:
        dzTrack?.bpm && Number(dzTrack.bpm) > 0 ? Math.round(Number(dzTrack.bpm)) : undefined,
      durationSec: dzTrack?.duration ? Number(dzTrack.duration) : undefined,
      previewUrl: resolvedPreviewUrl,
      coverImage:
        dzAlbum.cover_xl || dzAlbum.cover_big
          ? String(dzAlbum.cover_xl || dzAlbum.cover_big)
          : undefined,
      album: dzAlbum.title ? String(dzAlbum.title) : undefined,
      artistId: dzArtist.id ? `dz-art-${dzArtist.id}` : undefined,
      releaseDate: dzTrack?.release_date ? String(dzTrack.release_date) : undefined,
      lyricsFound: sections.length > 0,
      lyricsSynced,
      sections,
      youtube: ytResult,
    });
  });

  // 5b. Manual Alternative Lyrics Search (find lyrics from another version, artist, or band)
  router.get('/music/lyrics-search', async (req: Request, res: Response) => {
    const rawQuery = String(req.query.q || '').trim().slice(0, 160);
    const rawTitle = String(req.query.title || '').trim().slice(0, 120);
    const rawArtist = String(req.query.artist || '').trim().slice(0, 120);
    const effectiveQuery = rawQuery || [cleanTrackTitle(rawTitle) || rawTitle, rawArtist].filter(Boolean).join(' ').trim();

    if (effectiveQuery.length < 2) {
      return res.json({ results: [] });
    }

    const searchItems = await fetchJson<
      Array<
        LrcSearchItem & {
          id?: number | string;
          albumName?: string;
          duration?: number;
        }
      >
    >(
      `https://lrclib.net/api/search?q=${encodeURIComponent(effectiveQuery)}`,
      6000
    );

    const results: Array<{
      id: string;
      trackName: string;
      artistName: string;
      albumName?: string;
      durationSec?: number;
      lyricsSynced: boolean;
      previewLines: string[];
      sections: ReturnType<typeof parsePlainLyricsToSections>;
    }> = [];
    const seen = new Set<string>();

    for (const item of searchItems || []) {
      const syncedRaw = item.syncedLyrics?.trim() || '';
      const plainRaw = item.plainLyrics?.trim() || '';
      if (!syncedRaw && !plainRaw) continue;

      const trackName = (item.trackName || rawTitle || effectiveQuery).trim();
      const artistName = (item.artistName || 'Artista desconhecido').trim();
      const dedupeKey = `${trackName.toLowerCase()}|${artistName.toLowerCase()}|${syncedRaw ? 's' : 'p'}|${(plainRaw || syncedRaw).slice(0, 60).toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const syncedSections = syncedRaw ? parseSyncedLrcToSections(syncedRaw) : [];
      const sections =
        syncedSections.length > 0
          ? syncedSections
          : parsePlainLyricsToSections(plainRaw);
      if (sections.length === 0) continue;

      const previewLines: string[] = [];
      for (const sec of sections) {
        for (const ln of sec.lines) {
          const trimmed = ln.lyrics.trim();
          if (trimmed) previewLines.push(trimmed);
          if (previewLines.length >= 3) break;
        }
        if (previewLines.length >= 3) break;
      }

      results.push({
        id: String(item.id ?? `${trackName}-${artistName}-${results.length}`),
        trackName,
        artistName,
        albumName: item.albumName ? String(item.albumName).trim() : undefined,
        durationSec:
          typeof item.duration === 'number' && Number.isFinite(item.duration) && item.duration > 0
            ? Math.round(item.duration)
            : undefined,
        lyricsSynced: syncedSections.length > 0,
        previewLines,
        sections,
      });

      if (results.length >= 12) break;
    }

    // Fallback to lyrics.ovh when user provides both title and artist and LRCLIB returned nothing
    if (results.length === 0 && rawTitle && rawArtist) {
      const ovh = await fetchJson<{ lyrics?: string }>(
        `https://api.lyrics.ovh/v1/${encodeURIComponent(rawArtist)}/${encodeURIComponent(
          cleanTrackTitle(rawTitle) || rawTitle
        )}`,
        4500
      );
      const plain = ovh?.lyrics?.trim() || '';
      const sections = plain ? parsePlainLyricsToSections(plain) : [];
      if (sections.length > 0) {
        const previewLines = sections
          .flatMap((sec) => sec.lines.map((ln) => ln.lyrics.trim()).filter(Boolean))
          .slice(0, 3);
        results.push({
          id: `ovh-${rawTitle}-${rawArtist}`,
          trackName: rawTitle,
          artistName: rawArtist,
          lyricsSynced: false,
          previewLines,
          sections,
        });
      }
    }

    res.json({ results });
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
