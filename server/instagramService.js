import { IgApiClient } from 'instagram-private-api';
import fs from 'fs';
import path from 'path';

const SESSION_FILE = path.resolve('server/.ig_session.json');

class InstagramService {
  constructor() {
    this.ig = new IgApiClient();
    this.isLoggedIn = false;
    this.currentAccount = null;
  }

  getCredentials() {
    return {
      username: (process.env.IG_USERNAME || 'rnsit.confessions').trim().replace('@', ''),
      password: (process.env.IG_PASSWORD || '').trim(),
      sessionId: (process.env.IG_SESSION_ID || '').trim(),
      userId: (process.env.IG_USER_ID || '').trim(),
    };
  }

  async getClient() {
    const { username, password, sessionId, userId } = this.getCredentials();

    this.ig.state.generateDevice(username);

    // 1. Try Cookie Session ID if provided (bypasses CAA / app version checks)
    if (sessionId) {
      try {
        const extractedUserId = userId || sessionId.split('%3A')[0].split(':')[0];
        
        // Set on both mobile and web domains
        for (const domain of ['https://i.instagram.com', 'https://www.instagram.com']) {
          await this.ig.state.cookieJar.setCookie(
            `sessionid=${sessionId}; Domain=.instagram.com; Path=/; Secure; HttpOnly`,
            domain
          );
          if (extractedUserId) {
            await this.ig.state.cookieJar.setCookie(
              `ds_user_id=${extractedUserId}; Domain=.instagram.com; Path=/; Secure`,
              domain
            );
          }
        }

        // Test fetching current user
        const user = await this.ig.account.currentUser();
        this.isLoggedIn = true;
        this.currentAccount = user;
        console.log(`[Instagram] Authenticated successfully via session ID as @${user.username} (${user.pk})`);

        // Serialize and cache the session state
        const serialized = await this.ig.state.serialize();
        delete serialized.constants;
        fs.writeFileSync(SESSION_FILE, JSON.stringify(serialized, null, 2), 'utf8');

        return this.ig;
      } catch (err) {
        console.warn('[Instagram] Session ID cookie authentication error:', err.message);
      }
    }

    // 2. Try restoring saved serialized session from disk
    if (fs.existsSync(SESSION_FILE)) {
      try {
        const savedData = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
        await this.ig.state.deserialize(savedData);
        const user = await this.ig.account.currentUser();
        this.isLoggedIn = true;
        this.currentAccount = user;
        console.log(`[Instagram] Serialized session restored for @${user.username} (${user.pk})`);
        return this.ig;
      } catch (err) {
        console.warn('[Instagram] Saved session invalid or expired, falling back...', err.message);
        try { fs.unlinkSync(SESSION_FILE); } catch {}
      }
    }

    if (!password) {
      throw new Error('Neither IG_PASSWORD nor IG_SESSION_ID is configured in .env.');
    }

    // Fresh login
    console.log(`[Instagram] Attempting fresh login for @${username}...`);
    try {
      // Simulate pre-login app flow to avoid bot flags
      await this.ig.simulate.preLoginFlow();
      const user = await this.ig.account.login(username, password);
      process.nextTick(async () => await this.ig.simulate.postLoginFlow());

      // Save serialized session
      const serialized = await this.ig.state.serialize();
      delete serialized.constants; // Keep session lean
      fs.writeFileSync(SESSION_FILE, JSON.stringify(serialized, null, 2), 'utf8');

      this.isLoggedIn = true;
      this.currentAccount = user;
      console.log(`[Instagram] Successfully authenticated as @${user.username}`);
      return this.ig;
    } catch (loginErr) {
      console.error('[Instagram] Login failed:', loginErr.message);
      throw loginErr;
    }
  }

  async testConnection() {
    const { username, password } = this.getCredentials();
    if (!password) {
      return {
        configured: false,
        message: 'Instagram password not found. Please set IG_PASSWORD in your .env file.',
        username,
      };
    }

    try {
      const client = await this.getClient();
      const user = await client.account.currentUser();
      return {
        configured: true,
        authenticated: true,
        username: user.username,
        fullName: user.full_name,
        pk: user.pk,
        isPrivate: user.is_private,
        profilePicUrl: user.profile_pic_url,
      };
    } catch (err) {
      return {
        configured: true,
        authenticated: false,
        username,
        error: err.message,
      };
    }
  }

  async publishFeedPost(jpegBuffer, caption) {
    const client = await this.getClient();

    console.log(`[Instagram] Uploading feed photo (${jpegBuffer.length} bytes)...`);
    const publishResult = await client.publish.photo({
      file: jpegBuffer,
      caption: caption,
    });

    const mediaCode = publishResult.media.code;
    const mediaId = publishResult.media.id;
    const permalink = mediaCode ? `https://www.instagram.com/p/${mediaCode}/` : undefined;

    console.log(`[Instagram] Post published successfully! Media ID: ${mediaId}, URL: ${permalink}`);

    return {
      success: true,
      mediaId,
      mediaCode,
      permalink,
      timestamp: new Date().toISOString(),
    };
  }

  clearSession() {
    if (fs.existsSync(SESSION_FILE)) {
      fs.unlinkSync(SESSION_FILE);
    }
    this.isLoggedIn = false;
    this.currentAccount = null;
  }
}

export const instagramService = new InstagramService();
