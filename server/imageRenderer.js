import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import https from 'https';
import path from 'path';
import fs from 'fs';

/**
 * Uploads a JPEG buffer to a high-speed public CDN (iili.io via freeimage API)
 * so Instagram Graph API can reliably download it with 0ms cold-start delay.
 */
function uploadJpegToPublicCdnSingle(jpegBuffer) {
  return new Promise((resolve, reject) => {
    const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
    let body = '';
    body += '--' + boundary + '\r\n';
    body += 'Content-Disposition: form-data; name="key"\r\n\r\n';
    body += '6d207e02198a847aa98d0a2a901485a5\r\n';
    body += '--' + boundary + '\r\n';
    body += 'Content-Disposition: form-data; name="action"\r\n\r\n';
    body += 'upload\r\n';
    body += '--' + boundary + '\r\n';
    body += 'Content-Disposition: form-data; name="source"; filename="confession-receipt.jpg"\r\n';
    body += 'Content-Type: image/jpeg\r\n\r\n';

    const payloadHeader = Buffer.from(body, 'utf8');
    const payloadFooter = Buffer.from('\r\n--' + boundary + '--\r\n', 'utf8');
    const fullBuffer = Buffer.concat([payloadHeader, jpegBuffer, payloadFooter]);

    const req = https.request({
      hostname: 'freeimage.host',
      path: '/api/1/upload',
      method: 'POST',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        'Content-Type': 'multipart/form-data; boundary=' + boundary,
        'Content-Length': fullBuffer.length,
      },
    }, (res) => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => {
        try {
          const json = JSON.parse(d);
          const directUrl = json?.image?.url || json?.image?.display_url;
          if (directUrl && directUrl.startsWith('https://')) {
            console.log('[CDN] Uploaded confession receipt to permanent CDN:', directUrl);
            resolve(directUrl);
          } else {
            reject(new Error('CDN upload did not return image URL: ' + d.slice(0, 100)));
          }
        } catch (parseErr) {
          reject(parseErr);
        }
      });
    });

    req.setTimeout(10000, () => {
      req.destroy(new Error('CDN upload timed out after 10s'));
    });

    req.on('error', reject);
    req.write(fullBuffer);
    req.end();
  });
}

/**
 * Uploads a JPEG buffer to a high-speed public CDN (iili.io via freeimage API)
 * with automatic 1-time failover retry.
 */
export async function uploadJpegToPublicCdn(jpegBuffer, maxRetries = 1) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await uploadJpegToPublicCdnSingle(jpegBuffer);
    } catch (err) {
      if (attempt === maxRetries) {
        throw err;
      }
      console.warn(`[CDN] Attempt ${attempt + 1} failed: ${err.message}. Retrying in 1.2s...`);
      await new Promise(r => setTimeout(r, 1200));
    }
  }
}

/**
 * Converts an SVG string into a high-quality 1080x1350 JPEG buffer for Instagram feed upload.
 */
export async function convertSvgToJpegBuffer(svgString) {
  // Sanitize any '--' inside comments and normalize accidentally uppercased XML entity refs (&AMP;, &LT;, &GT;)
  const sanitizedSvg = svgString
    .replace(/<!--[\s\S]*?-->/g, (match) => {
      return '<!-- ' + match.slice(4, -3).replace(/--/g, ' - ') + ' -->';
    })
    .replace(/&(AMP|LT|GT|QUOT|APOS);/g, (_, name) => `&${name.toLowerCase()};`);

  const fontsDir = path.resolve('server/fonts');
  const fontFiles = [
    path.join(fontsDir, 'SpaceGrotesk-Bold.ttf'),
    path.join(fontsDir, 'Syne-Bold.ttf'),
    path.join(fontsDir, 'JetBrainsMono-Bold.ttf'),
    path.join(fontsDir, 'NotoEmoji.ttf'),
  ].filter(f => fs.existsSync(f));

  const resvg = new Resvg(sanitizedSvg, {
    fitTo: {
      mode: 'width',
      value: 1080,
    },
    font: {
      loadSystemFonts: true,
      fontDirs: [fontsDir],
      fontFiles: fontFiles,
      defaultFontFamily: 'Space Grotesk',
      sansSerifFamily: 'Space Grotesk',
      monospaceFamily: 'JetBrains Mono',
    },
  });

  const pngData = resvg.render();
  const pngBuffer = pngData.asPng();

  // Convert PNG to high-quality JPEG (95% quality RGB) using sharp (100% cloud-native, zero Python dependencies)
  return await sharp(pngBuffer).jpeg({ quality: 95 }).toBuffer();
}
