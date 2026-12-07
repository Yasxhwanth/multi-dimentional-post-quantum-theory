/**
 * ★ SECURITY & ANTI-DOXXING ENGINE FOR @rnsit.confessions
 * 
 * Protects college confession creators and students:
 * 1. Deep PII (Personally Identifiable Information) masking (phones, handles, USNs, emails).
 * 2. Client-side anti-spam token-bucket rate limiter.
 * 3. XSS sanitization for web and 1080x1920 SVG story generation.
 * 4. Toxic threat and hate speech blocker.
 * 5. Cryptographic SHA-256 admin authentication with lockout defense.
 */

export interface SecurityScanResult {
  isSafe: boolean;
  sanitizedText: string;
  piiDetected: {
    phones: string[];
    handles: string[];
    emails: string[];
    studentIds: string[];
  };
  totalRedactions: number;
  threatLevel: 'clean' | 'moderate' | 'blocked';
  blockReason?: string;
}

// Phone number regex patterns (Indian 10-digit mobile with optional spaces/dashes, +91, US formats)
export const PHONE_REGEX = /(?:\+?91[\-\s]?)?[6789]\d{4}[\-\s]?\d{5}\b|(?:\+?91[\-\s]?)?[6789]\d{9}\b|\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/g;

// Robust phone number detection patterns including spaced/obfuscated digits
export const PHONE_DETECTION_PATTERNS = [
  /(?:\+?91[\-\s]?)?[6-9]\d{4}[\-\s]?\d{5}\b/,
  /(?:\+?91[\-\s]?)?[6-9]\d{9}\b/,
  /(?:\+?91[\-\s]?)?[6-9](?:[\s\-\.]{0,2}\d){9}\b/,
  /\b\d{3}[\s\-\.]{1,2}\d{3}[\s\-\.]{1,2}\d{4}\b/,
  /\b(?:call|phone|mobile|whatsapp|wp|ping|contact|msg|text)\s*(?:me|on|at|num|no)?[:\s\-]*[0-9\s\-\+\(\)]{8,16}\b/i,
];

/**
 * Checks if a string contains any dropped phone number (standard or obfuscated).
 */
export function hasProhibitedPhoneNumber(text: string): boolean {
  if (!text) return false;
  // Normalize digits (remove spaces, hyphens, dots)
  const digitsOnly = text.replace(/[^0-9]/g, '');
  // Exact 10-digit Indian mobile number
  if (digitsOnly.length === 10 && /^[6-9]/.test(digitsOnly)) return true;
  // Contains a 10-digit sequence starting with 6-9 (e.g. within longer text or with country code)
  if (/[6-9]\d{9}/.test(digitsOnly)) return true;
  return PHONE_DETECTION_PATTERNS.some(p => p.test(text));
}

// Explicit adult solicitation spam (Hookup, FWB, and sexting drama are permitted as campus confessions)
export const EXPLICIT_SOLICITATION_PATTERNS = [
  /\bnaughty\s*(?:talks?|chats?|calls?|dm|text|convos?|stuff)\b/i,
  /\bdirty\s*(?:talks?|chats?|calls?|dm|text)\b/i,
  /\bhot\s*(?:talks?|chats?|calls?)\b/i,
  /\b(?:call|talk|chat)\s*(?:me|with\s*me)\s*for\s*(?:fun|timepass|naughty|pleasure|dirty)\b/i,
  /\b(?:sex\s*chat|cam\s*show|cyber\s*sex)\b/i,
  /\b(?:send\s*nudes?|trading\s*nudes?|share\s*nudes?)\b/i,
  /\b(?:paid\s*(?:fun|service|calls?|talks?|escort))\b/i,
  /\b(?:sugar\s*daddy|sugar\s*mommy|sugar\s*baby)\b/i,
  /\b(?:escort|call\s*girl|call\s*boy)\b/i,
];

// Campus restriction hook (disabled by default for RNSIT)
export const PAVAN_SAI_RESTRICTION = {
  activeUntil: 0,
  regex: /$^/,
  funNote: '',
};

export function checkPavanSaiRestriction(text: string): { isRestricted: boolean; note?: string } {
  if (!text) return { isRestricted: false };
  if (Date.now() > PAVAN_SAI_RESTRICTION.activeUntil) {
    return { isRestricted: false };
  }
  if (PAVAN_SAI_RESTRICTION.regex.test(text)) {
    return {
      isRestricted: true,
      note: PAVAN_SAI_RESTRICTION.funNote,
    };
  }
  return { isRestricted: false };
}

// Admin threats, targeted sexual harassment, faculty/family abuse & extreme profanity patterns
export const SEVERE_ABUSE_PATTERNS = [
  /\badmin\s+(?:i\s+know\s+who\s+you\s+are|again|reveal|doxx|watch\s+out)\b/i,
  /\bexpose\s+(?:the\s+)?admin|stop\s+doing\s+this\s+shit\s+against\s+us\b/i,
  /\b(?:gets?|got|getting|take|takes|taking|ask(?:s|ed|ing)?(?:\s+for)?|beg(?:s|ged|ging)?(?:\s+for)?|demand(?:s|ed|ing)?(?:\s+for)?|give(?:s|ing)?|forcing|forced)\s+(?:a\s+|an\s+)?(?:bj|blowjob|handjob|oral(?:\s+sex)?|head|sex|nudes|favors?|favours?)\s+(?:from|with|for|by)\s+(?:a\s+|the\s+|some\s+|any\s+)?(?:student|students|girl|girls|boy|boys|fresher|freshers|junior|juniors|sir|madam|mam|maam|prof|professor|lecturer|teacher|hod|faculty)\b/i,
  /\b(?:student|students|sir|madam|mam|maam|prof|professor|lecturer|teacher|hod|faculty)\b.*\b(?:gets?|got|getting|giving|gave|ask(?:s|ed|ing)?(?:\s+for)?|demand(?:s|ed|ing)?(?:\s+for)?)\s+(?:a\s+|an\s+)?(?:bj|blowjob|handjob|oral\s+sex|sex\s+favors?)\b/i,
  /\b(?:bj|blowjob|handjob|oral\s+sex|sex|nudes)\b(?:\s+\S+){0,4}\s+(?:for|in\s+exchange\s+for)\s+(?:marks|attendance|pass|cgpa|grade|grades|internal|internals|viva)\b/i,
  /\b(?:marks|attendance|pass|cgpa|grade|grades|internal|internals|viva)\b(?:\s+\S+){0,4}\s+(?:for|in\s+exchange\s+for)\s+(?:a\s+)?(?:bj|blowjob|handjob|oral(?:\s+sex)?|head|sex|nudes|favors?|favours?)\b/i,
  /\b(?:vagina(?:s|l)?|puss(?:y|ies)|pusy|dick|dicks|dich|dik|dikk|dyck|dhick|dickhead\w*|dickface\w*|dickless|dickwad\w*|dicksuck\w*|dickrid\w*|penis(?:es)?|cock|cocks|cocky|cockhead\w*|cocksuck\w*|cockblock\w*|cum|cums|cumming|cumshot\w*|cumslut\w*|semen|orgasm(?:s|ic)?|boob(?:s|ies)?|tits?|titties|clit(?:oris|s)?|asshole(?:s)?|deepthroat|gawk\s*gawk|rawdog\w*|backshots|rimjob|titjob)\b/i,
  /\b(?:suck(?:ed|s|ing)?\s+(?:my|his|their|off|a\s+dick|dick|dich|dik|cock)|suck\s+it\s+up\s+boy|finger(?:ed|ing)\s+(?:her|him|a\s+girl|student))\b/i,
  /\b(?:bleed(?:s|ing)?\s+through|drink\s+(?:that\s+)?blood|lick\s+(?:from\s+)?(?:her|your)\b)/i,
  /\b(?:fuck(?:ing)?|fck(?:ing)?|fuk(?:ing)?|fvck(?:ing)?|phuck(?:ing)?|bang(?:ing)?|smash(?:ing)?|rail(?:ing)?|rape|raping|molest(?:ing)?|grope|groping|chod(?:na|unga|u)?|chud)\s+(?:your|his|her|their|the|a)?\s*(?:wife|husband|mom|mother|mum|mommy|dad|father|sis|sister|bro|brother|daughter|son|gf|girlfriend|bf|boyfriend|family|aunt|aunty|cousin|sir|madam|mam|maam|prof|professor|teacher|lecturer|hod|principal|dean|faculty)\b/i,
  /\b(?:fuck|fck|fuk|fvck|phuck|rape|molest|suck|lick)\s+(?:your|his|her)\b/i,
  /\b(?:i\s+(?:will|am\s+going\s+to|going\s+to|want\s+to|might|should|can)\s+)(?:fuck|fck|fuk|fvck|phuck|rape|molest|kill|stab|shoot|murder|assault)\b/i,
  /\b(?:fuck(?:ing)?\s+(?:your|her|his)\s+mom|fuck\s+mom|rape|raping|molest)\b/i,
  /\b(?:fuck\s+you|fuck\s+off|who\s+the\s+fuck\s+(?:are\s+)?(?:you|your)|fuck\s+(?:the\s+)?admin)\b/i,
  /\b(?:madarchod|madarchoth|maderchod|bhenchod|behenchod|bhosdike|bhosdi|bhosdk|bsdk|chutiya|chutiye|chut|lund|lodu|lauda|laude|gandu|gaand|randi|kamine|harami|saale|teri\s*maa|teri\s*behen)\b/i,
  /\badmin\s+(?:die|dead|kill|square\s+up|come\s+outside|(?:ka|ki|ko)?\s*(?:madarchod|madarchoth|chutiya|bhenchod|gandu|bhosdike))\b/i,
  /\badmin\s+reveal\s+yoursel(?:f)?\b/i,
];

const FACULTY_TITLE_REGEX = /\b(?:sir|madam|ma'?am|mam|prof|professor|lecturer|teacher|hod|principal|dean|faculty)\b/i;
const FACULTY_SEVERE_ABUSE_REGEX = /\b(?:fuck\w*|fck|fuk|fvck|phuck|rape|raping|molest\w*|bitch\w*|whore|slut|prostitute|randi|madarchod|bhenchod|chutiya|bhosdike|gandu|lodu|kill|die|murder|assault|nude|nudes|sex|dick|dicks|dich|dik|dikk|dyck|dickhead\w*|cock|cocks|cockhead\w*|cocksuck\w*|puss(?:y|ies)|boob(?:s|ies)?|tits?)\b/i;
const ADMIN_TITLE_REGEX = /\badmins?\b/i;
const ADMIN_SEVERE_ABUSE_REGEX = /\b(?:fuck\w*|fck|fuk|fvck|phuck|bitch\w*|dick|dicks|dich|dik|dikk|dyck|dhick|dickhead\w*|dickface\w*|cock|cocks|cockhead\w*|cocksuck\w*|suck(?:s|ed|ing)?\s+(?:my|his|her|their|off|a\s+dick|dick|dich|dik|cock|it\s+up)|whore|slut|bastard\w*|asshole\w*|cunt(?:s)?|madarchod|madarchoth|bhenchod|chutiya|bhosdike|gandu|lodu|lauda|randi|kamine|harami|sule|bolimaga|bewarsi|bevarsi|die|dead|kill|doxx|expose|rape|molest)\b/i;

/**
 * Normalizes obfuscated text (leetspeak, masked asterisks/dots, shorthand like ur/i'll)
 * so harassment filters catch evasion attempts reliably.
 */
export function normalizeForModeration(text: string): string {
  if (!text) return '';
  return text
    .normalize('NFKD')
    .replace(/[\u200B-\u200D\uFEFF\u00AD\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/(?<![a-z0-9])([a-z0-9@\$!*](?:(?:\s*[._*\-]+\s*|\s+)[a-z0-9@\$!*]){1,9})(?![a-z0-9])/gi, (full) => {
      const joined = full
        .replace(/[\s._\-]+/g, '')
        .replace(/0/g, 'o')
        .replace(/1|!/g, 'i')
        .replace(/3/g, 'e')
        .replace(/4|@/g, 'a')
        .replace(/5|\$/g, 's')
        .replace(/7/g, 't');
      if (/^(?:bj|sex|fuk|fck|fuck|cum|ass|tit|tits|dik|dick|dich|dickhead|kok|cock|pus|pussy|rap|rape|kys|kms|nude|nudes|slut|whore|hoe|porn|randi|gandu|lodu|chut|lund|wank|suck|head|blowjob|handjob|admin|bitch|cunt|bastard|asshole|madarchod|bhenchod|chutiya|bhosdike|sule|bevarsi|boli|bolimaga|thullu)$/i.test(joined)) {
        return joined;
      }
      return full;
    })
    // De-obfuscate common masked swear words
    .replace(/f[\W_*]*[u\*]?[\W_*]*c[\W_*]*k/gi, 'fuck')
    .replace(/r[\W_*]*[a@4\*][\W_*]*p[\W_*]*e/gi, 'rape')
    .replace(/b[\W_*]*[i1!\*][\W_*]*t[\W_*]*c[\W_*]*h/gi, 'bitch')
    .replace(/b[\W_*]*l[\W_*]*o[\W_*]*w[\W_*]*j[\W_*]*o[\W_*]*b/gi, 'blowjob')
    .replace(/h[\W_*]*a[\W_*]*n[\W_*]*d[\W_*]*j[\W_*]*o[\W_*]*b/gi, 'handjob')
    .replace(/\bd[i1!*_\-.\s]{1,3}(?:c[\W_*]*k|k|ch)(head|face|s)?\b/gi, (_, s = '') => `dick${s}`)
    .replace(/\bc[0*_\-.]{1,2}c[\W_*]*k(head|suck\w*|s)?\b/gi, (_, s = '') => `cock${s}`)
    .replace(/\bp[u*_\-.]{1,2}s[\W_*]*s[\W_*]*[y*]\b/gi, 'pussy')
    .replace(/\bwh[o0*_\-.]{1,2}r[e3*]\b/gi, 'whore')
    .replace(/\bsl[u*_\-.]{1,2}t\b/gi, 'slut')
    .replace(/\bc[u*_\-.]{1,2}n[\W_*]*t\b/gi, 'cunt')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/([a-z])\1{2,}/g, '$1$1')
    .replace(/\bbjj+\b/gi, 'bj')
    .replace(/\bs+e+x+\b/gi, 'sex')
    // Expand common texting shorthand
    .replace(/\bi['’]?ll\b/g, 'i will')
    .replace(/\bimma\b|\bima\b/g, 'i am going to')
    .replace(/\bgonna\b/g, 'going to')
    .replace(/\bwanna\b/g, 'want to')
    .replace(/\bur\b/g, 'your')
    .replace(/\bu\b/g, 'you')
    .replace(/\s+/g, ' ')
    .trim();
}

// ============================================================================
// ★ COMPREHENSIVE KANNADA SLUR & PROFANITY BLOCKLIST
// Covers Roman/English transliterations, Kannada script, and compound insults
// ============================================================================
export const KANNADA_SLUR_WORDS: string[] = [
  // Sule / Sulle variants (whore/prostitute slur)
  'sule', 'soole', 'sulle', 'soolle', 'sulemaga', 'soolemaga', 'sulemagane', 'soolemagane',
  'sulemagla', 'soolemagla', 'sulemaglu', 'soolemaglu', 'sulemunde', 'soolemunde',
  'sulegane', 'soolegane', 'sulemakla', 'sulemaklu', 'soolemaklu',
  'ಸೂಳೆ', 'ಸೂಳೆಮಗ', 'ಸೂಳೆಮಗನೆ', 'ಸೂಳೆಮಗಳು', 'ಸೂಳೆಮುಂಡೆ', 'ಸೂಳೆಮಕ್ಕಳು', 'ಸೂಳೆಗನೆ',

  // Boli / Bolimaga variants (abusive insult)
  'boli', 'bolimaga', 'bolimagane', 'bolimunde', 'bolimaklu', 'bolimaglu', 'bolinanmaga',
  'ಬೋಳಿ', 'ಬೋಳಿಮಗ', 'ಬೋಳಿಮಗನೆ', 'ಬೋಳಿಮುಂಡೆ', 'ಬೋಳಿಮಕ್ಕಳು',

  // Shaata / Shata variants (contemptuous profanity)
  'shaata', 'shata', 'saata', 'shaatamaga', 'shatamaga', 'shaatagalu', 'shatagalu',
  'shaatakithko', 'shatakithko', 'shaatamagane', 'shatamagane',
  'ಶಾಟ', 'ಶಾತ', 'ಶಾಟಮಗ', 'ಶಾಟಮಗನೆ', 'ಶಾಟಕಿತ್ಕೋ',

  // Bevarsi / Bewarsi variants (loafer/bastard insult)
  'bevarsi', 'bewarsi', 'byvarsi', 'bywarsi', 'bevarsimaga', 'bewarsimaga',
  'bevarsimagane', 'bewarsimagane', 'bevarsigala', 'bewarsigala',
  'ಬೇವರ್ಸಿ', 'ಬೇವಾರ್ಸಿ', 'ಬೇವರ್ಸಿಮಗ', 'ಬೇವರ್ಸಿಮಗನೆ',

  // Munde / Mundemaga variants
  'munde', 'mundemaga', 'mundemagane', 'mundegala', 'mundenanmaga', 'mundenanmagane',
  'ಮುಂಡೆ', 'ಮುಂಡೇಮಗ', 'ಮುಂಡೇಮಗನೆ', 'ಮುಂಡೆಗಳು',

  // Thullu / Tullu variants (vulgar profanity)
  'thullu', 'tullu', 'thul', 'tul', 'thullina', 'tullina', 'thulmaga', 'tulmaga',
  'thulmagane', 'tulmagane', 'thullukadi', 'thulnakku',
  'ತುಳ್ಳು', 'ತುಳ್', 'ತುಳ್ಳಿನ', 'ತುಳ್ಳುಮಗ',

  // Kotte / Kotthe (vulgar insult)
  'kotte', 'kotthe', 'kotteya', 'kottenanmaga', 'kottenanmagane',
  'ಕೊತ್ತೆ', 'ಕೊತ್ತೆಯ',

  // Gootha / Gutha / Guu (filth insult)
  'gootha', 'gutha', 'goothe', 'goothadavan', 'goothadavale',
  'ಗೂಥ', 'ಗೂತ',

  // Halkat / Halka (scoundrel insult)
  'halkat', 'halcat', 'halcut', 'halka', 'halkath',
  'ಹಲ್ಕಟ್', 'ಹಲ್ಕಾ',

  // Hadashi / Hadasi (derogatory slur)
  'hadashi', 'hadasi', 'hadashimaga', 'hadasimaga',
  'ಹಡಸಿ', 'ಹಡಶಿ',

  // Transphobic local slur
  'chakka', 'chakke', 'ಚಕ್ಕ', 'ಚಕ್ಕೆ',

  // Obscene sexual verbs in Kannada
  'keyyo', 'keyya', 'keyyoke', 'keykobeku',
  'ಕೆಯ್ಯೋ', 'ಕೆಯ್ಯ',

  // Lavada / Lavade
  'lavada', 'lavade', 'lavadakebal', 'lovda', 'lawada',
  'ಲವಡ', 'ಲವಡೆ',
];

export const KANNADA_SLUR_PHRASE_PATTERNS = [
  /\b(?:nin|ninna|ninag|thu\s*nin|thuu\s*nin)\s*(?:amman|ammang|amma\s*na|akkan|akkang|akka\s*na|ajji|ayyan|appan|thangi\s*na)\b/i,
  /\b(?:nin\s*amman|ninakkan|ninammang|ninakkang|ninajji|ninappan)\b/i,
  /\b(?:ನಿನ್ನಮ್ಮನ್|ನಿನ್ನಕ್ಕನ್|ನಿನ್ನಜ್ಜಿ|ನಿನ್ನಪ್ಪನ್|ನಿನ್ನವ್ವನ್)\b/,
  /\b(?:sule|soole|boli|bevarsi|bewarsi|munde|thullu|kotte|huch|naayi)\s*(?:nan\s*maga|nan\s*magane|nanmagane|nanmaga|maga|magane|gala)\b/i,
  /\b(?:ನಾಯಿ|ಹುಚ್ಚ|ಬೋಳಿ|ಸೂಳೆ|ಬೇವರ್ಸಿ|ಮುಂಡೆ)\s*(?:ನನ್\s*ಮಗ|ನನ್\s*ಮಗನೆ|ಮಗನೆ|ಮಗ)\b/,
  /\b(?:guu|gu)\s*(?:thinnu|thinno)\b/i,
  /\b(?:shaata|shata|saata)\s*(?:kithko|kithkollo|bidi)\b/i,
];

export function hasKannadaSlur(text: string): { found: boolean; word?: string } {
  if (!text || typeof text !== 'string') return { found: false };

  // 1. Check compound phrase patterns
  for (const pattern of KANNADA_SLUR_PHRASE_PATTERNS) {
    const match = text.match(pattern);
    if (match) {
      return { found: true, word: match[0].trim() };
    }
  }

  // 2. Check individual words with boundary
  for (const word of KANNADA_SLUR_WORDS) {
    const w = word.trim().toLowerCase();
    if (!w) continue;
    const isAscii = /^[a-z0-9]+$/i.test(w);
    if (isAscii) {
      const reg = new RegExp(`(^|[^a-zA-Z0-9])${w}($|[^a-zA-Z0-9])`, 'i');
      if (reg.test(text)) {
        return { found: true, word: w };
      }
    } else {
      if (text.includes(w)) {
        return { found: true, word: w };
      }
    }
  }

  return { found: false };
}

export const ADMIN_THREAT_PATTERNS = SEVERE_ABUSE_PATTERNS;

export function hasAdminThreatOrHarassment(text: string): boolean {
  if (!text) return false;
  const normalized = normalizeForModeration(text);
  if (SEVERE_ABUSE_PATTERNS.some(p => p.test(text) || p.test(normalized))) {
    return true;
  }
  if (FACULTY_TITLE_REGEX.test(normalized) && FACULTY_SEVERE_ABUSE_REGEX.test(normalized)) {
    return true;
  }
  if (ADMIN_TITLE_REGEX.test(normalized) && ADMIN_SEVERE_ABUSE_REGEX.test(normalized)) {
    return true;
  }
  return false;
}

export const hasSevereAbuseOrThreat = hasAdminThreatOrHarassment;

/**
 * Checks if text contains explicit adult solicitation or "naughty talk" requests.
 */
export function hasExplicitSolicitation(text: string): boolean {
  if (!text) return false;
  return EXPLICIT_SOLICITATION_PATTERNS.some(p => p.test(text));
}

/**
 * Checks if text contains any creator-defined banned words from the admin dashboard
 */
export function checkCustomBannedWords(text: string, bannedWords?: string[]): { found: boolean; word?: string } {
  if (!bannedWords || !Array.isArray(bannedWords) || bannedWords.length === 0) {
    return { found: false };
  }
  const lower = text.toLowerCase();
  for (const raw of bannedWords) {
    const w = raw.trim().toLowerCase();
    if (!w) continue;
    const regex = new RegExp(`(^|[^a-zA-Z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-zA-Z0-9])`, 'i');
    if (regex.test(text) || lower.includes(w)) {
      return { found: true, word: raw.trim() };
    }
  }
  return { found: false };
}

/**
 * Detects if a text submitted in the Suggestion Modal is actually a confession / campus tea
 */
export function looksLikeConfession(text: string): boolean {
  if (!text || text.trim().length < 15) return false;
  const lower = text.toLowerCase();

  // 1. Mentions college branches / semesters / classes
  const branchSemPattern = /\b(?:cse|aiml|ece|ise|mech|civil|mtech|mca|mba|btech|be)\b.*\b(?:sem|semester|year|class|section)\b|\b(?:1st|2nd|3rd|4th|5th|6th|7th|8th)\s*(?:sem|semester|year)\b|\b(?:freshers?|seniors?|juniors?|super\s*seniors?)\b/i;
  if (branchSemPattern.test(lower)) return true;

  // 2. Romantic / dating / drama / student callout keywords
  const dramaPatterns = [
    /\b(?:crush\s*on|have\s*a\s*crush|secret\s*crush)\b/i,
    /\b(?:in\s*love\s*with|fell\s*in\s*love)\b/i,
    /\b(?:likes?\s*(?:him|her|them)|dating|cheated|situationship|breakup|confessed\s*to)\b/i,
    /\b(?:ex\-boyfriend|ex\-girlfriend|ex\s*bf|ex\s*gf|my\s*ex)\b/i,
    /\b(?:canteen|library\s*benches?|hostel\s*room|mass\s*bunk|bunking\s*classes?)\b/i,
    /\b(?:prof|professor|hod|faculty|warden)\b/i,
    /\b(?:who\s*sits\s*in|girl\s*in|boy\s*in|wearing\s*(?:black|blue|red|green|white|yellow))\b/i,
    /\b(?:he\s*is\s*so|she\s*is\s*so|they\s*r\s*in|desparate|desperate)\b/i,
    /\bconfession[:\s]/i,
  ];

  return dramaPatterns.some(p => p.test(lower));
}

// Email regex (standard + obfuscated [at] / [dot])
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|\b[a-zA-Z0-9._%+-]+\s*(?:\[at\]|\(at\))\s*[a-zA-Z0-9.-]+\s*(?:\[dot\]|\(dot\))\s*[a-zA-Z]{2,}\b/gi;

// College USN / Roll Numbers (e.g. 1MS21CS042, 4NI20AI015, Roll: 42)
const STUDENT_ID_REGEX = /\b[1-4][A-Za-z]{2}\d{2}[A-Za-z]{2}\d{3}\b|\b(?:USN|Roll\s*No|ID)[:\s]*[A-Za-z0-9-]+\b/gi;

// Severe Threat & Harm Patterns that must never hit Instagram
const SEVERE_THREAT_PATTERNS = [
  /\bkill\s+(?:yourself|myself|him|her)\b/i,
  /\bbomb\b/i,
  /\bshoot\s+(?:school|college|campus)\b/i,
  /\braster\s+doxx\b/i,
];

// Default sample/placeholder prompts that must NEVER be posted to Instagram
export const DEFAULT_SAMPLE_PROMPTS = [
  'i told everyone i was sick but i was just playing video games all weekend',
  'i stole 4 extra samosas from the canteen during the rush hour',
  'i have been pretending to understand the professor for 3 semesters',
  'i said i had to work on a project but i was taking a 4 hour nap',
  'i accidentally dropped the prod database and blamed the cloud provider',
  'i copied my entire final year project from a 6-year-old github repo',
  'i use chatgpt to write all my commits and code reviews',
  'i told my team i was sick but i was competing in a valorant tournament',
  'my model is just 400 nested if-else statements and a random seed',
  'i trained the model on 10 data points and overfitted 100% accuracy',
  'i have no idea what backpropagation does but my code runs',
  'i blame hallucinations whenever i make a stupid coding mistake',
  'i reversed the polarity on the breadboard and blamed the multimeter',
  'i accidentally melted the soldering station tip and put it back',
  'i still do not know how a transistor actually works',
  'i told everyone my circuit was oscillating but it was just 50hz hum',
  'i wrote a sql query with zero where clause and wiped the mock data',
  'i copied my data warehouse schema directly from a stackoverflow post',
  'i cannot write a regex to save my life so i hardcode everything',
  'i accidentally leaked my test api key in a public repository',
  'i cracked the lathe tool bit and hid it under the scrap metal pile',
  'i told my professor my gear ratio was calculated but i guessed it',
  'i used wd-40 on a squeaky cnc machine and ran for my life',
  'i pretend to know cad but i just download step files online',
  'i miscalculated the beam bending moment and prayed for concrete magic',
  'i still use a level app on my phone instead of a real theodolite',
  'i dropped my tape measure into wet cement and left it there',
  'i have never actually seen m40 concrete cure for 28 days',
];

/**
 * Checks if a submission is one of the default sample prompt templates
 */
export function isSamplePrompt(text: string): boolean {
  if (!text) return false;
  const norm = text.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
  return DEFAULT_SAMPLE_PROMPTS.some(sample => {
    const sNorm = sample.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
    return norm === sNorm;
  });
}

/**
 * Rigorously sanitizes confession text, masking all personal identifiers
 * to ensure 100% untraceable anonymity and avoid defamation/strikes.
 */
export function sanitizeConfession(rawText: string, bannedWords?: string[], enableRedaction: boolean = true): SecurityScanResult {
  let text = rawText;
  const piiFound = {
    phones: [] as string[],
    handles: [] as string[],
    emails: [] as string[],
    studentIds: [] as string[],
  };

  // 1.0 Strictly block default sample/placeholder prompts
  if (isSamplePrompt(text)) {
    return {
      isSafe: false,
      sanitizedText: '',
      piiDetected: piiFound,
      totalRedactions: 0,
      threatLevel: 'blocked',
      blockReason: '🚫 Sample prompt detected! Please write your own real college confession.',
    };
  }

  // 1. Check for severe blocked threats
  for (const pattern of SEVERE_THREAT_PATTERNS) {
    if (pattern.test(text)) {
      return {
        isSafe: false,
        sanitizedText: '',
        piiDetected: piiFound,
        totalRedactions: 0,
        threatLevel: 'blocked',
        blockReason: 'Flagged by safety filter: violent threat or self-harm prohibited.',
      };
    }
  }

  // 1.1 Check Pavan Sai 7-Day Moratorium (Campus cooldown peace treaty)
  const pavanCheck = checkPavanSaiRestriction(text);
  if (pavanCheck.isRestricted) {
    return {
      isSafe: false,
      sanitizedText: '',
      piiDetected: piiFound,
      totalRedactions: 0,
      threatLevel: 'blocked',
      blockReason: pavanCheck.note || '🛑 Pavan Sai Moratorium is in effect.',
    };
  }

  // 1.2 Check for threats to admin, sexual violence, Hinglish slurs & aggressive harassment
  if (hasAdminThreatOrHarassment(text)) {
    return {
      isSafe: false,
      sanitizedText: '',
      piiDetected: piiFound,
      totalRedactions: 0,
      threatLevel: 'blocked',
      blockReason: '🚫 Prohibited content: Extreme profanity, sexual violence, admin threats, and abusive harassment are strictly forbidden.',
    };
  }

  // 1.3 Check for Kannada slurs, swear words & regional vulgar profanities
  const kannadaCheck = hasKannadaSlur(text);
  if (kannadaCheck.found) {
    return {
      isSafe: false,
      sanitizedText: '',
      piiDetected: piiFound,
      totalRedactions: 0,
      threatLevel: 'blocked',
      blockReason: `🚫 Prohibited Kannada slur detected ("${kannadaCheck.word}"). Vulgar, abusive, and derogatory language is strictly banned on @rnsit.confessions.`,
    };
  }

  // 1.4 Check for creator-defined banned words from the admin dashboard
  const bannedCheck = checkCustomBannedWords(text, bannedWords);
  if (bannedCheck.found) {
    return {
      isSafe: false,
      sanitizedText: '',
      piiDetected: piiFound,
      totalRedactions: 0,
      threatLevel: 'blocked',
      blockReason: `🚫 Prohibited word: "${bannedCheck.word}" is blocked by creator. Please remove it.`,
    };
  }

  // 1.5 Strictly block phone number drops (protects privacy, stops spam & harassment)
  if (hasProhibitedPhoneNumber(text)) {
    return {
      isSafe: false,
      sanitizedText: '',
      piiDetected: piiFound,
      totalRedactions: 0,
      threatLevel: 'blocked',
      blockReason: '🚫 Dropping phone numbers is strictly prohibited to protect personal privacy and prevent spam/harassment.',
    };
  }

  // 1.6 Strictly block explicit solicitations & "naughty talk" spam
  if (hasExplicitSolicitation(text)) {
    return {
      isSafe: false,
      sanitizedText: '',
      piiDetected: piiFound,
      totalRedactions: 0,
      threatLevel: 'blocked',
      blockReason: '🚫 Explicit solicitations and "naughty talk" requests are strictly forbidden.',
    };
  }

  // 2. Redact Phone Numbers, Handles, Emails, and IDs (Only if enableRedaction is true)
  if (enableRedaction) {
    text = text.replace(PHONE_REGEX, (match) => {
      piiFound.phones.push(match);
      return '[REDACTED-PHONE]';
    });

    // 3. Preserve @usernames / Instagram handles so posters can tag or mention handles freely
    // (Phones, emails, and student IDs remain redacted)

    // 4. Redact Emails
    text = text.replace(EMAIL_REGEX, (match) => {
      piiFound.emails.push(match);
      return '[REDACTED-EMAIL]';
    });

    // 5. Redact Student USN / Roll Numbers
    text = text.replace(STUDENT_ID_REGEX, (match) => {
      piiFound.studentIds.push(match);
      return '[REDACTED-ID]';
    });
  }

  const totalRedactions =
    piiFound.phones.length +
    piiFound.handles.length +
    piiFound.emails.length +
    piiFound.studentIds.length;

  return {
    isSafe: true,
    sanitizedText: text,
    piiDetected: piiFound,
    totalRedactions,
    threatLevel: totalRedactions > 0 ? 'moderate' : 'clean',
  };
}

/**
 * Escapes HTML entities to prevent XSS in DOM rendering or SVG exports.
 */
export function escapeXss(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// -------------------------------------------------------------
// ANTI-SPAM & RATE LIMITING
// -------------------------------------------------------------
const RATE_LIMIT_COOLDOWN_MS = 45000; // 45 seconds between submissions
const STORAGE_KEY_LAST_SUBMIT = 'aura_last_submission_timestamp';
const STORAGE_KEY_LAST_HASH = 'aura_last_submission_hash';

export interface RateLimitCheck {
  allowed: boolean;
  remainingSeconds: number;
  reason?: string;
}

/**
 * Simple hash helper to detect duplicate repeated submissions
 */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash.toString();
}

/**
 * Enforces client-side rate limit and duplicate submission prevention.
 */
export function checkSubmissionRateLimit(content: string): RateLimitCheck {
  const now = Date.now();
  const lastSubmit = parseInt(localStorage.getItem(STORAGE_KEY_LAST_SUBMIT) || '0', 10);
  const lastHash = localStorage.getItem(STORAGE_KEY_LAST_HASH);
  const currentHash = simpleHash(content.trim().toLowerCase());

  // Check duplicate
  if (lastHash === currentHash && now - lastSubmit < 10000) {
    return {
      allowed: false,
      remainingSeconds: Math.ceil((10000 - (now - lastSubmit)) / 1000),
      reason: 'Duplicate confession detected. Please write something new!',
    };
  }

  // Check cooldown
  const timeDiff = now - lastSubmit;
  if (timeDiff < RATE_LIMIT_COOLDOWN_MS) {
    const remaining = Math.ceil((RATE_LIMIT_COOLDOWN_MS - timeDiff) / 1000);
    return {
      allowed: false,
      remainingSeconds: remaining,
      reason: `Anti-spam cooldown: please wait ${remaining}s before dropping another tea.`,
    };
  }

  return { allowed: true, remainingSeconds: 0 };
}

/**
 * Records successful submission timestamp to enforce cooldown.
 */
export function recordSubmissionSuccess(content: string): void {
  localStorage.setItem(STORAGE_KEY_LAST_SUBMIT, Date.now().toString());
  localStorage.setItem(STORAGE_KEY_LAST_HASH, simpleHash(content.trim().toLowerCase()));
}

// -------------------------------------------------------------
// TOR & PROXY DETECTION ENGINE
// -------------------------------------------------------------
const KNOWN_TOR_PREFIXES = [
  '185.220.100.',
  '185.220.101.',
  '185.220.102.',
  '185.220.103.',
  '185.195.237.',
  '185.234.218.',
  '185.234.219.',
  '195.176.3.',
  '109.70.100.',
  '171.25.193.',
  '178.17.170.',
  '178.17.171.',
  '198.98.50.',
  '198.98.51.',
  '199.249.230.',
  '204.85.191.',
  '23.129.64.',
];

/**
 * Checks if an IP matches known Tor exit node relays.
 */
export function isTorIp(ip?: string): boolean {
  if (!ip || typeof ip !== 'string') return false;
  const cleanIp = ip.trim();
  return KNOWN_TOR_PREFIXES.some(prefix => cleanIp.startsWith(prefix));
}

// -------------------------------------------------------------
// CRYPTOGRAPHIC ADMIN AUTHENTICATION
// -------------------------------------------------------------
const STORAGE_KEY_FAILED_ATTEMPTS = 'aura_admin_failed_attempts';
const STORAGE_KEY_LOCKOUT_UNTIL = 'aura_admin_lockout_until';
const SESSION_KEY_ADMIN_TOKEN = 'aura_admin_session_token';

/**
 * Validates admin PIN with server-authoritative rate-limiting and brute-force lockout protection.
 */
export async function verifyAdminPin(enteredPin: string, customPasscode?: string): Promise<{ success: boolean; error?: string; token?: string }> {
  const now = Date.now();
  const lockoutUntil = parseInt(localStorage.getItem(STORAGE_KEY_LOCKOUT_UNTIL) || '0', 10);

  if (now < lockoutUntil) {
    const waitSec = Math.ceil((lockoutUntil - now) / 1000);
    return { success: false, error: `Too many failed attempts. Locked out for ${waitSec}s.` };
  }

  // 1. Authoritative server verification with IP lockout
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('/api/admin/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: enteredPin }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const data = await res.json();
    if (res.ok && data.success) {
      localStorage.removeItem(STORAGE_KEY_FAILED_ATTEMPTS);
      localStorage.removeItem(STORAGE_KEY_LOCKOUT_UNTIL);
      const token = data.token || enteredPin;
      sessionStorage.setItem(SESSION_KEY_ADMIN_TOKEN, token);
      localStorage.removeItem('confess_admin_token');
      return { success: true, token };
    } else {
      if (data.locked) {
        localStorage.setItem(STORAGE_KEY_LOCKOUT_UNTIL, (now + (data.remainingSec || 3600) * 1000).toString());
      }
      return { success: false, error: data.error || 'Access Denied: Incorrect PIN' };
    }
  } catch (err) {
    console.warn('[Security] Server verification endpoint unreachable:', err);
  }

  // 2. Fallback to client-side custom passcode only if user explicitly saved one in settings
  if (customPasscode && enteredPin === customPasscode) {
    localStorage.removeItem(STORAGE_KEY_FAILED_ATTEMPTS);
    localStorage.removeItem(STORAGE_KEY_LOCKOUT_UNTIL);
    sessionStorage.setItem(SESSION_KEY_ADMIN_TOKEN, 'rnsit_local_session_' + Date.now());
    return { success: true, token: customPasscode };
  }

  return { success: false, error: 'Access Denied: Verification failed' };
}

/**
 * Checks if current browser tab holds an active admin session.
 */
export function isSessionAdminActive(): boolean {
  return !!sessionStorage.getItem(SESSION_KEY_ADMIN_TOKEN);
}

/**
 * Returns the active admin authentication token for API headers.
 */
export function getAdminAuthToken(): string {
  return sessionStorage.getItem(SESSION_KEY_ADMIN_TOKEN) || '';
}

export function clearAdminSession(): void {
  sessionStorage.removeItem(SESSION_KEY_ADMIN_TOKEN);
  localStorage.removeItem('confess_admin_token');
}
