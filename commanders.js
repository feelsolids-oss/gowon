/* ==========================================================================
   진안고원 수호대 — 4인의 수호 지휘관 (Commander) 데이터 & 스프라이트 시트 로더
   - ① 힙망이(기본 · hipmangi_sheet) · ② 빠망이(800 · ppamangi_sheet)
     ③ 꿈동산 꿀주먹(1200 · kkuljumeok_sheet) · ④ 꿈동산 번개발(1200 · beongaebal_sheet)
   - 5×5 스프라이트 시트 자동 크롭 + 외곽 BFS 크로마키 투명화 + SVG 폴백
   ========================================================================== */
(function () {
  const TD = (window.JinanTD = window.JinanTD || {});

  const COMMANDER_ORDER = ['hipmangi', 'ppamangi', 'kkuljumeok', 'beongaebal'];

  const COMMANDERS = {
    hipmangi: {
      id: 'hipmangi',
      name: '힙망이',
      emoji: '📣',
      badge: '🚩 힙망이',
      role: '군중제어형',
      unlockCost: 0,
      themeColor: '#f59e0b',
      bgColor: '#fff6db',
      auraRgba: '255, 214, 72',
      useHipmangiSheet: true,
      sheetConfig: null,
      passive: {
        name: '고원 원거리 지휘',
        desc: '주변 반경 내 아군 타워 사거리 +12% (보스 기절 50% 감경)',
        rangeBuff: 0.12,
        dmgBuff: 0,
        fireRateBuff: 0,
        speedMult: 1.0,
        shareHidden: false,
        healEveryWaves: 0,
      },
      ultimate: {
        id: 'highland_roar',
        name: '고원 함성',
        icon: '📣',
        cooldown: 55,
        duration: 5.0,
        maxUses: null,
        desc: '맵 전체 침입자 5초 완전 기절(보스 2.5초) + 아군 타워 스턴 즉시 해제 (쿨 55초)',
        btnGradient: 'linear-gradient(135deg, #f59e0b 0%, #d9531e 100%)',
        vfxTheme: 'earthquake',
      },
    },

    ppamangi: {
      id: 'ppamangi',
      name: '빠망이',
      emoji: '💚',
      badge: '💚 빠망이',
      role: '수호회복형',
      unlockCost: 800,
      themeColor: '#10b981',
      bgColor: '#e4fbf0',
      auraRgba: '52, 211, 153',
      useHipmangiSheet: false,
      sheetConfig: {
        src: 'assets/commanders/ppamangi_sheet.png',
        xs: [0.034, 0.222, 0.410, 0.598, 0.786, 0.973],
        ys: [0.095, 0.285, 0.466, 0.649, 0.818, 0.983],
      },
      passive: {
        name: '수호자의 가호',
        desc: '주변 타워 공격력 +8% · 5웨이브 클리어마다 기지 체력 +1 회복',
        rangeBuff: 0,
        dmgBuff: 0.08,
        fireRateBuff: 0,
        speedMult: 1.0,
        shareHidden: false,
        healEveryWaves: 5,
      },
      ultimate: {
        id: 'tower_restore',
        name: '수호탑 복구',
        icon: '💚',
        cooldown: 90,
        duration: 3.0,
        maxUses: 2,
        desc: '기지 체력 100% 완전 회복 + 3초 기지 피해 면역 결계 (쿨 90초 · 스테이지당 최대 2회)',
        btnGradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
        vfxTheme: 'holy_heal',
      },
    },

    kkuljumeok: {
      id: 'kkuljumeok',
      name: '꿈동산 꿀주먹',
      emoji: '🥊',
      badge: '🥊 꿀주먹',
      role: '극딜파괴형',
      unlockCost: 1200,
      themeColor: '#ef4444',
      bgColor: '#ffe8d6',
      auraRgba: '255, 115, 36',
      useHipmangiSheet: false,
      sheetConfig: {
        src: 'assets/commanders/kkuljumeok_sheet.jpg',
        xs: [0.030, 0.218, 0.408, 0.595, 0.784, 0.973],
        ys: [0.091, 0.283, 0.467, 0.652, 0.823, 0.988],
      },
      passive: {
        name: '붉은 투기 지휘',
        desc: '주변 반경 내 아군 타워 공격력 +15% (붉은 투기 오라)',
        rangeBuff: 0,
        dmgBuff: 0.15,
        fireRateBuff: 0,
        speedMult: 1.0,
        shareHidden: false,
        healEveryWaves: 0,
      },
      ultimate: {
        id: 'honey_fullpower',
        name: '꿀주먹 풀파워',
        icon: '🥊',
        cooldown: 60,
        duration: 10.0,
        maxUses: null,
        desc: '10초간 전체 타워 공격력 +65% & 일반 공격에 장갑 무시(관통) 부여 (쿨 60초)',
        btnGradient: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)',
        vfxTheme: 'crimson_fist',
      },
    },

    beongaebal: {
      id: 'beongaebal',
      name: '꿈동산 번개발',
      emoji: '⚡',
      badge: '⚡ 번개발',
      role: '초고속연사형',
      unlockCost: 1200,
      themeColor: '#0ea5e9',
      bgColor: '#e0f4ff',
      auraRgba: '56, 189, 248',
      useHipmangiSheet: false,
      sheetConfig: {
        src: 'assets/commanders/beongaebal_sheet.jpg',
        xs: [0.045, 0.227, 0.412, 0.596, 0.779, 0.963],
        ys: [0.100, 0.288, 0.466, 0.646, 0.813, 0.975],
      },
      passive: {
        name: '전격 정찰 지휘',
        desc: '이동속도 1.5배 · 주변 타워에 은신 감지 실시간 부여 (푸른 번개 오라)',
        rangeBuff: 0,
        dmgBuff: 0,
        fireRateBuff: 0,
        speedMult: 1.5,
        shareHidden: true,
        healEveryWaves: 0,
      },
      ultimate: {
        id: 'lightning_overdrive',
        name: '오버드라이브',
        icon: '⚡',
        cooldown: 55,
        duration: 10.0,
        maxUses: null,
        desc: '10초간 맵 전체 모든 아군 타워 공격속도 +70% 폭발적 상승 (쿨 55초)',
        btnGradient: 'linear-gradient(135deg, #0ea5e9 0%, #1d4ed8 100%)',
        vfxTheme: 'blue_lightning',
      },
    },
  };

  // ==================== 5×5 스프라이트 시트 자동 크롭 & 외곽 BFS 투명화 로더 ====================
  class CommanderSpriteSheet {
    constructor(cmdId, cfg) {
      this.cmdId = cmdId;
      this.cfg = cfg;
      this.ready = false;
      this.failed = false;
      this.frames = { idle: [], walk: [], skill: [], command: [], victory: [] };
      this.portraitDataUrl = '';
      this.victoryDataUrl = '';
      this.load();
    }

    load() {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        try {
          this.sliceAll(img);
          this.ready = this.frames.idle.length > 0;
          if (this.ready) notifyReady(this.cmdId);
        } catch (_) {
          this.failed = true;
        }
      };
      img.onerror = () => {
        this.failed = true;
      };
      img.src = this.cfg.src;
    }

    extractCell(img, col, row) {
      const W = img.naturalWidth || img.width;
      const H = img.naturalHeight || img.height;
      const inset = 4;
      const sx = Math.max(0, Math.round(this.cfg.xs[col] * W) + inset);
      const ex = Math.min(W, Math.round(this.cfg.xs[col + 1] * W) - inset);
      const sy = Math.max(0, Math.round(this.cfg.ys[row] * H) + inset);
      const ey = Math.min(H, Math.round(this.cfg.ys[row + 1] * H) - inset);
      const cw = ex - sx;
      const ch = ey - sy;
      if (cw < 16 || ch < 16) return null;

      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, sx, sy, cw, ch, 0, 0, cw, ch);

      const imgData = ctx.getImageData(0, 0, cw, ch);
      const d = imgData.data;

      // 4개 모서리 픽셀 평균으로 해당 셀의 정확한 연하늘 배경색 샘플링
      const cornerCoords = [
        [1, 1],
        [cw - 2, 1],
        [1, ch - 2],
        [cw - 2, ch - 2],
      ];
      let bgR = 0;
      let bgG = 0;
      let bgB = 0;
      for (const [cx, cy] of cornerCoords) {
        const idx = (cy * cw + cx) * 4;
        bgR += d[idx];
        bgG += d[idx + 1];
        bgB += d[idx + 2];
      }
      bgR /= 4;
      bgG /= 4;
      bgB /= 4;

      const total = cw * ch;
      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const isOuterBg = (r, g, b) => {
        const dr = r - bgR;
        const dg = g - bgG;
        const db = b - bgB;
        const distSq = dr * dr + dg * dg + db * db;
        if (distSq <= 54 * 54) return true;
        // 시트 셀 경계 근처의 옅은 격자선/연청록 배경 픽셀 제거
        if (r > 165 && g > 195 && b > 205 && b - r >= 6 && g - r >= 4) return true;
        return false;
      };

      const pushEdge = (x, y) => {
        const p = y * cw + x;
        if (visited[p]) return;
        const idx = p * 4;
        if (isOuterBg(d[idx], d[idx + 1], d[idx + 2])) {
          visited[p] = 1;
          queue[tail++] = p;
        }
      };

      for (let x = 0; x < cw; x++) {
        pushEdge(x, 0);
        pushEdge(x, ch - 1);
      }
      for (let y = 0; y < ch; y++) {
        pushEdge(0, y);
        pushEdge(cw - 1, y);
      }

      // 외곽 4변에서 BFS 플러드필로 배경만 정밀 투명화 (눈/치아/흰줄 보호)
      while (head < tail) {
        const p = queue[head++];
        const idx = p * 4;
        d[idx + 3] = 0;
        const x = p % cw;
        const y = (p - x) / cw;

        if (x > 0) {
          const np = p - 1;
          if (!visited[np]) {
            const ni = np * 4;
            if (isOuterBg(d[ni], d[ni + 1], d[ni + 2])) {
              visited[np] = 1;
              queue[tail++] = np;
            }
          }
        }
        if (x + 1 < cw) {
          const np = p + 1;
          if (!visited[np]) {
            const ni = np * 4;
            if (isOuterBg(d[ni], d[ni + 1], d[ni + 2])) {
              visited[np] = 1;
              queue[tail++] = np;
            }
          }
        }
        if (y > 0) {
          const np = p - cw;
          if (!visited[np]) {
            const ni = np * 4;
            if (isOuterBg(d[ni], d[ni + 1], d[ni + 2])) {
              visited[np] = 1;
              queue[tail++] = np;
            }
          }
        }
        if (y + 1 < ch) {
          const np = p + cw;
          if (!visited[np]) {
            const ni = np * 4;
            if (isOuterBg(d[ni], d[ni + 1], d[ni + 2])) {
              visited[np] = 1;
              queue[tail++] = np;
            }
          }
        }
      }

      // 팔·다리 사이 갇힌 배경 틈새 정리 (순백 눈/치아는 b-r < 10 이므로 완벽 보존)
      for (let p = 0; p < total; p++) {
        if (visited[p]) continue;
        const i = p * 4;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const dr = r - bgR;
        const dg = g - bgG;
        const db = b - bgB;
        if (dr * dr + dg * dg + db * db <= 26 * 26 && b - r >= 10 && g > 220) {
          d[i + 3] = 0;
        }
      }

      // 1px 경계 안티앨리어싱 페더링 (연하늘 잔상 제거)
      for (let y = 1; y < ch - 1; y++) {
        for (let x = 1; x < cw - 1; x++) {
          const p = y * cw + x;
          const i = p * 4;
          if (d[i + 3] === 0) continue;
          const hasTransNeighbor =
            d[(p - 1) * 4 + 3] === 0 ||
            d[(p + 1) * 4 + 3] === 0 ||
            d[(p - cw) * 4 + 3] === 0 ||
            d[(p + cw) * 4 + 3] === 0;
          if (hasTransNeighbor) {
            const r = d[i];
            const g = d[i + 1];
            const b = d[i + 2];
            const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
            if (dist < 78 && r > 140 && g > 170 && b > 180) {
              d[i + 3] = Math.round(Math.min(255, Math.max(0, ((dist - 36) / 42) * 255)));
            }
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);

      // 비어있지 않은 영역 타이트 트림
      let minX = cw;
      let minY = ch;
      let maxX = -1;
      let maxY = -1;
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          if (d[(y * cw + x) * 4 + 3] > 28) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX <= minX || maxY <= minY) return null;

      const pad = 2;
      const fx = Math.max(0, minX - pad);
      const fy = Math.max(0, minY - pad);
      const fw = Math.min(cw - fx, maxX - minX + 1 + pad * 2);
      const fh = Math.min(ch - fy, maxY - minY + 1 + pad * 2);
      const out = document.createElement('canvas');
      out.width = fw;
      out.height = fh;
      out.getContext('2d').drawImage(c, fx, fy, fw, fh, 0, 0, fw, fh);
      return out;
    }

    sliceAll(img) {
      const rowSpec = [
        ['idle', 5],
        ['walk', 5],
        ['skill', 5],
        ['command', 4],
        ['victory', 5],
      ];
      for (let r = 0; r < rowSpec.length; r++) {
        const [key, cols] = rowSpec[r];
        const list = [];
        for (let c = 0; c < cols; c++) {
          const frame = this.extractCell(img, c, r);
          if (frame) list.push(frame);
        }
        this.frames[key] = list;
      }
      if (this.frames.idle[0]) {
        this.portraitDataUrl = this.frames.idle[0].toDataURL('image/png');
      }
      if (this.frames.victory.length > 0) {
        this.victoryDataUrl = this.frames.victory[this.frames.victory.length - 1].toDataURL('image/png');
      }
    }

    getFrame(animKey, time, walkPhase = 0) {
      if (!this.ready) return null;
      const arr = this.frames[animKey] && this.frames[animKey].length > 0
        ? this.frames[animKey]
        : this.frames.idle;
      if (!arr || arr.length === 0) return null;
      if (animKey === 'walk') {
        const idx = Math.floor(Math.abs(walkPhase) * 1.45) % arr.length;
        return arr[idx];
      }
      if (animKey === 'skill') {
        const idx = Math.floor(time * 7.5) % arr.length;
        return arr[idx];
      }
      if (animKey === 'command') {
        const idx = Math.floor(time * 5.0) % arr.length;
        return arr[idx];
      }
      const idx = Math.floor(time * 3.2) % arr.length;
      return arr[idx];
    }
  }

  // 시트 로딩 전 1~2프레임 즉시 표시용 경량 SVG 폴백
  function wrapSvg(inner) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="80" height="80">' + inner + '</svg>';
  }

  const COMMANDER_SVGS = {
    hipmangi: wrapSvg(`
      <ellipse cx="40" cy="72" rx="20" ry="4.5" fill="rgba(0,0,0,0.18)"/>
      <path d="M26 24 L17 6 L33 17 Z" fill="#2e333d" stroke="#111318" stroke-width="2" stroke-linejoin="round"/>
      <path d="M54 24 L63 6 L47 17 Z" fill="#2e333d" stroke="#111318" stroke-width="2" stroke-linejoin="round"/>
      <path d="M23 48 C23 42, 57 42, 57 48 L55 68 L25 68 Z" fill="#3c5d8a" stroke="#192a42" stroke-width="2"/>
      <ellipse cx="40" cy="34" rx="18" ry="16" fill="#2e333d" stroke="#111318" stroke-width="2"/>
      <path d="M23 24 C25 14, 55 14, 57 24 Z" fill="#c92a2a" stroke="#6e1111" stroke-width="2"/>
      <ellipse cx="40" cy="41" rx="11" ry="7.5" fill="#e5e7eb" stroke="#2e333d" stroke-width="1.8"/>
    `),
    ppamangi: wrapSvg(`
      <ellipse cx="40" cy="72" rx="20" ry="4.5" fill="rgba(16,185,129,0.2)"/>
      <path d="M25 26 L16 8 L33 18 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="2"/>
      <path d="M55 26 L64 8 L47 18 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="2"/>
      <path d="M25 48 L55 48 L53 68 L27 68 Z" fill="#2563eb" stroke="#1e3a8a" stroke-width="2"/>
      <ellipse cx="40" cy="35" rx="18" ry="16" fill="#ef4444" stroke="#7f1d1d" stroke-width="2"/>
      <path d="M32 18 L36 11 L40 16 L44 11 L48 18 Z" fill="#84cc16" stroke="#365314" stroke-width="1.6"/>
      <ellipse cx="40" cy="42" rx="11" ry="7.5" fill="#f87171" stroke="#7f1d1d" stroke-width="1.6"/>
    `),
    kkuljumeok: wrapSvg(`
      <ellipse cx="40" cy="72" rx="20" ry="4.5" fill="rgba(245,158,11,0.2)"/>
      <path d="M25 48 L55 48 L53 68 L27 68 Z" fill="#3b5b92" stroke="#1e2f4d" stroke-width="2"/>
      <circle cx="40" cy="33" r="15" fill="#ffd8b5" stroke="#6b3e1e" stroke-width="2"/>
      <path d="M24 24 C26 12, 54 12, 56 24 Z" fill="#facc15" stroke="#854d0e" stroke-width="2"/>
      <ellipse cx="18" cy="52" rx="10" ry="9" fill="#f59e0b" stroke="#78350f" stroke-width="2"/>
      <ellipse cx="62" cy="52" rx="10" ry="9" fill="#f59e0b" stroke="#78350f" stroke-width="2"/>
    `),
    beongaebal: wrapSvg(`
      <ellipse cx="40" cy="72" rx="20" ry="4.5" fill="rgba(14,165,233,0.2)"/>
      <path d="M27 46 L53 46 L51 67 L29 67 Z" fill="#0ea5e9" stroke="#1e3a8a" stroke-width="2"/>
      <circle cx="40" cy="33" r="14.5" fill="#ffe0c2" stroke="#6b3e1e" stroke-width="2"/>
      <path d="M22 25 L24 11 L35 16 L43 8 L50 16 L59 12 L58 25 Z" fill="#facc15" stroke="#0284c7" stroke-width="1.8"/>
      <rect x="25" y="23" width="30" height="6" rx="3" fill="#0284c7" stroke="#0c4a6e" stroke-width="1.5"/>
    `),
  };

  const uriCache = {};
  const imgCache = {};
  const sheetCache = {};
  const readyListeners = [];

  function notifyReady(cmdId) {
    for (const fn of readyListeners) {
      try {
        fn(cmdId);
      } catch (_) {}
    }
  }

  function onAnyReady(fn) {
    if (typeof fn === 'function') readyListeners.push(fn);
  }

  function getSheet(cmdId) {
    const cmd = COMMANDERS[cmdId];
    if (!cmd || !cmd.sheetConfig) return null;
    if (!sheetCache[cmdId]) {
      sheetCache[cmdId] = new CommanderSpriteSheet(cmdId, cmd.sheetConfig);
    }
    return sheetCache[cmdId];
  }

  function getDataUri(cmdId) {
    const sheet = getSheet(cmdId);
    if (sheet && sheet.ready && sheet.portraitDataUrl) {
      return sheet.portraitDataUrl;
    }
    const svg = COMMANDER_SVGS[cmdId];
    if (!svg) return '';
    if (!uriCache[cmdId]) {
      uriCache[cmdId] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    return uriCache[cmdId];
  }

  function renderImg(cmdId, className = 'cmd-avatar-img', alt = '') {
    const uri = getDataUri(cmdId);
    if (!uri) return '';
    return `<img class="${className}" src="${uri}" alt="${alt || cmdId}" draggable="false" />`;
  }

  function getCanvasImage(cmdId) {
    const sheet = getSheet(cmdId);
    if (sheet && sheet.ready && sheet.frames.idle[0]) {
      return sheet.frames.idle[0];
    }
    if (!COMMANDER_SVGS[cmdId]) return null;
    if (!imgCache[cmdId]) {
      const img = new Image();
      img.decoding = 'async';
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(COMMANDER_SVGS[cmdId]);
      imgCache[cmdId] = img;
    }
    const img = imgCache[cmdId];
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  function getAnimatedFrame(cmdId, animKey, time, walkPhase = 0) {
    const sheet = getSheet(cmdId);
    if (sheet && sheet.ready) {
      return sheet.getFrame(animKey, time, walkPhase);
    }
    return null;
  }

  function preloadAll() {
    for (const id of COMMANDER_ORDER) {
      if (COMMANDERS[id] && COMMANDERS[id].sheetConfig) {
        getSheet(id);
      } else {
        getCanvasImage(id);
      }
    }
  }

  TD.COMMANDERS = COMMANDERS;
  TD.COMMANDER_ORDER = COMMANDER_ORDER;
  TD.CommanderArt = {
    getSheet,
    getDataUri,
    renderImg,
    getCanvasImage,
    getAnimatedFrame,
    onAnyReady,
    preloadAll,
  };

  preloadAll();
})();
