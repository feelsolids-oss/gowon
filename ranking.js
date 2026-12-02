(function () {
  const RANKING_URL = 'https://feelsolids-oss.github.io/gowon/ranking.html';
  const COOLDOWN_MS = 60 * 1000;
  const COOLDOWN_KEY = 'gowon_cheer_last_ts';

  // 기본 금칙어 필터 (한국어 욕설·비속어 차단)
  const BAD_WORDS = [
    '시발', '씨발', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '개새', '새끼', 'ㅈㄹ', '지랄',
    '미친놈', '미친년', '닥쳐', '꺼져', '좆', '존나', 'ㅈㄴ', '썅', '느금', '애미', '엠창',
  ];

  function hasProfanity(text) {
    const norm = String(text || '').toLowerCase().replace(/\s+/g, '');
    return BAD_WORDS.some((w) => norm.includes(w));
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getRegionLabel(regionId) {
    const list = (window.JinanTD && window.JinanTD.JINAN_REGIONS) || [];
    const found = list.find((r) => r.id === regionId);
    return found ? `${found.emoji || '🚩'} ${found.name}` : '🚩 진안읍';
  }

  function renderHonorTitle(row, myUid) {
    const achSys = window.JinanTD && window.JinanTD.AchievementSystem;
    if (!achSys) return '';
    let tId = (row && row.honor_title) || '';
    if (!tId && myUid && row && row.user_id === myUid) {
      try {
        tId = localStorage.getItem('gowon_equipped_title_v1') || '';
      } catch (_) {}
    }
    return tId ? achSys.renderTitleBadgeHtml(tId, 'rk-title-badge') : '';
  }

  function formatKstDateTime(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
    const mm = String(kst.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(kst.getUTCDate()).padStart(2, '0');
    const hh = String(kst.getUTCHours()).padStart(2, '0');
    const mi = String(kst.getUTCMinutes()).padStart(2, '0');
    return `${mm}.${dd} ${hh}:${mi}`;
  }

  function formatRelativeKst(iso) {
    if (!iso) return '방금 전';
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diffSec < 60) return '방금 전';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}분 전`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}시간 전`;
    return formatKstDateTime(iso);
  }

  class JinanRankingBoard {
    constructor() {
      const CloudCtor = window.JinanTD && (window.JinanTD.CloudClient || window.JinanTD.CloudManager);
      this.cloud = CloudCtor ? new CloudCtor() : null;
      this.season = 'alltime'; // 'alltime' | 'weekly'
      this.tab = 'players';    // 'players' | 'schools' | 'regions'
      this.searchQuery = '';
      this.data = { players: [], schools: [], regions: [] };
      this.loadError = null;
      this.cheers = [];
      this.cheerByUser = new Map();
      this.toastTimer = null;

      this.el = {
        seasonBadge: document.getElementById('rank-season-badge'),
        updatedAt: document.getElementById('rank-updated-at'),
        btnRefresh: document.getElementById('btn-rank-refresh'),
        btnShareBoard: document.getElementById('btn-rank-share-board'),
        btnBackToGame: document.getElementById('btn-back-to-game'),
        spotPlayer: document.getElementById('spot-player'),
        spotSchool: document.getElementById('spot-school'),
        spotRegion: document.getElementById('spot-region'),
        btnSeasonWeekly: document.getElementById('btn-season-weekly'),
        btnSeasonAlltime: document.getElementById('btn-season-alltime'),
        searchInput: document.getElementById('rank-search-input'),
        btnSearchClear: document.getElementById('btn-search-clear'),
        liveStatus: document.getElementById('rank-live-status'),
        podium: document.getElementById('rank-podium'),
        boardTitle: document.getElementById('board-title'),
        boardCount: document.getElementById('board-count'),
        tableWrap: document.getElementById('rank-table-wrap'),
        cheerModeBadge: document.getElementById('cheer-mode-badge'),
        cheerForm: document.getElementById('cheer-form'),
        cheerMyAffil: document.getElementById('cheer-my-affil'),
        cheerInput: document.getElementById('cheer-input'),
        cheerCharCount: document.getElementById('cheer-char-count'),
        btnCheerSubmit: document.getElementById('btn-cheer-submit'),
        cheerFeedback: document.getElementById('cheer-feedback'),
        cheerGuestCta: document.getElementById('cheer-guest-cta'),
        cheerList: document.getElementById('cheer-list'),
        myStickyBar: document.getElementById('my-sticky-bar'),
        toast: document.getElementById('rank-toast'),
      };

      this.bindEvents();
      this.init();
    }

    bindEvents() {
      this.el.btnRefresh?.addEventListener('click', () => this.refreshAll(true));
      this.el.btnShareBoard?.addEventListener('click', () => this.shareBoard());

      this.el.btnSeasonWeekly?.addEventListener('click', () => this.setSeason('weekly'));
      this.el.btnSeasonAlltime?.addEventListener('click', () => this.setSeason('alltime'));

      document.querySelectorAll('.rank-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.tab = btn.dataset.rtab || 'players';
          document.querySelectorAll('.rank-tab').forEach((b) => b.classList.toggle('active', b === btn));
          this.renderCurrentTab();
        });
      });

      this.el.searchInput?.addEventListener('input', () => {
        this.searchQuery = (this.el.searchInput.value || '').trim().toLowerCase();
        this.el.btnSearchClear?.classList.toggle('hidden', !this.searchQuery);
        this.renderCurrentTab();
      });

      this.el.btnSearchClear?.addEventListener('click', () => {
        if (this.el.searchInput) this.el.searchInput.value = '';
        this.searchQuery = '';
        this.el.btnSearchClear.classList.add('hidden');
        this.renderCurrentTab();
      });

      this.el.cheerInput?.addEventListener('input', () => {
        const len = (this.el.cheerInput.value || '').length;
        if (this.el.cheerCharCount) this.el.cheerCharCount.textContent = `${len}/40`;
      });

      this.el.cheerForm?.addEventListener('submit', (e) => this.handleCheerSubmit(e));

      this.el.podium?.addEventListener('click', (e) => {
        const placeholderBtn = e.target.closest('.podium-placeholder');
        if (!placeholderBtn) return;
        const rank = Number(placeholderBtn.dataset.placeholderRank || 1);
        const guideMsg = `🎮 ${rank}위 도전자 모집 중! 상단 [🚀 우리 학교 대표로 참전하기] 버튼으로 게임에 참전해 기록을 남겨보세요!`;
        this.announceLive(guideMsg);
        this.showToast(guideMsg);
        if (this.el.btnBackToGame) {
          this.el.btnBackToGame.classList.remove('rank-cta-pulse');
          void this.el.btnBackToGame.offsetWidth;
          this.el.btnBackToGame.classList.add('rank-cta-pulse');
        }
      });
    }

    announceLive(msg) {
      if (!this.el.liveStatus || !msg) return;
      this.el.liveStatus.textContent = msg;
    }

    async init() {
      // URL 쿼리(?tab=schools&season=weekly) 초기 진입 지원
      const params = new URLSearchParams(window.location.search);
      const verifyMode = params.get('verify');
      if (verifyMode === 'offline' && typeof window.fetch === 'function') {
        const origFetch = window.fetch.bind(window);
        window.fetch = (input, init) => {
          const u = typeof input === 'string' ? input : (input && input.url) || '';
          if (u.includes('supabase.co')) {
            return Promise.reject(new TypeError('Failed to fetch (simulated offline)'));
          }
          return origFetch(input, init);
        };
      }
      const qTab = params.get('tab');
      const qSeason = params.get('season');
      if (qTab === 'schools' || qTab === 'regions' || qTab === 'players') {
        this.tab = qTab;
        document.querySelectorAll('.rank-tab').forEach((b) => b.classList.toggle('active', b.dataset.rtab === qTab));
      }
      if (qSeason === 'weekly') {
        this.season = 'weekly';
      }
      this.updateSeasonButtons();

      // 기존 로그인 세션 자동 복구 (읽기 전용 / 응원 등록 & 내 순위 표시용)
      if (this.cloud && this.cloud.isLoggedIn()) {
        try {
          await this.cloud.restoreSession();
        } catch (_) {}
      }
      this.renderCheerAuthState();
      await this.refreshAll(false);
      if (verifyMode === 'metrics' || verifyMode === 'offline') {
        this.recordLayoutMetrics();
      }
    }

    recordLayoutMetrics() {
      const btn = this.el.btnShareBoard;
      const eyebrow = document.querySelector('.rank-eyebrow');
      const wBtn = this.el.btnSeasonWeekly;
      const aBtn = this.el.btnSeasonAlltime;
      const readEl = (el) => {
        if (!el) return null;
        const cs = window.getComputedStyle(el);
        const lh = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) * 1.35) || 18;
        const rect = el.getBoundingClientRect();
        return {
          text: (el.innerText || el.textContent || '').trim(),
          ariaLabel: el.getAttribute('aria-label') || '',
          scrollWidth: Math.round(el.scrollWidth),
          clientWidth: Math.round(el.clientWidth),
          fitsWidth: el.scrollWidth <= el.clientWidth + 1,
          height: Math.round(rect.height * 10) / 10,
          lineHeight: Math.round(lh * 10) / 10,
          singleLine: rect.height <= lh * 2.2,
          whiteSpace: cs.whiteSpace,
          textOverflow: cs.textOverflow,
        };
      };
      const metrics = {
        viewportW: window.innerWidth,
        docScrollW: document.documentElement.scrollWidth,
        docClientW: document.documentElement.clientWidth,
        shareBtn: readEl(btn),
        eyebrow: readEl(eyebrow),
        seasonWeekly: readEl(wBtn),
        seasonAlltime: readEl(aBtn),
      };
      document.documentElement.dataset.rankMetrics = JSON.stringify(metrics);
    }

    updateSeasonButtons() {
      const isWeekly = this.season === 'weekly';
      this.el.btnSeasonWeekly?.classList.toggle('active', isWeekly);
      this.el.btnSeasonAlltime?.classList.toggle('active', !isWeekly);
      if (this.el.seasonBadge) {
        this.el.seasonBadge.textContent = isWeekly
          ? '📅 이번 주 시즌 (월요일 00시 KST 초기화)'
          : '🏆 역대 명예의 전당';
      }
    }

    async setSeason(season) {
      if (this.season === season) return;
      this.season = season;
      this.updateSeasonButtons();
      await this.refreshAll(false);
    }

    async refreshAll(showToastFlag) {
      if (this.el.btnRefresh) this.el.btnRefresh.disabled = true;
      const force = Boolean(showToastFlag);
      try {
        if (this.cloud) {
          const boardsCall = typeof this.cloud.getBoards === 'function'
            ? this.cloud.getBoards({ season: this.season, force })
            : this.cloud.fetchLeaderboards(this.season);
          const [lb, ch] = await Promise.all([
            boardsCall.catch(() => ({ ok: false, schools: [], regions: [], players: [], error: '네트워크 연결을 확인해 주세요.' })),
            this.cloud.fetchCheerMessages(30).catch(() => ({ ok: false, mode: 'local_fallback', items: [] })),
          ]);
          this.loadError = lb && !lb.ok ? (lb.error || '네트워크 연결을 확인해 주세요.') : null;
          this.data = {
            players: lb && Array.isArray(lb.players) ? lb.players : [],
            schools: lb && Array.isArray(lb.schools) ? lb.schools : [],
            regions: lb && Array.isArray(lb.regions) ? lb.regions : [],
          };
          this.cheers = ch && Array.isArray(ch.items) ? ch.items : [];
          this.cheerByUser.clear();
          for (const c of this.cheers) {
            if (c.user_id && !this.cheerByUser.has(c.user_id)) {
              this.cheerByUser.set(c.user_id, c.message);
            }
          }
          if (this.el.cheerModeBadge) {
            this.el.cheerModeBadge.textContent = ch && ch.mode === 'cloud' ? '☁️ 실시간 글로벌 연동' : '📣 실시간 응원판';
          }
        }
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        const ss = String(now.getSeconds()).padStart(2, '0');
        if (this.el.updatedAt) {
          this.el.updatedAt.textContent = this.loadError
            ? `오프라인/연결 대기 (${hh}:${mm}:${ss})`
            : `마지막 갱신 ${hh}:${mm}:${ss}`;
        }

        this.renderSpotlight();
        this.renderCurrentTab();
        this.renderCheerList();
        this.renderStickyMyBar();
        if (showToastFlag) {
          this.showToast(this.loadError ? `📡 ${this.loadError}` : '🔄 최신 진안 대항전 순위표를 불러왔습니다!');
        }
      } catch (_) {
        this.loadError = '네트워크 연결을 확인해 주세요.';
        this.renderSpotlight();
        this.renderCurrentTab();
        this.renderCheerList();
        this.renderStickyMyBar();
      } finally {
        if (this.el.btnRefresh) this.el.btnRefresh.disabled = false;
      }
    }

    renderSpotlight() {
      const p1 = this.data.players[0];
      const s1 = this.data.schools[0];
      const r1 = this.data.regions[0];
      if (this.el.spotPlayer) {
        this.el.spotPlayer.textContent = p1
          ? `${p1.nickname} · ${Number(p1.best_score || 0).toLocaleString()}점 (W${p1.best_wave || 0})`
          : '첫 기록 도전자 대기 중';
      }
      if (this.el.spotSchool) {
        this.el.spotSchool.textContent = s1
          ? `${s1.school_name} · ${Number(s1.rep_score || 0).toLocaleString()}점`
          : '첫 학교 대표 모집 중';
      }
      if (this.el.spotRegion) {
        this.el.spotRegion.textContent = r1
          ? `${getRegionLabel(r1.region_id)} · ${Number(r1.rep_score || 0).toLocaleString()}점`
          : '첫 읍·면 기록 대기 중';
      }
    }

    renderCurrentTab() {
      if (this.tab === 'schools') this.renderSchools();
      else if (this.tab === 'regions') this.renderRegions();
      else this.renderPlayers();
    }

    buildEmptyListMessage(category, totalCount, hasSearch) {
      if (hasSearch) {
        if (category === 'schools') return '검색 조건과 일치하는 학교가 없어요.';
        if (category === 'regions') return '검색 조건과 일치하는 읍·면이 없어요.';
        return '검색 조건과 일치하는 수호자가 없어요.';
      }
      if (this.loadError && totalCount === 0) {
        return '📡 순위 데이터를 불러오지 못했어요. 오프라인 상태이거나 연결이 불안정합니다. 연결 후 [실시간 새로고침]을 눌러주세요.';
      }
      const base = totalCount <= 3 ? totalCount + 1 : 4;
      if (totalCount === 0) {
        if (category === 'schools') {
          return '아직 등록된 학교가 없어요. 우리 학교가 첫 1위 대표가 되어보세요! (소규모 학교도 1명부터 즉시 등재)';
        }
        if (category === 'regions') {
          return '아직 등록된 읍·면 기록이 없어요. 우리 고장이 첫 1위 대표가 되어보세요! 🚀';
        }
        return '아직 등록된 수호자가 없어요. 첫 1위 도전자가 되어보세요! 🚀';
      }
      if (totalCount === 1) {
        if (category === 'schools') {
          return '아직 2위 도전 학교가 없어요. 우리 학교가 첫 도전자가 되어보세요! (1명부터 즉시 등재)';
        }
        if (category === 'regions') {
          return '아직 2위 도전 읍·면이 없어요. 우리 고장이 첫 도전자가 되어보세요! 🚀';
        }
        return '아직 2위 도전자가 없어요. 첫 도전자가 되어보세요! 🚀';
      }
      if (category === 'schools') {
        return `${base}위 이하 도전 학교를 기다리고 있어요! 우리 학교를 대표해 기록을 남겨 보세요!`;
      }
      if (category === 'regions') {
        return `${base}위 이하 읍·면 수호자들의 참전을 기다리고 있어요! 지금 참전해 보세요 🚀`;
      }
      return `${base}위 이하 도전자를 기다리고 있어요! 지금 참전해 보세요 🚀`;
    }

    renderPodium(items, renderMeta, categoryLabel = '개인') {
      if (!this.el.podium) return;
      if (this.searchQuery) {
        // 검색 중에는 시상대 대신 필터된 테이블에 집중
        this.el.podium.innerHTML = '';
        this.el.podium.classList.add('hidden');
        return;
      }
      this.el.podium.classList.remove('hidden');

      const list = Array.isArray(items) ? items : [];
      const trophies = ['👑', '🥈', '🥉'];
      const labels = ['1위 · GOLD', '2위 · SILVER', '3위 · BRONZE'];
      const cardsHtml = [];
      const openRanks = [];

      for (let idx = 0; idx < 3; idx++) {
        const rank = idx + 1;
        const row = list[idx];
        if (row) {
          const meta = renderMeta(row, idx);
          cardsHtml.push(`
            <article class="podium-card podium-${rank}">
              <div class="podium-crown" aria-hidden="true">${trophies[idx]}</div>
              <span class="podium-rank-tag">${labels[idx]}</span>
              <div class="podium-name">${meta.title}</div>
              <div class="podium-score">${meta.score}</div>
              <div class="podium-sub">${meta.sub}</div>
            </article>
          `);
        } else {
          openRanks.push(`${rank}위`);
          cardsHtml.push(`
            <button
              type="button"
              class="podium-card podium-${rank} podium-placeholder"
              data-placeholder-rank="${rank}"
              aria-label="${categoryLabel} ${rank}위 도전자 모집 중 — 클릭 시 게임 참전 안내"
            >
              <div class="podium-crown" aria-hidden="true">${trophies[idx]}</div>
              <span class="podium-rank-tag">${labels[idx]}</span>
              <div class="podium-name">도전자 모집 중</div>
              <div class="podium-placeholder-desc">${rank}위 자리가 비어 있어요!<br />게임에 참전해 기록을 세워보세요</div>
              <span class="podium-placeholder-cta" aria-hidden="true">🎮 게임 참전 안내</span>
            </button>
          `);
        }
      }

      this.el.podium.innerHTML = cardsHtml.join('');
      if (openRanks.length > 0) {
        const notice = this.loadError && list.length === 0
          ? `${categoryLabel} 순위 데이터를 불러오지 못해 오프라인 빈 상태를 표시 중입니다.`
          : `${categoryLabel} 시상대 ${openRanks.join(', ')} 자리는 현재 도전자 모집 중입니다.`;
        this.announceLive(notice);
      }
    }

    renderPlayers() {
      const myUid = this.cloud && this.cloud.isLoggedIn() ? this.cloud.getUserId() : null;
      const all = this.data.players.map((r, idx) => ({ ...r, _rank: idx + 1 }));
      const q = this.searchQuery;
      const filtered = q
        ? all.filter((r) => {
            const hay = `${r.nickname || ''} ${getRegionLabel(r.region_id)} ${r.school_name || ''}`.toLowerCase();
            return hay.includes(q);
          })
        : all;

      if (this.el.boardTitle) {
        this.el.boardTitle.textContent = q
          ? `👑 개인 명예의 전당 검색 결과 ("${this.el.searchInput.value}")`
          : '👑 개인 명예의 전당 (최고 단일 점수 순위)';
      }
      if (this.el.boardCount) this.el.boardCount.textContent = `${filtered.length}명`;

      this.renderPodium(all, (r) => {
        const reg = `<span class="aff-badge">${escapeHtml(getRegionLabel(r.region_id))}</span>`;
        const sch =
          r.school_id && r.school_id !== 'none'
            ? `<span class="aff-badge school">🏫 ${escapeHtml(r.school_name)}</span>`
            : '';
        const titleHtml = renderHonorTitle(r, myUid);
        const cheerMsg = this.cheerByUser.get(r.user_id);
        const cheerHtml = cheerMsg
          ? `<div style="width:100%;margin-top:4px;"><span class="player-cheer-bubble">💬 ${escapeHtml(cheerMsg)}</span></div>`
          : '';
        return {
          title: `${titleHtml ? `<div class="podium-honor-wrap">${titleHtml}</div>` : ''}${escapeHtml(r.nickname || '진안수호자')}`,
          score: `${Number(r.best_score || 0).toLocaleString()}점`,
          sub: `${reg}${sch}<span>최고 W${r.best_wave || 0}</span>${cheerHtml}`,
        };
      }, '개인 명예의 전당');

      const listRows = q ? filtered : filtered.slice(3);
      if (listRows.length === 0) {
        const emptyMsg = this.buildEmptyListMessage('players', filtered.length, Boolean(q));
        const isOffline = Boolean(this.loadError && filtered.length === 0 && !q);
        this.el.tableWrap.innerHTML = `<div class="table-empty-msg${isOffline ? ' is-offline' : ''}" role="status" aria-live="polite">${escapeHtml(emptyMsg)}</div>`;
        return;
      }

      const bodyHtml = listRows
        .map((r) => {
          const isMine = myUid && r.user_id === myUid;
          const reg = `<span class="aff-badge">${escapeHtml(getRegionLabel(r.region_id))}</span>`;
          const sch =
            r.school_id && r.school_id !== 'none'
              ? `<span class="aff-badge school">🏫 ${escapeHtml(r.school_name)}</span>`
              : '';
          const titleHtml = renderHonorTitle(r, myUid);
          const cheerMsg = this.cheerByUser.get(r.user_id);
          const cheerHtml = cheerMsg
            ? `<div><span class="player-cheer-bubble">💬 ${escapeHtml(cheerMsg)}</span></div>`
            : '';
          return `
            <tr class="${isMine ? 'is-mine' : ''}">
              <td class="rank-num">${r._rank}위</td>
              <td>${titleHtml ? `${titleHtml} ` : ''}<strong>${escapeHtml(r.nickname || '진안수호자')}</strong>${isMine ? ' ⭐' : ''}${cheerHtml}</td>
              <td>${reg}${sch}</td>
              <td><strong>W${r.best_wave || 0}</strong></td>
              <td class="score-cell">${Number(r.best_score || 0).toLocaleString()}점</td>
              <td>${formatKstDateTime(r.updated_at)}</td>
            </tr>
          `;
        })
        .join('');

      this.el.tableWrap.innerHTML = `
        <table class="rank-table">
          <thead>
            <tr>
              <th>순위</th>
              <th>수호자 닉네임</th>
              <th>읍·면 / 학교 소속</th>
              <th>최고 웨이브</th>
              <th>최고 단일 점수</th>
              <th>달성 일시 (KST)</th>
            </tr>
          </thead>
          <tbody>${bodyHtml}</tbody>
        </table>
      `;
    }

    renderRepChips(names, scores) {
      const nArr = Array.isArray(names) ? names : [];
      const sArr = Array.isArray(scores) ? scores : [];
      if (nArr.length === 0) return '<span class="muted">-</span>';
      return nArr
        .map((nm, i) => {
          const sc = sArr[i] != null ? ` ${Number(sArr[i]).toLocaleString()}` : '';
          return `<span class="rep-chip">👑 ${escapeHtml(nm)}${sc}</span>`;
        })
        .join('');
    }

    renderSchools() {
      const mySchoolId = this.cloud && this.cloud.isLoggedIn() && this.cloud.profile ? this.cloud.profile.school_id : null;
      const all = this.data.schools.map((r, idx) => ({ ...r, _rank: idx + 1 }));
      const q = this.searchQuery;
      const filtered = q
        ? all.filter((r) => {
            const hay = `${r.school_name || ''} ${(r.rep_names || []).join(' ')}`.toLowerCase();
            return hay.includes(q);
          })
        : all;

      if (this.el.boardTitle) {
        this.el.boardTitle.textContent = q
          ? `🏫 학교 대표전 검색 결과 ("${this.el.searchInput.value}")`
          : '🏫 학교 대표전 (각 학교 상위 3명 대표 합산)';
      }
      if (this.el.boardCount) this.el.boardCount.textContent = `${filtered.length}개교`;

      this.renderPodium(all, (r) => ({
        title: `🏫 ${escapeHtml(r.school_name)}`,
        score: `${Number(r.rep_score || 0).toLocaleString()}점`,
        sub: `${this.renderRepChips(r.rep_names, r.rep_scores)}<span>🔥 총 ${r.member_count || 0}명 참여</span>`,
      }), '학교 대표전');

      const listRows = q ? filtered : filtered.slice(3);
      if (listRows.length === 0) {
        const emptyMsg = this.buildEmptyListMessage('schools', filtered.length, Boolean(q));
        const isOffline = Boolean(this.loadError && filtered.length === 0 && !q);
        this.el.tableWrap.innerHTML = `<div class="table-empty-msg${isOffline ? ' is-offline' : ''}" role="status" aria-live="polite">${escapeHtml(emptyMsg)}</div>`;
        return;
      }

      const bodyHtml = listRows
        .map((r) => {
          const isMine = mySchoolId && r.school_id === mySchoolId;
          return `
            <tr class="${isMine ? 'is-mine' : ''}">
              <td class="rank-num">${r._rank}위</td>
              <td><strong>🏫 ${escapeHtml(r.school_name)}</strong>${isMine ? ' ⭐' : ''}</td>
              <td class="score-cell">${Number(r.rep_score || 0).toLocaleString()}점</td>
              <td>${this.renderRepChips(r.rep_names, r.rep_scores)}</td>
              <td>🔥 ${r.member_count || 0}명 <small>(대표 ${r.rep_count || 0}/3)</small></td>
            </tr>
          `;
        })
        .join('');

      this.el.tableWrap.innerHTML = `
        <table class="rank-table">
          <thead>
            <tr>
              <th>순위</th>
              <th>학교명</th>
              <th>대표 합산 점수 (Top 3)</th>
              <th>👑 대표 수호자 3인</th>
              <th>총 참여 학생 수</th>
            </tr>
          </thead>
          <tbody>${bodyHtml}</tbody>
        </table>
      `;
    }

    renderRegions() {
      const myRegionId = this.cloud && this.cloud.isLoggedIn() && this.cloud.profile ? this.cloud.profile.region_id : null;
      const all = this.data.regions.map((r, idx) => ({ ...r, _rank: idx + 1 }));
      const q = this.searchQuery;
      const filtered = q
        ? all.filter((r) => {
            const hay = `${getRegionLabel(r.region_id)} ${(r.rep_names || []).join(' ')}`.toLowerCase();
            return hay.includes(q);
          })
        : all;

      if (this.el.boardTitle) {
        this.el.boardTitle.textContent = q
          ? `🚩 11개 읍·면 대항전 검색 결과 ("${this.el.searchInput.value}")`
          : '🚩 진안군 11개 읍·면 대항전 (상위 5명 대표 합산)';
      }
      if (this.el.boardCount) this.el.boardCount.textContent = `${filtered.length}개 읍·면`;

      this.renderPodium(all, (r) => ({
        title: escapeHtml(getRegionLabel(r.region_id)),
        score: `${Number(r.rep_score || 0).toLocaleString()}점`,
        sub: `${this.renderRepChips(r.rep_names, r.rep_scores)}<span>🔥 총 ${r.member_count || 0}명 참여</span>`,
      }), '읍·면 대항전');

      const listRows = q ? filtered : filtered.slice(3);
      if (listRows.length === 0) {
        const emptyMsg = this.buildEmptyListMessage('regions', filtered.length, Boolean(q));
        const isOffline = Boolean(this.loadError && filtered.length === 0 && !q);
        this.el.tableWrap.innerHTML = `<div class="table-empty-msg${isOffline ? ' is-offline' : ''}" role="status" aria-live="polite">${escapeHtml(emptyMsg)}</div>`;
        return;
      }

      const bodyHtml = listRows
        .map((r) => {
          const isMine = myRegionId && r.region_id === myRegionId;
          return `
            <tr class="${isMine ? 'is-mine' : ''}">
              <td class="rank-num">${r._rank}위</td>
              <td><strong>${escapeHtml(getRegionLabel(r.region_id))}</strong>${isMine ? ' ⭐' : ''}</td>
              <td class="score-cell">${Number(r.rep_score || 0).toLocaleString()}점</td>
              <td>${this.renderRepChips(r.rep_names, r.rep_scores)}</td>
              <td>🔥 ${r.member_count || 0}명 <small>(대표 ${r.rep_count || 0}/5)</small></td>
            </tr>
          `;
        })
        .join('');

      this.el.tableWrap.innerHTML = `
        <table class="rank-table">
          <thead>
            <tr>
              <th>순위</th>
              <th>읍·면명</th>
              <th>대표 합산 점수 (Top 5)</th>
              <th>👑 대표 수호자 5인</th>
              <th>총 참여 주민 수</th>
            </tr>
          </thead>
          <tbody>${bodyHtml}</tbody>
        </table>
      `;
    }

    renderCheerAuthState() {
      const loggedIn = Boolean(this.cloud && this.cloud.isLoggedIn());
      this.el.cheerForm?.classList.toggle('hidden', !loggedIn);
      this.el.cheerGuestCta?.classList.toggle('hidden', loggedIn);
      if (loggedIn && this.el.cheerMyAffil) {
        const p = this.cloud.profile || {};
        const reg = getRegionLabel(p.region_id || 'jinan_eup');
        const sch = p.school_id && p.school_id !== 'none' ? ` · 🏫 ${p.school_name}` : '';
        this.el.cheerMyAffil.textContent = `✍️ 작성 소속: [${reg}${sch}] ${p.nickname || this.cloud.getDisplayId()}`;
      }
    }

    renderCheerList() {
      if (!this.el.cheerList) return;
      if (!this.cheers || this.cheers.length === 0) {
        this.el.cheerList.innerHTML = `
          <li class="cheer-item">
            <div class="cheer-item-top">
              <span class="cheer-author">🚩 지휘관 힙망이</span>
              <span class="cheer-time">안내</span>
            </div>
            <div class="cheer-msg">아직 응원 한마디가 없어요! 우리 학교·읍면의 첫 출정 각오를 남겨보세요 🔥</div>
          </li>
        `;
        return;
      }

      this.el.cheerList.innerHTML = this.cheers
        .map((c) => {
          const reg = `<span class="aff-badge">${escapeHtml(getRegionLabel(c.region_id))}</span>`;
          const sch =
            c.school_id && c.school_id !== 'none' && c.school_name
              ? `<span class="aff-badge school">🏫 ${escapeHtml(c.school_name)}</span>`
              : '';
          return `
            <li class="cheer-item">
              <div class="cheer-item-top">
                <div><span class="cheer-author">${escapeHtml(c.nickname)}</span> ${reg}${sch}</div>
                <span class="cheer-time">${formatRelativeKst(c.created_at)}</span>
              </div>
              <div class="cheer-msg">${escapeHtml(c.message)}</div>
            </li>
          `;
        })
        .join('');
    }

    showCheerFeedback(msg, isSuccess) {
      if (!this.el.cheerFeedback) return;
      if (!msg) {
        this.el.cheerFeedback.classList.add('hidden');
        return;
      }
      this.el.cheerFeedback.textContent = msg;
      this.el.cheerFeedback.classList.remove('hidden', 'error', 'success');
      this.el.cheerFeedback.classList.add(isSuccess ? 'success' : 'error');
    }

    async handleCheerSubmit(e) {
      e.preventDefault();
      if (!this.cloud || !this.cloud.isLoggedIn()) return;
      const msg = (this.el.cheerInput?.value || '').trim();
      if (!msg) {
        this.showCheerFeedback('응원 한마디를 입력해 주세요!', false);
        return;
      }
      if (msg.length > 40) {
        this.showCheerFeedback('응원 한마디는 40자 이내로 입력해 주세요.', false);
        return;
      }
      if (hasProfanity(msg)) {
        this.showCheerFeedback('바르고 고운 응원 메시지만 등록할 수 있어요! 😊', false);
        return;
      }

      // 클라이언트 1분 쿨타임 체크
      const lastTs = Number(localStorage.getItem(COOLDOWN_KEY) || 0);
      const remain = Math.ceil((lastTs + COOLDOWN_MS - Date.now()) / 1000);
      if (remain > 0) {
        this.showCheerFeedback(`⏳ 도배 방지를 위해 ${remain}초 뒤에 다시 남길 수 있어요!`, false);
        return;
      }

      if (this.el.btnCheerSubmit) this.el.btnCheerSubmit.disabled = true;
      try {
        const res = await this.cloud.postCheerMessage({ message: msg });
        if (!res.ok) {
          this.showCheerFeedback(res.error || '등록에 실패했습니다.', false);
          return;
        }
        localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
        if (this.el.cheerInput) this.el.cheerInput.value = '';
        if (this.el.cheerCharCount) this.el.cheerCharCount.textContent = '0/40';
        this.showCheerFeedback('📣 출정 응원 한마디가 등록되었습니다!', true);
        await this.refreshAll(false);
      } finally {
        if (this.el.btnCheerSubmit) this.el.btnCheerSubmit.disabled = false;
      }
    }

    renderStickyMyBar() {
      if (!this.el.myStickyBar) return;
      const loggedIn = Boolean(this.cloud && this.cloud.isLoggedIn());
      if (!loggedIn) {
        this.el.myStickyBar.innerHTML = `
          <div class="sticky-inner">
            <div class="sticky-items">
              <div class="sticky-stat">
                <span>🏆 진안고원 수호대 대항전</span>
                <strong>로그인하면 내 순위 & 우리 학교 대표선수 현황이 여기에 고정 표시됩니다!</strong>
              </div>
            </div>
            <a href="./" class="rk-btn rk-btn-gold rk-btn-sm">🚀 우리 학교 대표로 참전하기</a>
          </div>
        `;
        return;
      }

      const uid = this.cloud.getUserId();
      const p = this.cloud.profile || {};
      const myPIdx = this.data.players.findIndex((r) => r.user_id === uid);
      const myPRow = myPIdx >= 0 ? this.data.players[myPIdx] : null;
      const mySIdx = p.school_id && p.school_id !== 'none' && p.school_id !== 'outside'
        ? this.data.schools.findIndex((r) => r.school_id === p.school_id)
        : -1;
      const mySRow = mySIdx >= 0 ? this.data.schools[mySIdx] : null;
      const isSchoolRep = Boolean(mySRow && Array.isArray(mySRow.rep_user_ids) && mySRow.rep_user_ids.includes(uid));

      const myRIdx = p.region_id && p.region_id !== 'other'
        ? this.data.regions.findIndex((r) => r.region_id === p.region_id)
        : -1;
      const myRRow = myRIdx >= 0 ? this.data.regions[myRIdx] : null;
      const isRegionRep = Boolean(myRRow && Array.isArray(myRRow.rep_user_ids) && myRRow.rep_user_ids.includes(uid));

      this.el.myStickyBar.innerHTML = `
        <div class="sticky-inner">
          <div class="sticky-items">
            <div class="sticky-stat">
              <span>👑 내 개인 순위 (${escapeHtml(p.nickname || '수호자')})</span>
              <strong>${myPIdx >= 0 ? `${myPIdx + 1}위 · ${Number(myPRow.best_score || 0).toLocaleString()}점` : '기록 미등재'}</strong>
            </div>
            <div class="sticky-stat">
              <span>🏫 내 학교 (${escapeHtml(p.school_name || '미소속')})</span>
              <strong>${mySIdx >= 0 ? `${mySIdx + 1}위${isSchoolRep ? ' · 👑 대표선수' : ''}` : '미등재/제외'}</strong>
            </div>
            <div class="sticky-stat">
              <span>🚩 내 읍·면 (${escapeHtml(getRegionLabel(p.region_id))})</span>
              <strong>${myRIdx >= 0 ? `${myRIdx + 1}위${isRegionRep ? ' · 👑 대표선수' : ''}` : '미등재'}</strong>
            </div>
          </div>
          <a href="./" class="rk-btn rk-btn-primary rk-btn-sm">🎮 게임으로 돌아가기</a>
        </div>
      `;
    }

    buildBoardShareText() {
      const seasonText = this.season === 'weekly' ? '이번 주 시즌' : '역대 명예의 전당';
      const r1 = this.data.regions[0];
      const s1 = this.data.schools[0];
      const rStr = r1 ? `${getRegionLabel(r1.region_id)} (${Number(r1.rep_score || 0).toLocaleString()}점)` : '집계 중';
      const sStr = s1 ? `${s1.school_name} (${Number(s1.rep_score || 0).toLocaleString()}점)` : '첫 도전자 모집 중';
      return `🏆 [진안고원 수호대 ${seasonText} 실시간 순위표]\n🚩 1위 읍·면: ${rStr}\n🏫 1위 학교: ${sStr}\n우리 학교·읍면 순위 구경하고 지금 바로 대표로 참전하세요! 👉 ${RANKING_URL}`;
    }

    async shareBoard() {
      const text = this.buildBoardShareText();
      if (navigator.share) {
        try {
          await navigator.share({
            title: '🏆 진안고원 수호대 실시간 랭킹 게시판',
            text,
            url: RANKING_URL,
          });
          this.showToast('🎉 순위표 공유를 완료했습니다!');
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(text);
        this.showToast('📤 순위표 공유 링크가 복사되었습니다! 카톡방에 붙여넣어 보세요 🎉');
      } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        this.showToast('📤 순위표 공유 링크가 복사되었습니다! 카톡방에 붙여넣어 보세요 🎉');
      }
    }

    showToast(msg) {
      if (!this.el.toast) return;
      this.el.toast.textContent = msg;
      this.el.toast.classList.remove('hidden');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.el.toast.classList.add('hidden');
      }, 3200);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.jinanRankingBoard = new JinanRankingBoard();
  });
})();
