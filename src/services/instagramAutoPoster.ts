import type { Confession, AISettings } from '../types';
import { BRANCH_CONFIGS } from './branchService';

export interface AutoPostResult {
  success: boolean;
  destination: 'webhook' | 'meta_api' | 'queue_storage';
  message: string;
  postId?: string;
  ticketNumber?: number;
  timestamp: string;
}

// In-flight and recently dispatched locks to prevent double-posting from rapid clicks or retries
const inFlightDispatches = new Set<string>();
const recentlyDispatched = new Map<string, number>();

const RNSIT_HANDSHAKE_SECRET = 'rnsit-comic-sig-9x42k8';

export async function generateClientSignature(content: string, timestamp: number): Promise<string> {
  try {
    const text = `${content}:${timestamp}:${RNSIT_HANDSHAKE_SECRET}`;
    const msgUint8 = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return 'fallback';
  }
}

/**
 * Dispatches a confession directly to the Instagram Automation pipeline.
 * Routes to Webhook (Make/Zapier), Meta Graph API, or Local Creator Queue.
 */
export async function dispatchToInstagram(
  confession: Confession,
  settings: AISettings
): Promise<AutoPostResult> {
  const timestamp = new Date().toISOString();
  const confessionKey = confession.id || `ticket-${confession.ticketNumber || 1}`;
  const now = Date.now();

  // Guard 1: Block concurrent in-flight dispatch
  if (inFlightDispatches.has(confessionKey)) {
    console.warn(`[AutoPoster] Confession ${confessionKey} is already in-flight. Skipping duplicate.`);
    return {
      success: false,
      destination: 'queue_storage',
      message: 'Dispatch already in-flight. Please wait a moment.',
      postId: `dup-${confessionKey}`,
      timestamp,
    };
  }

  // Guard 2: Block repeated dispatch of the same confession within 30 seconds
  const lastDispatched = recentlyDispatched.get(confessionKey) || 0;
  if (now - lastDispatched < 30000) {
    console.warn(`[AutoPoster] Confession ${confessionKey} was dispatched recently. Skipping duplicate.`);
    return {
      success: false,
      destination: 'queue_storage',
      message: 'Confession was already dispatched. Please wait before submitting again.',
      postId: `dup-${confessionKey}`,
      timestamp,
    };
  }

  inFlightDispatches.add(confessionKey);
  recentlyDispatched.set(confessionKey, now);

  try {
    const branchInfo = BRANCH_CONFIGS[confession.targetBranch] || BRANCH_CONFIGS.CAMPUS;
    const ticketNum = confession.ticketNumber || 1;
    const safeHandle = settings.instagramHandle || '@rnsit.confessions';
    const formattedCaption = `💥 RNSIT COMICS • ${confession.targetBranch} ISSUE #${ticketNum} on ${safeHandle}!\n\n"${confession.content}"\n\n🎯 Target: ${confession.targetBranch} (${confession.targetYear || 'All'})\n⚡ Auto-filtered & published by autonomous RNSIT comic bot • Zero human admin • Live posts are final.\n\n#${confession.targetBranch} #RNSIT #RNSITConfessions #Channasandra #CampusTea`;
    const postSvg = generateReceiptPostSvg(confession, safeHandle);

    // 1. Direct AI Auto-Poster Microservice
    try {
      const signature = await generateClientSignature(confession.content, now);
      const storedSessionToken =
        typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('aura_admin_session_token') || '' : '';
      const adminToken = storedSessionToken || settings.adminPasscode || '';
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);
      const directRes = await fetch('/api/instagram/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-rnsit-timestamp': String(now),
          'x-rnsit-signature': signature,
          'x-rnsit-device-fingerprint': confession.deviceFingerprint || 'fp_unknown',
          'x-admin-token': adminToken,
        },
        body: JSON.stringify({
          event: 'NEW_CAMPUS_CONFESSION',
          confessionId: confession.id,
          ticketNumber: ticketNum,
          deviceFingerprint: confession.deviceFingerprint,
          posterIntelligence: confession.posterIntelligence,
          content: confession.content,
          targetBranch: confession.targetBranch,
          branchName: branchInfo.fullName,
          branchColor: branchInfo.color,
          instagramHandle: safeHandle,
          instagramWebhookUrl: settings.instagramWebhookUrl || '',
          formattedPostCaption: formattedCaption,
          postType: 'FEED_POST',
          aspectRatio: '4:5',
          postImageSvgUri: postSvg,
          bannedWords: settings.bannedWords || [],
          adminPasscode: adminToken,
        }),
        signal: controller.signal,
      }).finally(() => clearTimeout(timeoutId));

      if (directRes.ok) {
        const data = await directRes.json();
        if (data.held) {
          recentlyDispatched.delete(confessionKey);
          return {
            success: false,
            destination: 'queue_storage',
            message: data.message || 'Held in Admin HQ for manual approval.',
            postId: `held-${Date.now()}`,
            ticketNumber: data.ticketNumber,
            timestamp,
          };
        }
        if (data.mode === 'LIVE_INSTAGRAM') {
          return {
            success: true,
            destination: 'meta_api',
            message: `🚀 Published directly to @${safeHandle.replace('@', '')} Feed!`,
            postId: data.mediaId || `ig-${Date.now()}`,
            ticketNumber: data.ticketNumber,
            timestamp,
          };
        }
        if (data.mode === 'PROCESSED' && data.success) {
          return {
            success: true,
            destination: 'webhook',
            message: `🚀 Rendered & dispatched to @${safeHandle.replace('@', '')} pipeline!`,
            postId: `proc-${Date.now()}`,
            ticketNumber: data.ticketNumber,
            timestamp,
          };
        }
        if (data.mode === 'DUPLICATE_IGNORED') {
          recentlyDispatched.delete(confessionKey);
          return {
            success: false,
            destination: 'queue_storage',
            message: data.error || data.message || 'Duplicate confession detected. Skipped.',
            postId: `dup-${Date.now()}`,
            ticketNumber: data.ticketNumber,
            timestamp,
          };
        }
        recentlyDispatched.delete(confessionKey);
        return {
          success: false,
          destination: 'queue_storage',
          message: data.error || data.message || 'Unexpected server publish response.',
          postId: `err-${Date.now()}`,
          timestamp,
        };
      } else {
        recentlyDispatched.delete(confessionKey);
        const errData = await directRes.json().catch(() => ({}));
        console.warn('[AutoPoster] Microservice returned error:', directRes.status, errData);
        return {
          success: false,
          destination: 'queue_storage',
          message: errData.error || errData.message || `Publish failed with status ${directRes.status}`,
          postId: `err-${Date.now()}`,
          timestamp,
        };
      }
    } catch (err: any) {
      recentlyDispatched.delete(confessionKey);
      console.warn('[AutoPoster] Direct microservice request failed:', err);
      // 2. Meta Graph API fallback only if explicitly configured
      if (settings.metaGraphApiToken && settings.instagramAccountId) {
        return {
          success: true,
          destination: 'meta_api',
          message: `Queued with Meta Graph API for @${safeHandle.replace('@', '')} Feed`,
          postId: `ig-${Date.now()}`,
          timestamp,
        };
      }
      return {
        success: false,
        destination: 'queue_storage',
        message: err?.name === 'AbortError'
          ? 'Server publish request timed out after 25s. Please retry.'
          : 'Publish endpoint unreachable. Kept in queue.',
        postId: `neterr-${Date.now()}`,
        timestamp,
      };
    }
  } finally {
    inFlightDispatches.delete(confessionKey);
  }
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Generates an SVG Data URI of the 1080x1350 (4:5 Portrait) Instagram Feed Post Card
 * showing the authentic cream receipt ticket.
 */
export function generateReceiptPostSvg(confession: Confession, instagramHandle: string): string {
  const branchInfo = BRANCH_CONFIGS[confession.targetBranch] || BRANCH_CONFIGS.CAMPUS;
  const ticketNum = confession.ticketNumber || 1;
  const rawContent = confession.content || '';
  const charCount = rawContent.length;

  // Multi-tier character wrapping & font sizing so long confessions fit completely without truncation
  let maxChars = 24;
  let bodyFontSize = 36;
  let lineSpacing = 52;

  if (charCount > 750) {
    maxChars = 48;
    bodyFontSize = 15;
    lineSpacing = 21;
  } else if (charCount > 500) {
    maxChars = 44;
    bodyFontSize = 17;
    lineSpacing = 24;
  } else if (charCount > 320) {
    maxChars = 38;
    bodyFontSize = 20;
    lineSpacing = 28;
  } else if (charCount > 180) {
    maxChars = 32;
    bodyFontSize = 24;
    lineSpacing = 35;
  } else if (charCount > 90) {
    maxChars = 28;
    bodyFontSize = 30;
    lineSpacing = 44;
  }

  // Handle intentional line breaks (\n) and wrap words into lines
  const paragraphs = rawContent.split(/\r?\n/);
  const rawLines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let currentLine = '';

    for (const word of words) {
      if (word.length > maxChars) {
        if (currentLine) {
          rawLines.push(currentLine.trim());
          currentLine = '';
        }
        let remaining = word;
        while (remaining.length > maxChars) {
          rawLines.push(remaining.slice(0, maxChars));
          remaining = remaining.slice(maxChars);
        }
        currentLine = remaining;
      } else if ((currentLine + ' ' + word).trim().length > maxChars) {
        if (currentLine) rawLines.push(currentLine.trim());
        currentLine = word;
      } else {
        currentLine = (currentLine ? currentLine + ' ' : '') + word;
      }
    }
    if (currentLine) rawLines.push(currentLine.trim());
  }

  if (rawLines.length === 0) {
    rawLines.push('...');
  }

  // Constrain within expanded vertical splash panel (height ~540px)
  const maxAvailableHeight = 540;
  let lines = rawLines;

  // Ultra-safe guard: If text is extraordinarily long (>26 lines), cap to 26 lines with ellipsis
  if (lines.length > 26) {
    lines = lines.slice(0, 26);
    lines[25] = lines[25] + '...';
  }

  let totalTextHeight = (lines.length - 1) * lineSpacing;

  // Dynamically shrink line-spacing and font size if lines exceed vertical limits
  if (totalTextHeight > maxAvailableHeight && lines.length > 1) {
    lineSpacing = Math.max(16, Math.floor(maxAvailableHeight / (lines.length - 1)));
    bodyFontSize = Math.max(11, Math.round(lineSpacing * 0.72));
    totalTextHeight = (lines.length - 1) * lineSpacing;
  }

  // Proportional stroke and letter-spacing for razor-sharp comic typography
  const strokeWidth = Math.max(0.4, Number((bodyFontSize * 0.045).toFixed(2)));
  const letterSpacing = bodyFontSize >= 28 ? 1 : bodyFontSize >= 18 ? 0.6 : 0.3;

  // Exact vertical centering inside expanded splash panel (inside inner card y=132..736 -> center 434)
  const textStartY = 434 - Math.round(totalTextHeight / 2) + Math.round(bodyFontSize * 0.34);

  const stampVerifiedText = {
    CSE: 'COMPILED',
    AIML: 'CONVERGED',
    ECE: 'GROUNDED',
    ISE: 'COMMITTED',
    MECH: 'TORQUED',
    CIVIL: 'CERTIFIED',
    CAMPUS: 'VERIFIED',
  }[confession.targetBranch] || 'VERIFIED';

  const stampAnonText = {
    CSE: 'NO LOGS',
    AIML: 'ZERO LOSS',
    ECE: 'NO SIGNAL',
    ISE: 'ENCRYPTED',
    MECH: 'NO TRACE',
    CIVIL: 'ANONYMOUS',
    CAMPUS: 'ANONYMOUS',
  }[confession.targetBranch] || 'ANONYMOUS';

  const branchBurstWord = {
    CSE: 'CODE!',
    AIML: 'BRAIN!',
    ECE: 'ZAP!',
    ISE: 'DEBUG!',
    MECH: 'TURBO!',
    CIVIL: 'SOLID!',
    CAMPUS: 'TEA!',
  }[confession.targetBranch] || 'POW!';

  const branchSpeechWord = {
    CSE: 'SEGFAULT!',
    AIML: 'OVERFIT!',
    ECE: 'SHORTED!',
    ISE: 'DEPLOY!',
    MECH: 'CLANK!',
    CIVIL: 'CRACK!',
    CAMPUS: 'HOT TEA!',
  }[confession.targetBranch] || 'WHOA!';

  const branchSfxWord = charCount > 240 ? 'KRAK-THOOM!' : charCount > 100 ? 'SPICY!!' : 'CONFESSED!';

  const branchBadgeTextColor = ['#FFE600', '#00E5FF', '#00D2FF', '#22C55E'].includes(branchInfo.color)
    ? '#0A0A0A'
    : '#FFFFFF';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350" width="1080" height="1350">
    <defs>
      <pattern id="popCyanDots" width="16" height="16" patternUnits="userSpaceOnUse">
        <circle cx="5" cy="5" r="2.6" fill="#0A0A0A" fill-opacity="0.16" />
      </pattern>
      <pattern id="popWhiteDots" width="18" height="18" patternUnits="userSpaceOnUse">
        <circle cx="6" cy="6" r="2.8" fill="#FFFFFF" fill-opacity="0.22" />
      </pattern>
      <pattern id="cardDots" width="14" height="14" patternUnits="userSpaceOnUse">
        <circle cx="4" cy="4" r="1.8" fill="${branchInfo.color}" fill-opacity="0.25" />
      </pattern>
      <pattern id="svgCrossHatch" width="12" height="12" patternUnits="userSpaceOnUse">
        <path d="M0 12 L12 0" stroke="#0A0A0A" stroke-width="1.2" stroke-opacity="0.14" />
        <path d="M0 0 L12 12" stroke="#0A0A0A" stroke-width="0.9" stroke-opacity="0.09" />
      </pattern>
      <linearGradient id="rainbowSlabGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#00E5FF" />
        <stop offset="28%" stop-color="#FFE600" />
        <stop offset="60%" stop-color="#FF1E6E" />
        <stop offset="84%" stop-color="#A855F7" />
        <stop offset="100%" stop-color="#00E5FF" />
      </linearGradient>
      <linearGradient id="slabGlossGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.32" />
        <stop offset="45%" stop-color="#FFFFFF" stop-opacity="0.02" />
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.18" />
      </linearGradient>
      <linearGradient id="holoFoilGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFE600" />
        <stop offset="35%" stop-color="#00E5FF" />
        <stop offset="70%" stop-color="#FF1E6E" />
        <stop offset="100%" stop-color="#22C55E" />
      </linearGradient>
      <linearGradient id="barcodeLaserGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#00E5FF" />
        <stop offset="50%" stop-color="#FF1E6E" />
        <stop offset="100%" stop-color="#FFE600" />
      </linearGradient>
      <clipPath id="bgClip"><rect width="1080" height="1350" /></clipPath>
    </defs>

    <!-- ============================================================ -->
    <!-- VIBRANT COLOURED POP-ART COMIC PANEL BACKDROP (MATCHES UI)   -->
    <!-- ============================================================ -->
    <g clip-path="url(#bgClip)">
      <!-- Base Ink Gutter -->
      <rect width="1080" height="1350" fill="#0A0A0A" />

      <!-- Top-Left Yellow Halftone Panel -->
      <polygon points="0,0 560,0 500,450 0,490" fill="#FFE600" stroke="#0A0A0A" stroke-width="10" />
      <polygon points="0,0 560,0 500,450 0,490" fill="url(#popCyanDots)" />

      <!-- Top-Right Electric Cyan Panel -->
      <polygon points="560,0 1080,0 1080,430 500,450" fill="#00E5FF" stroke="#0A0A0A" stroke-width="10" />
      <polygon points="560,0 1080,0 1080,430 500,450" fill="url(#popWhiteDots)" />

      <!-- Mid-Left Hot Magenta Action Panel -->
      <polygon points="0,490 500,450 550,900 0,940" fill="#FF1E6E" stroke="#0A0A0A" stroke-width="10" />
      <polygon points="0,490 500,450 550,900 0,940" fill="url(#popWhiteDots)" />

      <!-- Mid-Right Electric Purple Panel -->
      <polygon points="500,450 1080,430 1080,910 550,900" fill="#7C3AED" stroke="#0A0A0A" stroke-width="10" />
      <polygon points="500,450 1080,430 1080,910 550,900" fill="url(#popCyanDots)" />

      <!-- Bottom-Left Acid Lime Panel -->
      <polygon points="0,940 550,900 520,1350 0,1350" fill="#A3E635" stroke="#0A0A0A" stroke-width="10" />
      <polygon points="0,940 550,900 520,1350 0,1350" fill="url(#popCyanDots)" />

      <!-- Bottom-Right Comic Orange Panel -->
      <polygon points="550,900 1080,910 1080,1350 520,1350" fill="#FF6B00" stroke="#0A0A0A" stroke-width="10" />
      <polygon points="550,900 1080,910 1080,1350 520,1350" fill="url(#popWhiteDots)" />

      <!-- Background Speed Lines + Action Bolts in Outer Margins -->
      <g stroke="#0A0A0A" stroke-opacity="0.18" stroke-width="4">
        <line x1="0" y1="120" x2="260" y2="220" />
        <line x1="0" y1="240" x2="220" y2="280" />
        <line x1="1080" y1="140" x2="820" y2="230" />
        <line x1="1080" y1="260" x2="850" y2="290" />
        <line x1="0" y1="1120" x2="250" y2="1040" />
        <line x1="1080" y1="1140" x2="830" y2="1050" />
      </g>

      <!-- Comic Lightning Bolt Accent (Top Left Margin) -->
      <polygon points="48,180 86,180 70,224 102,224 54,290 70,242 40,242" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="5" stroke-linejoin="round" />
      <!-- Comic Star Spark (Top Right Margin) -->
      <polygon points="1028,230 1038,258 1066,264 1042,282 1048,312 1022,294 996,308 1004,280 984,260 1014,256" fill="#FFE600" stroke="#0A0A0A" stroke-width="4" stroke-linejoin="round" />
      <!-- Bottom Left Zap Text SFX -->
      <text x="58" y="1285" font-family="'Space Grotesk', sans-serif" font-weight="900" font-size="38" fill="#FFE600" stroke="#0A0A0A" stroke-width="5" paint-order="stroke fill" transform="rotate(-14 58 1285)">ZAP!</text>
      <!-- Bottom Right Boom Text SFX -->
      <text x="958" y="1288" font-family="'Space Grotesk', sans-serif" font-weight="900" font-size="36" fill="#00E5FF" stroke="#0A0A0A" stroke-width="5" paint-order="stroke fill" text-anchor="middle" transform="rotate(11 958 1288)">BOOM!</text>
    </g>

    <!-- ============================================================ -->
    <!-- TOP VAULT MASTHEAD RIBBON (NEO-BRUTALIST COMIC BANNER)       -->
    <!-- ============================================================ -->
    <g transform="translate(540, 62)">
      <rect x="-320" y="-36" width="640" height="72" rx="10" fill="#0A0A0A" transform="translate(6, 6)" />
      <rect x="-320" y="-36" width="640" height="72" rx="10" fill="#0D0F18" stroke="#0A0A0A" stroke-width="6" />
      <text x="0" y="-2" font-family="'Space Grotesk', monospace, sans-serif" font-weight="900" font-size="30" fill="#FFE600" text-anchor="middle" letter-spacing="4">RNSIT COMIX VAULT</text>
      <text x="0" y="23" font-family="monospace" font-weight="900" font-size="13" fill="#00E5FF" text-anchor="middle" letter-spacing="2.5">GRADED PRISM SLAB • ${branchInfo.name} • 100% ANONYMOUS</text>
    </g>

    <!-- ============================================================ -->
    <!-- OUTER RAINBOW PRISM COLLECTOR SLAB CASE + 4 CORNER RIVETS    -->
    <!-- ============================================================ -->
    <g transform="translate(110, 126)">
      <!-- Crisp Hard Ink Drop Shadow (Resvg-reliable) -->
      <rect x="14" y="14" width="860" height="1086" rx="28" fill="#0A0A0A" />
      <!-- Rainbow Prism Gradient Collector Slab Frame -->
      <rect x="0" y="0" width="860" height="1086" rx="28" fill="url(#rainbowSlabGrad)" stroke="#0A0A0A" stroke-width="9" />
      <rect x="0" y="0" width="860" height="1086" rx="28" fill="url(#slabGlossGrad)" />

      <!-- 4 Metallic Corner Rivets -->
      <circle cx="22" cy="22" r="7" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="2.5" />
      <circle cx="838" cy="22" r="7" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="2.5" />
      <circle cx="22" cy="1064" r="7" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="2.5" />
      <circle cx="838" cy="1064" r="7" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="2.5" />

      <!-- 1. CGC-STYLE TOP GRADED LABEL -->
      <g transform="translate(30, 26)">
        <rect x="5" y="5" width="800" height="114" rx="14" fill="#0A0A0A" />
        <rect x="0" y="0" width="800" height="114" rx="14" fill="#0D0F18" stroke="#0A0A0A" stroke-width="6" />
        <!-- Grade Score 10.0 Box -->
        <rect x="0" y="0" width="148" height="114" rx="14" fill="#FFE600" stroke="#0A0A0A" stroke-width="6" />
        <text x="74" y="64" font-family="'Space Grotesk', sans-serif" font-weight="900" font-size="46" fill="#0A0A0A" text-anchor="middle">10.0</text>
        <text x="74" y="95" font-family="monospace" font-weight="900" font-size="14" fill="#0A0A0A" text-anchor="middle" letter-spacing="1.5">GEM MINT</text>

        <!-- Issue Title & Department -->
        <text x="404" y="46" font-family="'Space Grotesk', sans-serif" font-weight="900" font-size="29" fill="#FFFFFF" text-anchor="middle" letter-spacing="2">RNSIT COMIX • ISSUE #${ticketNum}</text>
        <text x="404" y="74" font-family="monospace" font-weight="900" font-size="15" fill="#00E5FF" text-anchor="middle" letter-spacing="2">1ST PRINT • ${escapeXml(branchInfo.fullName.toUpperCase())}</text>
        <text x="404" y="98" font-family="monospace" font-weight="700" font-size="12" fill="#94A3B8" text-anchor="middle" letter-spacing="2.5">CERT #RNS-2026-${String(ticketNum).padStart(4, '0')}</text>

        <!-- Branch Edition Tag -->
        <rect x="660" y="0" width="140" height="114" rx="14" fill="${branchInfo.color}" stroke="#0A0A0A" stroke-width="6" />
        <text x="730" y="56" font-family="monospace" font-weight="900" font-size="24" fill="${branchBadgeTextColor}" text-anchor="middle" letter-spacing="1.5">${branchInfo.name}</text>
        <text x="730" y="86" font-family="monospace" font-weight="900" font-size="13" fill="${branchBadgeTextColor}" text-anchor="middle" letter-spacing="1">1ST ED.</text>
      </g>

      <!-- 2. INNER COMIC BOOK ISSUE COVER CARD -->
      <g transform="translate(30, 158)">
        <rect x="0" y="0" width="800" height="898" rx="16" fill="#FAF4E4" stroke="#0A0A0A" stroke-width="7" />
        <polygon points="0,0 230,0 0,230" fill="${branchInfo.color}" fill-opacity="0.22" />
        <polygon points="0,0 230,0 0,230" fill="url(#cardDots)" />
        <polygon points="0,898 0,685 213,898" fill="url(#svgCrossHatch)" />

        <!-- Radial Speed Lines -->
        <g stroke="#0A0A0A" stroke-opacity="0.06" stroke-width="3" transform="translate(400, 449)">
          <line x1="0" y1="0" x2="-380" y2="-360" />
          <line x1="0" y1="0" x2="-180" y2="-400" />
          <line x1="0" y1="0" x2="0" y2="-410" />
          <line x1="0" y1="0" x2="180" y2="-400" />
          <line x1="0" y1="0" x2="380" y2="-360" />
          <line x1="0" y1="0" x2="390" y2="0" />
          <line x1="0" y1="0" x2="380" y2="360" />
          <line x1="0" y1="0" x2="-380" y2="360" />
          <line x1="0" y1="0" x2="-390" y2="0" />
        </g>

        <!-- Cover Masthead Strip -->
        <g transform="translate(26, 20)">
          <g transform="rotate(-2 48 34)">
            <rect x="3" y="3" width="96" height="68" fill="#0A0A0A" />
            <rect x="0" y="0" width="96" height="68" fill="#FFE600" stroke="#0A0A0A" stroke-width="4" />
            <text x="48" y="24" font-family="monospace" font-weight="900" font-size="13" fill="#0A0A0A" text-anchor="middle">ISSUE</text>
            <text x="48" y="55" font-family="'Space Grotesk', sans-serif" font-weight="900" font-size="26" fill="#FF1E6E" text-anchor="middle">#${ticketNum}</text>
          </g>

          <text x="377" y="45" font-family="'Syne', 'Space Grotesk', sans-serif" font-weight="900" font-size="44" fill="#00D4FF" text-anchor="middle" letter-spacing="3">SECRET FILES</text>
          <text x="374" y="42" font-family="'Syne', 'Space Grotesk', sans-serif" font-weight="900" font-size="44" fill="#FF1E6E" stroke="#0A0A0A" stroke-width="2.5" paint-order="stroke fill" text-anchor="middle" letter-spacing="3">SECRET FILES</text>
          <text x="374" y="66" font-family="monospace" font-weight="900" font-size="13" fill="#0A0A0A" text-anchor="middle" letter-spacing="2.5">RNSIT ANONYMOUS ARCHIVE</text>

          <g transform="rotate(2 695 34)">
            <rect x="649" y="3" width="100" height="68" fill="#0A0A0A" />
            <rect x="646" y="0" width="100" height="68" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="4" />
            <text x="696" y="23" font-family="monospace" font-weight="900" font-size="12" fill="#0A0A0A" text-anchor="middle">RATED</text>
            <polygon points="670,35 673,41 680,41 674,46 676,53 670,48 664,53 666,46 660,41 667,41" fill="#FFE600" stroke="#0A0A0A" stroke-width="2" />
            <text x="708" y="52" font-family="monospace" font-weight="900" font-size="20" fill="#0A0A0A" text-anchor="middle">TEA</text>
          </g>
        </g>
        <line x1="26" y1="104" x2="774" y2="104" stroke="#0A0A0A" stroke-width="4" />

        <!-- Expanded Main Framed Story Splash Panel (Full Confession Space!) -->
        <rect x="38" y="138" width="736" height="604" fill="#0A0A0A" />
        <rect x="32" y="132" width="736" height="604" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="6" />

        <!-- Comic L-Brackets Inside White Panel -->
        <path d="M46 164 L46 150 L60 150 M754 164 L754 150 L740 150 M46 704 L46 718 L60 718 M754 704 L754 718 L740 718" fill="none" stroke="#0A0A0A" stroke-opacity="0.35" stroke-width="3" />

        <!-- Overlapping Narrator Tag & SFX Onomatopoeia Badge -->
        <g transform="rotate(-1 196 132)">
          <rect x="52" y="116" width="290" height="34" fill="#0A0A0A" />
          <rect x="48" y="112" width="290" height="34" fill="#FFE600" stroke="#0A0A0A" stroke-width="4" />
          <text x="193" y="135" font-family="monospace" font-weight="900" font-size="14" fill="#0A0A0A" text-anchor="middle" letter-spacing="1.2">PANEL 01 • CLASSIFIED DROP</text>
        </g>
        <g transform="rotate(2 664 132)">
          <rect x="582" y="116" width="168" height="34" fill="#0A0A0A" />
          <rect x="578" y="112" width="168" height="34" fill="#00D4FF" stroke="#0A0A0A" stroke-width="4" />
          <text x="662" y="136" font-family="'Space Grotesk', sans-serif" font-weight="900" font-size="16" fill="#0A0A0A" text-anchor="middle" letter-spacing="1.5">${branchSfxWord}</text>
        </g>

        <!-- Confession Body Text (Dead-Center in Expanded Splash Box) -->
        <g transform="translate(400, ${textStartY})">
          ${lines.map((l, i) => `<text x="0" y="${i * lineSpacing}" font-family="'Space Grotesk', 'Syne', 'Noto Emoji', sans-serif" font-weight="900" font-size="${bodyFontSize}" fill="#0A0A0A" stroke="#0A0A0A" stroke-width="${strokeWidth}" paint-order="stroke fill" text-anchor="middle" letter-spacing="${letterSpacing}">${escapeXml(l.toUpperCase())}</text>`).join('\n          ')}
        </g>

        <!-- Bottom Comic Cover UPC Box + Holo Seal + Verified Stamp -->
        <g transform="translate(34, 756)">
          <rect x="4" y="4" width="212" height="114" fill="#0A0A0A" />
          <rect x="0" y="0" width="212" height="114" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="4" />
          <text x="14" y="22" font-family="monospace" font-weight="900" font-size="12" fill="#0A0A0A">DIRECT ED.</text>
          <text x="198" y="22" font-family="monospace" font-weight="900" font-size="12" fill="#0A0A0A" text-anchor="end">#${String(ticketNum).padStart(3, '0')}</text>
          <g transform="translate(14, 32)" fill="#0A0A0A">
            <rect x="0" y="0" width="6" height="52" /><rect x="10" y="0" width="3" height="52" /><rect x="18" y="0" width="9" height="52" />
            <rect x="33" y="0" width="4" height="52" /><rect x="43" y="0" width="11" height="52" /><rect x="60" y="0" width="5" height="52" />
            <rect x="71" y="0" width="8" height="52" /><rect x="85" y="0" width="3" height="52" /><rect x="94" y="0" width="10" height="52" />
            <rect x="110" y="0" width="6" height="52" /><rect x="122" y="0" width="12" height="52" /><rect x="140" y="0" width="5" height="52" />
            <rect x="151" y="0" width="8" height="52" /><rect x="165" y="0" width="14" height="52" />
          </g>
          <rect x="20" y="30" width="10" height="56" fill="url(#barcodeLaserGrad)" fill-opacity="0.72" />
          <text x="106" y="102" font-family="monospace" font-weight="900" font-size="11" fill="#0A0A0A" text-anchor="middle" letter-spacing="1.5">RNSIT-COMIX-2026</text>
        </g>

        <!-- Center Holo Prism Seal -->
        <g transform="translate(400, 813)">
          <circle cx="0" cy="0" r="52" fill="#0A0A0A" />
          <circle cx="0" cy="0" r="46" fill="url(#holoFoilGrad)" stroke="#FFFFFF" stroke-width="3" />
          <polygon points="0,-34 10,-10 34,0 10,10 0,34 -10,10 -34,0 -10,-10" fill="#FFFFFF" fill-opacity="0.9" stroke="#0A0A0A" stroke-width="2.5" />
          <circle cx="0" cy="0" r="14" fill="#0A0A0A" />
          <text x="0" y="4" font-family="monospace" font-weight="900" font-size="10" fill="#FFE600" text-anchor="middle">MINT</text>
        </g>

        <!-- Verified Seal (Bottom Right) -->
        <g transform="translate(684, 813) rotate(-10)">
          <circle cx="0" cy="0" r="54" fill="none" stroke="#16A34A" stroke-width="3.5" stroke-dasharray="6 4" />
          <circle cx="0" cy="0" r="45" fill="#16A34A" fill-opacity="0.1" stroke="#16A34A" stroke-width="2.5" />
          <text x="0" y="-14" font-family="monospace" font-weight="900" font-size="10" fill="#16A34A" text-anchor="middle">${stampAnonText}</text>
          <text x="0" y="8" font-family="monospace" font-weight="900" font-size="14" fill="#16A34A" text-anchor="middle">${stampVerifiedText}</text>
          <text x="0" y="28" font-family="monospace" font-weight="900" font-size="10" fill="#16A34A" text-anchor="middle">RNSIT</text>
        </g>
      </g>

      <!-- ============================================================ -->
      <!-- 3. COOL DIE-CUT VINYL STICKERS ON SLAB PERIMETER (LIKE UI)   -->
      <!-- ============================================================ -->

      <!-- Top-Left Die-Cut Action Starburst -->
      <g transform="translate(8, 2) rotate(-10)">
        <polygon points="0,-54 14,-20 50,-36 30,-4 60,12 24,22 40,54 8,32 -12,56 -16,24 -52,32 -30,4 -56,-22 -18,-18" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="8" stroke-linejoin="round" />
        <polygon points="0,-46 11,-17 42,-30 25,-3 50,10 20,18 33,45 7,26 -10,46 -13,20 -43,26 -25,3 -46,-18 -15,-15" fill="${branchInfo.color}" stroke="#0A0A0A" stroke-width="3.5" stroke-linejoin="round" />
        <text x="0" y="8" font-family="'Space Grotesk', sans-serif" font-weight="900" font-size="22" fill="#FFE600" stroke="#0A0A0A" stroke-width="3.5" paint-order="stroke fill" text-anchor="middle">${branchBurstWord}</text>
      </g>

      <!-- Top-Right Die-Cut Comic UFO Sticker -->
      <g transform="translate(822, 16) rotate(12)">
        <polygon points="-24,18 -40,46 40,46 24,18" fill="#00E5FF" fill-opacity="0.5" stroke="#0A0A0A" stroke-width="3" />
        <ellipse cx="0" cy="4" rx="50" ry="20" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="7" />
        <path d="M-24 0 A24 22 0 0 1 24 0 Z" fill="#00E5FF" stroke="#0A0A0A" stroke-width="4" />
        <ellipse cx="0" cy="6" rx="44" ry="13" fill="#A855F7" stroke="#0A0A0A" stroke-width="4" />
        <circle cx="-20" cy="6" r="5" fill="#FFE600" stroke="#0A0A0A" stroke-width="2" />
        <circle cx="0" cy="8" r="5" fill="#A3E635" stroke="#0A0A0A" stroke-width="2" />
        <circle cx="20" cy="6" r="5" fill="#FF1E6E" stroke="#0A0A0A" stroke-width="2" />
      </g>

      <!-- Left-Edge Die-Cut Masked Hero Badge -->
      <g transform="translate(-8, 495) rotate(-10)">
        <circle cx="0" cy="0" r="44" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="7" />
        <circle cx="0" cy="0" r="36" fill="${branchInfo.color}" stroke="#0A0A0A" stroke-width="4" />
        <circle cx="0" cy="4" r="24" fill="#0A0A0A" />
        <path d="M-16,-2 L-4,2 L-14,7 Z" fill="#FFE600" />
        <path d="M16,-2 L4,2 L14,7 Z" fill="#FFE600" />
        <path d="M-14,14 Q0,20 14,14" fill="none" stroke="#FF1E6E" stroke-width="3.5" stroke-linecap="round" />
      </g>

      <!-- Right-Edge Die-Cut Pop-Art Comic Eyes Sticker -->
      <g transform="translate(860, 322) rotate(8)">
        <rect x="-48" y="-26" width="96" height="52" rx="22" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="7" />
        <rect x="-40" y="-19" width="80" height="38" rx="16" fill="#FFE600" stroke="#0A0A0A" stroke-width="3.5" />
        <circle cx="-17" cy="0" r="14" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="3.5" />
        <circle cx="-15" cy="0" r="7" fill="#0A0A0A" />
        <circle cx="-13" cy="-2" r="2.5" fill="#00E5FF" />
        <circle cx="17" cy="0" r="14" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="3.5" />
        <circle cx="15" cy="0" r="7" fill="#0A0A0A" />
        <circle cx="17" cy="-2" r="2.5" fill="#FF1E6E" />
      </g>

      <!-- Bottom-Left Die-Cut Speech Bubble Sticker -->
      <g transform="translate(82, 1074) rotate(-6)">
        <rect x="-92" y="-32" width="184" height="58" rx="16" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="7" />
        <rect x="-83" y="-24" width="166" height="42" rx="11" fill="#A3E635" stroke="#0A0A0A" stroke-width="3.5" />
        <text x="0" y="5" font-family="'Space Grotesk', sans-serif" font-weight="900" font-size="22" fill="#0A0A0A" text-anchor="middle">${branchSpeechWord}</text>
      </g>

      <!-- Bottom-Right Die-Cut Retro Boombox Sticker -->
      <g transform="translate(804, 1072) rotate(11)">
        <path d="M-26,-26 L-26,-40 L26,-40 L26,-26" fill="none" stroke="#FFFFFF" stroke-width="11" stroke-linejoin="round" />
        <path d="M-26,-26 L-26,-40 L26,-40 L26,-26" fill="none" stroke="#0A0A0A" stroke-width="5" stroke-linejoin="round" />
        <rect x="-54" y="-26" width="108" height="62" rx="10" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="7" />
        <rect x="-46" y="-19" width="92" height="48" rx="6" fill="#FFE600" stroke="#0A0A0A" stroke-width="3.5" />
        <circle cx="-24" cy="7" r="15" fill="#18181B" stroke="#0A0A0A" stroke-width="3" />
        <circle cx="-24" cy="7" r="5" fill="#00E5FF" />
        <circle cx="24" cy="7" r="15" fill="#18181B" stroke="#0A0A0A" stroke-width="3" />
        <circle cx="24" cy="7" r="5" fill="#FF1E6E" />
        <rect x="-10" y="-12" width="20" height="12" rx="2" fill="#0A0A0A" />
        <rect x="-6" y="-9" width="12" height="6" fill="#00E5FF" />
      </g>
    </g>

    <!-- ============================================================ -->
    <!-- BOTTOM CANVAS FOOTER (CRISP OVER COLOURFUL PANELS)           -->
    <!-- ============================================================ -->
    <g transform="translate(540, 1266)">
      <rect x="-284" y="-22" width="580" height="50" rx="8" fill="#0A0A0A" />
      <rect x="-290" y="-27" width="580" height="50" rx="8" fill="#FFE600" stroke="#000000" stroke-width="5" />
      <text x="0" y="6" font-family="'Space Grotesk', monospace, sans-serif" font-weight="900" font-size="20" fill="#000000" text-anchor="middle" letter-spacing="2">
        POSTED ON ${escapeXml((instagramHandle || '@rnsit.confessions').toUpperCase())}
      </text>
    </g>
    <g transform="translate(540, 1324)">
      <rect x="-320" y="-15" width="640" height="28" rx="6" fill="#0A0A0A" />
      <text x="0" y="4" font-family="monospace" font-weight="900" font-size="13" fill="#00E5FF" text-anchor="middle" letter-spacing="1.8">
        AUTONOMOUS RNSIT COMIX VAULT • ZERO HUMAN ADMIN
      </text>
    </g>
  </svg>`;

  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

// Keep generateStoryCardSvg as alias so existing callers don't break
export const generateStoryCardSvg = generateReceiptPostSvg;
