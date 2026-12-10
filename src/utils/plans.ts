import { PlanTier } from '../types/studio';

export const PRO_WHITELIST_EMAILS = ['lucassantosnasc.21@gmail.com'] as const;

export function isProWhitelistedEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (PRO_WHITELIST_EMAILS as readonly string[]).includes(normalized);
}

export function resolvePlanTier(
  email?: string | null,
  emailVerified?: boolean,
  storedTier?: unknown
): PlanTier {
  if (emailVerified && isProWhitelistedEmail(email)) {
    return 'pro';
  }
  if (storedTier === 'pro') {
    return 'pro';
  }
  return 'free';
}

export function getPlanLabel(tier: PlanTier): string {
  return tier === 'pro' ? 'Plano Pro' : 'Plano Free';
}

export interface PlanQuotaConfig {
  tier: PlanTier;
  label: string;
  maxPersonalPlaylists: number;
  maxStudios: number;
  maxMembersPerStudio: number;
  maxPlaylistsPerStudio: number;
  maxSessionsPerStudio: number;
  maxAuthorialSongs: number;
  canExportPdfOffline: boolean;
  canEditAdvancedNotation: boolean;
  canUseRehearsalTools: boolean;
  prioritySongRequests: boolean;
  canHighlightCatalog: boolean;
}

export const PLAN_QUOTAS: Record<PlanTier, PlanQuotaConfig> = {
  free: {
    tier: 'free',
    label: 'Plano Free',
    maxPersonalPlaylists: 3,
    maxStudios: 1,
    maxMembersPerStudio: 5,
    maxPlaylistsPerStudio: 1,
    maxSessionsPerStudio: 2,
    maxAuthorialSongs: 3,
    canExportPdfOffline: false,
    canEditAdvancedNotation: false,
    canUseRehearsalTools: false,
    prioritySongRequests: false,
    canHighlightCatalog: false,
  },
  pro: {
    tier: 'pro',
    label: 'Plano Pro',
    maxPersonalPlaylists: 100,
    maxStudios: 20,
    maxMembersPerStudio: 50,
    maxPlaylistsPerStudio: 50,
    maxSessionsPerStudio: 50,
    maxAuthorialSongs: 100,
    canExportPdfOffline: true,
    canEditAdvancedNotation: true,
    canUseRehearsalTools: true,
    prioritySongRequests: true,
    canHighlightCatalog: true,
  },
};

export interface PlanComparisonRow {
  feature: string;
  freeValue: string;
  proValue: string;
}

export const PLAN_COMPARISON_ROWS: PlanComparisonRow[] = [
  {
    feature: 'Reprodução em segundo plano e tela bloqueada',
    freeValue: 'Liberado',
    proValue: 'Liberado',
  },
  {
    feature: 'Busca de músicas, letras e versões (Ao Vivo / Medley)',
    freeValue: 'Ilimitada',
    proValue: 'Ilimitada',
  },
  {
    feature: 'Cifras, transposição de tom, rolagem e modo leitura',
    freeValue: 'Liberado',
    proValue: 'Liberado',
  },
  {
    feature: 'Playlists pessoais',
    freeValue: 'Até 3 playlists',
    proValue: 'Ilimitadas',
  },
  {
    feature: 'Lista de músicas do artista / banda',
    freeValue: 'Toca tudo em ordem padrão',
    proValue: 'Reordenar e salvar sequência',
  },
  {
    feature: 'Estúdios / Grupos musicais',
    freeValue: '1 Estúdio (até 5 membros)',
    proValue: 'Ilimitados (50 membros)',
  },
  {
    feature: 'Playlists do grupo e reordenação ao vivo',
    freeValue: '1 playlist por Estúdio',
    proValue: 'Ilimitadas por Estúdio',
  },
  {
    feature: 'Sessões de ensaio no Estúdio',
    freeValue: 'Até 2 sessões ativas',
    proValue: 'Ilimitadas',
  },
  {
    feature: 'Upload e publicação de músicas autorais',
    freeValue: 'Até 3 músicas autorais',
    proValue: 'Ilimitadas + destaque no catálogo',
  },
  {
    feature: 'Exportação de cifra / repertório para palco (PDF e offline)',
    freeValue: 'Plano Pro',
    proValue: 'Liberado (PDF e offline)',
  },
  {
    feature: 'Partitura, tablatura avançada e sincronização fina nota-tempo',
    freeValue: 'Visualização básica (1x)',
    proValue: 'Edição completa + velocidade (0.5x–1.25x)',
  },
  {
    feature: 'Ferramentas de ensaio (metrônomo, contagem e loop A-B)',
    freeValue: 'Plano Pro',
    proValue: 'Liberado na página da música',
  },
  {
    feature: 'Solicitação de músicas ausentes no catálogo',
    freeValue: 'Fila padrão',
    proValue: 'Fila prioritária Pro',
  },
];
