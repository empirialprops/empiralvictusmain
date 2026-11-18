export type GiveawayType = 'THIRD_PARTY' | 'SPIN_WHEEL' | 'GAMING_TOURNAMENT';
export type GiveawayStatus = 'draft' | 'live' | 'ended';
export type GiveawayPlatform = 'DISCORD' | 'YOUTUBE' | 'TWITCH' | 'TWITTER_X' | 'INSTAGRAM' | 'TIKTOK' | 'OTHER';
export type VerificationMethod = 'DISCORD_SERVER' | 'YOUTUBE' | 'TWITCH' | 'MANUAL';
export type VerificationStatus = 'pending' | 'verified' | 'failed' | 'awaiting_review' | 'rejected';

export interface GiveawaySocialLink {
  id: string;
  platform: GiveawayPlatform;
  url: string;
  verificationMethod: VerificationMethod;
  guildId?: string;
  channelId?: string;
}

export interface GiveawayWinner {
  discordUsername: string;
  selectedAt: string;
  winnerNumber: number;
  spinId?: string;
}

export interface Giveaway {
  id: string;
  title: string;
  description: string;
  bannerUrl?: string;
  type: GiveawayType;
  status: GiveawayStatus;
  startAt: string;
  endAt: string;
  prize: string;
  socialLinks: GiveawaySocialLink[];
  entriesCount: number;
  thirdParty?: { details: string; externalLink: string; codeOrInstructions?: string };
  spinWheel?: { spinDateTime: string; timeZone: string; winnerCount: number };
  tournament?: { gameName: string; rules: string; maxParticipants?: number; acceptedProofTypes: string[] };
  winners?: GiveawayWinner[];
  createdAt?: string;
  updatedAt?: string;
}

export interface GiveawayEntry {
  id: string;
  giveawayId: string;
  userId: string;
  discordUsername: string;
  email: string;
  status: 'entered' | 'pending_review' | 'approved' | 'rejected';
  createdAt: string;
  inGameUsername?: string;
  gameUid?: string;
  proofPath?: string;
  reviewReason?: string;
  giveawayTitle?: string;
  prize?: string;
  externalLink?: string;
  fallbackDetails?: string;
  spinDateTime?: string;
  timeZone?: string;
}

export interface SocialVerification {
  id: string;
  uid: string;
  giveawayId: string;
  socialLinkId: string;
  platform: GiveawayPlatform;
  status: VerificationStatus;
  username?: string;
  proofPath?: string;
  reviewReason?: string;
  updatedAt?: string;
}

export interface GiveawayDeliveryLog {
  id: string;
  channel: 'discord' | 'email';
  userId: string;
  giveawayId: string;
  title: string;
  status: 'sent' | 'failed';
  error?: string | null;
  spinId?: string;
  createdAt?: string;
  resendStatus?: 'sent' | 'failed';
}

export const GIVEAWAY_TYPE_LABELS: Record<GiveawayType, string> = {
  THIRD_PARTY: 'Third Party',
  SPIN_WHEEL: 'Spin the Wheel',
  GAMING_TOURNAMENT: 'Tournament',
};

export const SOCIAL_PLATFORMS: GiveawayPlatform[] = [
  'DISCORD', 'YOUTUBE', 'TWITCH', 'TWITTER_X', 'INSTAGRAM', 'TIKTOK', 'OTHER',
];
