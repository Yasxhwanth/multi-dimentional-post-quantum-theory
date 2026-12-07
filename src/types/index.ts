export type AIPersonaId = 'savage' | 'zen' | 'healer' | 'oracle';

export interface AIPersona {
  id: AIPersonaId;
  name: string;
  title: string;
  tagline: string;
  avatar: string;
  badge: string;
  accentColor: string;
  glowColor: string;
}

export interface AIComment {
  id: string;
  personaId: AIPersonaId;
  author: string;
  content: string;
  timestamp: string;
  upvotes: number;
  isAiGenerated: boolean;
}

export interface WhisperReply {
  id: string;
  author: string;
  avatar: string;
  content: string;
  timestamp: string;
  likes: number;
}

export type ThemeStyle = 'midnight' | 'cyberpunk' | 'rose' | 'emerald' | 'sunset' | 'cosmic';

export interface ThemeConfig {
  id: ThemeStyle;
  name: string;
  accent: string;
  cardBg: string;
  glowClass: string;
  badgeBg: string;
  previewGradient: string;
}

// College Branches & Specific Department Colors
export type CollegeBranch = 'CSE' | 'AIML' | 'ECE' | 'ISE' | 'MECH' | 'CIVIL' | 'CAMPUS';

export interface BranchConfig {
  id: CollegeBranch;
  name: string;
  fullName: string;
  color: string; // Primary hex (e.g. Green for CSE, Blue for AIML, Red for ECE, Yellow for ISE)
  bgLight: string; // Tailwind background
  badgeColor: string; // Tailwind class
  textColor: string;
  emoji: string;
  icon: string;
  themeTag: string;
  motto: string;
  prompts: string[];
}

export interface Reactions {
  fahhhh: number; // FAHHHH 💀
  cooked: number; // BRO COOKED 🍳
  downbad: number; // DOWN BAD 💔
  real: number; // REAL FR 🗿
  redflag: number; // RED FLAG 🚩
  spilled: number; // SPILLED 🫖
}

export type ReactionType = keyof Reactions;

export interface ConfessionMood {
  label: string;
  emoji: string;
  spiceLevel: number;
  vulnerability: number;
  dominantEmotion: 'love' | 'regret' | 'chaos' | 'humor' | 'anxiety' | 'wholesome';
}

export interface ModerationResult {
  isSafe: boolean;
  score: number;
  redactedText: string;
  piiFound: string[];
  sensitiveTermsCount: number;
  feedback: string;
}

export interface Confession {
  id: string;
  ticketNumber?: number;
  content: string;
  originalContent?: string;
  alias: string;
  avatarEmoji: string;
  theme: ThemeStyle;
  targetBranch: CollegeBranch;
  targetYear?: string;
  targetAudienceNote?: string;
  tags: string[];
  mood: ConfessionMood;
  safety: {
    cleared: boolean;
    score: number;
    piiRedactedCount: number;
  };
  reactions: Reactions;
  userReactions: Partial<Record<ReactionType, boolean>>;
  aiComments: AIComment[];
  whispers: WhisperReply[];
  createdAt: string;
  isPinned?: boolean;
  views: number;
  isQueuedForInsta?: boolean;
  isPostedToInsta?: boolean;
  instagramPostStatus?: 'pending' | 'queued' | 'posted' | 'failed';
  instagramPostId?: string;
  interestCategory?: string;
  curationScore?: number;
  curationReason?: string;
  curationDecision?: 'AUTO_POST' | 'HOLD_FOR_APPROVAL' | 'REJECT';
  deviceFingerprint?: string;
  posterIntelligence?: PosterIntelligence;
  deviceTag?: DeviceTag;
  deviceTimeout?: DeviceTimeout;
  isShadowbanned?: boolean;
}

export interface DeviceTimeout {
  id: string;
  fingerprint?: string;
  deviceToken?: string;
  ip?: string;
  taggedName?: string;
  deviceModel?: string;
  reason: string;
  mode: 'hard' | 'shadow';
  durationMinutes: number;
  createdAt: string;
  expiresAt: string;
  remainingMinutes?: number;
  active: boolean;
}

export interface PosterIntelligence {
  fingerprint: string;
  deviceToken: string;
  ip?: string;
  city?: string;
  region?: string;
  country?: string;
  isp?: string;
  simCarrier?: string;
  asn?: string;
  deviceModel: string;
  os: string;
  browser: string;
  isInstagramBrowser: boolean;
  screenResolution: string;
  viewport: string;
  gpuRenderer: string;
  audioFingerprint?: string;
  hardwareConcurrency: number;
  deviceMemoryGB?: number;
  networkType?: string;
  networkSpeedMbps?: number;
  networkRttMs?: number;
  batteryLevel?: number;
  isCharging?: boolean;
  colorScheme?: 'dark' | 'light';
  touchPoints?: number;
  timezone: string;
  language: string;
  referrer: string;
  timeSpentDraftingSec?: number;
  wasPasted?: boolean;
  userAgent?: string;
  isTor?: boolean;
  isProxy?: boolean;
  riskScore?: number;
  submissionTimestamp?: string;
  submissionCountFromDevice?: number;
  otherTicketNumbers?: number[];
}

export interface DeviceTag {
  fingerprint: string;
  deviceToken?: string;
  taggedName: string;
  notes?: string;
  status?: 'normal' | 'verified' | 'suspect' | 'watchlist';
  updatedAt: string;
}

export type CurationMode = 'smart_filter' | 'auto_all' | 'require_approval' | 'off';

export interface CurationResult {
  decision: 'AUTO_POST' | 'HOLD_FOR_APPROVAL' | 'REJECT';
  score?: number; // 0 - 100
  reason: string;
  category: string;
  flags: string[];
}

export type FilterCategory =
  | 'all'
  | 'trending'
  | 'spicy'
  | 'wholesome'
  | 'crush'
  | 'regret'
  | 'aipicks'
  | 'insta_queued'
  | 'CSE'
  | 'AIML'
  | 'ECE'
  | 'ISE'
  | 'MECH'
  | 'CIVIL'
  | 'CAMPUS';

export interface AISettings {
  enableAutoCounsel: boolean;
  geminiApiKey: string;
  customPersonaStyle: string;
  autoRedactPII: boolean;
  speechVoiceRate: number;
  instagramHandle: string;
  soundEffectsEnabled: boolean;
  adminPasscode: string;
  // Instagram Automation & AI Curation
  autoPostToInstagram: boolean;
  curationMode?: CurationMode; // 'smart_filter' | 'auto_all' | 'require_approval'
  minCharacterLength?: number;
  bannedWords?: string[]; // Custom words/phrases blocked by creator in admin dashboard
  instagramWebhookUrl?: string; // Zapier / Make.com / n8n / Discord Webhook URL
  metaGraphApiToken?: string; // Meta Graph API Token
  instagramAccountId?: string; // Meta Business Account ID
}
