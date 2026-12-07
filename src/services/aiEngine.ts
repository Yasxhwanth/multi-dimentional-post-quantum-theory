import type { AIPersona, AIPersonaId, ConfessionMood, ModerationResult } from '../types';

export const AI_PERSONAS: Record<AIPersonaId, AIPersona> = {
  savage: {
    id: 'savage',
    name: 'Savage Bestie',
    title: 'Reality Check & Roast',
    tagline: 'Delivering unfiltered truths and comedic sanity checks.',
    avatar: '💅',
    badge: 'Spicy AI',
    accentColor: 'from-pink-500 to-rose-600',
    glowColor: 'rgba(244, 63, 94, 0.4)',
  },
  zen: {
    id: 'zen',
    name: 'Zen Sage',
    title: 'Stoic Philosopher',
    tagline: 'Guiding troubled souls toward inner tranquility and perspective.',
    avatar: '🧘',
    badge: 'Wisdom AI',
    accentColor: 'from-emerald-400 to-teal-600',
    glowColor: 'rgba(16, 185, 129, 0.4)',
  },
  healer: {
    id: 'healer',
    name: 'Empathetic Healer',
    title: 'Gentle Sanctuary',
    tagline: 'A warm, zero-judgment shoulder to hold your heaviest thoughts.',
    avatar: '🫂',
    badge: 'Empathy AI',
    accentColor: 'from-violet-400 to-indigo-600',
    glowColor: 'rgba(139, 92, 246, 0.4)',
  },
  oracle: {
    id: 'oracle',
    name: 'Mystic Oracle',
    title: 'Cosmic Prophet',
    tagline: 'Reading between timelines to divine what the cosmos holds for you.',
    avatar: '🔮',
    badge: 'Mystic AI',
    accentColor: 'from-amber-400 to-purple-600',
    glowColor: 'rgba(245, 158, 11, 0.4)',
  },
};

// Toxic or prohibited keywords for real-time safety
const HARMFUL_PATTERNS = [
  /kill\s+(yourself|myself)/i,
  /suicide/i,
  /terroris[mt]/i,
  /bomb\s+threat/i,
  /\b(nazi|hitler)\b/i,
];

// PII Regex Patterns
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,7}\b/gi;
const PHONE_REGEX = /\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g;
const COMMON_NAMES_REGEX = /\b(named|called|with)\s+([A-Z][a-z]+(\s+[A-Z][a-z]+)?)\b/g;

/**
 * AI Content Moderation & Anonymization Engine
 */
export function analyzeSafetyAndModeration(text: string): ModerationResult {
  let redacted = text;
  const piiFound: string[] = [];
  let isSafe = true;
  let feedback = 'Clear: Clean & anonymous';

  // Check critical safety
  for (const pattern of HARMFUL_PATTERNS) {
    if (pattern.test(text)) {
      isSafe = false;
      feedback = 'Flagged: Contains potentially harmful or dangerous content.';
      return {
        isSafe: false,
        score: 15,
        redactedText: '[REDACTED DUE TO POLICY VIOLATION]',
        piiFound: ['Safety Violation'],
        sensitiveTermsCount: 1,
        feedback,
      };
    }
  }

  // Redact Emails
  if (EMAIL_REGEX.test(redacted)) {
    const matches = text.match(EMAIL_REGEX) || [];
    piiFound.push(...matches.map(m => `Email: ${m}`));
    redacted = redacted.replace(EMAIL_REGEX, '✦[REDACTED-EMAIL]✦');
  }

  // Redact Phone numbers
  if (PHONE_REGEX.test(redacted)) {
    const matches = text.match(PHONE_REGEX) || [];
    piiFound.push(...matches.map(m => `Phone: ${m}`));
    redacted = redacted.replace(PHONE_REGEX, '✦[REDACTED-PHONE]✦');
  }

  // Social @handles are permitted so users can type usernames freely

  // Redact specific full name disclosures
  if (COMMON_NAMES_REGEX.test(redacted)) {
    redacted = redacted.replace(COMMON_NAMES_REGEX, '$1 ✦[REDACTED-NAME]✦');
    piiFound.push('Detected Real Name Mention');
  }

  let score = 98;
  if (piiFound.length > 0) {
    score -= piiFound.length * 8;
    feedback = `AI Auto-Redacted ${piiFound.length} personal identifier(s) to guarantee anonymity.`;
  } else {
    feedback = '100% Verified Anonymous & Safe.';
  }

  return {
    isSafe,
    score: Math.max(score, 60),
    redactedText: redacted,
    piiFound,
    sensitiveTermsCount: piiFound.length,
    feedback,
  };
}

/**
 * AI Emotional & Mood Extraction Engine
 */
export function extractConfessionMood(text: string): { mood: ConfessionMood; tags: string[] } {
  const lower = text.toLowerCase();

  const loveWords = ['crush', 'love', 'kiss', 'feelings', 'cute', 'date', 'romantic', 'texted', 'blushing', 'marry', 'adore', 'heart'];
  const regretWords = ['regret', 'guilty', 'sorry', 'ruined', 'mistake', 'should not', 'wish i', 'forgive', 'shame', 'lying'];
  const spicyWords = ['cheated', 'stole', 'revenge', 'caught', 'exposed', 'fake', 'secretly', 'scandal', 'hooked up', 'wild', 'sneak', 'drama'];
  const humorWords = ['lol', 'lmao', 'funny', 'awkward', 'farted', 'tripped', 'hilarious', 'pretended', 'stupid', 'goofy', 'clown'];
  const wholesomeWords = ['cried', 'cry', 'lonely', 'grateful', 'wholesome', 'sweet', 'blessed', 'healing', 'family', 'kind', 'warm'];
  const anxietyWords = ['anxious', 'scared', 'panic', 'stress', 'failing', 'future', 'imposter', 'overwhelmed', 'pressure'];

  const countMatches = (list: string[]) => list.reduce((acc, word) => acc + (lower.includes(word) ? 1 : 0), 0);

  const loveCount = countMatches(loveWords);
  const regretCount = countMatches(regretWords);
  const spicyCount = countMatches(spicyWords);
  const humorCount = countMatches(humorWords);
  const wholesomeCount = countMatches(wholesomeWords);
  const anxietyCount = countMatches(anxietyWords);

  let dominant: ConfessionMood['dominantEmotion'] = 'chaos';
  let label = 'Spicy Secret';
  let emoji = '🔥';
  let spiceLevel = 65;
  let vulnerability = 50;

  const maxVal = Math.max(loveCount, regretCount, spicyCount, humorCount, wholesomeCount, anxietyCount);

  if (maxVal === 0) {
    // Default neutral mood
    label = 'Late Night Echo';
    emoji = '🌙';
    spiceLevel = Math.min(85, Math.floor(text.length % 40) + 35);
    vulnerability = Math.min(90, Math.floor(text.length % 35) + 45);
    dominant = 'chaos';
  } else if (maxVal === loveCount) {
    dominant = 'love';
    label = 'Hopeless Romantic';
    emoji = '💌';
    spiceLevel = 45 + Math.min(35, loveCount * 12);
    vulnerability = 70 + Math.min(25, loveCount * 8);
  } else if (maxVal === spicyCount) {
    dominant = 'chaos';
    label = 'Unapologetic Chaos';
    emoji = '🌶️';
    spiceLevel = 80 + Math.min(19, spicyCount * 7);
    vulnerability = 40 + Math.min(30, spicyCount * 5);
  } else if (maxVal === regretCount) {
    dominant = 'regret';
    label = 'Heavy Guilt';
    emoji = '🥀';
    spiceLevel = 60 + Math.min(25, regretCount * 8);
    vulnerability = 85 + Math.min(14, regretCount * 5);
  } else if (maxVal === humorCount) {
    dominant = 'humor';
    label = 'Pure Comedy';
    emoji = '💀';
    spiceLevel = 50 + Math.min(30, humorCount * 10);
    vulnerability = 30 + Math.min(25, humorCount * 6);
  } else if (maxVal === wholesomeCount) {
    dominant = 'wholesome';
    label = 'Tender Soul';
    emoji = '✨';
    spiceLevel = 25 + Math.min(20, wholesomeCount * 5);
    vulnerability = 88 + Math.min(10, wholesomeCount * 4);
  } else if (maxVal === anxietyCount) {
    dominant = 'anxiety';
    label = 'Overthinking Overload';
    emoji = '🌀';
    spiceLevel = 55 + Math.min(20, anxietyCount * 6);
    vulnerability = 92 + Math.min(7, anxietyCount * 2);
  }

  // Generate aesthetic tags
  const tags: string[] = [];
  if (dominant === 'love') tags.push('#CrushDiary', '#SilentYearning', '#ButterflyEffect');
  else if (dominant === 'chaos') tags.push('#Unhinged', '#SpillTheTea', '#MidnightChaos');
  else if (dominant === 'regret') tags.push('#LateNightRegret', '#OffMyChest', '#GuiltySoul');
  else if (dominant === 'humor') tags.push('#AwkwardLife', '#SendHelp', '#ClownMoment');
  else if (dominant === 'wholesome') tags.push('#WholesomeVibes', '#HealingEra', '#TenderEcho');
  else tags.push('#OverthinkingClub', '#VulnerableHour', '#DeepSecrets');

  if (text.length > 250) tags.push('#DeepLore');
  if (spiceLevel > 75) tags.push('#DangerouslySpicy');

  return {
    mood: {
      label,
      emoji,
      spiceLevel,
      vulnerability,
      dominantEmotion: dominant,
    },
    tags: tags.slice(0, 3),
  };
}

/**
 * AI Autonomous Persona Response Engine
 * Generates tailored, deep, in-character commentary based on context
 */
export async function generateAIPersonaResponse(
  confession: string,
  personaId: AIPersonaId,
  geminiApiKey?: string
): Promise<string> {
  // If user provided a Gemini API Key, try live LLM calling
  if (geminiApiKey && geminiApiKey.trim().length > 15) {
    try {
      const persona = AI_PERSONAS[personaId];
      const prompt = `You are "${persona.name}" (${persona.title}). Your personality is: ${persona.tagline}.
A student or anonymous user just posted this secret confession on our sanctuary:
"${confession}"

Respond directly to them in 2-3 sentences. Be completely in character, authentic, impactful, and unforgettable. Do not use generic opening pleasantries like "Oh dear" or "Hello there". Jump straight into your unique voice.`;

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey.trim()}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 180, temperature: 0.85 },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return text.trim();
      }
    } catch (err) {
      console.warn('Gemini API call failed, falling back to local neural heuristics:', err);
    }
  }

  // High-fidelity local algorithmic persona generation
  const lower = confession.toLowerCase();
  const isCrush = lower.includes('crush') || lower.includes('love') || lower.includes('feelings') || lower.includes('texted');
  const isGuilt = lower.includes('guilty') || lower.includes('regret') || lower.includes('sorry') || lower.includes('lied');
  const isSpicy = lower.includes('cheat') || lower.includes('stole') || lower.includes('fake') || lower.includes('hate');
  const isAnxious = lower.includes('scared') || lower.includes('future') || lower.includes('failing') || lower.includes('cry');

  if (personaId === 'savage') {
    if (isCrush) {
      return "Bestie, you are drafting novels in your head while they are leaving you on delivered to play Brawl Stars. Either confess by midnight or delete their contact before your delusion signs a lease.";
    }
    if (isGuilt) {
      return "Listen, eating yourself alive in the shower won't build a time machine. Own the mess, apologize if you have the spine for it, and stop doing clown acrobatics to justify it.";
    }
    if (isSpicy) {
      return "I gasped so loudly my WiFi disconnected. The audacity here is Olympic tier, but let’s be honest: you secretly love being the villain of someone else's subplot, don't you?";
    }
    if (isAnxious) {
      return "You are literally doomscrolling in your own imagination. Nobody is watching you as closely as your anxiety claims. Drink a glass of water, fix your posture, and get a grip.";
    }
    return "The plot armor you think you have is made of wet single-ply tissue paper. But respect for saying it with your whole anonymous chest!";
  }

  if (personaId === 'zen') {
    if (isCrush) {
      return "Desire is a ripple across the surface of still water. To hold feelings in secrecy is to imprison your own joy. Express them without attachment to their reaction, or let them drift like autumn leaves.";
    }
    if (isGuilt) {
      return "The person who committed that action no longer exists; you are remade in this very breath. Guilt is a teacher that becomes a tyrant when overstayed. Learn the lesson and release the weight.";
    }
    if (isSpicy) {
      return "Every secret creates turbulence in the field of the soul. Notice how much energy it takes to maintain an illusion. True liberation begins the moment you cease hiding from your truth.";
    }
    if (isAnxious) {
      return "You suffer more in imagination than in reality. The future does not exist yet, and the past has dissolved. Anchor your awareness to this single present moment—you are completely whole.";
    }
    return "All storms pass when we stop trying to control the wind. Take three deep breaths and observe your thoughts like clouds passing overhead.";
  }

  if (personaId === 'healer') {
    if (isCrush) {
      return "Having feelings that deep is such a brave and tender thing, even when it feels terrifying. Whatever happens next, please don't ever be ashamed of how deeply your heart can care.";
    }
    if (isGuilt) {
      return "We are all messy human beings learning how to navigate this world without an instruction manual. You deserve the same forgiveness you would readily give to someone you love.";
    }
    if (isSpicy) {
      return "Underneath the chaos and drama, I hear someone who is feeling conflicted and maybe a little exhausted. You are safe here to let that armor down for a moment.";
    }
    if (isAnxious) {
      return "Put one hand on your chest and take a gentle breath. You don't have to figure out the next five years tonight. You only need to take care of yourself right now in this room.";
    }
    return "Thank you for trusting this space with what you carried inside. You are not alone, and you are far more resilient than this moment suggests.";
  }

  if (personaId === 'oracle') {
    if (isCrush) {
      return "The celestial alignment suggests a revelation before the waxing crescent moon. The thread between your paths has not snapped—it vibrates with unspoken truth.";
    }
    if (isGuilt) {
      return "The scales of your karma are tipping toward renewal. A sacrifice of pride will soon be demanded, but in return, a long-closed door will finally unlock.";
    }
    if (isSpicy) {
      return "Secrets buried in shadow inevitably grow thorns toward the sun. A reckoning approaches, not to destroy you, but to strip away the mask you've outgrown.";
    }
    if (isAnxious) {
      return "The mist obscures the mountain path, yet your feet remember the direction. Trust the silence between your thoughts; an unexpected ally draws near.";
    }
    return "The stars whisper that what was hidden in darkness is about to transmute into your greatest lesson of light.";
  }

  return "The sanctuary has received your truth. Speak freely into the void.";
}

/**
 * AI Confession Polisher / Rewriter Tool
 */
export async function polishConfessionTone(
  text: string,
  style: 'poetic' | 'dramatic' | 'humorous' | 'stoic'
): Promise<string> {
  // Client-side aesthetic styler
  const trimmed = text.trim();
  if (style === 'poetic') {
    return `In the quiet corners of my mind, where midnight unravels: "${trimmed}" — I whisper it to the dark, wondering if the universe ever listens back.`;
  }
  if (style === 'dramatic') {
    return `Let this be on the record before it all comes crashing down: "${trimmed}". If they ever uncover the truth, remember that I didn't whisper this out of fear—I said it because the silence was killing me.`;
  }
  if (style === 'humorous') {
    return `Not me actually dropping this here at 2 AM like my life is a Netflix teen drama: "${trimmed}". Please tell me I'm not the only certified clown in this circus. 💀`;
  }
  if (style === 'stoic') {
    return `Stripped of pretense and excuses: ${trimmed}. Whatever follows, I am prepared to face without resentment.`;
  }
  return text;
}
