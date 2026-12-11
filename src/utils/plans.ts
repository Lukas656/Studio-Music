import { PlanTier } from '../types/studio';

export const PRO_WHITELIST_EMAILS = [] as const;

export function isProWhitelistedEmail(_email?: string | null): boolean {
  return false;
}

export function resolvePlanTier(
  _email?: string | null,
  _emailVerified?: boolean,
  _storedTier?: unknown
): PlanTier {
  return 'pro';
}

export function getPlanLabel(_tier?: PlanTier): string {
  return 'Synora Completo';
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

const UNLOCKED_QUOTAS: PlanQuotaConfig = {
  tier: 'pro',
  label: 'Synora Completo',
  maxPersonalPlaylists: 100,
  maxStudios: 20,
  maxMembersPerStudio: 50,
  maxPlaylistsPerStudio: 50,
  maxSessionsPerStudio: 50,
  maxAuthorialSongs: 100,
  canExportPdfOffline: true,
  canEditAdvancedNotation: true,
  canUseRehearsalTools: true,
  prioritySongRequests: false,
  canHighlightCatalog: false,
};

export const PLAN_QUOTAS: Record<PlanTier, PlanQuotaConfig> = {
  free: UNLOCKED_QUOTAS,
  pro: UNLOCKED_QUOTAS,
};

export interface PlanComparisonRow {
  feature: string;
  freeValue: string;
  proValue: string;
}

export const PLAN_COMPARISON_ROWS: PlanComparisonRow[] = [];
