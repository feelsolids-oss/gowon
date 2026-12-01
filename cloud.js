(() => {
  const TD = (window.JinanTD = window.JinanTD || {});
  const SESSION_KEY = 'jinan_td_supabase_session_v1';
  const PENDING_PROFILE_KEY = 'jinan_td_pending_profile_v1';
  const INTERNAL_ID_DOMAIN = '@id.gowon.jinan.kr';

  function getConfig() {
    const cfg = TD.SUPABASE_CONFIG || {};
    return {
      url: (cfg.url || '').replace(/\/+$/, ''),
      key: cfg.publishableKey || '',
    };
  }

  function normalizeUsernameToEmail(rawInput) {
    const cleaned = String(rawInput || '').trim().toLowerCase();
    if (!cleaned) return { ok: false, error: '아이디를 입력해 주세요.' };
    // 기존 이메일 형식 입력도 하위 호환 지원
    if (cleaned.includes('@')) {
      return { ok: true, email: cleaned, username: cleaned.replace(INTERNAL_ID_DOMAIN, '') };
    }
    if (!/^[a-z0-9_]{3,20}$/.test(cleaned)) {
      return {
        ok: false,
        error: '아이디는 영문 소문자·숫자·밑줄(_) 조합으로 3~20자 이내로 입력해 주세요. (예: maisan01)',
      };
    }
    return { ok: true, email: `${cleaned}${INTERNAL_ID_DOMAIN}`, username: cleaned };
  }

  function formatDisplayId(emailOrId) {
    const s = String(emailOrId || '').trim();
    if (s.toLowerCase().endsWith(INTERNAL_ID_DOMAIN)) {
      return s.slice(0, -INTERNAL_ID_DOMAIN.length);
    }
    return s;
  }

  function sanitizeSchoolId(schoolId, customName) {
    if (schoolId === 'custom') {
      const cleaned = String(customName || '')
        .trim()
        .replace(/\s+/g, ' ')
        .slice(0, 28);
      if (!cleaned) return { schoolId: 'none', schoolName: '일반·직장인 (학교 미소속)' };
      return {
        schoolId: `custom:${cleaned.toLowerCase().replace(/[^a-z0-9가-힣]/g, '').slice(0, 48) || 'etc'}`,
        schoolName: cleaned,
      };
    }
    const found = (TD.JINAN_SCHOOLS || []).find((s) => s.id === schoolId);
    if (!found || found.id === 'none') {
      return { schoolId: 'none', schoolName: '일반·직장인 (학교 미소속)' };
    }
    return { schoolId: found.id, schoolName: found.name };
  }

  function translateAuthError(msg) {
    const m = String(msg || '').toLowerCase();
    if (m.includes('invalid login credentials')) return '아이디 또는 비밀번호가 올바르지 않아요.';
    if (m.includes('user already registered') || m.includes('already been registered')) {
      return '이미 사용 중인 아이디예요. 다른 아이디를 입력해 주세요.';
    }
    if (m.includes('email not confirmed')) {
      return '관리자 설정 안내: Supabase에서 Confirm email을 OFF로 꺼야 메일 인증 없이 바로 로그인할 수 있어요.';
    }
    if (m.includes('password should be at least')) return '비밀번호는 6자 이상으로 입력해 주세요.';
    if (m.includes('unable to validate email') || m.includes('invalid format')) {
      return '아이디는 영문 소문자·숫자·밑줄(_) 3~20자로 입력해 주세요.';
    }
    if (m.includes('rate limit') || m.includes('too many requests')) {
      return '잠시 후 다시 시도해 주세요. (요청이 너무 빠릅니다)';
    }
    return msg || '서버와 통신 중 오류가 발생했어요.';
  }

  class CloudClient {
    constructor() {
      this.session = null; // { access_token, refresh_token, expires_at, user }
      this.profile = null; // player_profiles row
      this.leaderboards = {
        schools: [],
        regions: [],
        players: [],
        loadedAt: 0,
        error: null,
      };
      this.syncing = false;
      this.lastSyncAt = 0;
      this.loadStoredSession();
    }

    isConfigured() {
      const { url, key } = getConfig();
      return Boolean(url && key);
    }

    isLoggedIn() {
      return Boolean(this.session && this.session.access_token && this.session.user && this.session.user.id);
    }

    getUserId() {
      return this.isLoggedIn() ? this.session.user.id : null;
    }

    getUserEmail() {
      return this.isLoggedIn() ? this.session.user.email || '' : '';
    }

    getDisplayId() {
      return formatDisplayId(this.getUserEmail());
    }

    static normalizeUsernameToEmail(rawInput) {
      return normalizeUsernameToEmail(rawInput);
    }

    static formatDisplayId(emailOrId) {
      return formatDisplayId(emailOrId);
    }

    loadStoredSession() {
      try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.access_token && parsed.user && parsed.user.id) {
          this.session = parsed;
        }
      } catch (_) {
        this.session = null;
      }
    }

    saveSession(sessionObj) {
      if (!sessionObj || !sessionObj.access_token || !sessionObj.user) {
        this.session = null;
        try {
          localStorage.removeItem(SESSION_KEY);
        } catch (_) {}
        return;
      }
      const expiresAt =
        sessionObj.expires_at ||
        Math.floor(Date.now() / 1000) + Number(sessionObj.expires_in || 3600);
      this.session = {
        access_token: sessionObj.access_token,
        refresh_token: sessionObj.refresh_token || '',
        expires_at: expiresAt,
        user: {
          id: sessionObj.user.id,
          email: sessionObj.user.email || '',
        },
      };
      try {
        localStorage.setItem(SESSION_KEY, JSON.stringify(this.session));
      } catch (_) {}
    }

    savePendingProfile(info) {
      try {
        if (!info) localStorage.removeItem(PENDING_PROFILE_KEY);
        else localStorage.setItem(PENDING_PROFILE_KEY, JSON.stringify(info));
      } catch (_) {}
    }

    loadPendingProfile() {
      try {
        const raw = localStorage.getItem(PENDING_PROFILE_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (_) {
        return null;
      }
    }

    buildHeaders(useAuth = false, extra = {}) {
      const { key } = getConfig();
      const headers = {
        apikey: key,
        'Content-Type': 'application/json',
        ...extra,
      };
      if (useAuth && this.session && this.session.access_token) {
        headers.Authorization = `Bearer ${this.session.access_token}`;
      }
      return headers;
    }

    async ensureValidToken() {
      if (!this.session) return false;
      const nowSec = Math.floor(Date.now() / 1000);
      if (this.session.expires_at && this.session.expires_at - nowSec > 90) {
        return true;
      }
      if (!this.session.refresh_token) return false;
      const { url } = getConfig();
      try {
        const res = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
          method: 'POST',
          headers: this.buildHeaders(false),
          body: JSON.stringify({ refresh_token: this.session.refresh_token }),
        });
        if (!res.ok) {
          this.saveSession(null);
          this.profile = null;
          return false;
        }
        const data = await res.json();
        this.saveSession(data);
        return true;
      } catch (_) {
        return false;
      }
    }

    async signUp({ username, email, password, nickname, regionId, schoolId, customSchoolName }) {
      if (!this.isConfigured()) return { ok: false, error: '클라우드 설정이 비어 있습니다.' };
      const norm = normalizeUsernameToEmail(username !== undefined ? username : email);
      if (!norm.ok) return { ok: false, error: norm.error };
      const cleanNick = String(nickname || '').trim().slice(0, 20) || norm.username;
      if (!password || password.length < 6) return { ok: false, error: '비밀번호는 6자 이상이어야 합니다.' };

      const sch = sanitizeSchoolId(schoolId, customSchoolName);
      const regId = (TD.JINAN_REGIONS || []).some((r) => r.id === regionId) ? regionId : 'jinan_eup';

      const { url } = getConfig();
      try {
        const res = await fetch(`${url}/auth/v1/signup`, {
          method: 'POST',
          headers: this.buildHeaders(false),
          body: JSON.stringify({
            email: norm.email,
            password,
            data: {
              username: norm.username,
              nickname: cleanNick,
              region_id: regId,
              school_id: sch.schoolId,
              school_name: sch.schoolName,
            },
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            ok: false,
            error: translateAuthError(data.msg || data.error_description || data.message || res.statusText),
          };
        }

        const profileDraft = {
          nickname: cleanNick,
          regionId: regId,
          schoolId: sch.schoolId,
          schoolName: sch.schoolName,
        };

        if (data.access_token && data.user) {
          this.saveSession(data);
          this.savePendingProfile(null);
          const upRes = await this.upsertProfile(profileDraft);
          if (!upRes.ok) {
            return { ok: false, error: upRes.error || '프로필 생성에 실패했습니다.' };
          }
          return { ok: true, needsEmailConfirm: false, profile: this.profile };
        }

        // Email confirmation is still ON in Supabase Dashboard
        this.savePendingProfile(profileDraft);
        return {
          ok: true,
          needsEmailConfirm: true,
          message: '⚙️ 간편 아이디 즉시 가입을 위해 Supabase 설정(Auth → Email → Confirm email OFF)을 꺼야 합니다. 설정 후 바로 로그인해 주세요!',
        };
      } catch (err) {
        return { ok: false, error: '네트워크 연결을 확인해 주세요.' };
      }
    }

    async signIn({ username, email, password }) {
      if (!this.isConfigured()) return { ok: false, error: '클라우드 설정이 비어 있습니다.' };
      const norm = normalizeUsernameToEmail(username !== undefined ? username : email);
      if (!norm.ok) return { ok: false, error: norm.error };
      if (!password) return { ok: false, error: '비밀번호를 입력해 주세요.' };

      const { url } = getConfig();
      try {
        const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
          method: 'POST',
          headers: this.buildHeaders(false),
          body: JSON.stringify({ email: norm.email, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            ok: false,
            error: translateAuthError(data.msg || data.error_description || data.message || res.statusText),
          };
        }
        this.saveSession(data);

        // Fetch existing profile or initialize from pending draft / username
        let prof = await this.fetchOwnProfile();
        if (!prof) {
          const pending = this.loadPendingProfile();
          const meta = (data.user && data.user.user_metadata) || {};
          const fallbackNick = (
            (pending && pending.nickname) ||
            meta.nickname ||
            norm.username ||
            '진안수호자'
          ).slice(0, 20);
          const up = await this.upsertProfile({
            nickname: fallbackNick,
            regionId: (pending && pending.regionId) || meta.region_id || 'jinan_eup',
            schoolId: (pending && pending.schoolId) || meta.school_id || 'none',
            schoolName: (pending && pending.schoolName) || meta.school_name || '일반·직장인 (학교 미소속)',
          });
          prof = up.ok ? up.profile : null;
        }
        this.savePendingProfile(null);
        const cloudSave = await this.fetchCloudSave();
        return { ok: true, profile: prof, cloudSave };
      } catch (_) {
        return { ok: false, error: '네트워크 연결을 확인해 주세요.' };
      }
    }

    async signOut() {
      const { url } = getConfig();
      if (this.session && this.session.access_token && this.isConfigured()) {
        try {
          await fetch(`${url}/auth/v1/logout`, {
            method: 'POST',
            headers: this.buildHeaders(true),
          });
        } catch (_) {}
      }
      this.saveSession(null);
      this.profile = null;
      return { ok: true };
    }

    async restoreSession() {
      if (!this.isConfigured() || !this.session) return { ok: false };
      const valid = await this.ensureValidToken();
      if (!valid) return { ok: false };
      const profile = await this.fetchOwnProfile();
      const cloudSave = await this.fetchCloudSave();
      return { ok: true, profile, cloudSave };
    }

    async fetchOwnProfile() {
      if (!(await this.ensureValidToken())) return null;
      const { url } = getConfig();
      const uid = this.getUserId();
      try {
        const res = await fetch(
          `${url}/rest/v1/player_profiles?user_id=eq.${encodeURIComponent(uid)}&select=*`,
          { headers: this.buildHeaders(true) }
        );
        if (!res.ok) return null;
        const rows = await res.json();
        this.profile = Array.isArray(rows) && rows[0] ? rows[0] : null;
        return this.profile;
      } catch (_) {
        return null;
      }
    }

    async upsertProfile({ nickname, regionId, schoolId, customSchoolName, schoolName }) {
      if (!(await this.ensureValidToken())) return { ok: false, error: '로그인이 필요합니다.' };
      const cleanNick = String(nickname || '').trim().slice(0, 20);
      if (!cleanNick) return { ok: false, error: '닉네임을 입력해 주세요.' };

      let sch;
      if (schoolName && schoolId && schoolId !== 'custom') {
        sch = { schoolId, schoolName: String(schoolName).trim().slice(0, 32) };
      } else {
        sch = sanitizeSchoolId(schoolId, customSchoolName);
      }
      const regId = (TD.JINAN_REGIONS || []).some((r) => r.id === regionId) ? regionId : 'jinan_eup';

      const { url } = getConfig();
      try {
        const res = await fetch(`${url}/rest/v1/player_profiles?on_conflict=user_id`, {
          method: 'POST',
          headers: this.buildHeaders(true, {
            Prefer: 'resolution=merge-duplicates,return=representation',
          }),
          body: JSON.stringify({
            user_id: this.getUserId(),
            nickname: cleanNick,
            region_id: regId,
            school_id: sch.schoolId,
            school_name: sch.schoolName,
            updated_at: new Date().toISOString(),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, error: data.message || '프로필 저장에 실패했습니다.' };
        }
        this.profile = Array.isArray(data) && data[0] ? data[0] : this.profile;
        return { ok: true, profile: this.profile };
      } catch (_) {
        return { ok: false, error: '프로필 저장 중 네트워크 오류가 발생했습니다.' };
      }
    }

    async fetchCloudSave() {
      if (!(await this.ensureValidToken())) return null;
      const { url } = getConfig();
      const uid = this.getUserId();
      try {
        const res = await fetch(
          `${url}/rest/v1/player_saves?user_id=eq.${encodeURIComponent(uid)}&select=save_data,updated_at`,
          { headers: this.buildHeaders(true) }
        );
        if (!res.ok) return null;
        const rows = await res.json();
        if (Array.isArray(rows) && rows[0] && rows[0].save_data && Object.keys(rows[0].save_data).length > 0) {
          return rows[0].save_data;
        }
        return null;
      } catch (_) {
        return null;
      }
    }

    async pushCloudSave(saveData) {
      if (!saveData || !(await this.ensureValidToken())) return { ok: false };
      const { url } = getConfig();
      this.syncing = true;
      try {
        const res = await fetch(`${url}/rest/v1/player_saves?on_conflict=user_id`, {
          method: 'POST',
          headers: this.buildHeaders(true, {
            Prefer: 'resolution=merge-duplicates,return=minimal',
          }),
          body: JSON.stringify({
            user_id: this.getUserId(),
            save_data: saveData,
            updated_at: new Date().toISOString(),
          }),
        });
        this.syncing = false;
        if (res.ok) this.lastSyncAt = Date.now();
        return { ok: res.ok };
      } catch (_) {
        this.syncing = false;
        return { ok: false };
      }
    }

    async submitBattleScore({ mapId, diffId, wave, kills, stars, isVictory, isEndless, totalStars, clearedMaps }) {
      if (!(await this.ensureValidToken())) return { ok: false };
      if (!wave || wave < 1) return { ok: false };
      const { url } = getConfig();
      try {
        const res = await fetch(`${url}/rest/v1/rpc/record_battle_score`, {
          method: 'POST',
          headers: this.buildHeaders(true),
          body: JSON.stringify({
            p_map_id: mapId || 'maisan',
            p_diff_id: diffId || 'easy',
            p_wave: Math.max(1, Math.floor(wave)),
            p_kills: Math.max(0, Math.floor(kills || 0)),
            p_stars: Math.max(0, Math.min(3, Math.floor(stars || 0))),
            p_is_victory: Boolean(isVictory),
            p_is_endless: Boolean(isEndless),
            p_total_stars: Math.max(0, Math.floor(totalStars || 0)),
            p_cleared_maps: Math.max(0, Math.floor(clearedMaps || 0)),
          }),
        });
        if (!res.ok) return { ok: false };
        const data = await res.json().catch(() => null);
        if (data && this.profile) {
          this.profile.total_score = data.total_score ?? this.profile.total_score;
          this.profile.best_score = data.best_score ?? this.profile.best_score;
          this.profile.best_wave = Math.max(this.profile.best_wave || 0, Math.floor(wave));
          this.profile.games_played = (this.profile.games_played || 0) + 1;
        }
        return { ok: true, result: data };
      } catch (_) {
        return { ok: false };
      }
    }

    async fetchLeaderboards() {
      if (!this.isConfigured()) {
        return { ok: false, schools: [], regions: [], players: [] };
      }
      const { url } = getConfig();
      const headers = this.buildHeaders(false);
      try {
        const [sRes, rRes, pRes] = await Promise.all([
          fetch(`${url}/rest/v1/leaderboard_schools?select=*&limit=30`, { headers }),
          fetch(`${url}/rest/v1/leaderboard_regions?select=*&limit=20`, { headers }),
          fetch(`${url}/rest/v1/leaderboard_players?select=*&limit=50`, { headers }),
        ]);
        const schools = sRes.ok ? await sRes.json() : [];
        const regions = rRes.ok ? await rRes.json() : [];
        const players = pRes.ok ? await pRes.json() : [];
        this.leaderboards = {
          schools: Array.isArray(schools) ? schools : [],
          regions: Array.isArray(regions) ? regions : [],
          players: Array.isArray(players) ? players : [],
          loadedAt: Date.now(),
          error: sRes.ok && rRes.ok && pRes.ok ? null : '일부 랭킹을 불러오지 못했습니다.',
        };
        return { ok: true, ...this.leaderboards };
      } catch (_) {
        this.leaderboards.error = '네트워크 연결을 확인해 주세요.';
        return { ok: false, ...this.leaderboards };
      }
    }

    static mergeProfiles(localObj, cloudObj) {
      if (!cloudObj || typeof cloudObj !== 'object') return localObj;
      if (!localObj || typeof localObj !== 'object') return cloudObj;

      const localTs = Number(localObj.updatedAt || 0);
      const cloudTs = Number(cloudObj.updatedAt || 0);
      const cloudIsNewer = cloudTs >= localTs;
      const primary = cloudIsNewer ? cloudObj : localObj;

      const unionArr = (a, b) => [...new Set([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])])];

      const mergedRecords = {};
      const allMapIds = new Set([
        ...Object.keys(localObj.records || {}),
        ...Object.keys(cloudObj.records || {}),
      ]);
      for (const mId of allMapIds) {
        mergedRecords[mId] = {};
        const lMap = (localObj.records && localObj.records[mId]) || {};
        const cMap = (cloudObj.records && cloudObj.records[mId]) || {};
        const allDiffs = new Set([...Object.keys(lMap), ...Object.keys(cMap)]);
        for (const dId of allDiffs) {
          const lr = lMap[dId] || {};
          const cr = cMap[dId] || {};
          const times = [lr.bestTime, cr.bestTime].filter((v) => typeof v === 'number' && v > 0);
          mergedRecords[mId][dId] = {
            stars: Math.max(lr.stars || 0, cr.stars || 0),
            bestWave: Math.max(lr.bestWave || 0, cr.bestWave || 0),
            bestTime: times.length > 0 ? Math.min(...times) : null,
            bestKills: Math.max(lr.bestKills || 0, cr.bestKills || 0),
            noLeak: Boolean(lr.noLeak || cr.noLeak),
          };
        }
      }

      const lKills = (localObj.stats && localObj.stats.killsByType) || {};
      const cKills = (cloudObj.stats && cloudObj.stats.killsByType) || {};
      const mergedKills = {};
      for (const k of new Set([...Object.keys(lKills), ...Object.keys(cKills)])) {
        mergedKills[k] = Math.max(lKills[k] || 0, cKills[k] || 0);
      }

      const lUses = (localObj.stats && localObj.stats.towerUses) || {};
      const cUses = (cloudObj.stats && cloudObj.stats.towerUses) || {};
      const mergedUses = {};
      for (const k of new Set([...Object.keys(lUses), ...Object.keys(cUses)])) {
        mergedUses[k] = Math.max(lUses[k] || 0, cUses[k] || 0);
      }

      const mergedAchievements = {
        ...(localObj.achievements && typeof localObj.achievements === 'object' && !Array.isArray(localObj.achievements)
          ? localObj.achievements
          : {}),
        ...(cloudObj.achievements && typeof cloudObj.achievements === 'object' && !Array.isArray(cloudObj.achievements)
          ? cloudObj.achievements
          : {}),
      };

      return {
        ...primary,
        version: 3,
        lobbyCoins: typeof primary.lobbyCoins === 'number'
          ? primary.lobbyCoins
          : typeof localObj.lobbyCoins === 'number'
            ? localObj.lobbyCoins
            : 150,
        unlockedTowers: unionArr(localObj.unlockedTowers, cloudObj.unlockedTowers),
        loadout: Array.isArray(primary.loadout) && primary.loadout.length > 0 ? primary.loadout : localObj.loadout,
        clearedMaps: unionArr(localObj.clearedMaps, cloudObj.clearedMaps),
        clearedModes: unionArr(localObj.clearedModes, cloudObj.clearedModes),
        achievements: mergedAchievements,
        research: unionArr(localObj.research, cloudObj.research),
        records: mergedRecords,
        stats: {
          towerUses: mergedUses,
          killsByType: mergedKills,
          lv6Count: Math.max((localObj.stats && localObj.stats.lv6Count) || 0, (cloudObj.stats && cloudObj.stats.lv6Count) || 0),
          evolutionsCount: Math.max(
            (localObj.stats && localObj.stats.evolutionsCount) || 0,
            (cloudObj.stats && cloudObj.stats.evolutionsCount) || 0
          ),
          noLeakWins: Math.max(
            (localObj.stats && localObj.stats.noLeakWins) || 0,
            (cloudObj.stats && cloudObj.stats.noLeakWins) || 0
          ),
        },
        daily: primary.daily || localObj.daily || null,
        updatedAt: Math.max(localTs, cloudTs, Date.now()),
      };
    }
  }

  TD.CloudClient = CloudClient;
})();
