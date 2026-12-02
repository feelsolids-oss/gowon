(() => {
  const TD = (window.JinanTD = window.JinanTD || {});
  const SESSION_KEY = 'jinan_td_supabase_session_v1';
  const PENDING_PROFILE_KEY = 'jinan_td_pending_profile_v1';
  const INTERNAL_ID_DOMAIN = '@id.gowon.jinan.kr';
  const BOARDS_TTL_MS = 30 * 1000;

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
    if (typeof TD.normalizeJinanSchool === 'function') {
      return TD.normalizeJinanSchool(schoolId, customName);
    }
    return { schoolId: 'none', schoolName: '일반 주민 (학교 미소속)', outsideSchoolNote: '' };
  }

  function validateBattleResult({
    diffId = 'easy',
    wave = 0,
    kills = 0,
    stars = 0,
    isVictory = false,
    playTimeSec = 0,
    wallTimeSec = null,
    brewCoinsReward = 0,
  }) {
    const lim = TD.ANTICHEAT_LIMITS || {
      maxWave: 200,
      minSimSecPerWave: 4.0,
      minWallSecPerWave: 1.8,
      maxKillsPerWave: 150,
      baseKillSlack: 200,
      maxSingleScore: { easy: 30000, normal: 75000, molten: 75000, hell: 160000, fallen: 160000 },
      maxSingleBrewCoins: { easy: 2000, normal: 3500, molten: 3500, hell: 6000, fallen: 6000 },
    };
    const dId =
      diffId === 'hell' || diffId === 'fallen'
        ? 'hell'
        : diffId === 'normal' || diffId === 'molten'
          ? 'normal'
          : 'easy';
    const diffMult = dId === 'hell' ? 3.2 : dId === 'normal' ? 1.8 : 1.0;
    const w = Math.floor(Number(wave) || 0);
    const k = Math.floor(Number(kills) || 0);
    const st = Math.max(0, Math.min(3, Math.floor(Number(stars) || 0)));
    const pSec = Math.floor(Number(playTimeSec) || 0);
    const rCoins = Math.floor(Number(brewCoinsReward) || 0);

    if (w < 1 || w > lim.maxWave) {
      return { ok: false, reason: 'abnormal_wave', detail: `wave=${w}` };
    }
    if (k < 0 || k > w * lim.maxKillsPerWave + lim.baseKillSlack) {
      return { ok: false, reason: 'abnormal_kills', detail: `kills=${k}, wave=${w}` };
    }
    const minSimSec = w <= 1 ? 3 : Math.floor(w * lim.minSimSecPerWave);
    if (pSec < minSimSec || pSec > 86400) {
      return { ok: false, reason: 'abnormal_play_time', detail: `playSec=${pSec} < min=${minSimSec}` };
    }
    if (wallTimeSec !== null && wallTimeSec !== undefined) {
      const wSec = Number(wallTimeSec) || 0;
      const minWall = w <= 1 ? 1.2 : w * lim.minWallSecPerWave;
      if (wSec < minWall) {
        return { ok: false, reason: 'abnormal_wall_time', detail: `wallSec=${wSec.toFixed(1)} < min=${minWall.toFixed(1)}` };
      }
    }
    const maxCoins = (lim.maxSingleBrewCoins && lim.maxSingleBrewCoins[dId]) || 1800;
    if (rCoins < 0 || rCoins > maxCoins) {
      return { ok: false, reason: 'abnormal_brew_coins', detail: `coins=${rCoins} > cap=${maxCoins}` };
    }
    const computedScore = Math.round(
      w * 40 * diffMult +
      k * 2 +
      (isVictory ? 300 * diffMult : 0) +
      st * 150 * diffMult
    );
    const maxScore = (lim.maxSingleScore && lim.maxSingleScore[dId]) || 30000;
    if (computedScore < 1 || computedScore > maxScore) {
      return { ok: false, reason: 'abnormal_score', detail: `score=${computedScore} > cap=${maxScore}` };
    }
    return { ok: true, score: computedScore };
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
      this.leaderboardsBySeason = {
        alltime: { schools: [], regions: [], players: [], loadedAt: 0, error: null },
        weekly: { schools: [], regions: [], players: [], loadedAt: 0, error: null },
      };
      this._boardsInFlight = {
        alltime: null,
        weekly: null,
      };
      this.boardFetchCounts = {};
      this.leaderboards = this.leaderboardsBySeason.alltime;
      this.syncing = false;
      this.lastSyncAt = 0;
      this.loadStoredSession();
    }

    invalidateLeaderboards() {
      this.leaderboardsBySeason.alltime.loadedAt = 0;
      this.leaderboardsBySeason.weekly.loadedAt = 0;
    }

    getLeaderboardState(season = 'alltime') {
      const key = season === 'weekly' ? 'weekly' : 'alltime';
      return this.leaderboardsBySeason[key];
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

    static validateBattleResult(params) {
      return validateBattleResult(params);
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

    async checkNicknameAvailable(nickname, excludeUserId = null) {
      const cleanNick = String(nickname || '').trim().slice(0, 20);
      if (!cleanNick) return { ok: true, available: false, error: '닉네임을 입력해 주세요.' };
      if (cleanNick.length < 2) return { ok: true, available: false, error: '닉네임은 2자 이상 입력해 주세요.' };
      if (!this.isConfigured()) return { ok: true, available: true };

      const { url } = getConfig();
      const targetLower = cleanNick.toLowerCase();

      // 1) DB RPC (is_nickname_available) 우선 호출
      try {
        const rpcRes = await fetch(`${url}/rest/v1/rpc/is_nickname_available`, {
          method: 'POST',
          headers: this.buildHeaders(false),
          body: JSON.stringify({
            p_nickname: cleanNick,
            p_exclude_user_id: excludeUserId || null,
          }),
        });
        if (rpcRes.ok) {
          const available = await rpcRes.json();
          if (typeof available === 'boolean') {
            return {
              ok: true,
              available,
              error: available ? '' : '이미 사용 중인 닉네임입니다. 다른 수호자 닉네임을 입력해 주세요!',
            };
          }
        }
      } catch (_) {}

      // 2) RPC 미설치 시 공개 player_profiles 직접 조회 폴백
      try {
        const hasWildcard = /[%_*\\]/.test(cleanNick);
        const queryUrl = hasWildcard
          ? `${url}/rest/v1/player_profiles?select=user_id,nickname&limit=2000`
          : `${url}/rest/v1/player_profiles?select=user_id,nickname&nickname=ilike.${encodeURIComponent(cleanNick)}&limit=30`;
        const res = await fetch(queryUrl, { headers: this.buildHeaders(false) });
        if (!res.ok) return { ok: true, available: true };
        const rows = await res.json();
        const conflict = (Array.isArray(rows) ? rows : []).some(
          (r) =>
            String(r.nickname || '').trim().toLowerCase() === targetLower &&
            (!excludeUserId || r.user_id !== excludeUserId)
        );
        return {
          ok: true,
          available: !conflict,
          error: conflict ? '이미 사용 중인 닉네임입니다. 다른 수호자 닉네임을 입력해 주세요!' : '',
        };
      } catch (_) {
        return { ok: true, available: true };
      }
    }

    async signUp({ username, email, password, recoveryPin, nickname, regionId, schoolId, customSchoolName }) {
      if (!this.isConfigured()) return { ok: false, error: '클라우드 설정이 비어 있습니다.' };
      const norm = normalizeUsernameToEmail(username !== undefined ? username : email);
      if (!norm.ok) return { ok: false, error: norm.error };
      const cleanNick = String(nickname || '').trim().slice(0, 20) || norm.username;
      if (cleanNick.length < 2) return { ok: false, error: '닉네임은 2자 이상 입력해 주세요.' };
      if (!password || password.length < 6) return { ok: false, error: '비밀번호는 6자 이상이어야 합니다.' };

      const cleanPin = String(recoveryPin || '').trim();
      if (!/^\d{4}$/.test(cleanPin)) {
        return { ok: false, error: '비밀번호 분실 대비용 4자리 숫자 복구 PIN을 입력해 주세요.' };
      }

      // 계정 생성 전 닉네임 중복 사전 차단
      const nickCheck = await this.checkNicknameAvailable(cleanNick, null);
      if (!nickCheck.available) {
        return { ok: false, error: nickCheck.error || '이미 사용 중인 닉네임입니다. 다른 수호자 닉네임을 입력해 주세요!' };
      }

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
              outside_school_note: sch.outsideSchoolNote || '',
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
          customSchoolName: sch.outsideSchoolNote || '',
        };

        if (data.access_token && data.user) {
          this.saveSession(data);
          this.savePendingProfile(null);
          const upRes = await this.upsertProfile(profileDraft);
          if (!upRes.ok) {
            return { ok: false, error: upRes.error || '프로필 생성에 실패했습니다.' };
          }
          const pinRes = await this.setRecoveryPin(cleanPin);
          return {
            ok: true,
            needsEmailConfirm: false,
            profile: this.profile,
            pinSaved: Boolean(pinRes && pinRes.ok),
          };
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
          let up = await this.upsertProfile({
            nickname: fallbackNick,
            regionId: (pending && pending.regionId) || meta.region_id || 'jinan_eup',
            schoolId: (pending && pending.schoolId) || meta.school_id || 'none',
            schoolName: (pending && pending.schoolName) || meta.school_name || '일반·직장인 (학교 미소속)',
          });
          if (!up.ok && up.code === 'duplicate_nickname') {
            const suffix = String(this.getUserId() || '').slice(0, 4) || String(Date.now()).slice(-4);
            up = await this.upsertProfile({
              nickname: `${fallbackNick.slice(0, 15)}_${suffix}`,
              regionId: (pending && pending.regionId) || meta.region_id || 'jinan_eup',
              schoolId: (pending && pending.schoolId) || meta.school_id || 'none',
              schoolName: (pending && pending.schoolName) || meta.school_name || '일반·직장인 (학교 미소속)',
            });
          }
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
      if (cleanNick.length < 2) return { ok: false, error: '닉네임은 2자 이상 입력해 주세요.' };

      const uid = this.getUserId();
      const nickCheck = await this.checkNicknameAvailable(cleanNick, uid);
      if (!nickCheck.available) {
        return {
          ok: false,
          code: 'duplicate_nickname',
          error: nickCheck.error || '이미 사용 중인 닉네임입니다. 다른 닉네임을 입력해 주세요!',
        };
      }

      const sch = sanitizeSchoolId(schoolId, customSchoolName !== undefined ? customSchoolName : schoolName);
      const regId = (TD.JINAN_REGIONS || []).some((r) => r.id === regionId) ? regionId : 'jinan_eup';

      const { url } = getConfig();
      try {
        const res = await fetch(`${url}/rest/v1/player_profiles?on_conflict=user_id`, {
          method: 'POST',
          headers: this.buildHeaders(true, {
            Prefer: 'resolution=merge-duplicates,return=representation',
          }),
          body: JSON.stringify({
            user_id: uid,
            nickname: cleanNick,
            region_id: regId,
            school_id: sch.schoolId,
            school_name: sch.schoolName,
            outside_school_note: sch.outsideSchoolNote || '',
            updated_at: new Date().toISOString(),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const errMsg = String(data.message || data.details || '');
          if (data.code === '23505' || errMsg.includes('nickname') || errMsg.includes('duplicate key')) {
            return {
              ok: false,
              code: 'duplicate_nickname',
              error: '이미 사용 중인 닉네임입니다. 다른 닉네임을 입력해 주세요!',
            };
          }
          return { ok: false, error: data.message || '프로필 저장에 실패했습니다.' };
        }
        this.profile = Array.isArray(data) && data[0] ? data[0] : this.profile;
        return { ok: true, profile: this.profile };
      } catch (_) {
        return { ok: false, error: '프로필 저장 중 네트워크 오류가 발생했습니다.' };
      }
    }

    async syncHonorTitle(titleId) {
      if (!(await this.ensureValidToken())) return { ok: false };
      const { url } = getConfig();
      const uid = this.getUserId();
      const clean = String(titleId || '').trim().slice(0, 40);
      try {
        const res = await fetch(`${url}/rest/v1/player_profiles?user_id=eq.${encodeURIComponent(uid)}`, {
          method: 'PATCH',
          headers: this.buildHeaders(true, { Prefer: 'return=minimal' }),
          body: JSON.stringify({ honor_title: clean }),
        });
        if (res.ok && this.profile) {
          this.profile.honor_title = clean;
          this.invalidateLeaderboards();
        }
        return { ok: res.ok };
      } catch (_) {
        return { ok: false };
      }
    }

    async setRecoveryPin(pin) {
      if (!(await this.ensureValidToken())) return { ok: false, error: '로그인이 필요합니다.' };
      const cleanPin = String(pin || '').trim();
      if (!/^\d{4}$/.test(cleanPin)) {
        return { ok: false, error: '복구 PIN은 숫자 4자리(0000~9999)로 입력해 주세요.' };
      }
      const { url } = getConfig();
      try {
        const res = await fetch(`${url}/functions/v1/recovery-pin`, {
          method: 'POST',
          headers: this.buildHeaders(true),
          body: JSON.stringify({ action: 'set_pin', pin: cleanPin }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || '복구 PIN 저장에 실패했습니다.' };
        }
        if (this.profile) this.profile.has_recovery_pin = true;
        return { ok: true };
      } catch (_) {
        return { ok: false, error: '네트워크 오류로 복구 PIN을 저장하지 못했습니다.' };
      }
    }

    async resetPasswordWithPin({ username, pin, newPassword }) {
      if (!this.isConfigured()) return { ok: false, error: '클라우드 설정이 비어 있습니다.' };
      const norm = normalizeUsernameToEmail(username);
      if (!norm.ok) return { ok: false, error: norm.error };
      const cleanPin = String(pin || '').trim();
      if (!/^\d{4}$/.test(cleanPin)) {
        return { ok: false, error: '4자리 숫자 복구 PIN을 입력해 주세요.' };
      }
      if (!newPassword || newPassword.length < 6) {
        return { ok: false, error: '새 비밀번호는 6자 이상으로 입력해 주세요.' };
      }
      const { url } = getConfig();
      try {
        const res = await fetch(`${url}/functions/v1/recovery-pin`, {
          method: 'POST',
          headers: this.buildHeaders(false),
          body: JSON.stringify({
            action: 'reset_password',
            username: norm.username,
            pin: cleanPin,
            newPassword,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || '비밀번호 재설정에 실패했습니다.' };
        }
        return { ok: true, message: data.message || '비밀번호가 변경되었습니다! 새 비밀번호로 로그인해 주세요.' };
      } catch (_) {
        return { ok: false, error: '네트워크 연결을 확인해 주세요.' };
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
      const maxTotalCoins = (TD.ANTICHEAT_LIMITS && TD.ANTICHEAT_LIMITS.maxTotalBrewCoins) || 5000000;
      if (typeof saveData.lobbyCoins === 'number' && (saveData.lobbyCoins < 0 || saveData.lobbyCoins > maxTotalCoins)) {
        return { ok: false, reason: 'abnormal_brew_coins' };
      }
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

    async submitBattleScore({
      mapId,
      diffId,
      wave,
      kills,
      stars,
      isVictory,
      isEndless,
      totalStars,
      clearedMaps,
      playTimeSec,
      wallTimeSec,
      brewCoinsReward,
    }) {
      if (!(await this.ensureValidToken())) return { ok: false, reason: 'not_logged_in' };
      const check = validateBattleResult({
        diffId,
        wave,
        kills,
        stars,
        isVictory,
        playTimeSec,
        wallTimeSec,
        brewCoinsReward,
      });
      if (!check.ok) {
        return { ok: false, blocked: true, reason: check.reason, detail: check.detail };
      }
      // 기존/신규 record_battle_score_v2 RPC 모두 호환되는 난이도 코드 전송
      const wireDiffId =
        diffId === 'hell' || diffId === 'fallen'
          ? 'fallen'
          : diffId === 'normal' || diffId === 'molten'
            ? 'molten'
            : 'easy';
      const { url } = getConfig();
      try {
        const res = await fetch(`${url}/rest/v1/rpc/record_battle_score_v2`, {
          method: 'POST',
          headers: this.buildHeaders(true),
          body: JSON.stringify({
            p_map_id: mapId || 'maisan',
            p_diff_id: wireDiffId,
            p_wave: Math.max(1, Math.floor(wave)),
            p_kills: Math.max(0, Math.floor(kills || 0)),
            p_stars: Math.max(0, Math.min(3, Math.floor(stars || 0))),
            p_is_victory: Boolean(isVictory),
            p_is_endless: Boolean(isEndless),
            p_total_stars: Math.max(0, Math.floor(totalStars || 0)),
            p_cleared_maps: Math.max(0, Math.floor(clearedMaps || 0)),
            p_play_time_sec: Math.max(0, Math.floor(playTimeSec || 0)),
          }),
        });
        if (!res.ok) {
          const errObj = await res.json().catch(() => ({}));
          return { ok: false, blocked: true, reason: errObj.message || 'server_rejected' };
        }
        const data = await res.json().catch(() => null);
        if (data && this.profile) {
          this.profile.total_score = data.total_score ?? this.profile.total_score;
          this.profile.best_score = data.best_score ?? this.profile.best_score;
          this.profile.best_wave = Math.max(this.profile.best_wave || 0, Math.floor(wave));
          this.profile.games_played = (this.profile.games_played || 0) + 1;
        }
        this.invalidateLeaderboards();
        return { ok: true, result: data };
      } catch (_) {
        return { ok: false, reason: 'network_error' };
      }
    }

    async getBoards({ season = 'alltime', force = false } = {}) {
      const key = season === 'weekly' ? 'weekly' : 'alltime';
      const bucket = this.leaderboardsBySeason[key];
      if (!this.isConfigured()) {
        return { ok: false, schools: [], regions: [], players: [], error: '클라우드 설정이 없습니다.' };
      }

      const now = Date.now();
      if (!force && bucket.loadedAt > 0 && !bucket.error && now - bucket.loadedAt < BOARDS_TTL_MS) {
        this.leaderboards = bucket;
        return { ok: true, cached: true, ...bucket };
      }

      if (!force && this._boardsInFlight[key]) {
        return this._boardsInFlight[key];
      }

      const { url } = getConfig();
      const headers = this.buildHeaders(false);
      const schoolView = key === 'weekly' ? 'leaderboard_schools_weekly' : 'leaderboard_schools_top3';
      const regionView = key === 'weekly' ? 'leaderboard_regions_weekly' : 'leaderboard_regions_top5';
      const playerView = key === 'weekly' ? 'leaderboard_players_weekly' : 'leaderboard_players_alltime';

      const reqPromise = (async () => {
        try {
          this.boardFetchCounts[schoolView] = (this.boardFetchCounts[schoolView] || 0) + 1;
          this.boardFetchCounts[regionView] = (this.boardFetchCounts[regionView] || 0) + 1;
          this.boardFetchCounts[playerView] = (this.boardFetchCounts[playerView] || 0) + 1;
          if (typeof document !== 'undefined' && document.documentElement) {
            document.documentElement.dataset.boardFetches = JSON.stringify(this.boardFetchCounts);
          }
          const [sRes, rRes, pRes] = await Promise.all([
            fetch(`${url}/rest/v1/${schoolView}?select=*&limit=40`, { headers }),
            fetch(`${url}/rest/v1/${regionView}?select=*&limit=20`, { headers }),
            fetch(`${url}/rest/v1/${playerView}?select=*&limit=200`, { headers }),
          ]);
          const allOk = Boolean(sRes.ok && rRes.ok && pRes.ok);
          const schools = sRes.ok ? await sRes.json().catch(() => []) : [];
          const regions = rRes.ok ? await rRes.json().catch(() => []) : [];
          const players = pRes.ok ? await pRes.json().catch(() => []) : [];
          bucket.schools = Array.isArray(schools) ? schools : [];
          bucket.regions = Array.isArray(regions) ? regions : [];
          bucket.players = Array.isArray(players) ? players : [];
          bucket.loadedAt = allOk ? Date.now() : 0;
          bucket.error = allOk ? null : '일부 랭킹을 불러오지 못했습니다.';
          this.leaderboards = bucket;
          return { ok: allOk, cached: false, ...bucket };
        } catch (_) {
          bucket.loadedAt = 0;
          bucket.error = '네트워크 연결을 확인해 주세요.';
          this.leaderboards = bucket;
          return { ok: false, cached: false, ...bucket };
        } finally {
          if (this._boardsInFlight[key] === reqPromise) {
            this._boardsInFlight[key] = null;
          }
        }
      })();

      this._boardsInFlight[key] = reqPromise;
      return reqPromise;
    }

    async fetchLeaderboards(season = 'alltime', opts = {}) {
      return this.getBoards({ season, force: Boolean(opts && opts.force) });
    }

    // 실시간 진안 응원 한줄 게시판 조회 (cheer_messages 테이블 연동, 미생성 시 로컬 폴백)
    async fetchCheerMessages(limit = 30) {
      const readLocal = () => {
        try {
          const raw = localStorage.getItem('gowon_local_cheers_v1');
          const arr = raw ? JSON.parse(raw) : [];
          return Array.isArray(arr) ? arr : [];
        } catch (_) {
          return [];
        }
      };

      if (!this.isConfigured()) {
        return { ok: true, mode: 'local', items: readLocal() };
      }
      const { url } = getConfig();
      const headers = this.buildHeaders(false);
      try {
        const res = await fetch(
          `${url}/rest/v1/cheer_messages?select=id,user_id,nickname,region_id,school_id,school_name,message,created_at&order=created_at.desc&limit=${limit}`,
          { headers }
        );
        if (res.ok) {
          const rows = await res.json();
          return { ok: true, mode: 'cloud', items: Array.isArray(rows) ? rows : [] };
        }
        return { ok: true, mode: 'local_fallback', items: readLocal() };
      } catch (_) {
        return { ok: true, mode: 'local_fallback', items: readLocal() };
      }
    }

    // 실시간 응원 한마디 등록 (40자 제한 · 1분 쿨타임 · 클라우드 우선 / 로컬 폴백)
    async postCheerMessage({ message }) {
      const clean = String(message || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 40);
      if (!clean) return { ok: false, error: '응원 한마디를 입력해 주세요!' };
      if (!this.isLoggedIn()) return { ok: false, error: '로그인한 수호자만 응원 한마디를 남길 수 있어요.' };

      const p = this.profile || {};
      const payload = {
        user_id: this.getUserId(),
        nickname: String(p.nickname || this.getDisplayId() || '진안수호자').slice(0, 20),
        region_id: p.region_id || 'jinan_eup',
        school_id: p.school_id || 'none',
        school_name: p.school_name || '',
        message: clean,
      };

      const saveLocal = () => {
        const item = { id: Date.now(), ...payload, created_at: new Date().toISOString() };
        try {
          const raw = localStorage.getItem('gowon_local_cheers_v1');
          const arr = raw ? JSON.parse(raw) : [];
          const next = [item, ...(Array.isArray(arr) ? arr : [])].slice(0, 40);
          localStorage.setItem('gowon_local_cheers_v1', JSON.stringify(next));
        } catch (_) {}
        return item;
      };

      if (!this.isConfigured() || !(await this.ensureValidToken())) {
        return { ok: true, mode: 'local', item: saveLocal() };
      }

      const { url } = getConfig();
      const headers = { ...this.buildHeaders(true), Prefer: 'return=representation' };
      try {
        const res = await fetch(`${url}/rest/v1/cheer_messages`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const rows = await res.json();
          return { ok: true, mode: 'cloud', item: Array.isArray(rows) && rows[0] ? rows[0] : payload };
        }
        const errData = await res.json().catch(() => ({}));
        if (res.status === 404 || errData.code === '42P01' || errData.code === 'PGRST205') {
          return { ok: true, mode: 'local_fallback', item: saveLocal() };
        }
        return { ok: false, error: errData.message || '응원 등록에 실패했습니다. 잠시 후 다시 시도해 주세요.' };
      } catch (_) {
        return { ok: true, mode: 'local_fallback', item: saveLocal() };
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
        unlockedCommanders: unionArr(
          Array.isArray(localObj.unlockedCommanders) ? localObj.unlockedCommanders : ['hipmangi'],
          Array.isArray(cloudObj.unlockedCommanders) ? cloudObj.unlockedCommanders : ['hipmangi']
        ),
        selectedCommanderId: primary.selectedCommanderId || localObj.selectedCommanderId || 'hipmangi',
        loadout: Array.isArray(primary.loadout) && primary.loadout.length > 0 ? primary.loadout : localObj.loadout,
        clearedMaps: unionArr(localObj.clearedMaps, cloudObj.clearedMaps),
        clearedModes: unionArr(localObj.clearedModes, cloudObj.clearedModes),
        achievements: mergedAchievements,
        achProgress: (() => {
          const lp = (localObj && localObj.achProgress) || {};
          const cp = (cloudObj && cloudObj.achProgress) || {};
          const mergedTiers = { ...(lp.claimedTiers || {}) };
          for (const [k, v] of Object.entries(cp.claimedTiers || {})) {
            mergedTiers[k] = Math.max(Number(mergedTiers[k]) || 0, Number(v) || 0);
          }
          const mergedFlags = { ...(lp.transFlags || {}), ...(cp.transFlags || {}) };
          const mergedTacticalFlags = { ...(lp.tacticalFlags || {}), ...(cp.tacticalFlags || {}) };
          const mergeCounterMap = (a, b) => {
            const out = {};
            for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
              out[k] = Math.max(Number((a && a[k]) || 0), Number((b && b[k]) || 0));
            }
            return out;
          };
          return {
            claimedTiers: mergedTiers,
            claimedMilestones: unionArr(lp.claimedMilestones, cp.claimedMilestones),
            claimedTrans: unionArr(lp.claimedTrans, cp.claimedTrans),
            claimedTactical: unionArr(lp.claimedTactical, cp.claimedTactical),
            equippedTitle: (primary.achProgress && primary.achProgress.equippedTitle) || lp.equippedTitle || cp.equippedTitle || '',
            transFlags: mergedFlags,
            tacticalFlags: mergedTacticalFlags,
            harvestCounters: mergeCounterMap(lp.harvestCounters, cp.harvestCounters),
            harvestClaimed: mergeCounterMap(lp.harvestClaimed, cp.harvestClaimed),
          };
        })(),
        research: unionArr(localObj.research, cloudObj.research),
        researchLevels: (() => {
          const toMap = (obj) => {
            const m = {};
            if (obj && obj.researchLevels && typeof obj.researchLevels === 'object' && !Array.isArray(obj.researchLevels)) {
              for (const [k, v] of Object.entries(obj.researchLevels)) {
                m[k] = Math.max(0, Math.min(5, Math.floor(Number(v) || 0)));
              }
            }
            // 구버전 단발성 배열 연구 데이터 -> researchLevels에 없으면 Lv.2로 자동 마이그레이션
            if (obj && Array.isArray(obj.research)) {
              for (const id of obj.research) {
                if (!m[id]) m[id] = 2;
              }
            }
            return m;
          };
          const lm = toMap(localObj);
          const cm = toMap(cloudObj);
          const out = {};
          for (const k of new Set([...Object.keys(lm), ...Object.keys(cm)])) {
            out[k] = Math.max(lm[k] || 0, cm[k] || 0);
          }
          return out;
        })(),
        equippedMasterPerks: (() => {
          const src = Array.isArray(primary.equippedMasterPerks)
            ? primary.equippedMasterPerks
            : Array.isArray(localObj.equippedMasterPerks)
              ? localObj.equippedMasterPerks
              : Array.isArray(cloudObj.equippedMasterPerks)
                ? cloudObj.equippedMasterPerks
                : [];
          return [...new Set(src)].slice(0, 2);
        })(),
        records: mergedRecords,
        blitzStars: (() => {
          const lb = (localObj && localObj.blitzStars && typeof localObj.blitzStars === 'object') ? localObj.blitzStars : {};
          const cb = (cloudObj && cloudObj.blitzStars && typeof cloudObj.blitzStars === 'object') ? cloudObj.blitzStars : {};
          const out = {};
          for (const k of new Set([...Object.keys(lb), ...Object.keys(cb)])) {
            out[k] = Math.max(Number(lb[k]) || 0, Number(cb[k]) || 0);
          }
          return out;
        })(),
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
          gamesPlayed: Math.max(
            (localObj.stats && localObj.stats.gamesPlayed) || 0,
            (cloudObj.stats && cloudObj.stats.gamesPlayed) || 0
          ),
          totalWavesCleared: Math.max(
            (localObj.stats && localObj.stats.totalWavesCleared) || 0,
            (cloudObj.stats && cloudObj.stats.totalWavesCleared) || 0
          ),
        },
        daily: primary.daily || localObj.daily || null,
        soundOn: typeof localObj.soundOn === 'boolean'
          ? localObj.soundOn
          : typeof cloudObj.soundOn === 'boolean'
            ? cloudObj.soundOn
            : true,
        soundVolume: typeof localObj.soundVolume === 'number'
          ? localObj.soundVolume
          : typeof cloudObj.soundVolume === 'number'
            ? cloudObj.soundVolume
            : 70,
        updatedAt: Math.max(localTs, cloudTs, Date.now()),
      };
    }
  }

  TD.CloudClient = CloudClient;
})();
