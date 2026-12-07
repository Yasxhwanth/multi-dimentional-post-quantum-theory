import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';

const DATA_DIR = path.resolve('server/data');
const SQLITE_FILE = path.join(DATA_DIR, 'confess.db');
const SUGGESTIONS_FILE = path.resolve('server/uploads/suggestions.json');

const FILES = {
  confessions: path.join(DATA_DIR, 'confessions.json'),
  deviceTags: path.join(DATA_DIR, 'deviceTags.json'),
  timeouts: path.join(DATA_DIR, 'timeouts.json'),
  intrusions: path.join(DATA_DIR, 'intrusionLogs.json'),
  securitySettings: path.join(DATA_DIR, 'security_settings.json'),
  ticketCounter: path.join(DATA_DIR, 'ticketCounter.json'),
  ipCarrierCache: path.join(DATA_DIR, 'ipCarrierCache.json'),
  suggestions: SUGGESTIONS_FILE,
};

function readJsonSafe(filePath, fallback) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch { }
  return fallback;
}

class AppDatabase {
  constructor() {
    this.driver = 'json';
    this.pgPool = null;
    this.sqlite = null;
    this.ready = false;

    // Fast synchronous in-memory mirror kept in lockstep with SQLite/Postgres
    this.cache = {
      confessions: [],
      deviceTags: [],
      timeouts: [],
      intrusions: [],
      suggestions: [],
      securitySettings: { blockTor: true, blockProxies: true, requireCampusNetwork: false },
      ticketCounter: { lastTicket: 0, updatedAt: new Date().toISOString() },
      ipCarrierCache: {},
    };

    // Serialized write chain for async Postgres persistence
    this.pgWriteQueue = Promise.resolve();
    this.pgError = null;
  }

  async init() {
    if (this.ready) return this.driver;

    const databaseUrl = (process.env.DATABASE_URL || '').trim().replace(/^['"]|['"]$/g, '');
    if (databaseUrl) {
      try {
        const useSsl = !/localhost|127\.0\.0\.1/i.test(databaseUrl);
        this.pgPool = new Pool({
          connectionString: databaseUrl,
          ssl: useSsl ? { rejectUnauthorized: false } : false,
          max: 8,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 6000,
        });

        await this.pgPool.query(`
          CREATE TABLE IF NOT EXISTS confessions (
            id TEXT PRIMARY KEY,
            ticket_number INTEGER,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            data JSONB NOT NULL
          );
          CREATE INDEX IF NOT EXISTS idx_confessions_created ON confessions (created_at DESC);

          CREATE TABLE IF NOT EXISTS app_kv (
            key TEXT PRIMARY KEY,
            value JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );

          CREATE TABLE IF NOT EXISTS ip_carrier_cache (
            ip TEXT PRIMARY KEY,
            data JSONB NOT NULL,
            updated_at BIGINT NOT NULL
          );

          ALTER TABLE confessions ENABLE ROW LEVEL SECURITY;
          ALTER TABLE app_kv ENABLE ROW LEVEL SECURITY;
          ALTER TABLE ip_carrier_cache ENABLE ROW LEVEL SECURITY;
        `);

        this.driver = 'postgres';
        await this._loadOrSeedPostgres();
        this.ready = true;
        console.log(`[DB] Connected to PostgreSQL (${this.cache.confessions.length} confessions loaded).`);
        return this.driver;
      } catch (err) {
        this.pgError = err.message;
        console.error('[DB] PostgreSQL init failed, falling back to SQLite/JSON:', err.message);
        try {
          await this.pgPool?.end();
        } catch { }
        this.pgPool = null;
      }
    }

    // Secondary ACID engine: built-in Node SQLite (`node:sqlite`, available in Node 22.5+/24)
    try {
      const { DatabaseSync } = await import('node:sqlite');
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      this.sqlite = new DatabaseSync(SQLITE_FILE);
      this.sqlite.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;

        CREATE TABLE IF NOT EXISTS confessions (
          id TEXT PRIMARY KEY,
          ticket_number INTEGER,
          created_at TEXT NOT NULL,
          data TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_confessions_created ON confessions (created_at DESC);

        CREATE TABLE IF NOT EXISTS app_kv (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS ip_carrier_cache (
          ip TEXT PRIMARY KEY,
          data TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );
      `);

      this.driver = 'sqlite';
      this._loadOrSeedSqlite();
      this.ready = true;
      console.log(`[DB] SQLite initialized at ${SQLITE_FILE} (${this.cache.confessions.length} confessions loaded).`);
      return this.driver;
    } catch (sqliteErr) {
      console.warn('[DB] SQLite unavailable, using JSON file storage:', sqliteErr.message);
    }

    this._loadJsonFallback();
    this.driver = 'json';
    this.ready = true;
    console.log(`[DB] JSON store loaded (${this.cache.confessions.length} confessions).`);
    return this.driver;
  }

  _loadSeedFiles() {
    const confessions = readJsonSafe(FILES.confessions, []);
    const deviceTags = readJsonSafe(FILES.deviceTags, []);
    const timeouts = readJsonSafe(FILES.timeouts, []);
    const intrusions = readJsonSafe(FILES.intrusions, []);
    const suggestions = readJsonSafe(FILES.suggestions, []);
    const securitySettings = readJsonSafe(FILES.securitySettings, {
      blockTor: true,
      blockProxies: true,
      requireCampusNetwork: false,
    });
    const ticketCounter = readJsonSafe(FILES.ticketCounter, {
      lastTicket: 0,
      updatedAt: new Date().toISOString(),
    });
    const ipCarrierCache = readJsonSafe(FILES.ipCarrierCache, {});

    return {
      confessions: Array.isArray(confessions) ? confessions : [],
      deviceTags: Array.isArray(deviceTags) ? deviceTags : [],
      timeouts: Array.isArray(timeouts) ? timeouts : [],
      intrusions: Array.isArray(intrusions) ? intrusions : [],
      suggestions: Array.isArray(suggestions) ? suggestions : [],
      securitySettings: { blockTor: true, blockProxies: true, requireCampusNetwork: false, ...(securitySettings || {}) },
      ticketCounter: ticketCounter && typeof ticketCounter.lastTicket === 'number' ? ticketCounter : { lastTicket: 0, updatedAt: new Date().toISOString() },
      ipCarrierCache: ipCarrierCache && typeof ipCarrierCache === 'object' ? ipCarrierCache : {},
    };
  }

  _loadJsonFallback() {
    this.cache = this._loadSeedFiles();
  }

  _loadOrSeedSqlite() {
    const db = this.sqlite;
    const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM confessions').get();
    const seeds = this._loadSeedFiles();

    if (!countRow || countRow.cnt === 0) {
      if (seeds.confessions.length > 0) {
        const ins = db.prepare('INSERT OR REPLACE INTO confessions (id, ticket_number, created_at, data) VALUES (?, ?, ?, ?)');
        for (const c of seeds.confessions.slice(0, 5000)) {
          if (!c?.id) continue;
          ins.run(c.id, c.ticketNumber || null, c.createdAt || new Date().toISOString(), JSON.stringify(c));
        }
      }
    }

    const kvGet = db.prepare('SELECT value FROM app_kv WHERE key = ?');
    const kvSet = db.prepare('INSERT OR REPLACE INTO app_kv (key, value, updated_at) VALUES (?, ?, ?)');
    const nowIso = new Date().toISOString();

    const loadKv = (key, seedVal) => {
      const row = kvGet.get(key);
      if (row && row.value) {
        try {
          return JSON.parse(row.value);
        } catch { }
      }
      kvSet.run(key, JSON.stringify(seedVal), nowIso);
      return seedVal;
    };

    const rows = db.prepare('SELECT data FROM confessions ORDER BY created_at DESC LIMIT 5000').all();
    this.cache.confessions = rows.map((r) => JSON.parse(r.data));
    this.cache.deviceTags = loadKv('deviceTags', seeds.deviceTags);
    this.cache.timeouts = loadKv('timeouts', seeds.timeouts);
    this.cache.intrusions = loadKv('intrusions', seeds.intrusions);
    this.cache.suggestions = loadKv('suggestions', seeds.suggestions);
    this.cache.securitySettings = loadKv('securitySettings', seeds.securitySettings);
    this.cache.ticketCounter = loadKv('ticketCounter', seeds.ticketCounter);

    const carrierRows = db.prepare('SELECT ip, data FROM ip_carrier_cache').all();
    if (carrierRows.length === 0 && Object.keys(seeds.ipCarrierCache).length > 0) {
      const insIp = db.prepare('INSERT OR REPLACE INTO ip_carrier_cache (ip, data, updated_at) VALUES (?, ?, ?)');
      for (const [ip, val] of Object.entries(seeds.ipCarrierCache)) {
        insIp.run(ip, JSON.stringify(val), val?.updatedAt || Date.now());
      }
      this.cache.ipCarrierCache = seeds.ipCarrierCache;
    } else {
      const map = {};
      for (const row of carrierRows) {
        try {
          map[row.ip] = JSON.parse(row.data);
        } catch { }
      }
      this.cache.ipCarrierCache = map;
    }
  }

  async _loadOrSeedPostgres() {
    const pool = this.pgPool;
    const seeds = this._loadSeedFiles();

    const { rows: countRows } = await pool.query('SELECT COUNT(*)::int AS cnt FROM confessions');
    if ((countRows[0]?.cnt || 0) === 0 && seeds.confessions.length > 0) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        for (const c of seeds.confessions.slice(0, 5000)) {
          if (!c?.id) continue;
          await client.query(
            `INSERT INTO confessions (id, ticket_number, created_at, data)
             VALUES ($1, $2, $3, $4::jsonb)
             ON CONFLICT (id) DO NOTHING`,
            [c.id, c.ticketNumber || null, c.createdAt || new Date().toISOString(), JSON.stringify(c)]
          );
        }
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    }

    const { rows: confRows } = await pool.query('SELECT data FROM confessions ORDER BY created_at DESC LIMIT 5000');
    this.cache.confessions = confRows.map((r) => r.data);

    const { rows: kvRows } = await pool.query('SELECT key, value FROM app_kv');
    const kvMap = new Map(kvRows.map((r) => [r.key, r.value]));

    const getOrSeedKv = async (key, seedVal) => {
      if (kvMap.has(key)) return kvMap.get(key);
      await pool.query(
        `INSERT INTO app_kv (key, value, updated_at) VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key) DO NOTHING`,
        [key, JSON.stringify(seedVal)]
      );
      return seedVal;
    };

    this.cache.deviceTags = await getOrSeedKv('deviceTags', seeds.deviceTags);
    this.cache.timeouts = await getOrSeedKv('timeouts', seeds.timeouts);
    this.cache.intrusions = await getOrSeedKv('intrusions', seeds.intrusions);
    this.cache.suggestions = await getOrSeedKv('suggestions', seeds.suggestions);
    this.cache.securitySettings = await getOrSeedKv('securitySettings', seeds.securitySettings);
    this.cache.ticketCounter = await getOrSeedKv('ticketCounter', seeds.ticketCounter);

    const { rows: ipRows } = await pool.query('SELECT ip, data FROM ip_carrier_cache ORDER BY updated_at DESC LIMIT 2000');
    if (ipRows.length === 0 && Object.keys(seeds.ipCarrierCache).length > 0) {
      for (const [ip, val] of Object.entries(seeds.ipCarrierCache)) {
        await pool.query(
          `INSERT INTO ip_carrier_cache (ip, data, updated_at) VALUES ($1, $2::jsonb, $3)
           ON CONFLICT (ip) DO NOTHING`,
          [ip, JSON.stringify(val), val?.updatedAt || Date.now()]
        );
      }
      this.cache.ipCarrierCache = seeds.ipCarrierCache;
    } else {
      const ipObj = {};
      for (const r of ipRows) ipObj[r.ip] = r.data;
      this.cache.ipCarrierCache = ipObj;
    }
  }

  _enqueuePg(fn) {
    if (!this.pgPool) return;
    this.pgWriteQueue = this.pgWriteQueue
      .then(fn)
      .catch((err) => console.error('[DB] Async PostgreSQL write error:', err.message));
  }

  _syncConfessionsToSqlite(list) {
    if (!this.sqlite) return;
    const db = this.sqlite;
    const sliced = list.slice(0, 5000);
    db.exec('BEGIN');
    try {
      db.exec('DELETE FROM confessions');
      const ins = db.prepare('INSERT OR REPLACE INTO confessions (id, ticket_number, created_at, data) VALUES (?, ?, ?, ?)');
      for (const c of sliced) {
        if (!c?.id) continue;
        ins.run(c.id, c.ticketNumber || null, c.createdAt || new Date().toISOString(), JSON.stringify(c));
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }

  _syncKv(key, val) {
    if (this.sqlite) {
      this.sqlite
        .prepare('INSERT OR REPLACE INTO app_kv (key, value, updated_at) VALUES (?, ?, ?)')
        .run(key, JSON.stringify(val), new Date().toISOString());
    } else if (this.pgPool) {
      const serialized = JSON.stringify(val);
      this._enqueuePg(async () => {
        await this.pgPool.query(
          `INSERT INTO app_kv (key, value, updated_at) VALUES ($1, $2::jsonb, NOW())
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
          [key, serialized]
        );
      });
    }
  }

  // ---- Public Synchronous Store API ----

  getConfessions() {
    return this.cache.confessions;
  }

  saveConfessions(list) {
    const sliced = (Array.isArray(list) ? list : []).slice(0, 5000);
    this.cache.confessions = sliced;

    if (this.sqlite) {
      this._syncConfessionsToSqlite(sliced);
    } else if (this.pgPool) {
      const snapshot = sliced.map((c) => ({ ...c }));
      this._enqueuePg(async () => {
        const client = await this.pgPool.connect();
        try {
          await client.query('BEGIN');
          const ids = snapshot.map((c) => c.id).filter(Boolean);
          if (ids.length > 0) {
            await client.query('DELETE FROM confessions WHERE NOT (id = ANY($1::text[]))', [ids]);
          } else {
            await client.query('DELETE FROM confessions');
          }
          for (const c of snapshot) {
            if (!c?.id) continue;
            await client.query(
              `INSERT INTO confessions (id, ticket_number, created_at, data)
               VALUES ($1, $2, $3, $4::jsonb)
               ON CONFLICT (id) DO UPDATE SET
                 ticket_number = EXCLUDED.ticket_number,
                 created_at = EXCLUDED.created_at,
                 data = EXCLUDED.data`,
              [c.id, c.ticketNumber || null, c.createdAt || new Date().toISOString(), JSON.stringify(c)]
            );
          }
          await client.query('COMMIT');
        } catch (e) {
          await client.query('ROLLBACK').catch(() => {});
          throw e;
        } finally {
          client.release();
        }
      });
    } else {
      try {
        if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.writeFileSync(FILES.confessions, JSON.stringify(sliced, null, 2), 'utf8');
      } catch { }
    }
  }

  getDeviceTags() {
    return this.cache.deviceTags;
  }

  saveDeviceTags(tags) {
    const sliced = (Array.isArray(tags) ? tags : []).slice(0, 1000);
    this.cache.deviceTags = sliced;
    this._syncKv('deviceTags', sliced);
    if (this.driver === 'json') {
      try {
        fs.writeFileSync(FILES.deviceTags, JSON.stringify(sliced, null, 2), 'utf8');
      } catch { }
    }
  }

  getTimeouts() {
    return this.cache.timeouts;
  }

  saveTimeouts(timeouts) {
    const sliced = (Array.isArray(timeouts) ? timeouts : []).slice(0, 1000);
    this.cache.timeouts = sliced;
    this._syncKv('timeouts', sliced);
    if (this.driver === 'json') {
      try {
        fs.writeFileSync(FILES.timeouts, JSON.stringify(sliced, null, 2), 'utf8');
      } catch { }
    }
  }

  getIntrusions() {
    return this.cache.intrusions;
  }

  saveIntrusions(logs) {
    const sliced = (Array.isArray(logs) ? logs : []).slice(0, 250);
    this.cache.intrusions = sliced;
    this._syncKv('intrusions', sliced);
    if (this.driver === 'json') {
      try {
        fs.writeFileSync(FILES.intrusions, JSON.stringify(sliced, null, 2), 'utf8');
      } catch { }
    }
  }

  getSuggestions() {
    return this.cache.suggestions;
  }

  saveSuggestions(list) {
    const sliced = (Array.isArray(list) ? list : []).slice(0, 300);
    this.cache.suggestions = sliced;
    this._syncKv('suggestions', sliced);
    if (this.driver === 'json') {
      try {
        const dir = path.dirname(FILES.suggestions);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(FILES.suggestions, JSON.stringify(sliced, null, 2), 'utf8');
      } catch { }
    }
  }

  getSecuritySettings() {
    return this.cache.securitySettings;
  }

  saveSecuritySettings(settings) {
    this.cache.securitySettings = settings;
    this._syncKv('securitySettings', settings);
    if (this.driver === 'json') {
      try {
        fs.writeFileSync(FILES.securitySettings, JSON.stringify(settings, null, 2), 'utf8');
      } catch { }
    }
  }

  getTicketCounter() {
    return this.cache.ticketCounter;
  }

  saveTicketCounter(counterObj) {
    this.cache.ticketCounter = counterObj;
    this._syncKv('ticketCounter', counterObj);
    if (this.driver === 'json') {
      try {
        fs.writeFileSync(FILES.ticketCounter, JSON.stringify(counterObj), 'utf8');
      } catch { }
    }
  }

  getIpCarrierMap() {
    return this.cache.ipCarrierCache;
  }

  saveIpCarrierEntry(ip, dataObj) {
    if (!ip || !dataObj) return;
    this.cache.ipCarrierCache[ip] = dataObj;
    const ts = dataObj.updatedAt || Date.now();
    if (this.sqlite) {
      this.sqlite
        .prepare('INSERT OR REPLACE INTO ip_carrier_cache (ip, data, updated_at) VALUES (?, ?, ?)')
        .run(ip, JSON.stringify(dataObj), ts);
    } else if (this.pgPool) {
      const serialized = JSON.stringify(dataObj);
      this._enqueuePg(async () => {
        await this.pgPool.query(
          `INSERT INTO ip_carrier_cache (ip, data, updated_at) VALUES ($1, $2::jsonb, $3)
           ON CONFLICT (ip) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`,
          [ip, serialized, ts]
        );
      });
    } else {
      try {
        fs.writeFileSync(FILES.ipCarrierCache, JSON.stringify(this.cache.ipCarrierCache, null, 2), 'utf8');
      } catch { }
    }
  }

  getStatus() {
    return {
      driver: this.driver,
      ready: this.ready,
      hasDatabaseUrl: Boolean((process.env.DATABASE_URL || '').trim()),
      pgError: this.pgError || undefined,
      totalConfessions: this.cache.confessions.length,
      totalTimeouts: this.cache.timeouts.length,
      cachedCarriers: Object.keys(this.cache.ipCarrierCache).length,
    };
  }
}

export const db = new AppDatabase();
