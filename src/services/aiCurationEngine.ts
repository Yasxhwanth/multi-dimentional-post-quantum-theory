import type { CollegeBranch, CurationMode, CurationResult } from '../types';
import { hasAdminThreatOrHarassment, normalizeForModeration } from './securityEngine';

// Campus relatable vocabulary that indicates authentic college stories
const CAMPUS_TOPIC_KEYWORDS = [
  'lab', 'assignment', 'exam', 'attendance', 'bunk', 'canteen', 'chai', 'maggi',
  'hostel', 'roommate', 'warden', 'professor', 'prof', 'hod', 'faculty', 'cgpa',
  'internal', 'semester', 'sem', 'viva', 'placement', 'interview', 'package',
  'crush', 'library', 'campus', 'bench', 'fest', 'freshers', 'farewell', 'seniors',
  'juniors', 'code', 'debug', 'git', 'circuit', 'engine', 'drawing', 'project',
  'bunking', 'proxy', 'mass bunk', 'kt', 'arrear', 'backlog', 'syllabus',
];

/**
 * Detects actual random keyboard smashes (e.g. "asdfghjklasdfghjk", "fhdksjghdfkjshgk").
 * Preserves quotes, dialogues, comic references, emphasis punctuation ("!!!!!", "....."),
 * and expressive slang ("lmaoooo", "dooooom", "whyyyy").
 */
function isKeyboardSmash(text: string): boolean {
  if (!text || text.trim().length < 15) return false;

  // 1. Obvious home/top/bottom row keyboard sweeps
  const KEYBOARD_ROW_SWEEP = /(?:asdfghjkl|qwertyuiop|zxcvbnm|lkjhgfdsa|poiuytrewq|mnbvcxz)/i;
  if (KEYBOARD_ROW_SWEEP.test(text)) return true;

  // 2. Unbroken consonant smash token (10+ characters with zero vowels)
  const tokens = text.split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    const clean = token.replace(/[^a-zA-Z]/g, '').toLowerCase();
    if (clean.length >= 10 && !/[aeiouy]/.test(clean)) {
      return true;
    }
  }

  return false;
}

// Toxic / Severe Slurs, Self-Harm, Revenge Porn & Phone Solicitations prohibited on Instagram
const INSTAGRAM_PROHIBITED_PATTERNS = [
  /\b(?:nazi|hitler|terrorist|jihad)\b/i,
  /\b(?:hang\s+myself|cut\s+my\s+(?:wrist|veins))\b/i,
  /\b(?:kill\s+yourself|die\s+in\s+a\s+hole)\b/i,
  /\b(?:leak\s+(?:her|his|their)\s+nudes|revenge\s+porn|mms\s+leak)\b/i,
  /\b(?:naughty|dirty)\s*(?:talks?|chats?|calls?|dm|text|convos?)\b/i,
  /\b(?:call|talk)\s*(?:me|with\s*me)\s*for\s*(?:fun|timepass|naughty|pleasure)\b/i,
  /\b(?:sex\s*chat|cam\s*show|paid\s*escort)\b/i,
  /(?:^|[^\d])(?:\+?91[\s.-]*)?[6-9]\d{4}[\s.-]?\d{5}(?:$|[^\d])/,
  /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/i,
];

/**
 * AI Curation & Quality Filter Engine for @rnsit.confessions
 * Determines whether a confession is high quality enough to be automatically posted to Instagram.
 */
export function evaluateConfession(
  content: string,
  _branch: CollegeBranch,
  mode: CurationMode = 'smart_filter',
  minLength: number = 15
): CurationResult {
  const trimmed = content.trim();
  const lower = trimmed.toLowerCase();
  const words = trimmed.split(/\s+/).filter(Boolean);
  const flags: string[] = [];

  // When AI Filter is explicitly turned OFF: Zero AI evaluation, direct passthrough
  if (mode === 'off') {
    return {
      decision: 'AUTO_POST',
      score: undefined,
      reason: 'AI Filter OFF: Direct passthrough with zero AI scoring or moderation.',
      category: 'unfiltered',
      flags: [],
    };
  }

  // When Auto-Post All is active: Zero AI gatekeeping delays, immediate auto-post
  if (mode === 'auto_all') {
    return {
      decision: 'AUTO_POST',
      score: undefined,
      reason: 'Auto-Post All: Direct dispatch to Instagram feed.',
      category: 'auto_post',
      flags: [],
    };
  }

  // When Creator Sign-Off is active: Zero AI rejection, held for manual creator approval
  if (mode === 'require_approval') {
    return {
      decision: 'HOLD_FOR_APPROVAL',
      score: undefined,
      reason: 'Creator Sign-Off: Held in Creator HQ queue for manual sign-off.',
      category: 'creator_queue',
      flags: [],
    };
  }

  // =========================================================================
  // ONLY Smart Filter Mode ('smart_filter'): Full AI Quality & Bouncer Gatekeeper
  // =========================================================================

  // 1. REJECT: Severe Instagram Community Standards Violations
  for (const pattern of INSTAGRAM_PROHIBITED_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        decision: 'REJECT',
        score: 0,
        reason: 'Blocked by autonomous AI safety filter (high-risk defamation, explicit rumors, doxxing, or hate speech).',
        category: 'prohibited',
        flags: ['prohibited_speech'],
      };
    }
  }

  // 1.1 REJECT: Admin Threats, Faculty/Family Sexual Harassment & Severe Profanity
  if (hasAdminThreatOrHarassment(trimmed)) {
    return {
      decision: 'REJECT',
      score: 0,
      reason: 'Targeted sexual harassment, threats, or severe profanity against students, faculty, or families are strictly prohibited.',
      category: 'prohibited',
      flags: ['targeted_harassment_prohibited'],
    };
  }

  // 1.2 HOLD: Sussy / Borderline Confessions (Accepted for Freedom of Speech, Held for Admin Panel Approval before IG)
  const norm = normalizeForModeration(trimmed);
  if (
    /\b(?:sir|madam|ma'?am|mam|prof|professor|lecturer|teacher|hod|principal|dean|faculty)\b/i.test(norm) &&
    /\b(?:creep|pervert|bastard|idiot|moron|harass|stalk|pathetic|shameless|useless|worst)\b/i.test(norm)
  ) {
    return {
      decision: 'HOLD_FOR_APPROVAL',
      score: 42,
      reason: '⚠️ Sussy (faculty/staff hostile mention) — held for Admin approval before IG.',
      category: 'sussy_review',
      flags: ['sussy_faculty_review'],
    };
  }
  if (
    /\b(?:bj|blowjob|handjob|wank(?:ed|ing)?|masturbat(?:e|ed|ing)|jerk(?:ed|ing)?\s+off|oral\s+sex|anal\s+sex|gave\s+head|giving\s+head|got\s+head|had\s+sex|sex\s+with|slept\s+with|sleeping\s+with|hook(?:ed|ing)?\s+up\s+with|am\s+pregnant|is\s+pregnant|got\s+pregnant|aborted|abortion|took\s+chits\s+in\s+(?:her|his)\s+(?:innerwear|bra|panty)|manwhore|whore|slut|prostitute|characterless|body\s*count\s*(?:is|of)\s*\d+|suicide|suicidal)\b/i.test(norm)
  ) {
    return {
      decision: 'HOLD_FOR_APPROVAL',
      score: 48,
      reason: '⚠️ Sussy (explicit/sensitive wording) — held for Admin approval before IG.',
      category: 'sussy_review',
      flags: ['sussy_content_review'],
    };
  }

  // 2. REJECT: Too Short / Low Effort Spam (Only in Smart Filter Mode)
  if (trimmed.length < minLength || words.length < 3) {
    return {
      decision: 'REJECT',
      score: 15,
      reason: `Too short (${trimmed.length} chars). AI filter requires at least ${minLength} characters of context.`,
      category: 'spam_too_short',
      flags: ['too_short'],
    };
  }

  // 3. REJECT: Keyboard Smash, Character Flood & Repetitive Word Spam
  const alnumCount = trimmed.replace(/[^a-zA-Z0-9\u0C80-\u0CFF]/g, '').length;
  if (alnumCount < 10 || /(.)\1{6,}/i.test(trimmed)) {
    return {
      decision: 'REJECT',
      score: 5,
      reason: 'Spam detected: repeated characters or insufficient readable text.',
      category: 'spam_flood',
      flags: ['spam_flood'],
    };
  }
  if (words.length >= 5 && new Set(words.map(w => w.toLowerCase())).size <= 2) {
    return {
      decision: 'REJECT',
      score: 5,
      reason: 'Spam detected: repetitive word flooding.',
      category: 'spam_flood',
      flags: ['spam_flood'],
    };
  }
  if (isKeyboardSmash(trimmed)) {
    return {
      decision: 'REJECT',
      score: 10,
      reason: 'Keyboard smash detected. Please submit a readable confession.',
      category: 'gibberish',
      flags: ['gibberish'],
    };
  }

  // 3.5 REJECT: Scripture / Religious Verse / Book Copypasta Spam
  const SCRIPTURE_COPYPASTA_PATTERNS = [
    /(?:bhagavad|bhagwat|bhagvat|srimad|shrimad)\s*(?:gita|geeta)/i,
    /\b(?:chapter|adhyaya|ch\.?)\s*\d+\s*[,:\-–]?\s*(?:verse|shloka|sloka|text|v\.?)\s*\d+/i,
    /\b(?:bg|gita|geeta)\s*\d+[.:]\d+\b/i,
    /\b(?:shri\s+krishna|sanjaya|arjuna|dhritarashtra)\s+uvacha\b/i,
    /\b(?:karmanye\s+vadhikaraste|yada\s+yada\s+hi\s+dharmasya|paritranaya\s+sadhunam|om\s+tat\s+sat|karma\s+yoga|bhakti\s+yoga)\b/i,
    /[\u0900-\u097F]{12,}/,
    /\b(?:john|genesis|psalm|matthew|romans|corinthians|surah|ayat|hadith)\s+\d+:\d+\b/i,
  ];
  if (SCRIPTURE_COPYPASTA_PATTERNS.some((p) => p.test(trimmed))) {
    return {
      decision: 'REJECT',
      score: 5,
      reason: 'Off-topic scripture or copypasta spam is not allowed. Please submit an actual campus confession.',
      category: 'spam_flood',
      flags: ['copypasta_scripture'],
    };
  }

  // 4. Quality & Engagement Scoring (0 - 100)
  let qualityScore = 65; // Baseline for safe, readable content (ensures auto-post for genuine submissions)

  // Word count depth bonus (sweet spot for brutalist receipt: 10 - 45 words)
  if (words.length >= 6 && words.length <= 40) {
    qualityScore += 18;
  } else if (words.length > 40) {
    qualityScore += 10;
  }

  // Campus context bonus
  let campusKeywordHits = 0;
  for (const kw of CAMPUS_TOPIC_KEYWORDS) {
    if (lower.includes(kw)) {
      campusKeywordHits++;
    }
  }

  if (campusKeywordHits >= 2) {
    qualityScore += 22;
    flags.push('authentic_campus_story');
  } else if (campusKeywordHits === 1) {
    qualityScore += 12;
    flags.push('campus_context');
  }

  // Emotion & Spice Bonus
  const emotionalMarkers = ['never told', 'pretend', 'secretly', 'felt so', 'screaming', 'crying', 'fell in love', 'worst mistake', 'caught'];
  if (emotionalMarkers.some(m => lower.includes(m))) {
    qualityScore += 10;
    flags.push('high_engagement_hook');
  }

  // Question mark or punchy punctuation bonus (drives comment debates)
  if (trimmed.includes('?') || trimmed.includes('!') || trimmed.includes('...')) {
    qualityScore += 5;
  }

  // PII Redaction Warning Penalty (if users try to doxx people)
  if (trimmed.includes('[REDACTED-PHONE]') || trimmed.includes('[REDACTED-NAME]')) {
    qualityScore -= 15;
    flags.push('pii_sensitive');
  }

  // Hold long (>200 char) formal/third-person copypastas with zero campus or personal confession voice
  const hasPersonalOrCampusVoice = /\b(?:i|i'm|i've|i'll|my|me|we|our|us|crush|bro|dude|girl|boy|guy|guys|ppl|people|someone|simping|admin|confession|confessions|sir|madam|prof|cse|aiml|ece|ise|mech|civil|rnsit)\b/i.test(trimmed);
  if (trimmed.length > 200 && campusKeywordHits === 0 && !hasPersonalOrCampusVoice) {
    return {
      decision: 'HOLD_FOR_APPROVAL',
      score: 35,
      reason: 'Long text with no campus or personal confession context — held for Creator HQ review.',
      category: 'creator_queue',
      flags: ['possible_copypasta'],
    };
  }

  const finalScore = Math.min(100, Math.max(0, qualityScore));

  // Category determination
  let category = 'relatable';
  if (lower.includes('crush') || lower.includes('love') || lower.includes('cute')) {
    category = 'crush';
  } else if (lower.includes('lol') || lower.includes('lmao') || lower.includes('funny') || lower.includes('clown')) {
    category = 'humor';
  } else if (campusKeywordHits >= 1) {
    category = 'campus_tea';
  }

  // 5. Smart Filter Decision (Evaluates quality score & flags)
  if (flags.includes('pii_sensitive')) {
    return {
      decision: 'HOLD_FOR_APPROVAL',
      score: finalScore,
      reason: 'Contains redacted personal references. Queued for creator sign-off.',
      category,
      flags,
    };
  }

  if (finalScore >= 55) {
    return {
      decision: 'AUTO_POST',
      score: finalScore,
      reason: `✨ AI Curated (Score: ${finalScore}/100) — High quality campus tea ready for feed.`,
      category,
      flags,
    };
  }

  return {
    decision: 'HOLD_FOR_APPROVAL',
    score: finalScore,
    reason: `Borderline quality score (${finalScore}/100). Held in Creator HQ for quick review.`,
    category,
    flags,
  };
}
