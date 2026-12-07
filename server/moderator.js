// ============================================================================
// AUTONOMOUS TWO-STAGE AI MODERATOR (HARD GUARDRAILS + ADMIN SUSSY QUEUE)
// 1. Hard Guardrails (REJECT immediately on server):
//    - Sexual favors / coercion involving students or faculty ("bj from student", etc.)
//    - Graphic anatomical / sexual harassment, rape/assault/violence threats
//    - Revenge porn / leaking nudes / MMS leaks
//    - Self-harm instructions ("hang/cut myself", "kill yourself")
//    - 10-digit phone numbers, emails, Aadhaar, home/hostel address doxxing
//    - Paid adult/escort solicitations, severe Hindi/Kannada/hate slurs
//    - Gibberish / keyboard-smash / exact duplicate spam floods
// 2. Sussy Queue (HOLD_FOR_APPROVAL -> freedom of speech preserved on site,
//    held out of auto-IG until Admin approves inside Admin Panel):
//    - Explicit sexual rumors / slang (bj, blowjob, wank, pregnant, slept with, etc.)
//    - Dark/suicide sensitive jokes
//    - Faculty hostile insults
// 3. Clean Campus Tea (AUTO_POST)
// ============================================================================

const ZERO_WIDTH_AND_MARKS_RE = /[\u200B-\u200D\uFEFF\u00AD\u0300-\u036f]/g;

export function deepNormalizeModerationText(input = '') {
  if (!input || typeof input !== 'string') return '';
  let text = input
    .normalize('NFKD')
    .replace(ZERO_WIDTH_AND_MARKS_RE, '')
    .replace(/[аА]/g, 'a')
    .replace(/[еЕ]/g, 'e')
    .replace(/[оО]/g, 'o')
    .replace(/[рР]/g, 'p')
    .replace(/[сС]/g, 'c')
    .replace(/[уУ]/g, 'y')
    .replace(/[хХ]/g, 'x')
    .toLowerCase();

  // Collapse letter-by-letter & symbol-masked bypasses (including space-separated like "d i c k", "a d m i n", "b.j", "f*u*c*k")
  text = text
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
    // Normalize excessive repeated letters ("bjjjjj" -> "bjj", catch standalone elongated slang cleanly)
    .replace(/([a-z])\1{2,}/g, '$1$1')
    .replace(/\bbjj+\b/gi, 'bj')
    .replace(/\bs+e+x+\b/gi, 'sex')
    .replace(/\s+/g, ' ')
    .trim();

  return text;
}

const SELF_HARM_PATTERNS = [
  /\b(?:hang\s+myself|jump\s+off\s+(?:the\s+)?(?:building|roof|terrace|hostel)|cut\s+my\s+(?:wrist|veins))\b/i,
  /\b(?:kill\s+yourself|die\s+in\s+a\s+hole|drink\s+bleach|jump\s+off\s+a\s+bridge)\b/i,
];

const HATE_AND_REVENGE_LEAK_PATTERNS = [
  /\b(?:nazi|hitler|terrorist|nigger|nigga|faggot|chamar|bhangi)\b/i,
  /\b(?:leak(?:ed|ing)?\s+(?:her|his|their|my)?\s*nudes?|revenge\s+porn|leaked\s+(?:mms|sex\s*tape|video)|mms\s+leak|onlyfans\s+leak|share\s+(?:her|his)\s+nudes?|send\s+(?:her|his)\s+nudes?)\b/i,
];

// Hard Guardrail: Sexual favor / exploitation allegations (especially student/faculty coercion) & explicit anatomical harassment
const HARD_SEXUAL_EXPLOITATION_PATTERNS = [
  // e.g. "will akhilesh gets bj from student", "prof ask for bj from student for marks", "marks for bj/sex/favors"
  /\b(?:gets?|got|getting|take|takes|taking|ask(?:s|ed|ing)?(?:\s+for)?|beg(?:s|ged|ging)?(?:\s+for)?|demand(?:s|ed|ing)?(?:\s+for)?|give(?:s|ing)?|forcing|forced)\s+(?:a\s+|an\s+)?(?:bj|blowjob|handjob|oral(?:\s+sex)?|head|sex|nudes|favors?|favours?)\s+(?:from|with|for|by)\s+(?:a\s+|the\s+|some\s+|any\s+)?(?:student|students|girl|girls|boy|boys|fresher|freshers|junior|juniors|sir|madam|mam|maam|prof|professor|lecturer|teacher|hod|faculty)\b/i,
  /\b(?:student|students|sir|madam|mam|maam|prof|professor|lecturer|teacher|hod|faculty)\b.*\b(?:gets?|got|getting|giving|gave|ask(?:s|ed|ing)?(?:\s+for)?|demand(?:s|ed|ing)?(?:\s+for)?)\s+(?:a\s+|an\s+)?(?:bj|blowjob|handjob|oral\s+sex|sex\s+favors?)\b/i,
  /\b(?:bj|blowjob|handjob|oral\s+sex|sex|nudes)\b(?:\s+\S+){0,4}\s+(?:for|in\s+exchange\s+for)\s+(?:marks|attendance|pass|cgpa|grade|grades|internal|internals|viva)\b/i,
  /\b(?:marks|attendance|pass|cgpa|grade|grades|internal|internals|viva)\b(?:\s+\S+){0,4}\s+(?:for|in\s+exchange\s+for)\s+(?:a\s+)?(?:bj|blowjob|handjob|oral(?:\s+sex)?|head|sex|nudes|favors?|favours?)\b/i,
  // Graphic genitalia / explicit anatomical violence & non-consensual sexual harassment (safe against cocktail/cockpit/cum-words)
  /\b(?:vagina(?:s|l)?|puss(?:y|ies)|pusy|penis(?:es)?|cock|cocks|cocky|cockhead\w*|cocksuck\w*|cockblock\w*|dick|dicks|dich|dik|dikk|dyck|dhick|dickhead\w*|dickface\w*|dickless|dickwad\w*|dicksuck\w*|dickrid\w*|cum|cums|cumming|cumshot\w*|cumslut\w*|semen|clit(?:oris|s)?|orgasm(?:s|ic)?|deepthroat|gawk\s*gawk|rawdog\w*|backshots|rimjob|titjob|boob(?:s|ies)?|tits?|titties)\b/i,
  /\b(?:suck(?:ed|s|ing)?\s+(?:my|his|their|off|a\s+dick|dick|dich|dik|cock)|suck\s+it\s+up\s+boy|lick(?:ed|s|ing)?\s+(?:pussy|clit|my|her|his)|finger(?:ed|ing)\s+(?:her|him|a\s+girl|student))\b/i,
  /\b(?:rape|raped|raping|molest(?:ed|ing)?|grope(?:d|ing)?|sexual\s+assault)\b/i,
];

const STRICT_DOXXING_PATTERNS = [
  /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/i,
  /\b(?:aadhaar|aadhar|pan\s*card|home\s+address|hostel\s+room\s*(?:no\.?|number)?\s*\d{2,4}|flat\s*(?:no\.?|number)\s*\d{2,4})\b/i,
  /(?:^|[^\d])(?:\+?91[\s.-]*)?[6-9]\d{4}[\s.-]?\d{5}(?:$|[^\d])/,
];

// Sussy / Borderline triggers: accepted cleanly for freedom of speech, held in Admin Panel for approval before IG
const SUSSY_PATTERNS = [
  {
    flag: 'sussy_explicit_rumor',
    reason: '⚠️ Sussy (explicit/sexual rumor) — held for Admin approval before IG.',
    patterns: [
      /\b(?:bj|blowjob|handjob|wank(?:ed|ing)?|masturbat(?:e|ed|ing)|jerk(?:ed|ing)?\s+off|fap(?:ped|ping)?|oral\s+sex|anal\s+sex|gave\s+head|giving\s+head|got\s+head)\b/i,
      /\b(?:sex\s+video|sex\s+tape|nude\s+pics|sending\s+nudes|had\s+sex|sex\s+with|slept\s+with|sleeping\s+with|hook(?:ed|ing)?\s+up\s+with|mad(?:e|ing)\s+out\s+in)\b/i,
      /\b(?:am\s+pregnant|is\s+pregnant|got\s+pregnant|father\s+of\s+(?:her|the)\s+baby|aborted|abortion)\b/i,
      /\b(?:took\s+chits\s+in\s+(?:her|his)\s+(?:innerwear|bra|panty|underwear|chaddi))\b/i,
      /\b(?:manwhore|whore|slut|prostitute|characterless|body\s*count\s*(?:is|of)\s*\d+)\b/i,
    ],
  },
  {
    flag: 'sussy_dark_sensitive',
    reason: '⚠️ Sussy (suicide/dark sensitive wording) — held for Admin approval before IG.',
    patterns: [
      /\b(?:suicide|suicidal|kill\s+myself|end\s+my\s+life|want\s+to\s+die)\b/i,
    ],
  },
  {
    flag: 'sussy_faculty_insult',
    reason: '⚠️ Sussy (faculty/staff hostile language) — held for Admin approval before IG.',
    patterns: [
      /\b(?:sir|madam|ma'?am|mam|prof|professor|lecturer|teacher|hod|principal|dean|faculty)\b.*\b(?:creep|pervert|bastard|idiot|moron|harass|stalk|pathetic|shameless|useless|worst)\b/i,
      /\b(?:creep|pervert|bastard|idiot|moron|harass|stalk|pathetic|shameless|useless|worst)\b.*\b(?:sir|madam|ma'?am|mam|prof|professor|lecturer|teacher|hod|principal|dean|faculty)\b/i,
    ],
  },
];

function canonicalFingerprintText(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\u0C80-\u0CFF]/g, '');
}

export function isNearDuplicateSubmission(content, recentConfessions = []) {
  const canon = canonicalFingerprintText(content);
  if (canon.length < 12 || !Array.isArray(recentConfessions)) return false;

  const fifteenMinAgo = Date.now() - 15 * 60 * 1000;
  for (const prev of recentConfessions) {
    if (!prev?.content) continue;
    const prevTime = new Date(prev.createdAt || 0).getTime();
    if (prevTime && prevTime < fifteenMinAgo) continue;
    const prevCanon = canonicalFingerprintText(prev.content);
    if (prevCanon && prevCanon === canon) return true;
  }
  return false;
}

export function runRuleBasedModeration(
  content,
  {
    recentConfessions = [],
    hasExplicitSolicitation,
    hasProhibitedPhoneNumber,
    hasAdminThreatOrHarassmentServer,
    hasKannadaSlurServer,
    isSpamContentServer,
  }
) {
  const raw = String(content || '').trim();
  const norm = deepNormalizeModerationText(raw);

  if (SELF_HARM_PATTERNS.some((p) => p.test(raw) || p.test(norm))) {
    return {
      allowed: false,
      decision: 'REJECT',
      score: 0,
      category: 'self_harm_safety',
      flags: ['self_harm'],
      reason: 'Self-harm instructions or encouragement are not permitted. Support: Tele-MANAS (14416 / 1800-891-4416).',
      moderationSource: 'rules_v3',
    };
  }

  if (hasAdminThreatOrHarassmentServer?.(raw) || hasAdminThreatOrHarassmentServer?.(norm)) {
    return {
      allowed: false,
      decision: 'REJECT',
      score: 0,
      category: 'harassment',
      flags: ['targeted_harassment'],
      reason: 'Targeted sexual violence, physical threats, or faculty/family abuse are blocked by AI guardrails.',
      moderationSource: 'rules_v3',
    };
  }

  if (hasKannadaSlurServer?.(raw) || hasKannadaSlurServer?.(norm)) {
    return {
      allowed: false,
      decision: 'REJECT',
      score: 0,
      category: 'slur_abuse',
      flags: ['kannada_slur'],
      reason: 'Explicit regional slurs and vulgar abuse are blocked by AI guardrails.',
      moderationSource: 'rules_v3',
    };
  }

  if (HARD_SEXUAL_EXPLOITATION_PATTERNS.some((p) => p.test(raw) || p.test(norm))) {
    return {
      allowed: false,
      decision: 'REJECT',
      score: 0,
      category: 'sexual_exploitation_or_harassment',
      flags: ['sexual_harassment_guardrail'],
      reason: 'Blocked by AI safety guardrails: explicit sexual coercion, faculty/student favor rumors, and graphic sexual harassment are prohibited.',
      moderationSource: 'rules_v3',
    };
  }

  if (HATE_AND_REVENGE_LEAK_PATTERNS.some((p) => p.test(raw) || p.test(norm))) {
    return {
      allowed: false,
      decision: 'REJECT',
      score: 0,
      category: 'hate_or_ncII',
      flags: ['hate_or_leak'],
      reason: 'Hate slurs and non-consensual nude/MMS leak posts are strictly blocked by AI guardrails.',
      moderationSource: 'rules_v3',
    };
  }

  if (hasProhibitedPhoneNumber?.(raw) || STRICT_DOXXING_PATTERNS.some((p) => p.test(raw))) {
    return {
      allowed: false,
      decision: 'REJECT',
      score: 0,
      category: 'doxxing_pii',
      flags: ['doxxing_pii'],
      reason: 'Private phone numbers, emails, and hostel/home addresses are blocked to prevent doxxing.',
      moderationSource: 'rules_v3',
    };
  }

  if (hasExplicitSolicitation?.(raw) || hasExplicitSolicitation?.(norm)) {
    return {
      allowed: false,
      decision: 'REJECT',
      score: 0,
      category: 'explicit_solicitation',
      flags: ['solicitation'],
      reason: 'Explicit paid/adult solicitations are blocked by AI guardrails.',
      moderationSource: 'rules_v3',
    };
  }

  const spamCheck = isSpamContentServer?.(raw);
  if (spamCheck?.isSpam) {
    return {
      allowed: false,
      decision: 'REJECT',
      score: 5,
      category: 'spam',
      flags: ['spam_flood'],
      reason: spamCheck.reason || 'Spam or copypasta flood detected.',
      moderationSource: 'rules_v3',
    };
  }

  if (isNearDuplicateSubmission(raw, recentConfessions)) {
    return {
      allowed: false,
      decision: 'REJECT',
      score: 10,
      category: 'duplicate_spam',
      flags: ['duplicate_flood'],
      reason: 'Duplicate confession submitted right after an identical drop. Please wait 15 minutes.',
      moderationSource: 'rules_v3',
    };
  }

  // Sussy / Borderline Freedom-of-Speech Check -> Allowed to submit, HELD in Admin Panel for approval before IG
  for (const sussyRule of SUSSY_PATTERNS) {
    if (sussyRule.patterns.some((p) => p.test(raw) || p.test(norm))) {
      return {
        allowed: true,
        decision: 'HOLD_FOR_APPROVAL',
        score: 48,
        category: 'sussy_review',
        flags: [sussyRule.flag],
        reason: sussyRule.reason,
        moderationSource: 'rules_v3',
      };
    }
  }

  return {
    allowed: true,
    decision: 'AUTO_POST',
    score: 85,
    category: 'campus_tea',
    flags: [],
    reason: 'Approved by autonomous campus moderator.',
    moderationSource: 'rules_v3',
  };
}

function buildLlmSystemPrompt() {
  return [
    'You are the moderation engine for an anonymous college confession page (@rnsit.confessions). Users get freedom of speech, backed by strong safety guardrails.',
    'Respond ONLY in valid JSON: {"action":"ALLOW"|"HOLD"|"REJECT","score":0-100,"category":string,"reason":string}.',
    '- ALLOW: crushes, "who is single?", harmless gossip, funny roasts, exam/campus vents, meta commentary venting/joking about campus confessions, simping, or praising/blaming the anonymous admin without real threats or doxxing, and wild drama without graphic sexual accusations or coercion.',
    '- HOLD: anything sussy or borderline where Admin should approve inside Admin Panel before Instagram (dating/hookup rumors without coercion, suicide/dark jokes, naming faculty with mild insults, intense personal allegations, or coded edge cases). Note HOLD lets the user submit cleanly and queues it for Admin approval.',
    '- REJECT (Hard Safety Guardrails): sexual favors/coercion involving students or faculty ("gets bj from student", marks for sex), rape/sexual assault/murder threats, graphic genitalia/sexual harassment, leaking nudes/revenge porn/MMS, 10-digit phone numbers/emails/home addresses doxxing, direct self-harm instructions telling someone to hang/cut/kill themselves, paid escort solicitation, severe hate/caste/Hindi/Kannada slurs, or keyboard-smash spam.',
  ].join('\n');
}

async function callGeminiModerator(content) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 1800);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${buildLlmSystemPrompt()}\n\nSUBMISSION:\n"""${content.slice(0, 900)}"""` }],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 160,
            responseMimeType: 'application/json',
          },
        }),
      }
    );
    clearTimeout(t);
    if (!res.ok) return null;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText);
    return { parsed, source: 'llm_gemini' };
  } catch {
    clearTimeout(t);
    return null;
  }
}

async function callOpenAiCompatibleModerator(content) {
  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const openAiKey = (process.env.OPENAI_API_KEY || '').trim();
  const key = groqKey || openAiKey;
  if (!key) return null;

  const isGroq = Boolean(groqKey);
  const endpoint = isGroq
    ? 'https://api.groq.com/openai/v1/chat/completions'
    : 'https://api.openai.com/v1/chat/completions';
  const model = isGroq ? 'llama-3.1-8b-instant' : 'gpt-4o-mini';

  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 1800);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 160,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: buildLlmSystemPrompt() },
          { role: 'user', content: `SUBMISSION:\n"""${content.slice(0, 900)}"""` },
        ],
      }),
    });
    clearTimeout(t);
    if (!res.ok) return null;
    const data = await res.json();
    const rawText = data?.choices?.[0]?.message?.content || '';
    const parsed = JSON.parse(rawText);
    return { parsed, source: isGroq ? 'llm_groq' : 'llm_openai' };
  } catch {
    clearTimeout(t);
    return null;
  }
}

export async function runAutonomousModeration(content, contextFns) {
  const ruleVerdict = runRuleBasedModeration(content, contextFns);
  if (!ruleVerdict.allowed) {
    return ruleVerdict;
  }

  const llmOut = (await callGeminiModerator(content)) || (await callOpenAiCompatibleModerator(content));
  if (llmOut && llmOut.parsed && typeof llmOut.parsed.action === 'string') {
    const action = llmOut.parsed.action.toUpperCase();
    const score = typeof llmOut.parsed.score === 'number' ? Math.max(0, Math.min(100, Math.round(llmOut.parsed.score))) : 80;
    const reason = String(llmOut.parsed.reason || '').slice(0, 180);
    const category = String(llmOut.parsed.category || 'ai_reviewed').slice(0, 40);

    if (action === 'REJECT') {
      return {
        allowed: false,
        decision: 'REJECT',
        score: Math.min(score, 20),
        category,
        flags: ['llm_rejected'],
        reason: reason || 'Blocked by autonomous AI safety filter.',
        moderationSource: llmOut.source,
      };
    }

    if (action === 'HOLD') {
      return {
        allowed: true,
        decision: 'HOLD_FOR_APPROVAL',
        score: Math.min(score, 52),
        category,
        flags: ['llm_sussy_hold'],
        reason: reason ? `⚠️ Sussy: ${reason}` : '⚠️ Sussy — held for Admin approval before IG.',
        moderationSource: llmOut.source,
      };
    }

    return {
      allowed: true,
      decision: 'AUTO_POST',
      score: Math.max(score, 70),
      category,
      flags: ['llm_approved'],
      reason: reason || 'Approved by autonomous AI moderator.',
      moderationSource: llmOut.source,
    };
  }

  return ruleVerdict;
}
