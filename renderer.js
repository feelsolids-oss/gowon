(function () {
  window.JinanTD = window.JinanTD || {};

  // 래스터 에셋 요청 플래그: false면 assets/maps|towers|enemies 네트워크 요청 없이 절차적·벡터 그리기로 직행 (404 0건)
  const USE_RASTER_ASSETS = false;
  const SHARE_W = 1200;
  const SHARE_H = 630;

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // 결정론적 의사 난수 (지형 노이즈·텍스처 캐싱용)
  function createRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // 10개 진안 명소별 2.5D 지형·도로 팔레트 설정
  const MAP_VISUALS = {
    maisan: {
      groundTL: '#c9e6a0',
      groundMid: '#aed482',
      groundBR: '#90ba67',
      contourDark: 'rgba(66, 102, 42, 0.13)',
      contourLight: 'rgba(244, 252, 212, 0.18)',
      grassStroke: 'rgba(72, 128, 48, 0.36)',
      soilDot: 'rgba(136, 118, 86, 0.18)',
      roadStyle: 'flagstone_cherry',
      roadCurb: '#6e6a63',
      roadEdge: '#b7b1a4',
      roadFill: '#cfc9bc',
      cliffSide: '#8c806c',
      cliffTop: '#d9e3bd',
      cliffStroke: '#5d5344',
      ambientLitter: 'petal',
    },
    yongdam: {
      groundTL: '#b6df93',
      groundMid: '#98c778',
      groundBR: '#7aa960',
      contourDark: 'rgba(46, 86, 40, 0.14)',
      contourLight: 'rgba(232, 248, 196, 0.16)',
      grassStroke: 'rgba(62, 116, 48, 0.34)',
      soilDot: 'rgba(128, 108, 72, 0.18)',
      roadStyle: 'asphalt_meta',
      roadCurb: '#5c6670',
      roadEdge: '#d8dee4',
      roadFill: '#565f69',
      cliffSide: '#8e826b',
      cliffTop: '#cee0b0',
      cliffStroke: '#5d5444',
      ambientLitter: 'autumn',
      stripedTreeShadow: true,
    },
    unilam: {
      groundTL: '#a7d294',
      groundMid: '#8cb97c',
      groundBR: '#6f9d63',
      contourDark: 'rgba(44, 74, 42, 0.16)',
      contourLight: 'rgba(224, 240, 210, 0.15)',
      grassStroke: 'rgba(54, 102, 50, 0.36)',
      soilDot: 'rgba(116, 114, 104, 0.24)',
      roadStyle: 'canyon_stone',
      roadCurb: '#676b6d',
      roadEdge: '#b4afa4',
      roadFill: '#d8d0c1',
      cliffSide: '#83878c',
      cliffTop: '#cbd6bd',
      cliffStroke: '#52575c',
      ambientLitter: 'pebble',
    },
    gubong: {
      groundTL: '#aacca2',
      groundMid: '#8fb48b',
      groundBR: '#739874',
      contourDark: 'rgba(46, 68, 52, 0.18)',
      contourLight: 'rgba(235, 244, 232, 0.18)',
      grassStroke: 'rgba(58, 96, 62, 0.34)',
      soilDot: 'rgba(110, 104, 92, 0.28)',
      roadStyle: 'ridge_deck',
      roadCurb: '#563c28',
      roadEdge: '#8a5d3b',
      roadFill: '#b88454',
      cliffSide: '#8a8275',
      cliffTop: '#c9d6be',
      cliffStroke: '#544e45',
      ambientLitter: 'crag',
    },
    cheonhwangsa: {
      groundTL: '#97c785',
      groundMid: '#7db16c',
      groundBR: '#639656',
      contourDark: 'rgba(34, 68, 30, 0.16)',
      contourLight: 'rgba(220, 242, 184, 0.15)',
      grassStroke: 'rgba(46, 94, 42, 0.36)',
      soilDot: 'rgba(156, 128, 72, 0.22)',
      roadStyle: 'temple_earth',
      roadCurb: '#4c5258',
      roadEdge: '#9e9788',
      roadFill: '#e6c687',
      cliffSide: '#7f7868',
      cliffTop: '#c2d6a4',
      cliffStroke: '#4c473e',
      ambientLitter: 'ginkgo',
    },
    jucheon: {
      groundTL: '#b6de9e',
      groundMid: '#9bc786',
      groundBR: '#81af70',
      contourDark: 'rgba(46, 84, 48, 0.14)',
      contourLight: 'rgba(236, 248, 212, 0.16)',
      grassStroke: 'rgba(58, 110, 56, 0.34)',
      soilDot: 'rgba(136, 114, 78, 0.18)',
      roadStyle: 'wetland_deck',
      roadCurb: '#5f432b',
      roadEdge: '#9c6e44',
      roadFill: '#c99762',
      cliffSide: '#8a7e68',
      cliffTop: '#cfe2b2',
      cliffStroke: '#595142',
      ambientLitter: 'reed',
    },
    scissors: {
      groundTL: '#cddaa8',
      groundMid: '#b6c792',
      groundBR: '#9cb078',
      contourDark: 'rgba(66, 80, 46, 0.13)',
      contourLight: 'rgba(246, 250, 224, 0.18)',
      grassStroke: 'rgba(84, 114, 52, 0.30)',
      soilDot: 'rgba(136, 128, 108, 0.18)',
      roadStyle: 'plaza_brick',
      roadCurb: '#6d6b66',
      roadEdge: '#c8bc9e',
      roadFill: '#dfd6c1',
      cliffSide: '#8c887d',
      cliffTop: '#dce2c4',
      cliffStroke: '#5c5952',
      ambientLitter: 'plaza',
    },
    demisaem: {
      groundTL: '#9ed5ab',
      groundMid: '#80be93',
      groundBR: '#64a37a',
      contourDark: 'rgba(30, 74, 52, 0.17)',
      contourLight: 'rgba(218, 248, 230, 0.16)',
      grassStroke: 'rgba(42, 102, 68, 0.36)',
      soilDot: 'rgba(92, 106, 98, 0.22)',
      roadStyle: 'mossy_stone',
      roadCurb: '#4b6656',
      roadEdge: '#97a69b',
      roadFill: '#c9d2c7',
      cliffSide: '#6d7b74',
      cliffTop: '#bce0c4',
      cliffStroke: '#425049',
      ambientLitter: 'moss',
    },
    moraejae: {
      groundTL: '#d4ca96',
      groundMid: '#bca976',
      groundBR: '#a18b5c',
      contourDark: 'rgba(88, 60, 30, 0.16)',
      contourLight: 'rgba(252, 236, 186, 0.16)',
      grassStroke: 'rgba(132, 92, 42, 0.34)',
      soilDot: 'rgba(156, 88, 46, 0.22)',
      roadStyle: 'autumn_pass',
      roadCurb: '#5c4e46',
      roadEdge: '#d4cfc5',
      roadFill: '#64666b',
      cliffSide: '#8f7558',
      cliffTop: '#dfd0a4',
      cliffStroke: '#5c4936',
      ambientLitter: 'maple',
      stripedTreeShadow: true,
    },
    crossroads: {
      groundTL: '#b8d794',
      groundMid: '#a0c27e',
      groundBR: '#88aa68',
      contourDark: 'rgba(48, 76, 38, 0.13)',
      contourLight: 'rgba(238, 250, 214, 0.16)',
      grassStroke: 'rgba(66, 114, 48, 0.30)',
      soilDot: 'rgba(118, 120, 112, 0.16)',
      roadStyle: 'town_asphalt',
      roadCurb: '#6d7278',
      roadEdge: '#cfd4d9',
      roadFill: '#565c64',
      cliffSide: '#82878d',
      cliffTop: '#d2e1b8',
      cliffStroke: '#54595f',
      ambientLitter: 'urban',
    },
    ginsengfield: {
      groundTL: '#c2da90',
      groundMid: '#a7c474',
      groundBR: '#8ba85e',
      contourDark: 'rgba(66, 48, 28, 0.16)',
      contourLight: 'rgba(246, 238, 198, 0.16)',
      grassStroke: 'rgba(72, 108, 42, 0.34)',
      soilDot: 'rgba(132, 76, 44, 0.24)',
      roadStyle: 'earth_ridge',
      roadCurb: '#6e4c2e',
      roadEdge: '#b88f64',
      roadFill: '#dfc49c',
      cliffSide: '#8c694a',
      cliffTop: '#d7ddad',
      cliffStroke: '#59422e',
      ambientLitter: 'ginseng',
    },
    ungchi: {
      groundTL: '#c2be92',
      groundMid: '#aaa67c',
      groundBR: '#8e8a64',
      contourDark: 'rgba(64, 52, 34, 0.18)',
      contourLight: 'rgba(244, 232, 196, 0.16)',
      grassStroke: 'rgba(92, 86, 48, 0.36)',
      soilDot: 'rgba(128, 72, 42, 0.24)',
      roadStyle: 'earth_ridge',
      roadCurb: '#5c4632',
      roadEdge: '#9e7e5b',
      roadFill: '#ceb694',
      cliffSide: '#6e655c',
      cliffTop: '#cbc6a4',
      cliffStroke: '#453e38',
      ambientLitter: 'maple',
    },
    sanctuary: {
      groundTL: '#9fd0a8',
      groundMid: '#82b890',
      groundBR: '#649a76',
      contourDark: 'rgba(26, 62, 48, 0.18)',
      contourLight: 'rgba(250, 244, 210, 0.18)',
      grassStroke: 'rgba(38, 94, 64, 0.36)',
      soilDot: 'rgba(130, 122, 92, 0.22)',
      roadStyle: 'mossy_stone',
      roadCurb: '#5c5a4e',
      roadEdge: '#bdb299',
      roadFill: '#dfd7c2',
      cliffSide: '#6d7068',
      cliffTop: '#cbd8b8',
      cliffStroke: '#43463e',
      ambientLitter: 'plaza',
    },
  };

  // 하이브리드 에셋 로더 (USE_RASTER_ASSETS=true + manifest 등록 항목만 요청, 기본 false로 404 완전 차단)
  class JinanAssetLoader {
    constructor(basePath = 'assets') {
      this.basePath = basePath;
      this.entries = new Map();
      this.manifests = { maps: null, towers: null, enemies: null };
      this._manifestLoading = false;
      this._manifestReady = false;
      if (USE_RASTER_ASSETS) {
        this.loadManifests();
      }
    }

    async loadManifests() {
      if (this._manifestLoading || this._manifestReady) return;
      this._manifestLoading = true;
      const loadOne = async (kind) => {
        try {
          const res = await fetch(`${this.basePath}/${kind}/manifest.json`);
          if (!res.ok) return {};
          const json = await res.json();
          return json && typeof json === 'object' ? json : {};
        } catch (_) {
          return {};
        }
      };
      const [maps, towers] = await Promise.all([loadOne('maps'), loadOne('towers')]);
      this.manifests.maps = maps;
      this.manifests.towers = towers;
      this.manifests.enemies = {};
      this._manifestReady = true;
      this._manifestLoading = false;
    }

    hasInManifest(kind, id) {
      if (!USE_RASTER_ASSETS || !this._manifestReady) return false;
      const m = this.manifests[kind];
      return Boolean(m && Object.prototype.hasOwnProperty.call(m, id) && m[id]);
    }

    setBasePath(path) {
      this.basePath = path;
      this.clearCache();
    }

    clearCache() {
      this.entries.clear();
    }

    injectImage(key, img, url = 'injected') {
      this.entries.set(key, { status: 'loaded', img, url });
    }

    getInjectedOrLoaded(key) {
      const entry = this.entries.get(key);
      if (entry && entry.status === 'loaded' && entry.img && entry.img.complete && entry.img.naturalWidth > 0) {
        return entry.img;
      }
      return null;
    }

    request(key, urls) {
      if (this.entries.has(key)) return this.entries.get(key);
      const entry = { status: 'loading', img: null, url: null };
      this.entries.set(key, entry);

      const tryIndex = (idx) => {
        if (idx >= urls.length) {
          entry.status = 'missing';
          entry.img = null;
          return;
        }
        const url = urls[idx];
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          if (img.naturalWidth > 0) {
            entry.status = 'loaded';
            entry.img = img;
            entry.url = url;
          } else {
            tryIndex(idx + 1);
          }
        };
        img.onerror = () => {
          tryIndex(idx + 1);
        };
        img.src = url;
      };

      tryIndex(0);
      return entry;
    }

    getOrRequest(key, urls) {
      const entry = this.entries.get(key) || this.request(key, urls);
      if (entry.status === 'loaded' && entry.img && entry.img.complete && entry.img.naturalWidth > 0) {
        return entry.img;
      }
      return null;
    }

    getMapImage(mapId) {
      if (!mapId) return null;
      const key = `map:${mapId}`;
      const loaded = this.getInjectedOrLoaded(key);
      if (loaded) return loaded;
      if (!USE_RASTER_ASSETS || !this.hasInManifest('maps', mapId)) return null;
      const mVal = this.manifests.maps[mapId];
      const urls = typeof mVal === 'string'
        ? [`${this.basePath}/maps/${mVal}`]
        : [`${this.basePath}/maps/${mapId}.webp`, `${this.basePath}/maps/${mapId}.png`];
      return this.getOrRequest(key, urls);
    }

    getTowerImage(towerId, level = 0, branch = null) {
      if (!towerId) return null;
      const isMax = level >= 4 || Boolean(branch);
      if (isMax) {
        const maxKey = `tower:${towerId}_max`;
        const maxLoaded = this.getInjectedOrLoaded(maxKey);
        if (maxLoaded) return maxLoaded;
        if (USE_RASTER_ASSETS && this.hasInManifest('towers', `${towerId}_max`)) {
          const mv = this.manifests.towers[`${towerId}_max`];
          const urls = typeof mv === 'string'
            ? [`${this.basePath}/towers/${mv}`]
            : [`${this.basePath}/towers/${towerId}_max.webp`, `${this.basePath}/towers/${towerId}_max.png`];
          const maxImg = this.getOrRequest(maxKey, urls);
          if (maxImg) return maxImg;
        }
      }
      const key = `tower:${towerId}`;
      const loaded = this.getInjectedOrLoaded(key);
      if (loaded) return loaded;
      if (!USE_RASTER_ASSETS || !this.hasInManifest('towers', towerId)) return null;
      const tv = this.manifests.towers[towerId];
      const urls = typeof tv === 'string'
        ? [`${this.basePath}/towers/${tv}`]
        : [`${this.basePath}/towers/${towerId}.webp`, `${this.basePath}/towers/${towerId}.png`];
      return this.getOrRequest(key, urls);
    }

    getEnemyImage(enemyId) {
      if (!enemyId) return null;
      const key = `enemy:${enemyId}`;
      const loaded = this.getInjectedOrLoaded(key);
      if (loaded) return loaded;
      if (!USE_RASTER_ASSETS || !this.hasInManifest('enemies', enemyId)) return null;
      return this.getOrRequest(key, [
        `${this.basePath}/enemies/${enemyId}.webp`,
        `${this.basePath}/enemies/${enemyId}.png`,
      ]);
    }

    preloadStage(mapId, towerIds = [], enemyIds = []) {
      if (!USE_RASTER_ASSETS) return;
      if (mapId) this.getMapImage(mapId);
      for (const tid of towerIds) {
        this.getTowerImage(tid, 0, null);
        this.getTowerImage(tid, 5, null);
      }
      for (const eid of enemyIds) {
        this.getEnemyImage(eid);
      }
    }

    getStats() {
      const stats = { loadedMaps: [], loadedTowers: [], loadedEnemies: [], loading: 0, missing: 0 };
      for (const [key, entry] of this.entries.entries()) {
        if (entry.status === 'loaded') {
          if (key.startsWith('map:')) stats.loadedMaps.push(key.slice(4));
          else if (key.startsWith('tower:')) stats.loadedTowers.push(key.slice(6));
          else if (key.startsWith('enemy:')) stats.loadedEnemies.push(key.slice(6));
        } else if (entry.status === 'loading') {
          stats.loading++;
        } else {
          stats.missing++;
        }
      }
      return stats;
    }
  }

  function drawSpriteFitted(ctx, img, cx, cy, maxW, maxH) {
    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    const scale = Math.min(maxW / iw, maxH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  }

  // 힙망이(HIPMANG-I) 지휘관 스프라이트 시트 자동 크롭 + 크로마키(배경 투명화) 로더
  const HIPMANGI_REGIONS = {
    // 상단 5개 필드 동작 (헤더·텍스트 라벨 완전 제외)
    front_idle:         { x0: 0.045, y0: 0.082, x1: 0.195, y1: 0.456, borderOnly: false },
    front_walk:         { x0: 0.235, y0: 0.082, x1: 0.390, y1: 0.456, borderOnly: false },
    side_walk:          { x0: 0.430, y0: 0.082, x1: 0.585, y1: 0.456, borderOnly: false },
    back_walk:          { x0: 0.625, y0: 0.082, x1: 0.775, y1: 0.456, borderOnly: false },
    tactical_command:   { x0: 0.798, y0: 0.082, x1: 0.985, y1: 0.456, borderOnly: false },
    // 좌하단·중앙 4개 스킬 / 승패 일러스트
    skill_spa:          { x0: 0.022, y0: 0.556, x1: 0.228, y1: 0.950, borderOnly: false },
    skill_pagoda:       { x0: 0.275, y0: 0.552, x1: 0.448, y1: 0.746, borderOnly: false },
    defeat:             { x0: 0.295, y0: 0.788, x1: 0.415, y1: 0.954, borderOnly: false },
    victory:            { x0: 0.462, y0: 0.588, x1: 0.622, y1: 0.945, borderOnly: false },
    // 우하단 6개 표정 초상화 (내부 배경 보존, 외곽 크림 여백만 제거)
    portrait_confident: { x0: 0.644, y0: 0.594, x1: 0.742, y1: 0.750, borderOnly: true },
    portrait_shocked:   { x0: 0.762, y0: 0.594, x1: 0.860, y1: 0.750, borderOnly: true },
    portrait_fierce:    { x0: 0.874, y0: 0.594, x1: 0.972, y1: 0.750, borderOnly: true },
    portrait_cool:      { x0: 0.644, y0: 0.791, x1: 0.742, y1: 0.947, borderOnly: true },
    portrait_relaxing:  { x0: 0.762, y0: 0.791, x1: 0.860, y1: 0.947, borderOnly: true },
    portrait_sad:       { x0: 0.874, y0: 0.791, x1: 0.972, y1: 0.947, borderOnly: true },
  };

  class JinanHipmangiSheet {
    constructor() {
      this.ready = false;
      this.loading = false;
      this.frames = new Map();
      this.dataUrls = new Map();
      this.listeners = [];
      this.load();
    }

    onReady(cb) {
      if (this.ready) {
        cb(this);
      } else {
        this.listeners.push(cb);
      }
    }

    load() {
      if (this.loading || this.ready) return;
      this.loading = true;
      const urls = ['assets/hipmangi_sheet.png', 'assets/hipmangi_sheet.webp'];
      const tryLoad = (idx) => {
        if (idx >= urls.length) {
          this.loading = false;
          return;
        }
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            this.sliceSheet(img);
            this.ready = true;
            this.loading = false;
            const cbs = this.listeners.splice(0);
            for (const fn of cbs) {
              try { fn(this); } catch (_) {}
            }
          } else {
            tryLoad(idx + 1);
          }
        };
        img.onerror = () => tryLoad(idx + 1);
        img.src = urls[idx];
      };
      tryLoad(0);
    }

    sliceSheet(img) {
      const W = img.naturalWidth;
      const H = img.naturalHeight;
      for (const [name, reg] of Object.entries(HIPMANGI_REGIONS)) {
        const sx = Math.floor(reg.x0 * W);
        const sy = Math.floor(reg.y0 * H);
        const sw = Math.max(8, Math.floor((reg.x1 - reg.x0) * W));
        const sh = Math.max(8, Math.floor((reg.y1 - reg.y0) * H));

        const tmp = document.createElement('canvas');
        tmp.width = sw;
        tmp.height = sh;
        const tctx = tmp.getContext('2d', { willReadFrequently: true });
        tctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

        const imgData = tctx.getImageData(0, 0, sw, sh);
        const d = imgData.data;

        // 셀 4개 모서리 픽셀 평균으로 오프화이트 배경색 자동 추출
        const corners = [0, (sw - 1) * 4, (sh - 1) * sw * 4, ((sh - 1) * sw + (sw - 1)) * 4];
        let bgR = 0, bgG = 0, bgB = 0;
        for (const ci of corners) {
          bgR += d[ci];
          bgG += d[ci + 1];
          bgB += d[ci + 2];
        }
        bgR /= 4;
        bgG /= 4;
        bgB /= 4;

        // 1단계: 외곽 테두리부터 BFS 플러드필 크로마키 (흰 티셔츠·눈·운동화 보존!)
        const visited = new Uint8Array(sw * sh);
        const queue = new Int32Array(sw * sh);
        let head = 0;
        let tail = 0;

        const isBgColor = (idx4, tol) => {
          const r = d[idx4];
          const g = d[idx4 + 1];
          const b = d[idx4 + 2];
          const dist = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
          return dist < tol && r > 195 && g > 190 && b > 175;
        };

        const enqueue = (px, py) => {
          const pIdx = py * sw + px;
          if (visited[pIdx]) return;
          if (!isBgColor(pIdx * 4, 68)) return;
          visited[pIdx] = 1;
          queue[tail++] = pIdx;
        };

        for (let x = 0; x < sw; x++) {
          enqueue(x, 0);
          enqueue(x, sh - 1);
        }
        for (let y = 1; y < sh - 1; y++) {
          enqueue(0, y);
          enqueue(sw - 1, y);
        }

        while (head < tail) {
          const cur = queue[head++];
          const cx = cur % sw;
          const cy = (cur - cx) / sw;
          d[cur * 4 + 3] = 0;
          if (cx > 0) enqueue(cx - 1, cy);
          if (cx < sw - 1) enqueue(cx + 1, cy);
          if (cy > 0) enqueue(cx, cy - 1);
          if (cy < sh - 1) enqueue(cx, cy + 1);
        }

        // 2단계: 필드/스킬 스프라이트 내부의 닫힌 크림색 배경 틈새 정리 + 경계 페더링
        if (!reg.borderOnly) {
          for (let i = 0; i < sw * sh; i++) {
            if (visited[i]) continue;
            const i4 = i * 4;
            const r = d[i4], g = d[i4 + 1], b = d[i4 + 2];
            const dist = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
            if (dist < 32 && r > 236 && g > 232 && b > 205 && (r - b) >= 6) {
              d[i4 + 3] = 0;
              visited[i] = 1;
            }
          }
        }

        // 1px 경계 안티앨리어싱 부드럽게 정리 (흰 테두리 잔상 방지)
        for (let y = 1; y < sh - 1; y++) {
          for (let x = 1; x < sw - 1; x++) {
            const p = y * sw + x;
            if (visited[p]) continue;
            const touchesBg =
              visited[p - 1] || visited[p + 1] || visited[p - sw] || visited[p + sw];
            if (!touchesBg) continue;
            const i4 = p * 4;
            const dist = Math.abs(d[i4] - bgR) + Math.abs(d[i4 + 1] - bgG) + Math.abs(d[i4 + 2] - bgB);
            if (dist < 96 && d[i4] > 195 && d[i4 + 1] > 190 && d[i4 + 2] > 170) {
              d[i4 + 3] = Math.round((dist / 96) * 190);
            }
          }
        }

        tctx.putImageData(imgData, 0, 0);

        // 3단계: 투명 여백 제거 타이트 자동 크롭
        let minX = sw, minY = sh, maxX = -1, maxY = -1;
        for (let y = 0; y < sh; y++) {
          for (let x = 0; x < sw; x++) {
            if (d[(y * sw + x) * 4 + 3] > 28) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxX <= minX || maxY <= minY) {
          minX = 0; minY = 0; maxX = sw - 1; maxY = sh - 1;
        }
        const pad = 2;
        const cw = Math.min(sw, maxX - minX + 1 + pad * 2);
        const ch = Math.min(sh, maxY - minY + 1 + pad * 2);
        const out = document.createElement('canvas');
        out.width = cw;
        out.height = ch;
        out.getContext('2d').drawImage(
          tmp,
          minX, minY, maxX - minX + 1, maxY - minY + 1,
          pad, pad, maxX - minX + 1, maxY - minY + 1
        );
        this.frames.set(name, out);
      }
    }

    getFrame(name) {
      return this.ready ? this.frames.get(name) || null : null;
    }

    getDataURL(name) {
      if (!this.ready) return null;
      if (this.dataUrls.has(name)) return this.dataUrls.get(name);
      const cv = this.frames.get(name);
      if (!cv) return null;
      const url = cv.toDataURL('image/png');
      this.dataUrls.set(name, url);
      return url;
    }

    getFrameNames() {
      return Array.from(this.frames.keys());
    }
  }

  window.JinanTD.AssetLoader = JinanAssetLoader;
  window.JinanTD.HipmangiSheet = JinanHipmangiSheet;

  class JinanRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.assets = new JinanAssetLoader('assets');
      this.hipmangi = new JinanHipmangiSheet();
      window.JinanTD.hipmangiSheet = this.hipmangi;
      this._lastPreloadedMapId = null;
      this._terrainCacheCanvas = null;
      this._terrainCacheMapId = null;
      this._grassBackdropCache = {};
      this._smoothAngles = new WeakMap();

      this.ambientSeeds = [];
      for (let i = 0; i < 48; i++) {
        this.ambientSeeds.push({
          x: (i * 197 + 41) % 900,
          y: (i * 131 + 29) % 600,
          phase: i * 0.7,
        });
      }
      this.petals = [];
      for (let i = 0; i < 30; i++) {
        this.petals.push({
          x: (i * 73 + 17) % 900,
          y: (i * 47 + 23) % 600,
          speed: 18 + (i % 6) * 5.5,
          sway: i * 1.13,
          size: 3.4 + (i % 4) * 0.9,
        });
      }
    }

    getMapVisual(mapId) {
      return MAP_VISUALS[mapId] || MAP_VISUALS.maisan;
    }

    // 맵 경로·고지대·장식 타일 범위(bounding box)를 계산해 카메라 확대율 및 중심 좌표 산출
    computeMapBounds(mapDef) {
      const { TILE, COLS, ROWS, WIDTH, HEIGHT } = window.JinanTD.CONST;
      if (!mapDef) {
        return {
          minCol: 0, maxCol: COLS - 1, minRow: 0, maxRow: ROWS - 1,
          centerX: WIDTH / 2, centerY: HEIGHT / 2,
          spanW: WIDTH, spanH: HEIGHT,
        };
      }
      let minC = COLS - 1;
      let maxC = 0;
      let minR = ROWS - 1;
      let maxR = 0;
      const include = (c, r) => {
        if (!Number.isFinite(c) || !Number.isFinite(r)) return;
        const cc = Math.max(0, Math.min(COLS - 1, Math.floor(c)));
        const rr = Math.max(0, Math.min(ROWS - 1, Math.floor(r)));
        if (cc < minC) minC = cc;
        if (cc > maxC) maxC = cc;
        if (rr < minR) minR = rr;
        if (rr > maxR) maxR = rr;
      };

      const rawPaths = Array.isArray(mapDef.paths) && mapDef.paths.length > 0
        ? mapDef.paths
        : Array.isArray(mapDef.path)
          ? [mapDef.path]
          : [];
      for (const path of rawPaths) {
        for (const pt of path) {
          if (Array.isArray(pt)) include(pt[0], pt[1]);
        }
      }
      if (Array.isArray(mapDef.cliffTiles)) {
        for (const pt of mapDef.cliffTiles) {
          if (Array.isArray(pt)) include(pt[0], pt[1]);
        }
      }
      if (minC > maxC || minR > maxR) {
        minC = 0; maxC = COLS - 1; minR = 0; maxR = ROWS - 1;
      }
      const centerX = ((minC + maxC + 1) / 2) * TILE;
      const centerY = ((minR + maxR + 1) / 2) * TILE;
      return {
        minCol: minC,
        maxCol: maxC,
        minRow: minR,
        maxRow: maxR,
        centerX,
        centerY,
        spanW: (maxC - minC + 1) * TILE,
        spanH: (maxR - minR + 1) * TILE,
      };
    }

    // 기기 뷰포트에 맞춘 카메라 스케일 계산 (모바일 세로: 레터박스 최소화 · 높이 85%+ 채움, PC: 기존 3:2 유지)
    computeCameraFit(availW, availH, mapDef, { isMobilePortrait = false, portraitZoomEnabled = true } = {}) {
      const { WIDTH, HEIGHT } = window.JinanTD.CONST;
      const fitScale = Math.min(availW / WIDTH, availH / HEIGHT);
      const fitH = Math.floor(HEIGHT * fitScale);
      const bounds = this.computeMapBounds(mapDef);

      const canZoomPan = Boolean(isMobilePortrait && availH > fitH * 1.18);
      const useZoomPan = canZoomPan && portraitZoomEnabled;

      if (useZoomPan) {
        // 맵 세로가 전장 영역의 92~95%를 차지하도록 확대해 고지대/타워 슬롯 터치 영역 확보 (상하 레터박스 제거)
        const targetZoomH = Math.max(fitH, Math.floor(availH * 0.94));
        const zoomScale = Math.min(targetZoomH / HEIGHT, (availW * 2.55) / WIDTH);
        const targetW = Math.max(availW + 40, Math.floor(WIDTH * zoomScale));
        const targetH = Math.max(fitH, Math.floor(HEIGHT * zoomScale));
        const focusPxX = (bounds.centerX / WIDTH) * targetW;
        const initialScrollLeft = Math.max(0, Math.min(targetW - availW, Math.round(focusPxX - availW / 2)));
        return {
          canZoomPan,
          useZoomPan: true,
          scale: zoomScale,
          targetW,
          targetH,
          initialScrollLeft,
          bounds,
        };
      }

      return {
        canZoomPan,
        useZoomPan: false,
        scale: fitScale,
        targetW: Math.max(120, Math.floor(WIDTH * fitScale)),
        targetH: Math.max(80, Math.floor(HEIGHT * fitScale)),
        initialScrollLeft: 0,
        bounds,
      };
    }

    // 캔버스 바깥 여백을 단색 대신 해당 맵과 동일한 잔디 타일 패턴으로 채우는 2x2 반복 텍스처 생성
    getGrassBackdropDataURL(mapId) {
      const key = mapId || 'maisan';
      if (this._grassBackdropCache[key]) return this._grassBackdropCache[key];

      const vis = this.getMapVisual(key);
      const tile = 60;
      const size = tile * 2;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      const rng = createRng(hashStr('grass_bg_' + key));

      ctx.fillStyle = vis.groundMid;
      ctx.fillRect(0, 0, size, size);

      for (let r = 0; r < 2; r++) {
        for (let col = 0; col < 2; col++) {
          ctx.fillStyle = (r + col) % 2 === 0 ? 'rgba(255, 255, 255, 0.045)' : 'rgba(25, 48, 22, 0.035)';
          ctx.fillRect(col * tile, r * tile, tile, tile);
        }
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tile + 0.5, 0);
      ctx.lineTo(tile + 0.5, size);
      ctx.moveTo(0, tile + 0.5);
      ctx.lineTo(size, tile + 0.5);
      ctx.stroke();

      for (let i = 0; i < 24; i++) {
        const px = rng() * size;
        const py = rng() * size;
        const pr = 1.0 + rng() * 1.8;
        ctx.fillStyle = rng() > 0.35 ? vis.soilDot : 'rgba(255, 252, 232, 0.13)';
        ctx.beginPath();
        ctx.ellipse(px, py, pr * 1.2, pr * 0.75, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = vis.grassStroke;
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        const gx = 4 + rng() * (size - 8);
        const gy = 8 + rng() * (size - 12);
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx - 2, gy - 4, gx - 3.2, gy - 7.2);
        ctx.moveTo(gx + 2.5, gy);
        ctx.quadraticCurveTo(gx + 4, gy - 3.5, gx + 4.8, gy - 6.2);
        ctx.stroke();
      }

      const url = c.toDataURL('image/png');
      this._grassBackdropCache[key] = url;
      return url;
    }

    // 오프스크린 캔버스 지형 캐시 (맵 변경 시 1회만 고밀도 렌더링)
    ensureTerrainCache(state) {
      const mapId = state.mapDef.id;
      const { WIDTH, HEIGHT } = window.JinanTD.CONST;
      if (this._terrainCacheCanvas && this._terrainCacheMapId === mapId) {
        return;
      }
      if (!this._terrainCacheCanvas) {
        this._terrainCacheCanvas = document.createElement('canvas');
        this._terrainCacheCanvas.width = WIDTH;
        this._terrainCacheCanvas.height = HEIGHT;
      }
      const off = this._terrainCacheCanvas.getContext('2d');
      off.clearRect(0, 0, WIDTH, HEIGHT);
      this.buildTerrainCache(off, state);
      this._terrainCacheMapId = mapId;
    }

    buildTerrainCache(ctx, state) {
      const { WIDTH, HEIGHT, TILE, COLS, ROWS } = window.JinanTD.CONST;
      const mapId = state.mapDef.id;
      const vis = this.getMapVisual(mapId);
      const rng = createRng(hashStr('jinan_25d_' + mapId));

      // 1. 기본 방향광 지형 그라데이션 (단색 배경 탈피)
      const bgGrad = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
      bgGrad.addColorStop(0, vis.groundTL);
      bgGrad.addColorStop(0.52, vis.groundMid);
      bgGrad.addColorStop(1, vis.groundBR);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // 2. 유기적 등고선 구릉 및 고저차 음영 (부드러운 방사형 그라데이션)
      ctx.save();
      const hillCount = mapId === 'gubong' || mapId === 'moraejae' ? 12 : 8;
      for (let i = 0; i < hillCount; i++) {
        const hx = rng() * WIDTH;
        const hy = rng() * HEIGHT;
        const r = 90 + rng() * 140;

        // 대각선 하단 부드러운 고저차 음영
        const darkG = ctx.createRadialGradient(hx + 12, hy + 14, r * 0.08, hx + 12, hy + 14, r);
        darkG.addColorStop(0, vis.contourDark);
        darkG.addColorStop(0.65, vis.contourDark);
        darkG.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = darkG;
        ctx.beginPath();
        ctx.arc(hx + 12, hy + 14, r, 0, Math.PI * 2);
        ctx.fill();

        // 상단 밝은 고원 햇빛 등고선
        const lightG = ctx.createRadialGradient(hx - 6, hy - 8, r * 0.05, hx - 6, hy - 8, r * 0.85);
        lightG.addColorStop(0, vis.contourLight);
        lightG.addColorStop(0.6, vis.contourLight);
        lightG.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = lightG;
        ctx.beginPath();
        ctx.arc(hx - 6, hy - 8, r * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 3. 은은한 타일 체커/그리드 가이드 (타워 배치 시인성 유지)
      ctx.save();
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if ((r + c) % 2 === 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
            ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
          } else {
            ctx.fillStyle = 'rgba(25, 48, 22, 0.035)';
            ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
          }
        }
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.065)';
      ctx.lineWidth = 1;
      for (let c = 1; c < COLS; c++) {
        ctx.beginPath();
        ctx.moveTo(c * TILE + 0.5, 0);
        ctx.lineTo(c * TILE + 0.5, HEIGHT);
        ctx.stroke();
      }
      for (let r = 1; r < ROWS; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * TILE + 0.5);
        ctx.lineTo(WIDTH, r * TILE + 0.5);
        ctx.stroke();
      }
      ctx.restore();

      // 4. 고밀도 바닥 텍스처 (잔디 결, 흙 입자, 암석 질감, 낙엽/꽃잎 산포)
      ctx.save();
      // 4-A. 흙·자갈 마이크로 입자
      for (let i = 0; i < 520; i++) {
        const px = rng() * WIDTH;
        const py = rng() * HEIGHT;
        const pr = 1.0 + rng() * 2.2;
        ctx.fillStyle = rng() > 0.35 ? vis.soilDot : 'rgba(255, 252, 232, 0.14)';
        ctx.beginPath();
        ctx.ellipse(px, py, pr * 1.25, pr * 0.78, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4-B. 정적 잔디 결 붓터치
      ctx.strokeStyle = vis.grassStroke;
      ctx.lineWidth = 1.25;
      ctx.lineCap = 'round';
      for (let i = 0; i < 240; i++) {
        const gx = rng() * WIDTH;
        const gy = rng() * HEIGHT;
        const h = 4 + rng() * 5;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx - 2, gy - h);
        ctx.moveTo(gx + 3, gy + 1);
        ctx.lineTo(gx + 5, gy - h * 0.85);
        ctx.stroke();
      }

      // 4-C. 테마별 지면 랜드마크 텍스처 (배치 판정 비간섭, 시각적 깊이 강화)
      this.drawTerrainBiomeDetails(ctx, state, vis, rng);
      ctx.restore();

      // 5. 정적 수변 기슭 바닥 (연못·계곡 테두리 — 물결/폭포는 매 프레임 동적 렌더링)
      this.drawStaticWaterBanks(ctx, state, rng);

      // 6. 3중 레이어 입체 도로 (외곽 연석/돌담 + 재질 텍스처 + 중앙 디테일)
      this.drawStaticPath(ctx, state, vis, rng);

      // 7. 고지대(Cliff) 2.5D 암반 단상 베이스
      this.drawStaticCliffBases(ctx, state, vis, rng);

      // 8. 가장자리 은은한 비네트 음영 (2.5D 디오라마 몰입감)
      const vig = ctx.createRadialGradient(WIDTH * 0.5, HEIGHT * 0.48, WIDTH * 0.36, WIDTH * 0.5, HEIGHT * 0.5, WIDTH * 0.68);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(18, 32, 18, 0.16)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }

    drawTerrainBiomeDetails(ctx, state, vis, rng) {
      const { WIDTH, HEIGHT, TILE } = window.JinanTD.CONST;
      const mapId = state.mapDef.id;

      // 낙엽·꽃잎·암반 조각 산포
      if (vis.ambientLitter === 'petal') {
        for (let i = 0; i < 140; i++) {
          const x = rng() * WIDTH;
          const y = rng() * HEIGHT;
          ctx.fillStyle = rng() > 0.4 ? 'rgba(255, 198, 218, 0.52)' : 'rgba(255, 232, 240, 0.62)';
          ctx.beginPath();
          ctx.ellipse(x, y, 2.5 + rng() * 2, 1.4, rng() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (vis.ambientLitter === 'ginkgo') {
        // 천황사 황금 은행잎 카펫 (은행나무 주변 집중 + 전체 산포)
        for (let i = 0; i < 170; i++) {
          const nearTree = i < 75;
          const x = nearTree ? 7 * TILE + 30 + (rng() - 0.5) * 180 : rng() * WIDTH;
          const y = nearTree ? 2 * TILE + 30 + (rng() - 0.5) * 140 : rng() * HEIGHT;
          ctx.fillStyle = rng() > 0.35 ? 'rgba(255, 212, 38, 0.62)' : 'rgba(245, 168, 24, 0.55)';
          ctx.beginPath();
          ctx.ellipse(x, y, 3.2, 2.0, rng() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (vis.ambientLitter === 'maple' || vis.ambientLitter === 'autumn') {
        const count = vis.ambientLitter === 'maple' ? 190 : 85;
        for (let i = 0; i < count; i++) {
          const x = rng() * WIDTH;
          const y = rng() * HEIGHT;
          const colors = ['rgba(216, 68, 36, 0.55)', 'rgba(238, 134, 40, 0.55)', 'rgba(246, 190, 56, 0.52)'];
          ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
          ctx.beginPath();
          ctx.ellipse(x, y, 3.3, 1.8, rng() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (vis.ambientLitter === 'crag' || vis.ambientLitter === 'pebble') {
        // 구봉산·운일암반일암 화강암 암반 결 노출
        for (let i = 0; i < 42; i++) {
          const x = rng() * WIDTH;
          const y = rng() * HEIGHT;
          const rw = 10 + rng() * 18;
          const rh = 6 + rng() * 10;
          ctx.fillStyle = 'rgba(120, 122, 118, 0.22)';
          ctx.beginPath();
          ctx.ellipse(x + 2, y + 2, rw, rh, rng() * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(208, 206, 198, 0.34)';
          ctx.beginPath();
          ctx.ellipse(x, y, rw * 0.85, rh * 0.78, rng() * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (vis.ambientLitter === 'moss') {
        // 데미샘 짙은 고원 이끼 패치
        for (let i = 0; i < 36; i++) {
          const x = rng() * WIDTH;
          const y = rng() * HEIGHT;
          ctx.fillStyle = 'rgba(46, 130, 82, 0.22)';
          ctx.beginPath();
          ctx.ellipse(x, y, 14 + rng() * 16, 9 + rng() * 10, rng() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 맵별 특화 바닥 디테일
      if (mapId === 'yongdam') {
        // 진안 특산 홍삼(인삼) 밭 검은·남색 해가림막 이랑 (비간섭 배경 패치)
        const fields = [
          { x: 12 * TILE + 8, y: 2 * TILE + 12, rows: 3, w: 96 },
          { x: 12 * TILE + 8, y: 6 * TILE + 8, rows: 3, w: 96 },
          { x: 2 * TILE + 10, y: 6 * TILE + 8, rows: 3, w: 92 },
        ];
        for (const f of fields) {
          ctx.fillStyle = 'rgba(98, 76, 48, 0.28)';
          roundRectPath(ctx, f.x - 4, f.y - 4, f.w + 8, f.rows * 16 + 8, 6);
          ctx.fill();
          for (let r = 0; r < f.rows; r++) {
            const ry = f.y + r * 16;
            // 그림자
            ctx.fillStyle = 'rgba(24, 34, 42, 0.28)';
            ctx.fillRect(f.x + 2, ry + 5, f.w, 10);
            // 해가림막 지붕 (파란/검은 차광망)
            const g = ctx.createLinearGradient(f.x, ry, f.x, ry + 10);
            g.addColorStop(0, '#2c4a6e');
            g.addColorStop(0.5, '#1f334d');
            g.addColorStop(1, '#142030');
            ctx.fillStyle = g;
            roundRectPath(ctx, f.x, ry, f.w, 10, 2);
            ctx.fill();
            // 지지대 말뚝 하이라이트
            ctx.strokeStyle = 'rgba(180, 210, 236, 0.25)';
            ctx.lineWidth = 1;
            for (let px = f.x + 12; px < f.x + f.w; px += 16) {
              ctx.beginPath();
              ctx.moveTo(px, ry + 1);
              ctx.lineTo(px, ry + 9);
              ctx.stroke();
            }
          }
        }
      } else if (mapId === 'scissors') {
        // 가위박물관 공예 광장 장식 원형 화단 및 황금 가위 바닥 문양
        const cx = 8 * TILE + 30;
        const cy = 1 * TILE + 30;
        ctx.strokeStyle = 'rgba(198, 162, 82, 0.34)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(225, 218, 200, 0.35)';
        ctx.beginPath();
        ctx.arc(cx, cy, 30, 0, Math.PI * 2);
        ctx.fill();
      } else if (mapId === 'crossroads') {
        // 진안읍 시가지 보도블록·주차장 구획선 (사진 11 진안군청 앞 광장 분위기)
        const parkX = 12 * TILE + 6;
        const parkY = 3 * TILE + 10;
        ctx.fillStyle = 'rgba(86, 94, 104, 0.22)';
        roundRectPath(ctx, parkX, parkY, 108, 96, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          ctx.strokeRect(parkX + 8 + i * 24, parkY + 12, 20, 32);
        }
        // 장애인 주차 하늘색 구역 포인트
        ctx.fillStyle = 'rgba(56, 152, 228, 0.34)';
        ctx.fillRect(parkX + 8, parkY + 56, 28, 28);
        ctx.strokeRect(parkX + 8, parkY + 56, 28, 28);
      } else if (mapId === 'ginsengfield') {
        // 진안 홍삼밭 검은·남색 해가림막 이랑 패치 (비간섭 배경 농원 디테일)
        const beds = [
          { x: 1 * TILE + 6, y: 0 * TILE + 12, rows: 2, w: 108 },
          { x: 5 * TILE + 6, y: 0 * TILE + 12, rows: 2, w: 228 },
          { x: 11 * TILE + 6, y: 0 * TILE + 12, rows: 2, w: 108 },
          { x: 1 * TILE + 6, y: 8 * TILE + 46, rows: 2, w: 168 },
          { x: 5 * TILE + 6, y: 8 * TILE + 46, rows: 2, w: 228 },
          { x: 1 * TILE + 4, y: 3 * TILE + 8, rows: 2, w: 50 },
          { x: 13 * TILE + 4, y: 3 * TILE + 8, rows: 2, w: 50 },
        ];
        for (const b of beds) {
          ctx.fillStyle = 'rgba(104, 72, 42, 0.28)';
          roundRectPath(ctx, b.x - 4, b.y - 4, b.w + 8, b.rows * 17 + 8, 6);
          ctx.fill();
          for (let r = 0; r < b.rows; r++) {
            const ry = b.y + r * 17;
            ctx.fillStyle = 'rgba(20, 30, 42, 0.28)';
            ctx.fillRect(b.x + 2, ry + 5, b.w, 10);
            const g = ctx.createLinearGradient(b.x, ry, b.x, ry + 10);
            g.addColorStop(0, '#2a476b');
            g.addColorStop(0.5, '#1d324d');
            g.addColorStop(1, '#122030');
            ctx.fillStyle = g;
            roundRectPath(ctx, b.x, ry, b.w, 10, 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(190, 218, 240, 0.26)';
            ctx.lineWidth = 1;
            for (let px = b.x + 12; px < b.x + b.w; px += 18) {
              ctx.beginPath();
              ctx.moveTo(px, ry + 1);
              ctx.lineTo(px, ry + 9);
              ctx.stroke();
            }
          }
        }
      }
    }

    drawStaticWaterBanks(ctx, state, rng) {
      const { TILE, HEIGHT } = window.JinanTD.CONST;
      const mapId = state.mapDef.id;

      // 연못 기슭
      const tiles = state.mapDef.pondTiles;
      if (tiles && tiles.length > 0) {
        let minC = 99, maxC = -1, minR = 99, maxR = -1;
        for (const [c, r] of tiles) {
          minC = Math.min(minC, c);
          maxC = Math.max(maxC, c);
          minR = Math.min(minR, r);
          maxR = Math.max(maxR, r);
        }
        const x = minC * TILE + 3;
        const y = minR * TILE + 3;
        const w = (maxC - minC + 1) * TILE - 6;
        const h = (maxR - minR + 1) * TILE - 6;

        // 외곽 지형 음영
        ctx.fillStyle = 'rgba(42, 62, 34, 0.22)';
        roundRectPath(ctx, x - 6, y - 4, w + 14, h + 14, 30);
        ctx.fill();

        // 황토/자갈 호안 기슭 (사진 3 용담호 갈색 암반 기슭 반영)
        const bankGrad = ctx.createLinearGradient(x - 6, y - 6, x + w + 6, y + h + 6);
        if (mapId === 'yongdam') {
          bankGrad.addColorStop(0, '#c89f6d');
          bankGrad.addColorStop(0.5, '#b68957');
          bankGrad.addColorStop(1, '#967047');
        } else {
          bankGrad.addColorStop(0, '#b9aa84');
          bankGrad.addColorStop(1, '#8c8365');
        }
        ctx.fillStyle = bankGrad;
        roundRectPath(ctx, x - 6, y - 6, w + 12, h + 12, 28);
        ctx.fill();

        // 기슭 자갈 디테일
        for (let i = 0; i < 28; i++) {
          const ang = (i / 28) * Math.PI * 2;
          const bx = x + w / 2 + Math.cos(ang) * (w / 2 + 2);
          const by = y + h / 2 + Math.sin(ang) * (h / 2 + 2);
          ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 118, 98, 0.55)' : 'rgba(220, 206, 178, 0.45)';
          ctx.beginPath();
          ctx.ellipse(bx, by, 4 + rng() * 3, 2.5 + rng() * 2, ang, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 계곡 기슭
      const col = state.mapDef.streamCol;
      if (col !== null && col !== undefined) {
        const x = col * TILE + 5;
        const w = TILE - 10;

        // 협곡 음영 테두리
        ctx.fillStyle = 'rgba(38, 56, 42, 0.24)';
        ctx.fillRect(x - 10, 0, w + 20, HEIGHT);

        // 화강암·이끼 계곡 암반 기슭
        const bankGrad = ctx.createLinearGradient(x - 7, 0, x + w + 7, 0);
        bankGrad.addColorStop(0, mapId === 'demisaem' ? '#7a947d' : '#b7b2a6');
        bankGrad.addColorStop(0.5, '#8c8c84');
        bankGrad.addColorStop(1, mapId === 'demisaem' ? '#637e68' : '#9c988e');
        ctx.fillStyle = bankGrad;
        ctx.fillRect(x - 7, 0, w + 14, HEIGHT);

        // 기슭 돌덩이(운일암반일암 화강암 기슭)
        for (let sy = 12; sy < HEIGHT; sy += 26) {
          const leftR = 5 + rng() * 5;
          const rightR = 5 + rng() * 5;
          ctx.fillStyle = mapId === 'unilam' ? '#d4cfc4' : '#8aa68e';
          ctx.strokeStyle = 'rgba(65, 70, 68, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(x - 4, sy, leftR, leftR * 0.72, rng(), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(x + w + 4, sy + 11, rightR, rightR * 0.72, rng(), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // 3중 레이어 입체 도로 렌더링 (오프스크린 캐시에 1회 베이킹)
    drawStaticPath(ctx, state, vis, rng) {
      const allPaths = state.paths && state.paths.length > 0 ? state.paths : [state.pathPoints];
      const validPaths = allPaths.filter((pts) => pts && pts.length >= 2);
      if (validPaths.length === 0) return;

      const traceAll = (dx = 0, dy = 0) => {
        ctx.beginPath();
        for (const pts of validPaths) {
          pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x + dx, p.y + dy) : ctx.lineTo(p.x + dx, p.y + dy)));
        }
      };

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // [레이어 0] 도로 대각선 고저차 드롭 섀도우
      ctx.strokeStyle = 'rgba(28, 42, 22, 0.24)';
      ctx.lineWidth = 54;
      traceAll(3, 4);
      ctx.stroke();

      // [레이어 1] 도로 외곽 연석 / 돌담 / 가드레일 테두리
      ctx.strokeStyle = vis.roadCurb;
      ctx.lineWidth = 50;
      traceAll();
      ctx.stroke();

      ctx.strokeStyle = vis.roadEdge;
      ctx.lineWidth = 44;
      traceAll();
      ctx.stroke();

      // [레이어 2] 도로 내부 본체
      ctx.strokeStyle = vis.roadFill;
      ctx.lineWidth = 37;
      traceAll();
      ctx.stroke();

      // 도로 내부만 클리핑하여 재질 텍스처(박석·아스팔트·데크·황토·이끼돌·나무 그림자) 적용
      const style = vis.roadStyle;
      this.drawRoadSurfaceDetails(ctx, validPaths, style, vis, rng, state);

      // 중앙 교차로 광장 (쌍다리 교차로 리마스터)
      if (state.mapDef.isCrossroads && state.mapDef.crossroadsCenter) {
        this.drawCrossroadsRotary(ctx, state);
      }

      ctx.restore();
    }

    drawRoadSurfaceDetails(ctx, validPaths, style, vis, rng, state) {
      const traceAll = () => {
        ctx.beginPath();
        for (const pts of validPaths) {
          pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        }
      };

      // 세그먼트 단위 순회 헬퍼 (길 따라 디테일 배치)
      const walkSegments = (step, cb) => {
        for (const pts of validPaths) {
          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i];
            const b = pts[i + 1];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 1) continue;
            const ang = Math.atan2(dy, dx);
            for (let d = step * 0.5; d < dist; d += step) {
              const t = d / dist;
              cb(a.x + dx * t, a.y + dy * t, ang, d, i);
            }
          }
        }
      };

      if (style === 'flagstone_cherry') {
        // 마이산 탑사 천연 박석(돌바닥) + 길가 분홍 벚꽃잎 (사진 1, 2)
        walkSegments(15, (x, y, ang) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(ang);
          for (let row = -1; row <= 1; row++) {
            const ox = (rng() - 0.5) * 4;
            const oy = row * 10 + (rng() - 0.5) * 2.5;
            const sw = 10 + rng() * 5;
            const sh = 7 + rng() * 3;
            ctx.fillStyle = rng() > 0.5 ? '#c4beb0' : '#d8d2c6';
            ctx.strokeStyle = 'rgba(92, 86, 76, 0.42)';
            ctx.lineWidth = 1;
            roundRectPath(ctx, ox - sw / 2, oy - sh / 2, sw, sh, 2.5);
            ctx.fill();
            ctx.stroke();
          }
          // 연석 가장자리 분홍 벚꽃잎 누적
          if (rng() > 0.35) {
            ctx.fillStyle = 'rgba(255, 192, 214, 0.72)';
            ctx.beginPath();
            ctx.ellipse((rng() - 0.5) * 8, rng() > 0.5 ? -16 : 16, 3.2, 1.8, rng(), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });
      } else if (style === 'asphalt_meta' || style === 'autumn_pass' || style === 'town_asphalt') {
        // 아스팔트 노면 질감 + 흰색 차선/가드레일 + 노란 중앙선
        // 아스팔트 그레인
        walkSegments(10, (x, y, ang) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(ang);
          for (let k = 0; k < 4; k++) {
            ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(20,24,30,0.14)';
            ctx.fillRect((rng() - 0.5) * 10, (rng() - 0.5) * 30, 2, 1.6);
          }
          // 가드레일 포스트 (용담호 / 모래재)
          if (style !== 'town_asphalt' && rng() > 0.35) {
            ctx.fillStyle = '#eef2f6';
            ctx.fillRect(-1.5, -22.5, 3, 2.4);
            ctx.fillRect(-1.5, 20.1, 3, 2.4);
          }
          ctx.restore();
        });

        // 노란 중앙선 (실선 또는 점선)
        ctx.save();
        ctx.strokeStyle = style === 'town_asphalt' ? '#f5c23b' : '#f2c144';
        ctx.lineWidth = 2.6;
        ctx.setLineDash(style === 'town_asphalt' ? [] : [14, 12]);
        traceAll();
        ctx.stroke();
        ctx.setLineDash([]);

        // 도로 양옆 얇은 흰색 갓길선
        ctx.strokeStyle = 'rgba(245, 248, 252, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.restore();

        // 부귀 메타세쿼이아길 / 모래재: 길 위로 드리운 사선 줄무늬 가로수 그림자!
        if (vis.stripedTreeShadow) {
          walkSegments(28, (x, y, ang) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(ang);
            ctx.fillStyle = 'rgba(18, 28, 34, 0.22)';
            ctx.beginPath();
            ctx.moveTo(-5, -19);
            ctx.lineTo(7, -19);
            ctx.lineTo(14, 19);
            ctx.lineTo(2, 19);
            ctx.closePath();
            ctx.fill();
            if (style === 'autumn_pass' && rng() > 0.3) {
              ctx.fillStyle = rng() > 0.5 ? 'rgba(224, 72, 36, 0.72)' : 'rgba(245, 166, 44, 0.72)';
              ctx.beginPath();
              ctx.ellipse((rng() - 0.5) * 10, rng() > 0.5 ? -15 : 15, 3, 1.8, rng(), 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          });
        }
      } else if (style === 'ridge_deck' || style === 'wetland_deck') {
        // 구봉산 목재 계단 데크 / 주천 생태 습지 목재 데크길 (사진 5, 8)
        walkSegments(9, (x, y, ang, dist) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(ang);
          // 나무 판자 음영 교차
          ctx.fillStyle = Math.floor(dist / 9) % 2 === 0 ? 'rgba(255, 232, 196, 0.14)' : 'rgba(64, 38, 16, 0.12)';
          ctx.fillRect(-4, -18, 8, 36);
          // 판자 틈새선
          ctx.strokeStyle = 'rgba(72, 44, 20, 0.48)';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(0, -18);
          ctx.lineTo(0, 18);
          ctx.stroke();
          // 목재 난간 기둥
          if (Math.floor(dist / 9) % 4 === 0) {
            ctx.fillStyle = style === 'ridge_deck' ? '#5c3b22' : '#6e4a2b';
            ctx.fillRect(-2.2, -22, 4.4, 4.4);
            ctx.fillRect(-2.2, 17.6, 4.4, 4.4);
          }
          ctx.restore();
        });
        // 데크 중앙 2줄 못·보강목 라인
        ctx.strokeStyle = 'rgba(92, 56, 26, 0.22)';
        ctx.lineWidth = 1.2;
        traceAll();
        ctx.stroke();
      } else if (style === 'temple_earth') {
        // 천황사 황토 산사길 + 기와 얹힌 돌담 테두리 (사진 6, 7)
        walkSegments(14, (x, y, ang) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(ang);
          // 기와 돌담 상단 기와 마디 표현 (길 양쪽 테두리)
          ctx.strokeStyle = 'rgba(42, 48, 54, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, -24.5);
          ctx.lineTo(0, -19.5);
          ctx.moveTo(0, 19.5);
          ctx.lineTo(0, 24.5);
          ctx.stroke();

          // 따뜻한 황토 모래결 + 떨어진 노란 은행잎
          for (let k = 0; k < 3; k++) {
            ctx.fillStyle = rng() > 0.5 ? 'rgba(182, 134, 68, 0.25)' : 'rgba(255, 242, 204, 0.28)';
            ctx.beginPath();
            ctx.ellipse((rng() - 0.5) * 10, (rng() - 0.5) * 28, 3, 1.8, rng(), 0, Math.PI * 2);
            ctx.fill();
          }
          if (rng() > 0.45) {
            ctx.fillStyle = 'rgba(255, 210, 32, 0.78)';
            ctx.beginPath();
            ctx.ellipse((rng() - 0.5) * 10, rng() > 0.5 ? -14 : 14, 2.8, 1.8, rng(), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });
      } else if (style === 'plaza_brick') {
        // 가위박물관 화강암 격자 보도블록 + 앤티크 브론즈/골드 포인트 (사진 9, 10)
        walkSegments(14, (x, y, ang, dist) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(ang);
          const stagger = Math.floor(dist / 14) % 2 === 0 ? 0 : 5;
          ctx.strokeStyle = 'rgba(112, 104, 92, 0.34)';
          ctx.lineWidth = 1;
          for (let ry = -14; ry <= 14; ry += 9) {
            ctx.strokeRect(-7 + stagger * 0.4, ry - 4.5, 13, 8.5);
          }
          // 중앙 황금 공예 포인트 스터드
          if (Math.floor(dist / 14) % 3 === 0) {
            ctx.fillStyle = 'rgba(202, 162, 68, 0.62)';
            ctx.beginPath();
            ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });
      } else if (style === 'canyon_stone' || style === 'mossy_stone') {
        // 운일암반일암 화강암 자갈길 / 데미샘 이끼 낀 습윤 돌길
        walkSegments(16, (x, y, ang) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(ang);
          for (let k = 0; k < 3; k++) {
            const ox = (rng() - 0.5) * 10;
            const oy = (rng() - 0.5) * 26;
            const rw = 6 + rng() * 6;
            const rh = 4.5 + rng() * 4;
            ctx.fillStyle = style === 'mossy_stone'
              ? (rng() > 0.4 ? '#b7c2b8' : '#d2dad0')
              : (rng() > 0.4 ? '#cbc4b6' : '#e0dad0');
            ctx.strokeStyle = style === 'mossy_stone' ? 'rgba(62, 114, 72, 0.48)' : 'rgba(98, 94, 86, 0.38)';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.ellipse(ox, oy, rw, rh, rng() * 0.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          if (style === 'mossy_stone' && rng() > 0.4) {
            ctx.fillStyle = 'rgba(64, 146, 86, 0.45)';
            ctx.beginPath();
            ctx.ellipse((rng() - 0.5) * 8, rng() > 0.5 ? -16 : 16, 4.5, 2.2, rng(), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });
      }
    }

    drawCrossroadsRotary(ctx, state) {
      const { TILE } = window.JinanTD.CONST;
      const [cc, cr] = state.mapDef.crossroadsCenter;
      const cx = cc * TILE + TILE / 2;
      const cy = cr * TILE + TILE / 2;
      const R = (state.mapDef.rotaryRadius || 2.25) * TILE;

      ctx.save();

      // 1. 로터리 원형 회전차로 보강 (완벽한 진원 2차선 아스팔트 + 연석)
      ctx.strokeStyle = 'rgba(28, 42, 22, 0.20)';
      ctx.lineWidth = 56;
      ctx.beginPath();
      ctx.arc(cx + 3, cy + 4, R, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#6d7278';
      ctx.lineWidth = 52;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#cfd4d9';
      ctx.lineWidth = 46;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#4e555e';
      ctx.lineWidth = 40;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      // 2. 회전차로 내부 흰색 점선 차선 (2차선 로터리 느낌)
      ctx.strokeStyle = 'rgba(245, 248, 252, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 3. 노면 위 반시계 방향 회전 화살표 4개 (NW, SW, SE, NE)
      const arrowAngles = [45, 135, 225, 315];
      for (const deg of arrowAngles) {
        const rad = (deg * Math.PI) / 180;
        const ax = cx + Math.cos(rad) * R;
        const ay = cy + Math.sin(rad) * R;
        // 반시계 방향(각도 감소) 접선 방향
        const tang = rad - Math.PI / 2;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(tang);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.80)';
        ctx.fillRect(-10, -2, 13, 4);
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(1, -6);
        ctx.lineTo(1, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 4. Y자형 3방향 진입·진출로 횡단보도 & 양보선(▽▽▽)
      const spokes = [
        { deg: 200, isEntry: true },  // 좌측 상단 입구 (Path A)
        { deg: -75, isEntry: true },  // 우측 상단 입구 (Path B)
        { deg: 90, isEntry: false },  // 하단 중앙 합류 출구 (공용)
      ];
      for (const sp of spokes) {
        const rad = (sp.deg * Math.PI) / 180;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rad);
        // 횡단보도 흰 줄무늬
        ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
        for (let i = -2; i <= 2; i++) {
          ctx.fillRect(R + 26, i * 6.8 - 2, 11, 3.8);
        }
        // 진입로 양보 삼각형 표시
        if (sp.isEntry) {
          ctx.fillStyle = 'rgba(255, 245, 200, 0.82)';
          for (let i = -1; i <= 1; i++) {
            const ty = i * 9;
            ctx.beginPath();
            ctx.moveTo(R + 18, ty);
            ctx.lineTo(R + 23, ty - 3);
            ctx.lineTo(R + 23, ty + 3);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 5. 중앙 원형 교통섬 (트럭 에이프런 적벽돌 경사대 + 화강암 연석 + 원형 공원 잔디)
      const islandR = R - 23; // 112px
      // 적벽돌 트럭 에이프런 (한국 회전교차로 시그니처 디테일)
      ctx.fillStyle = '#b45c44';
      ctx.strokeStyle = '#753928';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, islandR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 적벽돌 방사형 줄눈
      ctx.strokeStyle = 'rgba(72, 28, 18, 0.35)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (islandR - 10), cy + Math.sin(a) * (islandR - 10));
        ctx.lineTo(cx + Math.cos(a) * islandR, cy + Math.sin(a) * islandR);
        ctx.stroke();
      }

      // 화강암 내측 연석
      ctx.fillStyle = '#dcd6c8';
      ctx.strokeStyle = '#8b8579';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, islandR - 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 중앙 공원 잔디 광장 (안쪽 4개 고지대 타워 명당을 품은 원형 녹지)
      const lawnGrad = ctx.createRadialGradient(cx - 18, cy - 18, 12, cx, cy, islandR - 14);
      lawnGrad.addColorStop(0, '#c0e392');
      lawnGrad.addColorStop(0.65, '#99c46e');
      lawnGrad.addColorStop(1, '#7ea858');
      ctx.fillStyle = lawnGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, islandR - 14, 0, Math.PI * 2);
      ctx.fill();

      // 공원 내부 십자·원형 산책 보도블록
      ctx.strokeStyle = 'rgba(236, 228, 210, 0.65)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, cy, 36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 6;
      for (const deg of [45, 135, 225, 315]) {
        const rad = (deg * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * 34, cy + Math.sin(rad) * 34);
        ctx.lineTo(cx + Math.cos(rad) * (islandR - 18), cy + Math.sin(rad) * (islandR - 18));
        ctx.stroke();
      }

      ctx.restore();
    }

    // 진안읍 중앙 로터리 상징 조형물 (원형 꽃화단 + 분수 + 마이산 황금 기념탑 + 개척 가능 배지)
    drawRotaryMonument(ctx, cx, cy, time, obs = null, state = null) {
      ctx.save();
      const isSelected = Boolean(obs && state && state.selectedObstacle && state.selectedObstacle.id === obs.id);
      const canAfford = Boolean(obs && state && state.coins >= obs.clearCost);
      const pulseGlow = 0.5 + 0.5 * Math.sin(time * 3.8);

      // 선택되었거나 골드가 충분할 때 은은한 개척 유도 후광
      if (obs && (isSelected || canAfford)) {
        ctx.save();
        ctx.strokeStyle = isSelected
          ? `rgba(253, 224, 71, ${0.75 + pulseGlow * 0.25})`
          : `rgba(251, 191, 36, ${0.35 + pulseGlow * 0.3})`;
        ctx.lineWidth = isSelected ? 3.2 : 2.2;
        ctx.setLineDash(isSelected ? [] : [5, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, 31 + pulseGlow * 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 대각선 그림자
      ctx.fillStyle = 'rgba(24, 42, 22, 0.28)';
      ctx.beginPath();
      ctx.ellipse(cx + 6, cy + 10, 30, 26, 0, 0, Math.PI * 2);
      ctx.fill();

      // 외곽 원형 꽃화단 석재 테두리
      ctx.fillStyle = '#dcd5c6';
      ctx.strokeStyle = '#7d776a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 꽃화단 녹지 + 알록달록 진안 꽃장식
      ctx.fillStyle = '#539949';
      ctx.beginPath();
      ctx.arc(cx, cy, 23, 0, Math.PI * 2);
      ctx.fill();
      const flowerCols = ['#ff8fb3', '#ffd54f', '#fff3c4', '#ff7b54'];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.fillStyle = flowerCols[i % flowerCols.length];
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 18.5, cy + Math.sin(a) * 18.5, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // 중앙 에메랄드 원형 분수대 수조
      const poolG = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, 14);
      poolG.addColorStop(0, '#8ef0ff');
      poolG.addColorStop(1, '#2696b8');
      ctx.fillStyle = poolG;
      ctx.strokeStyle = '#c8c2b4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 애니메이션 분수 물결 파문
      const pulse = (time * 10) % 10;
      ctx.strokeStyle = `rgba(255, 255, 255, ${Math.max(0, 0.7 - pulse / 11)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(cx, cy, 4 + pulse, 0, Math.PI * 2);
      ctx.stroke();

      // 중앙 황금 마이산 쌍봉 상징 조형물
      ctx.fillStyle = '#d4a028';
      ctx.strokeStyle = '#7a540c';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 2);
      ctx.lineTo(cx - 4, cy - 14);
      ctx.lineTo(cx, cy - 3);
      ctx.lineTo(cx + 5, cy - 12);
      ctx.lineTo(cx + 10, cy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 명판 또는 개척 가능 배지
      if (obs) {
        const canAffordObs = Boolean(state && state.coins >= obs.clearCost);
        ctx.fillStyle = canAffordObs ? 'rgba(180, 83, 9, 0.94)' : 'rgba(24, 34, 48, 0.88)';
        ctx.strokeStyle = canAffordObs ? '#fde047' : 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1.2;
        roundRectPath(ctx, cx - 31, cy + 15, 62, 16, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = canAffordObs ? '#fef9c3' : '#e2e8f0';
        ctx.font = '800 9px "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⛏️ ${obs.clearCost}🪙`, cx, cy + 26.2);
      } else {
        ctx.fillStyle = 'rgba(28, 44, 62, 0.82)';
        roundRectPath(ctx, cx - 26, cy + 16, 52, 13, 6);
        ctx.fill();
        ctx.fillStyle = '#fff9db';
        ctx.font = '800 8.5px "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('진안 로터리', cx, cy + 25.5);
      }
      ctx.restore();
    }

    // 전 맵 공통 골드 개척형 장애물 테마별 렌더링 (rotary / boulder / fallen_tree / brush / ruins)
    drawClearableObstacle(ctx, obs, cx, cy, time, state) {
      const theme = obs.theme || (obs.id === 'rotary_center_garden' ? 'rotary' : 'boulder');
      if (theme === 'rotary') {
        this.drawRotaryMonument(ctx, cx, cy, time, obs, state);
        return;
      }

      ctx.save();
      const isSelected = Boolean(state && state.selectedObstacle && state.selectedObstacle.id === obs.id);
      const canAfford = Boolean(state && state.coins >= obs.clearCost);
      const pulseGlow = 0.5 + 0.5 * Math.sin((time || 0) * 3.8 + obs.col);

      // 선택되었거나 골드가 충분할 때 개척 유도 후광
      if (isSelected || canAfford) {
        ctx.save();
        ctx.strokeStyle = isSelected
          ? `rgba(253, 224, 71, ${0.78 + pulseGlow * 0.22})`
          : `rgba(251, 191, 36, ${0.32 + pulseGlow * 0.28})`;
        ctx.lineWidth = isSelected ? 3.0 : 2.0;
        ctx.setLineDash(isSelected ? [] : [5, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, 28 + pulseGlow * 2.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 공통 2.5D 그림자
      ctx.fillStyle = 'rgba(20, 32, 22, 0.30)';
      ctx.beginPath();
      ctx.ellipse(cx + 4, cy + 12, 24, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      if (theme === 'boulder') {
        // 고원 거대 암석 더미
        const g1 = ctx.createLinearGradient(cx - 18, cy - 18, cx + 18, cy + 14);
        g1.addColorStop(0, '#b8c0c8');
        g1.addColorStop(0.55, '#7c8691');
        g1.addColorStop(1, '#4b5563');
        ctx.fillStyle = g1;
        ctx.strokeStyle = '#374151';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - 21, cy + 8);
        ctx.lineTo(cx - 15, cy - 12);
        ctx.lineTo(cx - 2, cy - 19);
        ctx.lineTo(cx + 14, cy - 11);
        ctx.lineTo(cx + 21, cy + 7);
        ctx.lineTo(cx + 6, cy + 14);
        ctx.lineTo(cx - 12, cy + 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.beginPath();
        ctx.moveTo(cx - 12, cy - 9);
        ctx.lineTo(cx - 2, cy - 16);
        ctx.lineTo(cx + 8, cy - 8);
        ctx.lineTo(cx - 3, cy - 3);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#5c9449';
        ctx.beginPath();
        ctx.ellipse(cx - 8, cy + 6, 7, 4, -0.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme === 'fallen_tree') {
        // 쓰러진 고목 통나무
        ctx.save();
        ctx.translate(cx, cy + 2);
        ctx.rotate(-0.28);
        const lg = ctx.createLinearGradient(0, -10, 0, 10);
        lg.addColorStop(0, '#a16207');
        lg.addColorStop(0.5, '#78350f');
        lg.addColorStop(1, '#451a03');
        ctx.fillStyle = lg;
        ctx.strokeStyle = '#3b1706';
        ctx.lineWidth = 1.5;
        roundRectPath(ctx, -23, -8, 46, 16, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.ellipse(-20, 0, 4.5, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(-20, 0, 2.2, 3.5, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#65a30d';
        ctx.beginPath();
        ctx.arc(4, -7, 5, 0, Math.PI * 2);
        ctx.arc(11, -5, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 낙엽 더미 옵션 (부귀 모래재 메타세쿼이아길 고목 & 낙엽 더미)
        if (obs.autumnLeaves) {
          const leaves = [
            [-14, 11, '#ea580c'], [-6, 13, '#f59e0b'], [4, 11, '#dc2626'],
            [14, 9, '#f97316'], [-18, 4, '#d97706'], [16, -2, '#ef4444'],
            [0, -10, '#f59e0b'], [-9, -8, '#ea580c'],
          ];
          for (const [lx, ly, col] of leaves) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.ellipse(cx + lx, cy + ly, 4.2, 2.3, lx * 0.15, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (theme === 'brush') {
        // 우거진 수풀 장애물
        const clusters = [
          [-12, 2, 13, '#2f7a3e'],
          [11, 3, 12, '#2d703a'],
          [0, -5, 15, '#3b964c'],
          [-5, 6, 11, '#4ca95c'],
          [7, 6, 10, '#4ca95c'],
        ];
        for (const [ox, oy, r, col] of clusters) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(cx - 7, cy - 4, 2.4, 0, Math.PI * 2);
        ctx.arc(cx + 8, cy - 2, 2.2, 0, Math.PI * 2);
        ctx.arc(cx + 1, cy + 4, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme === 'reeds') {
        // 수변 갈대밭 & 부표 구역 (물가 얕은 습지 + 바람에 흔들리는 갈대 + 붉은-흰색 부표)
        const sway = Math.sin((time || 0) * 2.6 + obs.col) * 2.6;
        // 얕은 수변 습지 바닥
        const wg = ctx.createRadialGradient(cx, cy + 4, 3, cx, cy + 4, 24);
        wg.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
        wg.addColorStop(0.75, 'rgba(34, 150, 180, 0.36)');
        wg.addColorStop(1, 'rgba(34, 150, 180, 0)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 5, 24, 15, 0, 0, Math.PI * 2);
        ctx.fill();

        // 갈대 줄기 & 이삭 다발
        const stalks = [[-14, 10, -16, -12], [-9, 11, -10, -16], [-3, 12, -2, -14], [4, 12, 6, -13], [11, 10, 14, -10]];
        ctx.lineCap = 'round';
        for (const [bx, by, tx, ty] of stalks) {
          ctx.strokeStyle = '#65a30d';
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(cx + bx, cy + by);
          ctx.quadraticCurveTo(cx + (bx + tx) * 0.5 + sway * 0.5, cy + (by + ty) * 0.5, cx + tx + sway, cy + ty);
          ctx.stroke();
          // 갈대 이삭(부들)
          ctx.strokeStyle = '#a16207';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(cx + tx + sway * 0.9, cy + ty + 5);
          ctx.lineTo(cx + tx + sway, cy + ty - 1);
          ctx.stroke();
        }

        // 수변 안전 부표 (붉은/흰색 줄무늬 + 물결 파문)
        const buoyY = cy + 3 + Math.sin((time || 0) * 3.4) * 1.4;
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(cx + 12, buoyY + 6, 9, 4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx + 12, buoyY + 1, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx + 6.8, buoyY - 0.8, 10.4, 3.2);
      } else if (theme === 'shade_pile') {
        // 오래된 해가림막 자재 더미 (엇갈린 목재 지지대 + 접힌 남색 차광망 방수포)
        // 하단 목재 지지대 더미
        const poles = [
          [-20, 6, 18, 10, -0.18],
          [-18, -2, 20, 4, 0.14],
          [-16, -9, 16, -5, -0.08],
        ];
        for (const [x1, y1, x2, y2, rot] of poles) {
          ctx.save();
          ctx.translate(cx + (x1 + x2) * 0.5, cy + (y1 + y2) * 0.5);
          ctx.rotate(rot);
          ctx.fillStyle = '#92400e';
          ctx.strokeStyle = '#451a03';
          ctx.lineWidth = 1.2;
          roundRectPath(ctx, -18, -3.5, 36, 7, 3);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        // 접혀 얹어진 검은·남색 차광망 천
        const clothG = ctx.createLinearGradient(cx - 16, cy - 14, cx + 16, cy + 6);
        clothG.addColorStop(0, '#33557e');
        clothG.addColorStop(0.55, '#1e3552');
        clothG.addColorStop(1, '#0f1d2e');
        ctx.fillStyle = clothG;
        ctx.strokeStyle = '#0c1624';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx - 17, cy + 3);
        ctx.lineTo(cx - 13, cy - 12);
        ctx.lineTo(cx + 12, cy - 14);
        ctx.lineTo(cx + 18, cy + 2);
        ctx.quadraticCurveTo(cx + 2, cy + 9, cx - 17, cy + 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 차광망 격자 무늬
        ctx.strokeStyle = 'rgba(186, 214, 240, 0.25)';
        ctx.lineWidth = 0.9;
        for (let gx = -10; gx <= 10; gx += 6) {
          ctx.beginPath();
          ctx.moveTo(cx + gx, cy - 11);
          ctx.lineTo(cx + gx + 1, cy + 3);
          ctx.stroke();
        }
      } else if (theme === 'misty_rock') {
        // 안개 낀 암석 지대 (구봉산 험준한 바위 봉우리 + 감도는 고원 운무)
        const mg = ctx.createLinearGradient(cx - 18, cy - 20, cx + 18, cy + 14);
        mg.addColorStop(0, '#cbd5e1');
        mg.addColorStop(0.55, '#64748b');
        mg.addColorStop(1, '#334155');
        ctx.fillStyle = mg;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - 22, cy + 10);
        ctx.lineTo(cx - 12, cy - 14);
        ctx.lineTo(cx - 3, cy - 7);
        ctx.lineTo(cx + 5, cy - 20);
        ctx.lineTo(cx + 16, cy - 8);
        ctx.lineTo(cx + 22, cy + 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 흘러가는 흰·하늘 고원 안개 구름
        const drift = Math.sin((time || 0) * 1.9 + obs.col) * 4;
        const mistGrad = ctx.createRadialGradient(cx + drift, cy + 2, 4, cx + drift, cy + 2, 26);
        mistGrad.addColorStop(0, 'rgba(240, 249, 255, 0.72)');
        mistGrad.addColorStop(0.65, 'rgba(224, 242, 254, 0.42)');
        mistGrad.addColorStop(1, 'rgba(224, 242, 254, 0)');
        ctx.fillStyle = mistGrad;
        ctx.beginPath();
        ctx.ellipse(cx + drift, cy + 4, 26, 13, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme === 'mossy_stump') {
        // 이끼 낀 고목 그루터기 (넓은 뿌리 + 나이테 + 에메랄드 숲 이끼 + 청정수 이슬 반짝임)
        // 뿌리 & 그루터기 몸통
        const sg = ctx.createLinearGradient(cx - 18, cy - 10, cx + 18, cy + 12);
        sg.addColorStop(0, '#854d0e');
        sg.addColorStop(0.55, '#713f12');
        sg.addColorStop(1, '#422006');
        ctx.fillStyle = sg;
        ctx.strokeStyle = '#2e1605';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - 22, cy + 10);
        ctx.quadraticCurveTo(cx - 15, cy + 3, cx - 14, cy - 10);
        ctx.lineTo(cx + 14, cy - 10);
        ctx.quadraticCurveTo(cx + 15, cy + 3, cx + 22, cy + 10);
        ctx.quadraticCurveTo(cx + 6, cy + 14, cx - 22, cy + 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 상단 잘린 나이테 단면
        ctx.fillStyle = '#e7c994';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(cx, cy - 10, 14.5, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(120, 53, 15, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(cx, cy - 10, 9, 4.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx, cy - 10, 4, 2, 0, 0, Math.PI * 2);
        ctx.stroke();

        // 짙은 숲 이끼 패치 & 버섯
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.ellipse(cx - 10, cy + 4, 7.5, 4.5, -0.2, 0, Math.PI * 2);
        ctx.ellipse(cx + 9, cy + 6, 6.5, 4, 0.25, 0, Math.PI * 2);
        ctx.ellipse(cx + 6, cy - 7, 5, 3, 0.1, 0, Math.PI * 2);
        ctx.fill();

        // 청정수 회복 힌트 반짝임 (상단 물방울 아이콘)
        if (obs.healBasePct > 0) {
          const bob = Math.sin((time || 0) * 4 + obs.col) * 2;
          ctx.fillStyle = 'rgba(12, 74, 110, 0.90)';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.1;
          roundRectPath(ctx, cx - 18, cy - 29 + bob, 36, 14, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#bae6fd';
          ctx.font = '800 8.5px "Noto Sans KR", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('💧+5%❤', cx, cy - 19 + bob);
        }
      } else if (theme === 'barricade') {
        // 무너진 목책과 바리케이드 (뾰족한 엇갈린 목책 말뚝 + 흙주머니 + 붉은 전적지 깃발)
        const stakes = [[-16, 8, -10, -14], [-6, 10, -2, -16], [4, 10, 8, -15], [14, 8, 18, -12]];
        ctx.lineCap = 'round';
        for (const [x1, y1, x2, y2] of stakes) {
          ctx.strokeStyle = '#5c3415';
          ctx.lineWidth = 6.2;
          ctx.beginPath();
          ctx.moveTo(cx + x1, cy + y1);
          ctx.lineTo(cx + x2, cy + y2);
          ctx.stroke();
          ctx.strokeStyle = '#a16207';
          ctx.lineWidth = 3.6;
          ctx.beginPath();
          ctx.moveTo(cx + x1, cy + y1);
          ctx.lineTo(cx + x2, cy + y2);
          ctx.stroke();
        }
        // 가로 결속 통나무 & 밧줄
        ctx.fillStyle = '#78350f';
        ctx.strokeStyle = '#3b1706';
        ctx.lineWidth = 1.4;
        roundRectPath(ctx, cx - 21, cy - 3, 42, 7.5, 3);
        ctx.fill();
        ctx.stroke();
        // 앞쪽 바리케이드 돌·흙더미
        ctx.fillStyle = '#9ca3af';
        ctx.strokeStyle = '#4b5563';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(cx - 9, cy + 8, 8, 5, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 8, cy + 8, 9, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 흔들리는 붉은 군기 깃발
        const wave = Math.sin((time || 0) * 4.5 + obs.col) * 2.5;
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(cx - 2, cy - 16);
        ctx.lineTo(cx + 12, cy - 12 + wave);
        ctx.lineTo(cx - 2, cy - 7);
        ctx.closePath();
        ctx.fill();
      } else if (theme === 'sealed_stone') {
        // 봉인된 고원의 수호석 (고대 룬 비석 + 보라·황금 봉인 문양)
        const pulse = 0.5 + 0.5 * Math.sin((time || 0) * 3.6 + obs.col);
        const sg = ctx.createLinearGradient(cx - 14, cy - 20, cx + 14, cy + 12);
        sg.addColorStop(0, '#94a3b8');
        sg.addColorStop(0.55, '#475569');
        sg.addColorStop(1, '#1e293b');
        ctx.fillStyle = sg;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - 15, cy + 12);
        ctx.lineTo(cx - 12, cy - 12);
        ctx.lineTo(cx, cy - 22);
        ctx.lineTo(cx + 12, cy - 12);
        ctx.lineTo(cx + 15, cy + 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 빛나는 보라빛 룬 봉인 문양
        ctx.strokeStyle = `rgba(192, 132, 252, ${0.65 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 14);
        ctx.lineTo(cx - 6, cy - 2);
        ctx.lineTo(cx, cy + 7);
        ctx.lineTo(cx + 6, cy - 2);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = `rgba(233, 213, 255, ${0.7 + pulse * 0.3})`;
        ctx.beginPath();
        ctx.arc(cx, cy - 2, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme === 'sealed_altar') {
        // 봉인된 고원 제단 (3단 성역 석조 제단 + 황금 봉인 사슬 + 부유 보주)
        const pulse = 0.5 + 0.5 * Math.sin((time || 0) * 4.0);
        // 하단·중단·상단 계단식 제단
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.5;
        roundRectPath(ctx, cx - 23, cy + 2, 46, 12, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#64748b';
        roundRectPath(ctx, cx - 18, cy - 7, 36, 11, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        roundRectPath(ctx, cx - 12, cy - 14, 24, 9, 3);
        ctx.fill();
        ctx.stroke();
        // 교차 황금 봉인 에너지띠
        ctx.strokeStyle = `rgba(250, 204, 21, ${0.72 + pulse * 0.28})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx - 18, cy - 5);
        ctx.lineTo(cx + 18, cy + 10);
        ctx.moveTo(cx + 18, cy - 5);
        ctx.lineTo(cx - 18, cy + 10);
        ctx.stroke();
        // 중앙 부유 황금 보주
        const orbY = cy - 18 + Math.sin((time || 0) * 3.4) * 2.5;
        const og = ctx.createRadialGradient(cx, orbY, 1, cx, orbY, 10);
        og.addColorStop(0, '#ffffff');
        og.addColorStop(0.45, '#fde047');
        og.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(cx, orbY, 10, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // ruins: 오래된 돌담/석탑 잔해
        ctx.fillStyle = '#d6cfc2';
        ctx.strokeStyle = '#6b655a';
        ctx.lineWidth = 1.4;
        roundRectPath(ctx, cx - 20, cy - 2, 18, 14, 3);
        ctx.fill();
        ctx.stroke();
        roundRectPath(ctx, cx + 1, cy - 1, 19, 13, 3);
        ctx.fill();
        ctx.stroke();
        roundRectPath(ctx, cx - 12, cy - 15, 22, 14, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#5f9448';
        ctx.beginPath();
        ctx.ellipse(cx + 8, cy - 13, 6, 3.2, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 히든 명당이 숨겨진 장애물이면 상단에 반짝이 힌트 아이콘
      if (obs.rewardSpot) {
        const bob = Math.sin((time || 0) * 4.2 + obs.col) * 2;
        ctx.fillStyle = 'rgba(113, 63, 18, 0.88)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.1;
        roundRectPath(ctx, cx - 11, cy - 27 + bob, 22, 14, 7);
        ctx.fill();
        ctx.stroke();
        ctx.font = '9.5px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(obs.rewardSpot.icon || '✨', cx, cy - 16.8 + bob);
      }

      // 클릭 가능 개척 비용 배지
      ctx.fillStyle = canAfford ? 'rgba(180, 83, 9, 0.94)' : 'rgba(24, 34, 48, 0.88)';
      ctx.strokeStyle = canAfford ? '#fde047' : 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.2;
      roundRectPath(ctx, cx - 30, cy + 14, 60, 15.5, 7.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = canAfford ? '#fef9c3' : '#e2e8f0';
      ctx.font = '800 9px "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`⛏️ ${obs.clearCost}🪙`, cx, cy + 25);
      ctx.restore();
    }

    drawStaticCliffBases(ctx, state, vis, rng) {
      const cliffs = state.mapDef.cliffTiles;
      if (!cliffs || cliffs.length === 0) return;
      const { TILE } = window.JinanTD.CONST;

      ctx.save();
      for (const [c, r] of cliffs) {
        const x = c * TILE + 3;
        const y = r * TILE + 3;
        const w = TILE - 6;
        const h = TILE - 6;

        // 대각선 고지대 드롭 섀도우
        ctx.fillStyle = 'rgba(26, 38, 22, 0.30)';
        roundRectPath(ctx, x + 4, y + 6, w, h, 12);
        ctx.fill();

        // 2.5D 절벽 측면 암벽
        const sideGrad = ctx.createLinearGradient(x, y, x, y + h);
        sideGrad.addColorStop(0, vis.cliffSide);
        sideGrad.addColorStop(1, vis.cliffStroke);
        ctx.fillStyle = sideGrad;
        ctx.strokeStyle = vis.cliffStroke;
        ctx.lineWidth = 2;
        roundRectPath(ctx, x, y + 1, w, h - 1, 11);
        ctx.fill();
        ctx.stroke();

        // 암벽 세로 절리 음영
        ctx.strokeStyle = 'rgba(35, 32, 26, 0.28)';
        ctx.lineWidth = 1.4;
        for (let sx = x + 12; sx < x + w - 8; sx += 11) {
          ctx.beginPath();
          ctx.moveTo(sx, y + h - 11);
          ctx.lineTo(sx + 1, y + h - 2);
          ctx.stroke();
        }

        // 상단 밝은 고원 평탄면
        const topGrad = ctx.createLinearGradient(x, y, x + w, y + h - 10);
        topGrad.addColorStop(0, vis.cliffTop);
        topGrad.addColorStop(1, '#b9caa0');
        ctx.fillStyle = topGrad;
        roundRectPath(ctx, x + 3, y + 2, w - 6, h - 11, 8);
        ctx.fill();

        // 상단 가장자리 하이라이트 림
        ctx.strokeStyle = 'rgba(255, 255, 240, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + 9, y + 3.5);
        ctx.lineTo(x + w - 9, y + 3.5);
        ctx.stroke();

        // 작은 돌 텍스처
        ctx.fillStyle = 'rgba(100, 96, 84, 0.25)';
        ctx.beginPath();
        ctx.arc(x + 12 + rng() * 8, y + 12 + rng() * 6, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    render(state) {
      const ctx = this.ctx;
      const { WIDTH, HEIGHT } = window.JinanTD.CONST;
      const mapId = state.mapDef.id;
      ctx.clearRect(0, 0, WIDTH, HEIGHT);

      // 스테이지 전환 시 해당 맵·출격 덱 타워 에셋 비동기 프리로드
      if (this._lastPreloadedMapId !== mapId) {
        this._lastPreloadedMapId = mapId;
        const deck = Array.isArray(state.loadout) ? state.loadout : [];
        this.assets.preloadStage(mapId, deck, []);
      }

      // 1. 하이브리드 맵 배경: assets/maps/{mapId}.webp|.png 존재 시 고해상도 이미지 출력, 없으면 2.5D 캐시 폴백
      const customMapImg = this.assets.getMapImage(mapId);
      if (customMapImg) {
        ctx.drawImage(customMapImg, 0, 0, WIDTH, HEIGHT);
      } else {
        this.ensureTerrainCache(state);
        ctx.drawImage(this._terrainCacheCanvas, 0, 0);
        this.drawGrassBackground(ctx, state);
        this.drawPond(ctx, state);
        this.drawStream(ctx, state);
      }

      // 2. 게임플레이 필수 레이어 (대기 경로 화살표, 구름다리, 고지대 라벨, 배치 프리뷰, 오라, 입출구)
      this.drawPath(ctx, state);
      if (!customMapImg) {
        this.drawBridges(ctx, state);
        this.drawGroundDecor(ctx, state);
      }
      this.drawCliffTiles(ctx, state);
      this.drawSpecialSpots(ctx, state);
      this.drawHoverPreview(ctx, state);
      this.drawTowerAuras(ctx, state);
      this.drawCommanderAura(ctx, state);
      this.drawStartAndGoal(ctx, state);

      // 3. Y-정렬 2.5D 랜드마크(폴백 시)·타워·적·수호대장
      const drawables = [];
      if (!customMapImg) {
        const solidTypes = new Set(['cherry', 'pagoda', 'meta', 'rock', 'pine']);
        for (const d of state.mapDef.decor) {
          if (solidTypes.has(d.type)) {
            drawables.push({
              y: d.row * 60 + 38,
              draw: () => this.drawSolidDecor(ctx, d, state.time, mapId),
            });
          }
        }
        if (mapId === 'maisan') {
          drawables.push({
            y: 48,
            draw: () => this.drawMaisanPeaks(ctx, 7 * 60 + 30, 44, state.time),
          });
        }
        if (state.mapDef.isRotary && state.mapDef.crossroadsCenter && (!Array.isArray(state.mapDef.clearableObstacles) || state.mapDef.clearableObstacles.length === 0)) {
          const [cc, cr] = state.mapDef.crossroadsCenter;
          const rcx = cc * 60 + 30;
          const rcy = cr * 60 + 30;
          drawables.push({
            y: rcy + 6,
            draw: () => this.drawRotaryMonument(ctx, rcx, rcy, state.time),
          });
        }
      }
      if (Array.isArray(state.mapDef.clearableObstacles)) {
        for (const obs of state.mapDef.clearableObstacles) {
          if (state.clearedObstacles && state.clearedObstacles.has(obs.id)) continue;
          const rcx = obs.col * 60 + 30;
          const rcy = obs.row * 60 + 30;
          drawables.push({
            y: rcy + 6,
            draw: () => this.drawClearableObstacle(ctx, obs, rcx, rcy, state.time, state),
          });
        }
      }
      for (const t of state.towers) {
        drawables.push({
          y: t.y + 10,
          draw: () => this.drawTower(ctx, t, state),
        });
      }
      if (Array.isArray(state.fallingEnemies) && state.fallingEnemies.length > 0) {
        for (const f of state.fallingEnemies) {
          drawables.push({
            y: f.groundY + 11,
            draw: () => this.drawFallingEnemy(ctx, f, state.time),
          });
        }
      }
      for (const e of state.enemies) {
        drawables.push({
          y: e.y + 12,
          draw: () => this.drawEnemy(ctx, e, state.time),
        });
      }
      if (state.player && !state.inLobby) {
        drawables.push({
          y: state.player.y + 14,
          draw: () => this.drawPlayer(ctx, state.player, state),
        });
      }
      drawables.sort((a, b) => a.y - b.y);
      for (const item of drawables) item.draw();

      this.drawProjectiles(ctx, state);
      this.drawParticles(ctx, state);
      this.drawCherryPetals(ctx, state);
      this.drawSkillOverlays(ctx, state);
      this.drawFloatingTexts(ctx, state);
      this.drawSpotHoverTooltip(ctx, state);
    }

    // 동적 바람에 흔들리는 잔디 포인트만 렌더링 (정적 지형은 오프스크린 캐시 사용)
    drawGrassBackground(ctx, state) {
      const { TILE } = window.JinanTD.CONST;
      const vis = this.getMapVisual(state.mapDef.id);
      ctx.save();
      ctx.strokeStyle = vis.grassStroke;
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      for (const s of this.ambientSeeds) {
        const col = Math.floor(s.x / TILE);
        const row = Math.floor(s.y / TILE);
        if (state.blockedTiles.has(`${col},${row}`)) continue;
        const sway = Math.sin(state.time * 2.2 + s.phase) * 1.6;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.quadraticCurveTo(s.x + sway - 2, s.y - 5, s.x + sway - 3, s.y - 8.5);
        ctx.moveTo(s.x + 3, s.y);
        ctx.quadraticCurveTo(s.x + 4 + sway, s.y - 4, s.x + 5.2 + sway, s.y - 7);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 용담호(청록 수면·용담댐 수문·물안개) & 주천 생태연못(단풍 수면 반사·갈대밭·안개)
    drawPond(ctx, state) {
      const tiles = state.mapDef.pondTiles;
      if (!tiles || tiles.length === 0) return;

      const { TILE } = window.JinanTD.CONST;
      const mapId = state.mapDef.id;
      const time = state.time;
      let minC = 99, maxC = -1, minR = 99, maxR = -1;
      for (const [c, r] of tiles) {
        minC = Math.min(minC, c);
        maxC = Math.max(maxC, c);
        minR = Math.min(minR, r);
        maxR = Math.max(maxR, r);
      }

      const x = minC * TILE + 4;
      const y = minR * TILE + 4;
      const w = (maxC - minC + 1) * TILE - 8;
      const h = (maxR - minR + 1) * TILE - 8;

      ctx.save();
      // 에메랄드/딥코발트 수심 그라데이션
      const grad = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
      if (mapId === 'yongdam') {
        grad.addColorStop(0, '#1a9ec2');
        grad.addColorStop(0.45, '#0e749b');
        grad.addColorStop(1, '#094f72');
      } else {
        grad.addColorStop(0, '#4f9c92');
        grad.addColorStop(0.55, '#3b7f7c');
        grad.addColorStop(1, '#2d6368');
      }
      ctx.fillStyle = grad;
      roundRectPath(ctx, x, y, w, h, 22);
      ctx.fill();

      // 수면 내부 클리핑으로 반사·잔물결·댐·안개 그리기
      ctx.save();
      roundRectPath(ctx, x, y, w, h, 22);
      ctx.clip();

      // 얕은 가장자리 에메랄드 림
      ctx.strokeStyle = mapId === 'yongdam' ? 'rgba(130, 232, 245, 0.36)' : 'rgba(166, 224, 206, 0.32)';
      ctx.lineWidth = 6;
      roundRectPath(ctx, x + 2, y + 2, w - 4, h - 4, 20);
      ctx.stroke();

      if (mapId === 'jucheon') {
        // 주천생태공원: 수면에 비친 붉은 가을 메타세쿼이아 반영 (사진 8)
        const reflShift = Math.sin(time * 1.4) * 2.5;
        ctx.fillStyle = 'rgba(188, 72, 36, 0.28)';
        ctx.beginPath();
        ctx.ellipse(x + 28 + reflShift, y + 36, 20, 26, 0.1, 0, Math.PI * 2);
        ctx.ellipse(x + w - 24 - reflShift, y + 40, 22, 28, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(226, 140, 56, 0.22)';
        ctx.beginPath();
        ctx.ellipse(x + w * 0.5 + reflShift * 0.6, y + 26, 26, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 반짝이는 수면 잔물결 하이라이트
      ctx.strokeStyle = 'rgba(230, 252, 255, 0.52)';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const rx = x + 20 + ((i * 34 + time * 8) % Math.max(40, w - 40));
        const ry = y + 18 + (i % 4) * ((h - 32) / 3.2);
        const len = 10 + Math.sin(time * 2.6 + i * 1.5) * 4;
        ctx.beginPath();
        ctx.moveTo(rx - len * 0.5, ry);
        ctx.quadraticCurveTo(rx, ry - 2.2, rx + len * 0.5, ry);
        ctx.stroke();
      }

      // 동심원 물결
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 2; i++) {
        const pulse = (time * 9 + i * 11) % 18;
        ctx.globalAlpha = Math.max(0, 0.55 - pulse / 20);
        ctx.beginPath();
        ctx.ellipse(x + w * (0.3 + i * 0.42), y + h * (0.35 + i * 0.3), 6 + pulse, 2.5 + pulse * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      if (mapId === 'yongdam') {
        // 사진 3: 용담댐 콘크리트 본체 및 5연 여수로 수문(Spillway) + 하류 방류 포말
        const damY = y + h - 22;
        ctx.fillStyle = '#c4c7cc';
        ctx.strokeStyle = '#6f7782';
        ctx.lineWidth = 1.5;
        ctx.fillRect(x + 8, damY, w - 16, 12);
        ctx.strokeRect(x + 8, damY, w - 16, 12);

        // 5개 수문 기둥 및 방류 물보라
        const gateStart = x + w * 0.46;
        for (let g = 0; g < 5; g++) {
          const gx = gateStart + g * 12;
          ctx.fillStyle = '#5c6673';
          ctx.fillRect(gx, damY - 2, 4, 15);
          // 여수로 흰 방류 포말
          const foamH = 5 + Math.sin(time * 7 + g * 1.4) * 2;
          ctx.fillStyle = 'rgba(235, 252, 255, 0.78)';
          ctx.fillRect(gx + 4, damY + 10, 7, foamH);
        }
      } else {
        // 주천 생태연못 연잎과 연꽃
        this.drawLilyPad(ctx, x + 32, y + h - 30, 13, 0.4);
        this.drawLilyPad(ctx, x + w - 30, y + 32, 12, 2.3);
        this.drawTinyFlower(ctx, x + w - 30, y + 30, '#ff9fc2', 5);
        this.drawTinyFlower(ctx, x + 35, y + h - 32, '#ffd6e6', 4.2);
      }

      // 수면 위로 피어오르는 은은한 물안개
      for (let m = 0; m < 3; m++) {
        const mx = x + ((m * 62 + time * 10) % (w + 40)) - 20;
        const my = y + h * (0.28 + m * 0.24);
        const mg = ctx.createRadialGradient(mx, my, 2, mx, my, 38);
        mg.addColorStop(0, mapId === 'jucheon' ? 'rgba(255, 255, 255, 0.42)' : 'rgba(232, 248, 255, 0.26)');
        mg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.ellipse(mx, my, 38, 15, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore(); // clip 해제

      // 주천 생태연못 가장자리 은빛·황금빛 갈대밭 (사진 8)
      if (mapId === 'jucheon') {
        const reeds = [
          [x + 6, y + 14], [x + 14, y + 8], [x + w - 8, y + h - 10],
          [x + w - 18, y + h - 6], [x + 10, y + h - 14],
        ];
        ctx.lineCap = 'round';
        for (let i = 0; i < reeds.length; i++) {
          const [rx, ry] = reeds[i];
          const sway = Math.sin(time * 2.1 + i) * 2.4;
          ctx.strokeStyle = '#9c8a56';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(rx, ry + 6);
          ctx.quadraticCurveTo(rx + sway, ry - 4, rx + sway * 1.4, ry - 12);
          ctx.stroke();
          ctx.fillStyle = '#efe3c2';
          ctx.beginPath();
          ctx.ellipse(rx + sway * 1.4, ry - 12, 2.2, 5, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 깔끔한 호수 명칭 라벨
      ctx.fillStyle = 'rgba(12, 34, 46, 0.45)';
      roundRectPath(ctx, x + w / 2 - 34, y + h / 2 - 11, 68, 20, 10);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.font = '800 11.5px "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.mapDef.pondLabel || '용담호', x + w / 2, y + h / 2 + 3);
      ctx.restore();
    }

    // 운일암반일암 주자천 계곡 (화강암 바위 포말) & 데미샘 발원지 폭포
    drawStream(ctx, state) {
      const col = state.mapDef.streamCol;
      if (col === null || col === undefined) return;
      const { TILE, HEIGHT } = window.JinanTD.CONST;
      const mapId = state.mapDef.id;
      const time = state.time;
      const x = col * TILE + 6;
      const w = TILE - 12;

      ctx.save();
      // 깊은 에메랄드 계곡 수면 그라데이션
      const grad = ctx.createLinearGradient(x, 0, x + w, 0);
      if (mapId === 'demisaem') {
        grad.addColorStop(0, '#1e857e');
        grad.addColorStop(0.5, '#46c6bf');
        grad.addColorStop(1, '#1a7572');
      } else {
        grad.addColorStop(0, '#228796');
        grad.addColorStop(0.5, '#54c7cf');
        grad.addColorStop(1, '#1e7788');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, w, HEIGHT);

      // 수면 양옆 암반 그림자(협곡 깊이감)
      ctx.fillStyle = 'rgba(12, 42, 46, 0.22)';
      ctx.fillRect(x, 0, 5, HEIGHT);
      ctx.fillRect(x + w - 4, 0, 4, HEIGHT);

      // 흐르는 물줄기·여울 포말 애니메이션
      ctx.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        const speed = mapId === 'demisaem' ? 56 : 46;
        const y = ((i * 42 + time * speed) % (HEIGHT + 36)) - 18;
        const ox = x + 9 + ((i * 11) % (w - 18));
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.68)' : 'rgba(205, 250, 255, 0.42)';
        ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.moveTo(ox, y);
        ctx.quadraticCurveTo(ox + Math.sin(time * 4 + i) * 2.5, y + 10, ox, y + 20);
        ctx.stroke();
      }

      if (mapId === 'unilam') {
        // 사진 4: 주자천 계곡 물속에 박힌 대형 화강암 바위 & 바위 주변 흰 포말
        const riverRocks = [
          { y: 66, ox: 14, r: 9 },
          { y: 210, ox: 32, r: 10 },
          { y: 392, ox: 16, r: 9.5 },
          { y: 556, ox: 30, r: 8.5 },
        ];
        for (let i = 0; i < riverRocks.length; i++) {
          const rr = riverRocks[i];
          const rx = x + rr.ox;
          const ry = rr.y;
          // 물살이 부딪혀 생기는 하얀 물거품 고리
          const pulse = Math.sin(time * 5 + i * 2) * 1.5;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(rx, ry - 2, rr.r + 2.5 + pulse * 0.4, Math.PI * 1.05, Math.PI * 1.95);
          ctx.stroke();
          // 물속 바위 본체 (밝은 회백색 화강암)
          ctx.fillStyle = '#c8c3b8';
          ctx.strokeStyle = '#6f6c64';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(rx, ry, rr.r, rr.r * 0.76, 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#e5e1d8';
          ctx.beginPath();
          ctx.ellipse(rx - 2, ry - 2, rr.r * 0.5, rr.r * 0.34, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mapId === 'demisaem') {
        // 데미샘 발원지 상류 계단식 폭포 & 흰 물보라 포말!
        const fallY = 48;
        ctx.fillStyle = '#5f7368';
        ctx.fillRect(x - 3, fallY - 12, w + 6, 14);
        // 떨어지는 폭포수 줄기
        for (let k = 0; k < 5; k++) {
          const fx = x + 6 + k * 8.5;
          const shimmer = Math.sin(time * 9 + k * 1.7) * 3;
          ctx.strokeStyle = 'rgba(242, 254, 255, 0.88)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(fx, fallY - 4);
          ctx.lineTo(fx, fallY + 26 + shimmer);
          ctx.stroke();
        }
        // 폭포 낙수 포말 구름
        for (let p = 0; p < 6; p++) {
          const bx = x + 7 + p * 6.8;
          const br = 4.5 + Math.sin(time * 8 + p * 1.9) * 1.6;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
          ctx.beginPath();
          ctx.arc(bx, fallY + 26, br, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 운일암반일암 흰색 철골 현수교(구름다리, 사진 4) / 데미샘 고원 이끼 목교
    drawBridges(ctx, state) {
      const col = state.mapDef.streamCol;
      const rows = state.mapDef.bridgeRows;
      if (col === null || !rows || rows.length === 0) return;
      const { TILE } = window.JinanTD.CONST;
      const isUnilam = state.mapDef.id === 'unilam';

      ctx.save();
      for (const r of rows) {
        const x = col * TILE - 14;
        const y = r * TILE + 9;
        const w = TILE + 28;
        const h = TILE - 18;

        // 계곡 수면 위로 떨어지는 다리 그림자
        ctx.fillStyle = 'rgba(10, 38, 44, 0.34)';
        roundRectPath(ctx, x + 4, y + 8, w - 4, h, 6);
        ctx.fill();

        if (isUnilam) {
          // 운일암반일암 구름다리: 나무 상판 + 흰색 스틸 트러스 & 케이블 주탑 (사진 4)
          const deckGrad = ctx.createLinearGradient(x, y, x, y + h);
          deckGrad.addColorStop(0, '#d8a66e');
          deckGrad.addColorStop(1, '#b07b44');
          ctx.fillStyle = deckGrad;
          ctx.strokeStyle = '#6c4926';
          ctx.lineWidth = 1.8;
          roundRectPath(ctx, x, y, w, h, 5);
          ctx.fill();
          ctx.stroke();

          // 나무 판자 틈새
          ctx.strokeStyle = 'rgba(90, 54, 22, 0.42)';
          ctx.lineWidth = 1.3;
          for (let px = x + 9; px < x + w - 4; px += 9) {
            ctx.beginPath();
            ctx.moveTo(px, y + 2);
            ctx.lineTo(px, y + h - 2);
            ctx.stroke();
          }

          // 흰색 현수교 아치 케이블 + 수직 행거 와이어
          ctx.strokeStyle = '#f2f6fa';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(x - 1, y - 4);
          ctx.quadraticCurveTo(x + w / 2, y + 6, x + w + 1, y - 4);
          ctx.moveTo(x - 1, y + h + 4);
          ctx.quadraticCurveTo(x + w / 2, y + h - 6, x + w + 1, y + h + 4);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(230, 240, 250, 0.85)';
          ctx.lineWidth = 1.2;
          for (let px = x + 10; px < x + w - 6; px += 11) {
            ctx.beginPath();
            ctx.moveTo(px, y - 1);
            ctx.lineTo(px, y + 4);
            ctx.moveTo(px, y + h - 4);
            ctx.lineTo(px, y + h + 1);
            ctx.stroke();
          }

          // 양쪽 흰색 철제 주탑
          ctx.fillStyle = '#e8eef4';
          ctx.strokeStyle = '#6d7b8c';
          ctx.lineWidth = 1.4;
          ctx.fillRect(x - 4, y - 7, 7, 11);
          ctx.strokeRect(x - 4, y - 7, 7, 11);
          ctx.fillRect(x + w - 3, y - 7, 7, 11);
          ctx.strokeRect(x + w - 3, y - 7, 7, 11);
          ctx.fillRect(x - 4, y + h - 4, 7, 11);
          ctx.strokeRect(x - 4, y + h - 4, 7, 11);
          ctx.fillRect(x + w - 3, y + h - 4, 7, 11);
          ctx.strokeRect(x + w - 3, y + h - 4, 7, 11);
        } else {
          // 데미샘 고원 이끼 목교
          ctx.fillStyle = '#b4824f';
          ctx.strokeStyle = '#5e4022';
          ctx.lineWidth = 2;
          roundRectPath(ctx, x, y, w, h, 6);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = 'rgba(72, 46, 20, 0.45)';
          ctx.lineWidth = 1.5;
          for (let px = x + 10; px < x + w - 4; px += 10) {
            ctx.beginPath();
            ctx.moveTo(px, y + 2);
            ctx.lineTo(px, y + h - 2);
            ctx.stroke();
          }
          // 통나무 난간 + 이끼 포인트
          ctx.strokeStyle = '#6d4c2c';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(x - 2, y + 2);
          ctx.lineTo(x + w + 2, y + 2);
          ctx.moveTo(x - 2, y + h - 2);
          ctx.lineTo(x + w + 2, y + h - 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    drawLilyPad(ctx, x, y, r, notchAngle) {
      ctx.fillStyle = '#4ea658';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, r, notchAngle + 0.3, notchAngle + Math.PI * 2 - 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(182, 238, 174, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 동적 경로 안내 화살표만 렌더링 (정적 3중 입체 도로는 오프스크린 캐시 완료)
    drawPath(ctx, state) {
      const allPaths = state.paths && state.paths.length > 0 ? state.paths : [state.pathPoints];
      const validPaths = allPaths.filter((pts) => pts && pts.length >= 2);
      if (validPaths.length === 0) return;

      if (state.wave === 0 || !state.waveActive) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const dashOffset = -(state.time * 28) % 48;
        validPaths.forEach((pts, pIdx) => {
          ctx.strokeStyle = pIdx === 1 ? 'rgba(84, 168, 255, 0.56)' : 'rgba(255, 168, 66, 0.52)';
          ctx.lineWidth = 3.2;
          ctx.setLineDash([9, 39]);
          ctx.lineDashOffset = dashOffset;
          ctx.beginPath();
          pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();
        });
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // 고지대 미점유 라벨만 동적 표시 (입체 암반 베이스는 오프스크린 캐시 완료)
    drawCliffTiles(ctx, state) {
      const cliffs = state.mapDef.cliffTiles;
      if (!cliffs || cliffs.length === 0) return;
      const { TILE } = window.JinanTD.CONST;

      ctx.save();
      ctx.font = '800 9.5px "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      for (const [c, r] of cliffs) {
        const occupied = state.towers.some((t) => t.col === c && t.row === r);
        if (!occupied) {
          const cx = c * TILE + TILE / 2;
          const cy = r * TILE + TILE / 2;
          ctx.fillStyle = 'rgba(255, 252, 236, 0.65)';
          roundRectPath(ctx, cx - 22, cy - 9, 44, 15, 6);
          ctx.fill();
          ctx.fillStyle = '#4e4736';
          ctx.fillText('⛰️고지대', cx, cy + 2);
        }
      }
      ctx.restore();
    }

    drawGroundDecor(ctx, state) {
      const { TILE } = window.JinanTD.CONST;
      const mapId = state.mapDef.id;
      for (const d of state.mapDef.decor) {
        if (d.type !== 'bush' && d.type !== 'flower') continue;
        if (state.towers.some((t) => t.col === d.col && t.row === d.row)) continue;

        const cx = d.col * TILE + TILE / 2;
        const cy = d.row * TILE + TILE / 2;

        if (d.type === 'bush') {
          if (mapId === 'jucheon') {
            // 주천생태공원: 바람에 흔들리는 은빛·황금빛 갈대 군락 (사진 8)
            ctx.fillStyle = 'rgba(38, 62, 30, 0.20)';
            ctx.beginPath();
            ctx.ellipse(cx + 3, cy + 12, 18, 7, 0, 0, Math.PI * 2);
            ctx.fill();
            for (let i = -3; i <= 3; i++) {
              const sway = Math.sin(state.time * 2.3 + d.col + i * 0.7) * 2.5;
              const rx = cx + i * 4.5;
              ctx.strokeStyle = i % 2 === 0 ? '#9c8b52' : '#7f8c54';
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.moveTo(rx, cy + 12);
              ctx.quadraticCurveTo(rx + sway * 0.5, cy, rx + sway, cy - 10 - (Math.abs(i) % 2) * 4);
              ctx.stroke();
              ctx.fillStyle = '#efe3c6';
              ctx.beginPath();
              ctx.ellipse(rx + sway, cy - 11 - (Math.abs(i) % 2) * 4, 2.3, 4.8, 0.15, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            // 입체 대각선 그림자 + 2.5D 다층 관목
            ctx.fillStyle = 'rgba(32, 56, 26, 0.24)';
            ctx.beginPath();
            ctx.ellipse(cx + 4, cy + 11, 18, 7.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#428a3d';
            ctx.beginPath();
            ctx.arc(cx - 8, cy + 5, 10, 0, Math.PI * 2);
            ctx.arc(cx + 9, cy + 5, 10, 0, Math.PI * 2);
            ctx.arc(cx, cy - 1, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#6ec25a';
            ctx.beginPath();
            ctx.arc(cx - 7, cy + 2, 8.2, 0, Math.PI * 2);
            ctx.arc(cx + 7, cy + 2, 8, 0, Math.PI * 2);
            ctx.arc(cx - 1, cy - 3, 9.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#99dc7a';
            ctx.beginPath();
            ctx.arc(cx - 4, cy - 6, 4.8, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (d.type === 'flower') {
          const sway = Math.sin(state.time * 2.5 + d.col * 1.3) * 1.4;
          this.drawTinyFlower(ctx, cx - 9 + sway, cy - 6, d.color, 5);
          this.drawTinyFlower(ctx, cx + 10 - sway, cy + 7, '#fff6c7', 4.2);
          this.drawTinyFlower(ctx, cx + 2 + sway * 0.7, cy - 11, d.color, 3.8);
        }
      }
    }

    drawTinyFlower(ctx, x, y, color, r) {
      ctx.fillStyle = color;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // 마이산 암마이봉·수마이봉 쌍봉 + 타포니(벌집 풍화혈) + 탑사 대웅전 기와처마 (사진 1)
    drawMaisanPeaks(ctx, cx, cy, time) {
      ctx.save();
      // 거대한 대각선 산 그림자
      ctx.fillStyle = 'rgba(34, 52, 26, 0.30)';
      ctx.beginPath();
      ctx.ellipse(cx + 8, cy + 17, 88, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      // 암마이봉 (왼쪽, 웅장한 역암 봉우리)
      const gLeft = ctx.createLinearGradient(cx - 75, cy - 42, cx, cy + 18);
      gLeft.addColorStop(0, '#b5a892');
      gLeft.addColorStop(0.55, '#8c8475');
      gLeft.addColorStop(1, '#686357');
      ctx.fillStyle = gLeft;
      ctx.strokeStyle = '#4c473e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 80, cy + 16);
      ctx.quadraticCurveTo(cx - 56, cy - 46, cx - 26, cy - 33);
      ctx.quadraticCurveTo(cx - 6, cy - 12, cx + 6, cy + 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 수마이봉 (오른쪽, 뾰족한 말귀 암봉)
      const gRight = ctx.createLinearGradient(cx - 6, cy - 44, cx + 76, cy + 18);
      gRight.addColorStop(0, '#c2b59e');
      gRight.addColorStop(0.55, '#968e7e');
      gRight.addColorStop(1, '#6d685c');
      ctx.fillStyle = gRight;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy + 16);
      ctx.quadraticCurveTo(cx + 18, cy - 46, cx + 44, cy - 29);
      ctx.quadraticCurveTo(cx + 66, cy - 6, cx + 82, cy + 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 마이산 특유의 세로 줄무늬 & 타포니(벌집 모양 풍화혈) 음영 (사진 1 핵심 특징!)
      const tafoni = [
        [-54, -4, 3.2], [-44, -14, 2.8], [-34, -22, 2.5], [-46, 3, 3.4],
        [-32, -8, 3.0], [-22, -16, 2.4], [-25, 2, 2.8], [-38, -2, 2.2],
        [16, -18, 2.6], [26, -24, 2.4], [34, -14, 3.1], [22, -6, 3.0],
        [40, -4, 2.8], [50, 2, 3.2], [30, 4, 2.6], [12, 1, 2.4],
      ];
      for (const [ox, oy, r] of tafoni) {
        ctx.fillStyle = 'rgba(46, 40, 32, 0.56)';
        ctx.beginPath();
        ctx.ellipse(cx + ox, cy + oy, r, r * 0.72, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(225, 214, 192, 0.34)';
        ctx.beginPath();
        ctx.arc(cx + ox - 0.8, cy + oy - 0.8, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
      }

      // 산기슭 숲
      ctx.fillStyle = '#4e8a48';
      ctx.beginPath();
      ctx.ellipse(cx - 46, cy + 12, 30, 7, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 46, cy + 12, 32, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // 절벽 아래 마이산 탑사 대웅전 기와지붕 & 단청 처마 (사진 1)
      ctx.fillStyle = '#3b434c';
      ctx.strokeStyle = '#252a30';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy + 4);
      ctx.quadraticCurveTo(cx, cy - 8, cx + 24, cy + 4);
      ctx.lineTo(cx + 20, cy + 10);
      ctx.lineTo(cx - 20, cy + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 단청 청록 처마선 + 기둥
      ctx.fillStyle = '#2d8a7e';
      ctx.fillRect(cx - 17, cy + 10, 34, 3);
      ctx.fillStyle = '#8b4232';
      ctx.fillRect(cx - 15, cy + 13, 3, 5);
      ctx.fillRect(cx - 4, cy + 13, 3, 5);
      ctx.fillRect(cx + 4, cy + 13, 3, 5);
      ctx.fillRect(cx + 12, cy + 13, 3, 5);

      // 떠다니는 산허리 구름
      const drift = Math.sin(time * 0.75) * 8;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.76)';
      ctx.beginPath();
      ctx.arc(cx + drift - 12, cy - 22, 6.5, 0, Math.PI * 2);
      ctx.arc(cx + drift - 2, cy - 24, 8.5, 0, Math.PI * 2);
      ctx.arc(cx + drift + 8, cy - 21, 6, 0, Math.PI * 2);
      ctx.fill();

      // 이름 배지
      ctx.fillStyle = 'rgba(42, 38, 30, 0.62)';
      roundRectPath(ctx, cx - 24, cy + 15, 48, 14, 7);
      ctx.fill();
      ctx.fillStyle = '#fffdf5';
      ctx.font = '800 9.5px "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('마이산', cx, cy + 25);
      ctx.restore();
    }

    // 2.5D 지형물 & 진안 10개 명소별 특화 랜드마크 오브젝트
    drawSolidDecor(ctx, d, time, mapId) {
      const x = d.col * 60 + 30;
      const y = d.row * 60 + 34;
      const sway = Math.sin(time * 1.7 + d.col * 1.3 + d.row * 0.7) * 1.4;

      ctx.save();

      // [특화 랜드마크 1] 천황사 천년 은행나무 (사진 6) — (7, 2) pagoda 타일
      if (mapId === 'cheonhwangsa' && d.type === 'pagoda') {
        this.drawCheonhwangsaGinkgo(ctx, x, y, time, sway);
        ctx.restore();
        return;
      }

      // [특화 랜드마크 2] 진안 가위박물관 거대 가위 조형물 + 지구본 + 빠망 (사진 9) — (8, 1) rock 타일
      if (mapId === 'scissors' && d.type === 'rock' && d.col === 8 && d.row === 1) {
        this.drawScissorsMonument(ctx, x, y, time);
        ctx.restore();
        return;
      }

      // [특화 랜드마크 3] 가위박물관 앤티크 황금 가위 전시 석대 (사진 10) — 나머지 rock 타일
      if (mapId === 'scissors' && d.type === 'rock') {
        this.drawAntiqueScissorsPedestal(ctx, x, y);
        ctx.restore();
        return;
      }

      // [특화 랜드마크 4] 구봉산 붉은색 구름전망대 + 출렁다리 (사진 5) — (6, 0) rock 타일
      if (mapId === 'gubong' && d.type === 'rock' && d.col === 6 && d.row === 0) {
        this.drawGubongObservatory(ctx, x, y, time);
        ctx.restore();
        return;
      }

      // [특화 랜드마크 5] 모래재 단풍 고갯마루 팔각정 — (0, 7) rock 타일
      if (mapId === 'moraejae' && d.type === 'rock' && d.col === 0 && d.row === 7) {
        this.drawOctagonalPavilion(ctx, x, y);
        ctx.restore();
        return;
      }

      // 공통 대각선 그림자 헬퍼 (우측 하단으로 드리워진 2.5D 그림자)
      const drawDiagShadow = (rx, ry, ox = 7, oy = 17) => {
        ctx.fillStyle = 'rgba(22, 38, 20, 0.28)';
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, rx, ry, 0.18, 0, Math.PI * 2);
        ctx.fill();
      };

      if (d.type === 'cherry') {
        // 마이산 왕벚나무 (사진 2 — 짙은 수피 + 다층 분홍 꽃구름)
        drawDiagShadow(24, 10, 8, 18);
        ctx.fillStyle = '#5c3b28';
        ctx.strokeStyle = '#3b2416';
        ctx.lineWidth = 1.4;
        roundRectPath(ctx, x - 5, y - 5, 10, 23, 4);
        ctx.fill();
        ctx.stroke();

        // 하부 그늘진 벚꽃층
        ctx.fillStyle = '#f28eb0';
        ctx.beginPath();
        ctx.arc(x - 12 + sway, y - 7, 13.5, 0, Math.PI * 2);
        ctx.arc(x + 12 + sway, y - 7, 13.5, 0, Math.PI * 2);
        ctx.arc(x + sway, y - 16, 15.5, 0, Math.PI * 2);
        ctx.fill();

        // 중간 화사한 벚꽃층
        ctx.fillStyle = '#ffbdd4';
        ctx.beginPath();
        ctx.arc(x - 10 + sway, y - 11, 11.5, 0, Math.PI * 2);
        ctx.arc(x + 10 + sway, y - 11, 11.5, 0, Math.PI * 2);
        ctx.arc(x + sway, y - 20, 13.5, 0, Math.PI * 2);
        ctx.fill();

        // 상단 햇빛 하이라이트
        ctx.fillStyle = '#ffe6ef';
        ctx.beginPath();
        ctx.arc(x - 5 + sway, y - 23, 8.5, 0, Math.PI * 2);
        ctx.arc(x + 7 + sway, y - 14, 6.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.type === 'pagoda') {
        // 마이산 원뿔형 자연석 돌탑 군락 (사진 1 — 촘촘히 쌓은 천연 돌멩이들)
        drawDiagShadow(22, 8.5, 7, 17);
        const rows = [
          { w: 30, count: 6, oy: 12 },
          { w: 24, count: 5, oy: 5 },
          { w: 18, count: 4, oy: -2 },
          { w: 13, count: 3, oy: -8 },
          { w: 8, count: 2, oy: -14 },
        ];
        rows.forEach((row, rIdx) => {
          const step = row.w / row.count;
          for (let i = 0; i < row.count; i++) {
            const sx = x - row.w / 2 + step * (i + 0.5);
            const sy = y + row.oy;
            ctx.fillStyle = (i + rIdx) % 3 === 0 ? '#a9a295' : (i + rIdx) % 3 === 1 ? '#c5beb0' : '#8d867a';
            ctx.strokeStyle = '#5c564c';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.ellipse(sx, sy, step * 0.56, 3.8, ((i - 1) * 0.1), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        });
        // 탑 꼭대기 뾰족한 상륜석
        ctx.fillStyle = '#d4cdc0';
        ctx.strokeStyle = '#5c564c';
        ctx.lineWidth = 1.2;
        roundRectPath(ctx, x - 3, y - 25, 6, 10, 2.5);
        ctx.fill();
        ctx.stroke();
      } else if (d.type === 'meta') {
        // 부귀·주천·모래재 키 큰 원추형 메타세쿼이아 (사진 8 반영)
        drawDiagShadow(20, 8, 9, 18);
        ctx.fillStyle = '#6f462a';
        roundRectPath(ctx, x - 4, y + 1, 8, 17, 3);
        ctx.fill();

        let pal;
        if (mapId === 'jucheon') {
          pal = (d.col + d.row) % 2 === 0
            ? ['#9e3418', '#c84b22', '#e57b34']
            : ['#b84a1e', '#de6a28', '#f29e44'];
        } else if (mapId === 'moraejae') {
          pal = (d.col + d.row) % 2 === 0
            ? ['#a8261c', '#d84028', '#f27834']
            : ['#c4621c', '#e68c28', '#f7be42'];
        } else {
          // 용담호 & 부귀 메타세쿼이아길: 진녹색 + 가을빛 믹스
          pal = (d.col + d.row) % 3 === 0
            ? ['#b85e24', '#de8038', '#f5aa54']
            : ['#2b6e39', '#3f8f4a', '#64b868'];
        }

        [2, -7, -16, -24].forEach((oy, idx) => {
          const halfW = 17.5 - idx * 3.4;
          const topY = y + oy - 13;
          ctx.fillStyle = pal[Math.min(2, Math.floor(idx / 1.3))];
          ctx.beginPath();
          ctx.moveTo(x + sway * (idx + 1) * 0.35, topY);
          ctx.lineTo(x - halfW, y + oy + 6);
          ctx.lineTo(x + halfW, y + oy + 6);
          ctx.closePath();
          ctx.fill();
          // 좌측 햇빛 면 하이라이트
          ctx.fillStyle = 'rgba(255, 248, 220, 0.16)';
          ctx.beginPath();
          ctx.moveTo(x + sway * (idx + 1) * 0.35, topY);
          ctx.lineTo(x - halfW, y + oy + 6);
          ctx.lineTo(x, y + oy + 6);
          ctx.closePath();
          ctx.fill();
        });
      } else if (d.type === 'pine') {
        // 천황사 전나무 / 구봉산·운일암·데미샘 고원 소나무
        drawDiagShadow(20, 8, 8, 17);
        ctx.fillStyle = '#6c4429';
        roundRectPath(ctx, x - 4, y + 1, 8, 16, 3);
        ctx.fill();
        const dark = mapId === 'cheonhwangsa' ? '#1f5432' : '#296b3d';
        const mid = mapId === 'cheonhwangsa' ? '#2e7545' : '#3d8d50';
        const hi = mapId === 'cheonhwangsa' ? '#4a995d' : '#63b56c';
        [4, -6, -15].forEach((oy, idx) => {
          const hw = 17 - idx * 3.8;
          ctx.fillStyle = idx === 0 ? dark : idx === 1 ? mid : hi;
          ctx.beginPath();
          ctx.moveTo(x + sway * (idx + 1) * 0.35, y + oy - 15);
          ctx.lineTo(x - hw, y + oy + 5);
          ctx.lineTo(x + hw, y + oy + 5);
          ctx.closePath();
          ctx.fill();
        });
      } else if (d.type === 'rock') {
        // 운일암반일암 화강암 기암괴석 / 구봉산 암릉 / 데미샘 이끼바위
        drawDiagShadow(24, 9, 8, 16);
        const isWhiteGranite = mapId === 'unilam';
        const isMossy = mapId === 'demisaem';
        const isUrban = mapId === 'crossroads';

        if (isUrban) {
          // 진안읍 도심 화강암 조경 화단석
          ctx.fillStyle = '#b4b8be';
          ctx.strokeStyle = '#6b7078';
          ctx.lineWidth = 1.8;
          roundRectPath(ctx, x - 20, y - 4, 40, 20, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#539e4b';
          ctx.beginPath();
          ctx.arc(x - 7, y - 4, 9, 0, Math.PI * 2);
          ctx.arc(x + 7, y - 4, 9, 0, Math.PI * 2);
          ctx.arc(x, y - 10, 10, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const rGrad = ctx.createLinearGradient(x - 18, y - 16, x + 18, y + 16);
          rGrad.addColorStop(0, isWhiteGranite ? '#e4dfd6' : '#b8b6ad');
          rGrad.addColorStop(0.6, isWhiteGranite ? '#bdb7ac' : '#8d8e8a');
          rGrad.addColorStop(1, '#646664');
          ctx.fillStyle = rGrad;
          ctx.strokeStyle = '#4e504e';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(x - 21, y + 14);
          ctx.lineTo(x - 15, y - 8);
          ctx.lineTo(x - 2, y - 19);
          ctx.lineTo(x + 12, y - 11);
          ctx.lineTo(x + 21, y + 14);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // 암석 면 분할 햇빛 하이라이트
          ctx.fillStyle = isWhiteGranite ? 'rgba(255, 253, 246, 0.58)' : 'rgba(232, 234, 228, 0.42)';
          ctx.beginPath();
          ctx.moveTo(x - 13, y - 5);
          ctx.lineTo(x - 2, y - 16);
          ctx.lineTo(x + 5, y - 4);
          ctx.lineTo(x - 4, y + 4);
          ctx.closePath();
          ctx.fill();

          // 데미샘 이끼 덮개
          if (isMossy) {
            ctx.fillStyle = '#4ba65d';
            ctx.beginPath();
            ctx.ellipse(x - 3, y - 12, 9, 4.2, -0.2, 0, Math.PI * 2);
            ctx.ellipse(x + 8, y - 5, 6, 3.2, 0.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    // [특화 랜드마크] 천황사 천년 황금 은행나무 (사진 6)
    drawCheonhwangsaGinkgo(ctx, x, y, time, sway) {
      // 발밑 황금 낙엽 카펫 + 그림자
      ctx.fillStyle = 'rgba(245, 192, 26, 0.55)';
      ctx.beginPath();
      ctx.ellipse(x, y + 17, 29, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(38, 46, 20, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x + 7, y + 19, 24, 9, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // 굵고 장엄한 고목 줄기 & 가지
      ctx.fillStyle = '#4e3f32';
      ctx.strokeStyle = '#2f251d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 8, y + 18);
      ctx.lineTo(x - 5, y - 4);
      ctx.lineTo(x + 5, y - 4);
      ctx.lineTo(x + 8, y + 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 눈부신 황금빛 은행잎 수관 (3단계 명암)
      ctx.fillStyle = '#d98a00';
      ctx.beginPath();
      ctx.arc(x - 14 + sway, y - 8, 14, 0, Math.PI * 2);
      ctx.arc(x + 14 + sway, y - 8, 14, 0, Math.PI * 2);
      ctx.arc(x + sway, y - 20, 17, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffcb1f';
      ctx.beginPath();
      ctx.arc(x - 11 + sway, y - 12, 12.5, 0, Math.PI * 2);
      ctx.arc(x + 11 + sway, y - 12, 12.5, 0, Math.PI * 2);
      ctx.arc(x + sway, y - 24, 15.5, 0, Math.PI * 2);
      ctx.fill();

      const glow = 0.78 + Math.sin(time * 2.5) * 0.16;
      ctx.fillStyle = `rgba(255, 248, 145, ${glow})`;
      ctx.beginPath();
      ctx.arc(x - 5 + sway, y - 27, 9.5, 0, Math.PI * 2);
      ctx.arc(x + 8 + sway, y - 16, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // [특화 랜드마크] 진안 가위박물관 거대 가위 조형물 + 지구본 + 빨간 빠망 (사진 9)
    drawScissorsMonument(ctx, x, y, time) {
      // 원형 화강암 기단 그림자 & 본체
      ctx.fillStyle = 'rgba(28, 38, 28, 0.30)';
      ctx.beginPath();
      ctx.ellipse(x + 6, y + 17, 25, 10, 0.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#a2a7ad';
      ctx.strokeStyle = '#5c6269';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(x, y + 14, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ced3d9';
      ctx.beginPath();
      ctx.ellipse(x, y + 11, 20, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 거대 네이비 가위 손잡이 고리 (좌·우 비대칭 D자/원형 고리 — 사진 9 충실 반영)
      ctx.strokeStyle = '#1f3b64';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(x - 10, y + 1, 7.5, 9.5, -0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x + 9, y + 2, 8.5, 11.5, 0.15, 0, Math.PI * 2);
      ctx.stroke();

      // 네이비 중앙 축 기둥
      ctx.fillStyle = '#1d365c';
      ctx.fillRect(x - 4, y - 11, 8, 22);

      // 하늘로 뻗은 스테인리스 은빛 가위 날
      const bladeGrad = ctx.createLinearGradient(x - 5, y - 42, x + 5, y - 10);
      bladeGrad.addColorStop(0, '#eef4fa');
      bladeGrad.addColorStop(0.5, '#9cb0c8');
      bladeGrad.addColorStop(1, '#586d85');
      ctx.fillStyle = bladeGrad;
      ctx.strokeStyle = '#36495e';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - 4.5, y - 10);
      ctx.lineTo(x - 1.5, y - 39);
      ctx.lineTo(x + 1.5, y - 39);
      ctx.lineTo(x + 4.5, y - 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 황금 원형 중심축 볼트
      ctx.fillStyle = '#e5ebf2';
      ctx.beginPath();
      ctx.arc(x, y - 11, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2a832';
      ctx.strokeStyle = '#8f5e0c';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y - 11, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 꼭대기 파란 지구본 (회전 반짝임)
      ctx.fillStyle = '#1a75cf';
      ctx.strokeStyle = '#0e447d';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y - 43, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8ce2ff';
      ctx.beginPath();
      ctx.arc(x - 2 + Math.sin(time * 1.2) * 1.5, y - 44.5, 2.4, 0, Math.PI * 2);
      ctx.fill();

      // 기단 앞 귀여운 진안 마스코트 빨간 '빠망' 실루엣 (사진 9)
      ctx.fillStyle = '#e6392e';
      ctx.beginPath();
      ctx.arc(x + 2, y + 13, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b4da8';
      ctx.fillRect(x, y + 16.5, 4, 4.5);
    }

    // [특화 랜드마크] 앤티크 황금 가위 전시 화강암 석대 (사진 10)
    drawAntiqueScissorsPedestal(ctx, x, y) {
      ctx.fillStyle = 'rgba(32, 42, 28, 0.25)';
      ctx.beginPath();
      ctx.ellipse(x + 5, y + 15, 19, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b4b0a6';
      ctx.strokeStyle = '#6b675e';
      ctx.lineWidth = 1.6;
      roundRectPath(ctx, x - 16, y - 4, 32, 18, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dcd7cc';
      roundRectPath(ctx, x - 13, y - 8, 26, 12, 4);
      ctx.fill();

      // 황금 앤티크 가위 엠블럼
      ctx.strokeStyle = '#c89226';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 14);
      ctx.lineTo(x + 6, y - 1);
      ctx.moveTo(x + 7, y - 14);
      ctx.lineTo(x - 6, y - 1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x - 7, y + 1, 3.2, 0, Math.PI * 2);
      ctx.arc(x + 7, y + 1, 3.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // [특화 랜드마크] 구봉산 붉은색 구름전망대 + 출렁다리 (사진 5)
    drawGubongObservatory(ctx, x, y, time) {
      // 가파른 화강암 암봉
      ctx.fillStyle = 'rgba(26, 38, 28, 0.30)';
      ctx.beginPath();
      ctx.ellipse(x + 8, y + 17, 29, 10, 0.1, 0, Math.PI * 2);
      ctx.fill();
      const rg = ctx.createLinearGradient(x - 24, y - 18, x + 24, y + 16);
      rg.addColorStop(0, '#c6bfb0');
      rg.addColorStop(0.55, '#8f897c');
      rg.addColorStop(1, '#5e5a52');
      ctx.fillStyle = rg;
      ctx.strokeStyle = '#47433c';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x - 26, y + 15);
      ctx.lineTo(x - 16, y - 12);
      ctx.lineTo(x + 16, y - 12);
      ctx.lineTo(x + 26, y + 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 암봉 좌측으로 이어지는 붉은/금속 출렁다리(구름다리) span
      ctx.strokeStyle = '#b9382e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x - 42, y - 8);
      ctx.quadraticCurveTo(x - 28, y - 2, x - 14, y - 10);
      ctx.stroke();
      ctx.strokeStyle = '#d9b07e';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(x - 42, y - 4);
      ctx.quadraticCurveTo(x - 28, y + 1, x - 14, y - 7);
      ctx.stroke();

      // 정상부 아이코닉 붉은색 난간 전망대 (사진 5)
      ctx.fillStyle = '#9e683e';
      roundRectPath(ctx, x - 18, y - 17, 36, 7, 2);
      ctx.fill();
      ctx.strokeStyle = '#c42e2e';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(x - 17, y - 25, 34, 9);
      ctx.lineWidth = 1.5;
      for (let px = x - 12; px <= x + 12; px += 6) {
        ctx.beginPath();
        ctx.moveTo(px, y - 25);
        ctx.lineTo(px, y - 16);
        ctx.stroke();
      }
      // 전망대 깃발
      const flutter = Math.sin(time * 5) * 2;
      ctx.strokeStyle = '#eef2f6';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y - 25);
      ctx.lineTo(x, y - 34);
      ctx.stroke();
      ctx.fillStyle = '#e53935';
      ctx.beginPath();
      ctx.moveTo(x, y - 34);
      ctx.lineTo(x + 9, y - 31 + flutter * 0.5);
      ctx.lineTo(x, y - 28);
      ctx.closePath();
      ctx.fill();
    }

    // [특화 랜드마크] 모래재 단풍 고갯마루 팔각정
    drawOctagonalPavilion(ctx, x, y) {
      ctx.fillStyle = 'rgba(34, 28, 18, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x + 6, y + 17, 23, 9, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // 석조 기단 + 붉은 기둥
      ctx.fillStyle = '#c8bfb0';
      roundRectPath(ctx, x - 16, y + 5, 32, 10, 3);
      ctx.fill();
      ctx.fillStyle = '#8b2e24';
      ctx.fillRect(x - 12, y - 7, 3.5, 13);
      ctx.fillRect(x - 1.5, y - 7, 3.5, 13);
      ctx.fillRect(x + 8.5, y - 7, 3.5, 13);

      // 우아한 곡선 기와 팔각 지붕
      ctx.fillStyle = '#3f474f';
      ctx.strokeStyle = '#24292e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 23, y - 5);
      ctx.quadraticCurveTo(x, y - 26, x + 23, y - 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e6b84c';
      ctx.beginPath();
      ctx.arc(x, y - 19, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    drawStartAndGoal(ctx, state) {
      const allPaths = state.paths && state.paths.length > 0 ? state.paths : [state.pathPoints];
      const validPaths = allPaths.filter((pts) => pts && pts.length >= 2);
      if (validPaths.length === 0) return;

      const isMulti = validPaths.length > 1;
      const labels = ['A', 'B'];
      const shake = state.houseShake > 0 ? Math.sin(state.time * 55) * 4 * state.houseShake : 0;
      const goalType = state.mapDef.goalType;
      const mapId = state.mapDef.id;

      // 1. 각 경로 입구 표지판
      const { WIDTH, HEIGHT } = window.JinanTD.CONST;
      validPaths.forEach((pts, idx) => {
        const start = pts[0];
        const next = pts[1];
        const fromTop = start.y < 10 && next.y > start.y;
        const fromBottom = start.y > HEIGHT - 10 && next.y < start.y;
        const fromRight = start.x > WIDTH - 45 && next.x < start.x;
        const sx = fromTop
          ? start.x
          : fromBottom
            ? start.x - 38
            : fromRight
              ? Math.min(WIDTH - 24, start.x - 24)
              : Math.max(24, start.x + 24);
        const sy = fromTop ? 34 : fromBottom ? HEIGHT - 12 : start.y;
        const arrow = fromTop ? ' ▼' : fromBottom ? ' ▲' : fromRight ? ' ◀' : ' ▶';
        const signText = isMulti ? `${labels[idx] || idx + 1}${arrow}` : 'IN ▶';

        ctx.save();
        ctx.fillStyle = 'rgba(24, 34, 20, 0.24)';
        ctx.beginPath();
        ctx.ellipse(sx + 3, sy - 4, 14, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8b5a34';
        ctx.fillRect(sx - 3, sy - 20, 6, 15);
        ctx.fillStyle = isMulti && idx === 1 ? '#e2f0ff' : '#fff0cf';
        ctx.strokeStyle = isMulti && idx === 1 ? '#2b63a8' : '#8b572d';
        ctx.lineWidth = 2;
        roundRectPath(ctx, sx - 18, sy - 34, 36, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isMulti && idx === 1 ? '#1e5091' : '#c85a26';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(signText, sx, sy - 21);
        ctx.restore();
      });

      // 2. 각 경로 출구(기지) 명소 건축물 (Y자형 합류로 동일 출구이면 1채만 깔끔하게 렌더링)
      const uniqueEnds = [];
      validPaths.forEach((pts, idx) => {
        const end = pts[pts.length - 1];
        if (!uniqueEnds.some((u) => Math.hypot(u.end.x - end.x, u.end.y - end.y) < 20)) {
          uniqueEnds.push({ end, idx });
        }
      });
      const showMultiLabel = uniqueEnds.length > 1;
      uniqueEnds.forEach(({ end, idx }) => {
        const isBottomCenter = end.y > HEIGHT - 90 && Math.abs(end.x - WIDTH / 2) < 90;
        const hx = (isBottomCenter ? end.x : end.x - 10) + shake;
        const hy = isBottomCenter ? Math.min(HEIGHT - 36, end.y) : end.y;
        this.drawGoalHouse(ctx, hx, hy, goalType, state.time, showMultiLabel ? `기지 ${labels[idx] || idx + 1}` : null, mapId);
      });

      // 3. 진안읍 중앙 로터리 전용: 웨이브 시작 전 대기 시간 입구 스폰 예고 경고 화살표·해골 배지
      if (
        state.mapDef &&
        state.mapDef.id === 'crossroads' &&
        !state.waveActive &&
        !state.gameOver &&
        typeof state.hasNextWave === 'function' &&
        state.hasNextWave()
      ) {
        this.drawCrossroadsEntranceWarnings(ctx, state, validPaths);
      }
    }

    drawCrossroadsEntranceWarnings(ctx, state, validPaths) {
      const { WIDTH, HEIGHT } = window.JinanTD.CONST;
      const nextWave = (state.wave || 0) + 1;
      const activeLanes = typeof state.getUpcomingSpawnPathIndices === 'function'
        ? state.getUpcomingSpawnPathIndices(nextWave)
        : [0];
      const pulse = 0.5 + 0.5 * Math.sin((state.time || 0) * 6.5);
      const bounce = Math.sin((state.time || 0) * 7.2) * 5;

      for (const laneIdx of activeLanes) {
        const pts = validPaths[laneIdx];
        if (!pts || pts.length < 2) continue;
        const p0 = pts[0];
        const p1 = pts[Math.min(2, pts.length - 1)];
        const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        const fromRight = p0.x > WIDTH * 0.5;
        const wx = fromRight ? WIDTH - 54 : 54;
        const wy = Math.max(54, Math.min(HEIGHT - 54, p0.y + 8));

        ctx.save();
        // 깜빡이는 외부 경고 파동 링
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.32 + pulse * 0.52})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(wx, wy, 19 + pulse * 8, 0, Math.PI * 2);
        ctx.stroke();

        // 붉은 해골 경고 원형 배지
        ctx.fillStyle = `rgba(185, 28, 28, ${0.84 + pulse * 0.16})`;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(wx, wy, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = '700 15px "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('💀', wx, wy + 1);

        // 진입 방향을 가리키는 통통 튀는 경고 화살표
        const ax = wx + Math.cos(ang) * (30 + bounce);
        const ay = wy + Math.sin(ang) * (30 + bounce);
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = `rgba(253, 224, 71, ${0.75 + pulse * 0.25})`;
        ctx.strokeStyle = '#991b1b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-5, -8);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-5, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 상단 예고 텍스트 필
        const label = activeLanes.length > 1 ? `⚠️ W${nextWave} 양쪽 진입!` : `⚠️ W${nextWave} 입구 진입`;
        ctx.font = '800 10px "Noto Sans KR", sans-serif';
        const tw = ctx.measureText(label).width + 12;
        const lx = Math.max(tw / 2 + 6, Math.min(WIDTH - tw / 2 - 6, wx));
        const ly = wy + 27;
        ctx.fillStyle = `rgba(127, 29, 29, ${0.86 + pulse * 0.12})`;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.4;
        roundRectPath(ctx, lx - tw / 2, ly - 9, tw, 18, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef9c3';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, lx, ly + 0.5);
        ctx.restore();
      }
    }

    drawGoalHouse(ctx, hx, hy, goalType, time, customLabel = null, mapId = null) {
      ctx.save();
      // 대각선 건물 그림자
      ctx.fillStyle = 'rgba(26, 40, 22, 0.30)';
      ctx.beginPath();
      ctx.ellipse(hx + 6, hy + 25, 31, 11, 0.08, 0, Math.PI * 2);
      ctx.fill();

      // [명소 기지 1] 진안읍 중앙 교차로 → 진안군청 청사 (사진 11!)
      if (mapId === 'crossroads') {
        // 3층 연청회색 현대식 군청 본관
        const bGrad = ctx.createLinearGradient(hx - 28, hy - 18, hx + 28, hy + 20);
        bGrad.addColorStop(0, '#c2ccd6');
        bGrad.addColorStop(1, '#98a6b5');
        ctx.fillStyle = bGrad;
        ctx.strokeStyle = '#536273';
        ctx.lineWidth = 2;
        roundRectPath(ctx, hx - 28, hy - 16, 56, 38, 4);
        ctx.fill();
        ctx.stroke();

        // 3개 층 유리창 격자
        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 6; col++) {
            ctx.fillStyle = col % 2 === 0 ? '#4d6175' : '#6c8299';
            ctx.fillRect(hx - 24 + col * 8.2, hy - 11 + row * 9, 6, 5.5);
          }
        }

        // 옥상 하늘색 '미래 진안' 현수막 간판 (사진 11 핵심!)
        ctx.fillStyle = '#1b8ce0';
        ctx.strokeStyle = '#0f5d9c';
        ctx.lineWidth = 1.2;
        roundRectPath(ctx, hx - 25, hy - 26, 50, 11, 2.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 7.5px "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('미래 진안', hx, hy - 18);

        // 옥상 태극기 & 진안군기 게양대
        const wave = Math.sin(time * 4.5) * 1.4;
        ctx.strokeStyle = '#758290';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(hx - 6, hy - 26);
        ctx.lineTo(hx - 6, hy - 35);
        ctx.moveTo(hx + 6, hy - 26);
        ctx.lineTo(hx + 6, hy - 35);
        ctx.stroke();
        // 태극기
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(hx + 6, hy - 35, 9, 6 + wave * 0.2);
        ctx.fillStyle = '#d93829';
        ctx.beginPath();
        ctx.arc(hx + 10.5, hy - 32, 1.8, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#1d56a8';
        ctx.beginPath();
        ctx.arc(hx + 10.5, hy - 32, 1.8, 0, Math.PI);
        ctx.fill();
        // 군기
        ctx.fillStyle = '#e8f5ff';
        ctx.fillRect(hx - 6, hy - 35, 8, 5.5);
        ctx.fillStyle = '#1b8ce0';
        ctx.beginPath();
        ctx.arc(hx - 2, hy - 32.2, 1.6, 0, Math.PI * 2);
        ctx.fill();

        // 정면 베이지 캐노피 현관
        ctx.fillStyle = '#e6decb';
        ctx.strokeStyle = '#7d7564';
        ctx.lineWidth = 1.4;
        roundRectPath(ctx, hx - 12, hy + 11, 24, 11, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#334152';
        ctx.font = '800 7.5px "Noto Sans KR", sans-serif';
        ctx.fillText(customLabel || '진안군청', hx, hy + 19.5);
        ctx.restore();
        return;
      }

      // [명소 기지 2] 천황사 대웅전 (사진 7 — 전통 기와지붕 + 쌍석등 + 대웅전 현판)
      if (mapId === 'cheonhwangsa') {
        // 석축 기단
        ctx.fillStyle = '#b4ab9c';
        ctx.strokeStyle = '#6b6458';
        ctx.lineWidth = 1.6;
        roundRectPath(ctx, hx - 26, hy + 12, 52, 11, 3);
        ctx.fill();
        ctx.stroke();

        // 대웅전 목조 벽체·문살
        ctx.fillStyle = '#dfc8a2';
        ctx.strokeStyle = '#6c4928';
        ctx.lineWidth = 1.6;
        ctx.fillRect(hx - 22, hy - 5, 44, 18);
        ctx.strokeRect(hx - 22, hy - 5, 44, 18);
        ctx.fillStyle = '#784826';
        ctx.fillRect(hx - 16, hy - 1, 9, 13);
        ctx.fillRect(hx - 4.5, hy - 1, 9, 13);
        ctx.fillRect(hx + 7, hy - 1, 9, 13);

        // 웅장한 팔작 기와지붕
        const roofGrad = ctx.createLinearGradient(hx, hy - 28, hx, hy - 3);
        roofGrad.addColorStop(0, '#505862');
        roofGrad.addColorStop(1, '#2f353d');
        ctx.fillStyle = roofGrad;
        ctx.strokeStyle = '#1f2329';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(hx - 30, hy - 3);
        ctx.quadraticCurveTo(hx, hy - 30, hx + 30, hy - 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 용마루선
        ctx.strokeStyle = '#9aa3ad';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hx - 14, hy - 19);
        ctx.lineTo(hx + 14, hy - 19);
        ctx.stroke();

        // 황금 '대웅전' 현판
        ctx.fillStyle = '#2b241c';
        ctx.fillRect(hx - 10, hy - 7, 20, 7);
        ctx.fillStyle = '#ffd54f';
        ctx.font = '800 6.5px "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('대웅전', hx, hy - 1.5);

        // 앞마당 쌍 석등
        for (const sx of [hx - 19, hx + 19]) {
          ctx.fillStyle = '#d4cec2';
          ctx.strokeStyle = '#6c665c';
          ctx.lineWidth = 1.2;
          ctx.fillRect(sx - 2.5, hy + 13, 5, 8);
          ctx.strokeRect(sx - 2.5, hy + 13, 5, 8);
          ctx.fillStyle = '#ffda66';
          ctx.fillRect(sx - 1.8, hy + 14.5, 3.6, 2.5);
        }
        ctx.restore();
        return;
      }

      // [명소 기지 3] 가위박물관 전시관 (사진 9, 10)
      if (mapId === 'scissors') {
        ctx.fillStyle = '#edf1f5';
        ctx.strokeStyle = '#4e5f73';
        ctx.lineWidth = 2;
        roundRectPath(ctx, hx - 25, hy - 10, 50, 32, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#24426b';
        roundRectPath(ctx, hx - 27, hy - 21, 54, 13, 5);
        ctx.fill();
        // 지붕 위 황금 가위 아이콘
        ctx.strokeStyle = '#f2c144';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(hx - 6, hy - 19);
        ctx.lineTo(hx + 6, hy - 11);
        ctx.moveTo(hx + 6, hy - 19);
        ctx.lineTo(hx - 6, hy - 11);
        ctx.stroke();
        ctx.fillStyle = '#24426b';
        ctx.font = '800 8.5px "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('가위박물관', hx, hy + 11);
        ctx.restore();
        return;
      }

      if (goalType === 'pagodaHouse') {
        // 마이산 천지탑 / 구봉산 구름전망대 기지
        if (mapId === 'gubong') {
          this.drawGubongObservatory(ctx, hx, hy + 4, time);
        } else {
          // 자연석 천지탑 돌탑 사당
          const tiers = [
            { w: 44, h: 10, oy: 16 },
            { w: 36, h: 9, oy: 6 },
            { w: 28, h: 8, oy: -3 },
            { w: 20, h: 7, oy: -11 },
            { w: 13, h: 6, oy: -18 },
          ];
          tiers.forEach((t, i) => {
            ctx.fillStyle = i % 2 === 0 ? '#b7b0a2' : '#d2cab9';
            ctx.strokeStyle = '#655e50';
            ctx.lineWidth = 1.8;
            roundRectPath(ctx, hx - t.w / 2, hy + t.oy - t.h / 2, t.w, t.h, 4);
            ctx.fill();
            ctx.stroke();
          });
          ctx.fillStyle = '#ffd54f';
          ctx.strokeStyle = '#b57b00';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(hx, hy - 26, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (goalType === 'spaHouse') {
        // 진안홍삼스파 / 데미샘 옹달샘 정자
        ctx.fillStyle = mapId === 'demisaem' ? '#dceee4' : '#f5e2c4';
        ctx.strokeStyle = mapId === 'demisaem' ? '#4a7c66' : '#a87c4f';
        ctx.lineWidth = 2.2;
        roundRectPath(ctx, hx - 24, hy - 10, 48, 32, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = mapId === 'demisaem' ? '#36b5c4' : '#ff9852';
        ctx.beginPath();
        ctx.ellipse(hx, hy + 4, 17, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = mapId === 'demisaem' ? '#8ce8f2' : '#ffbe76';
        ctx.beginPath();
        ctx.ellipse(hx, hy + 3, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = mapId === 'demisaem' ? '#366e56' : '#d9534f';
        ctx.strokeStyle = mapId === 'demisaem' ? '#1f4535' : '#992c29';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hx - 28, hy - 8);
        ctx.lineTo(hx, hy - 28);
        ctx.lineTo(hx + 28, hy - 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        for (let i = -1; i <= 1; i++) {
          const rise = (time * 16 + i * 9) % 20;
          ctx.strokeStyle = `rgba(255,255,255,${0.8 - rise / 25})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(hx + i * 8, hy - 26 - rise, 4, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = '#fff5dc';
        ctx.strokeStyle = '#b98652';
        ctx.lineWidth = 2.2;
        roundRectPath(ctx, hx - 23, hy - 8, 46, 30, 7);
        ctx.fill();
        ctx.stroke();

        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#e65c5c' : '#fff5e6';
          ctx.fillRect(hx - 25 + i * 10, hy - 20, 10, 14);
        }
        ctx.strokeStyle = '#b83c3c';
        ctx.lineWidth = 2;
        roundRectPath(ctx, hx - 25, hy - 20, 50, 14, 5);
        ctx.stroke();

        ctx.fillStyle = '#ffe599';
        roundRectPath(ctx, hx - 18, hy - 2, 36, 16, 4);
        ctx.fill();
        ctx.fillStyle = '#8b4513';
        ctx.font = '800 9.5px "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(customLabel || (mapId === 'jucheon' ? '생태쉼터' : mapId === 'moraejae' ? '휴게소' : '장터'), hx, hy + 10);
      }

      ctx.restore();
    }

    drawSpecialSpots(ctx, state) {
      const { TILE } = window.JinanTD.CONST;

      // 개척 완료된 평탄한 암반 타일(clearedBedrock) 및 목책 망루 터(watchtowerPad) 렌더링 (일반 배치 구역 포함)
      if (state.mapDef && Array.isArray(state.mapDef.clearableObstacles) && state.clearedObstacles) {
        ctx.save();
        for (const obs of state.mapDef.clearableObstacles) {
          if (!state.clearedObstacles.has(obs.id)) continue;
          const bx = obs.col * TILE + 4;
          const by = obs.row * TILE + 4;
          const bw = TILE - 8;
          const bh = TILE - 8;
          if (obs.clearedBedrock) {
            ctx.fillStyle = 'rgba(20, 28, 32, 0.24)';
            roundRectPath(ctx, bx + 2, by + 3, bw, bh, 9);
            ctx.fill();
            const bg = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
            bg.addColorStop(0, '#cfd5d9');
            bg.addColorStop(0.55, '#b2bac2');
            bg.addColorStop(1, '#949ea8');
            ctx.fillStyle = bg;
            ctx.strokeStyle = '#64707c';
            ctx.lineWidth = 1.6;
            roundRectPath(ctx, bx, by, bw, bh, 8);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(bx + 9, by + 13);
            ctx.lineTo(bx + 20, by + 18);
            ctx.moveTo(bx + 36, by + 34);
            ctx.lineTo(bx + 44, by + 40);
            ctx.stroke();
          } else if (obs.watchtowerPad) {
            // 웅치전적지 목책 망루 터 (목재 성채 바닥 + 4모서리 망루 기둥 + 붉은 전술 장식)
            ctx.fillStyle = 'rgba(24, 18, 12, 0.34)';
            roundRectPath(ctx, bx + 2, by + 4, bw, bh, 8);
            ctx.fill();
            const wg = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
            wg.addColorStop(0, '#b5844a');
            wg.addColorStop(0.55, '#8f5e2e');
            wg.addColorStop(1, '#6b421c');
            ctx.fillStyle = wg;
            ctx.strokeStyle = '#45230b';
            ctx.lineWidth = 1.8;
            roundRectPath(ctx, bx, by, bw, bh, 7);
            ctx.fill();
            ctx.stroke();
            // 목책 판자 선
            ctx.strokeStyle = 'rgba(58, 28, 10, 0.45)';
            ctx.lineWidth = 1;
            for (let py = by + 12; py < by + bh - 4; py += 11) {
              ctx.beginPath();
              ctx.moveTo(bx + 4, py);
              ctx.lineTo(bx + bw - 4, py);
              ctx.stroke();
            }
            // 4모서리 목책 망루 기둥
            for (const [px, py] of [[bx + 4, by + 4], [bx + bw - 4, by + 4], [bx + 4, by + bh - 4], [bx + bw - 4, by + bh - 4]]) {
              ctx.fillStyle = obs.rewardSpot ? '#facc15' : '#dc2626';
              ctx.strokeStyle = '#451a03';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.arc(px, py, 3.4, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }

      if (typeof state.getAllActiveSpecialSpots !== 'function') return;
      const spots = state.getAllActiveSpecialSpots();
      if (!spots || spots.length === 0) return;

      const isPlacing = Boolean(state.placingType || (state.dragState && state.dragState.active));
      const t = state.time || 0;

      const stylesMap = window.JinanTD.SPECIAL_SPOT_STYLES || {};

      ctx.save();
      for (const spot of spots) {
        const cx = spot.col * TILE + TILE / 2;
        const cy = spot.row * TILE + TILE / 2;
        const occupied = Array.isArray(state.towers) && state.towers.some((tw) => tw.col === spot.col && tw.row === spot.row);
        const pulse = 0.5 + 0.5 * Math.sin(t * (isPlacing ? 4.4 : 2.5) + spot.col * 0.9 + spot.row * 0.7);
        const st = stylesMap[spot.type] || stylesMap.sniper || {
          rgb: '56, 189, 248',
          stroke: '#38bdf8',
          pillBg: 'rgba(12, 74, 110, 0.88)',
          pillText: '#e0f2fe',
          icon: '✨',
        };
        const rgb = spot.rgb || st.rgb;
        const strokeHex = spot.stroke || st.stroke;
        const pillBg = spot.pillBg || st.pillBg;
        const pillText = spot.pillText || st.pillText;
        const shortBadge = spot.shortLabel || spot.desc;

        // 0. 수변 나무 데크(woodenDeck) 바닥 판자 렌더링 (갈대밭 개척 보상)
        if (spot.woodenDeck) {
          const dx = spot.col * TILE + 4;
          const dy = spot.row * TILE + 4;
          const dw = TILE - 8;
          const dh = TILE - 8;
          ctx.fillStyle = 'rgba(18, 32, 42, 0.30)';
          roundRectPath(ctx, dx + 2, dy + 4, dw, dh, 8);
          ctx.fill();
          const deckGrad = ctx.createLinearGradient(dx, dy, dx, dy + dh);
          deckGrad.addColorStop(0, '#c28b4e');
          deckGrad.addColorStop(0.5, '#a8713a');
          deckGrad.addColorStop(1, '#8c5a2b');
          ctx.fillStyle = deckGrad;
          ctx.strokeStyle = '#5c3818';
          ctx.lineWidth = 1.6;
          roundRectPath(ctx, dx, dy, dw, dh, 7);
          ctx.fill();
          ctx.stroke();
          // 나무 데크 판자 홈 & 모서리 말뚝
          ctx.strokeStyle = 'rgba(72, 42, 16, 0.55)';
          ctx.lineWidth = 1;
          for (let py = dy + 11; py < dy + dh - 4; py += 10) {
            ctx.beginPath();
            ctx.moveTo(dx + 3, py);
            ctx.lineTo(dx + dw - 3, py);
            ctx.stroke();
          }
          ctx.fillStyle = '#fde68a';
          for (const [px, py] of [[dx + 5, dy + 5], [dx + dw - 5, dy + 5], [dx + 5, dy + dh - 5], [dx + dw - 5, dy + dh - 5]]) {
            ctx.beginPath();
            ctx.arc(px, py, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 0.2 교량 초소 발판(outpostPad) 렌더링 (구봉산 안개 암석 개척 보상)
        if (spot.outpostPad) {
          const ox = spot.col * TILE + 3;
          const oy = spot.row * TILE + 3;
          const ow = TILE - 6;
          const oh = TILE - 6;
          // 2.5D 석조 기단 그림자 & 외곽 석축
          ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
          roundRectPath(ctx, ox + 2, oy + 5, ow, oh, 10);
          ctx.fill();
          ctx.fillStyle = '#64748b';
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 1.6;
          roundRectPath(ctx, ox, oy + 2, ow, oh - 2, 9);
          ctx.fill();
          ctx.stroke();
          // 상단 목재 초소 발판 + 황금 코너 지주
          const padGrad = ctx.createLinearGradient(ox, oy, ox + ow, oy + oh);
          padGrad.addColorStop(0, '#d6b174');
          padGrad.addColorStop(0.55, '#b6894c');
          padGrad.addColorStop(1, '#8c6230');
          ctx.fillStyle = padGrad;
          ctx.strokeStyle = '#5c3c16';
          ctx.lineWidth = 1.4;
          roundRectPath(ctx, ox + 4, oy + 4, ow - 8, oh - 10, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fde047';
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 1;
          for (const [bx, by] of [[ox + 7, oy + 7], [ox + ow - 7, oy + 7], [ox + 7, oy + oh - 9], [ox + ow - 7, oy + oh - 9]]) {
            ctx.beginPath();
            ctx.arc(bx, by, 2.7, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }

        // 0.5 주변 1칸 아군 버프형 명당(예: 특등 홍삼 명당) 3x3 영향 범위 은은한 황금 점선 테두리
        if (spot.adjacentFireRateBuff > 0) {
          ctx.save();
          ctx.fillStyle = `rgba(${rgb}, ${0.06 + pulse * 0.04})`;
          ctx.strokeStyle = `rgba(${rgb}, ${0.42 + pulse * 0.24})`;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 4]);
          roundRectPath(ctx, (spot.col - 1) * TILE + 6, (spot.row - 1) * TILE + 6, TILE * 3 - 12, TILE * 3 - 12, 12);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // 0.7 최종장 유일 '전설 명당(legendary)' 찬란한 황금 성역 광휘 + 이중 회전 룬 마커
        if (spot.legendary) {
          ctx.save();
          // 외곽 황금 성역 후광
          const lg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 38 + pulse * 4);
          lg.addColorStop(0, `rgba(254, 240, 138, ${0.42 + pulse * 0.16})`);
          lg.addColorStop(0.55, `rgba(250, 204, 21, ${0.24 + pulse * 0.10})`);
          lg.addColorStop(1, 'rgba(245, 158, 11, 0)');
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.arc(cx, cy, 38 + pulse * 4, 0, Math.PI * 2);
          ctx.fill();

          // 8방향 황금 빛줄기 + 이중 역회전 황금 원형 룬
          ctx.translate(cx, cy);
          ctx.save();
          ctx.rotate(t * 0.45);
          ctx.strokeStyle = `rgba(254, 240, 138, ${0.62 + pulse * 0.25})`;
          ctx.lineWidth = 1.6;
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
            ctx.lineTo(Math.cos(a) * (30 + pulse * 3), Math.sin(a) * (30 + pulse * 3));
            ctx.stroke();
          }
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(0, 0, 28, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          ctx.rotate(-t * 0.65);
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 1. 은은한 원형 바닥 후광
        const glowR = (isPlacing && !occupied ? 29 : 25) + pulse * 3;
        const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, glowR);
        grad.addColorStop(0, `rgba(${rgb}, ${(isPlacing && !occupied ? 0.34 : 0.20) + pulse * 0.12})`);
        grad.addColorStop(0.68, `rgba(${rgb}, ${0.12 + pulse * 0.08})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
        ctx.fill();

        // 2. 원형 마커 링
        ctx.strokeStyle = `rgba(${rgb}, ${occupied ? 0.55 : (isPlacing ? 0.92 : 0.72) + pulse * 0.08})`;
        ctx.lineWidth = spot.type === 'royal' ? 2.4 : 1.9;
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        ctx.stroke();

        // 최상급 명당은 이중 황금 링 + 타워 배치 모드 시 회전 점선 링
        if (spot.type === 'royal' || (isPlacing && !occupied)) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t * (spot.type === 'royal' ? 0.55 : 0.75));
          ctx.strokeStyle = strokeHex;
          ctx.globalAlpha = spot.type === 'royal' ? 0.78 : 0.65;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(0, 0, spot.type === 'royal' ? 16.5 : 26, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 3. 비어 있을 때 중앙 아이콘 + 하단 버프 요약 배지
        if (!occupied) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
          ctx.beginPath();
          ctx.arc(cx, cy - 2, 11.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.font = '14px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(spot.icon || '✨', cx, cy - 1.5);
          ctx.textBaseline = 'alphabetic';

          ctx.font = '800 8.5px "Noto Sans KR", sans-serif';
          const tw = Math.max(44, ctx.measureText(shortBadge).width + 10);
          ctx.fillStyle = pillBg;
          ctx.strokeStyle = `rgba(${rgb}, 0.72)`;
          ctx.lineWidth = 1;
          roundRectPath(ctx, cx - tw / 2, cy + 12, tw, 13.5, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = pillText;
          ctx.fillText(shortBadge, cx, cy + 21.5);
        }
      }
      ctx.restore();
    }

    drawHoverPreview(ctx, state) {
      const { TILE } = window.JinanTD.CONST;

      if (state.selectedTower) {
        const t = state.selectedTower;
        ctx.save();
        ctx.fillStyle = 'rgba(116, 198, 108, 0.16)';
        ctx.strokeStyle = 'rgba(72, 162, 65, 0.72)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.getRange(), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      const activeType = (state.dragState && state.dragState.active) ? state.dragState.towerId : state.placingType;
      const hoverTile = (state.dragState && state.dragState.active && state.dragState.tile) ? state.dragState.tile : state.hoverTile;

      if (activeType && hoverTile) {
        const { col, row } = hoverTile;
        const canPlace = state.canPlaceAt(col, row);
        const def = window.JinanTD.TOWERS[activeType];
        const lv0 = def.levels[0];
        const cx = col * TILE + TILE / 2;
        const cy = row * TILE + TILE / 2;
        const spot = typeof state.getActiveSpecialSpot === 'function' ? state.getActiveSpecialSpot(col, row) : null;
        const onCliff = Boolean(state.cliffTiles && state.cliffTiles.has(`${col},${row}`));
        const rangeMult = 1 + (onCliff ? 0.10 : 0) + (spot ? (spot.rangeBonus || 0) : 0);
        const previewRange = Math.round((lv0.range || 0) * rangeMult);

        const stylesMap = window.JinanTD.SPECIAL_SPOT_STYLES || {};
        const spotStyle = spot ? (stylesMap[spot.type] || stylesMap.sniper) : null;

        ctx.save();
        if (canPlace && spot && spotStyle) {
          ctx.fillStyle = `rgba(${spotStyle.rgb}, 0.20)`;
          ctx.strokeStyle = `rgba(${spotStyle.rgb}, 0.90)`;
        } else {
          ctx.fillStyle = canPlace ? 'rgba(95, 184, 91, 0.18)' : 'rgba(255, 92, 108, 0.18)';
          ctx.strokeStyle = canPlace ? 'rgba(68, 150, 65, 0.75)' : 'rgba(220, 62, 78, 0.8)';
        }
        ctx.lineWidth = canPlace && spot ? 2.4 : 2;
        ctx.beginPath();
        ctx.arc(cx, cy, previewRange, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = canPlace
          ? (spot && spotStyle ? `rgba(${spotStyle.rgb}, 0.42)` : 'rgba(130, 224, 114, 0.36)')
          : 'rgba(255, 107, 122, 0.38)';
        roundRectPath(ctx, col * TILE + 4, row * TILE + 4, TILE - 8, TILE - 8, 12);
        ctx.fill();

        ctx.globalAlpha = 0.78;
        this.drawTowerArt(ctx, activeType, cx, cy, 0, 0, 0, state.time);
        ctx.restore();
      }
    }

    // 최상단 오버레이 툴팁: 명당 타일(호버/터치/배치 프리뷰) 및 미개척 장애물 호버 시 적/타워 위에 선명하게 표시
    drawSpotHoverTooltip(ctx, state) {
      if (state.inLobby || state.gameOver) return;
      const { TILE, WIDTH } = window.JinanTD.CONST;
      const stylesMap = window.JinanTD.SPECIAL_SPOT_STYLES || {};
      const obsThemes = window.JinanTD.OBSTACLE_THEMES || {};

      const activeType = (state.dragState && state.dragState.active) ? state.dragState.towerId : state.placingType;
      const hoverTile = (state.dragState && state.dragState.active && state.dragState.tile)
        ? state.dragState.tile
        : state.hoverTile;

      let targetSpot = null;
      let targetObs = null;

      if (hoverTile) {
        if (typeof state.getActiveSpecialSpot === 'function') {
          targetSpot = state.getActiveSpecialSpot(hoverTile.col, hoverTile.row);
        }
        if (!targetSpot && !activeType && !state.selectedObstacle && typeof state.getUnclearedObstacleAt === 'function') {
          targetObs = state.getUnclearedObstacleAt(hoverTile.col, hoverTile.row);
        }
      }
      // 모바일 터치 탭으로 명당을 선택해 확인 중인 경우
      if (!targetSpot && !targetObs && state.inspectedSpot && state.inspectedSpotTimer > 0) {
        targetSpot = state.inspectedSpot;
      }

      if (!targetSpot && !targetObs) return;

      ctx.save();
      if (targetSpot) {
        const st = stylesMap[targetSpot.type] || stylesMap.sniper || { stroke: '#38bdf8', pillText: '#bae6fd' };
        const cx = targetSpot.col * TILE + TILE / 2;
        const line1 = `${targetSpot.icon || st.icon || '✨'} ${targetSpot.name}`;
        const line2 = `✨ ${targetSpot.desc} (합연산)`;
        ctx.font = '800 10.5px "Noto Sans KR", sans-serif';
        const w1 = ctx.measureText(line1).width;
        ctx.font = '700 10px "Noto Sans KR", sans-serif';
        const w2 = ctx.measureText(line2).width;
        const bw = Math.max(124, Math.max(w1, w2) + 22);
        const bh = 36;
        const bx = Math.max(8, Math.min(WIDTH - bw - 8, cx - bw / 2));
        const by = targetSpot.row * TILE - bh - 8 >= 8 ? targetSpot.row * TILE - bh - 8 : (targetSpot.row + 1) * TILE + 8;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = targetSpot.stroke || st.stroke;
        ctx.lineWidth = 1.6;
        roundRectPath(ctx, bx, by, bw, bh, 9);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = '800 10.5px "Noto Sans KR", sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(line1, bx + bw / 2, by + 14.5);
        ctx.font = '700 10px "Noto Sans KR", sans-serif';
        ctx.fillStyle = targetSpot.pillText || st.pillText;
        ctx.fillText(line2, bx + bw / 2, by + 28.5);
      } else if (targetObs) {
        const themeMeta = obsThemes[targetObs.theme] || obsThemes.boulder || { icon: '⛏️' };
        const obsIcon = targetObs.icon || themeMeta.icon || '⛏️';
        const cx = targetObs.col * TILE + TILE / 2;
        const line1 = `${obsIcon} ${targetObs.name}`;
        const line2 = targetObs.rewardSpot
          ? `⛏️ 클릭해 ${targetObs.clearCost}🪙 개척 → ${targetObs.rewardSpot.icon || '👑'} ${targetObs.rewardSpot.desc}`
          : `⛏️ 클릭해 ${targetObs.clearCost}🪙 개척 → 타워 배치 개방`;
        ctx.font = '800 10.5px "Noto Sans KR", sans-serif';
        const w1 = ctx.measureText(line1).width;
        ctx.font = '700 9.8px "Noto Sans KR", sans-serif';
        const w2 = ctx.measureText(line2).width;
        const bw = Math.max(146, Math.max(w1, w2) + 22);
        const bh = 36;
        const bx = Math.max(8, Math.min(WIDTH - bw - 8, cx - bw / 2));
        const by = targetObs.row * TILE - bh - 8 >= 8 ? targetObs.row * TILE - bh - 8 : (targetObs.row + 1) * TILE + 8;

        ctx.fillStyle = 'rgba(20, 26, 38, 0.92)';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        roundRectPath(ctx, bx, by, bw, bh, 9);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = '800 10.5px "Noto Sans KR", sans-serif';
        ctx.fillStyle = '#fef9c3';
        ctx.fillText(line1, bx + bw / 2, by + 14.5);
        ctx.font = '700 9.8px "Noto Sans KR", sans-serif';
        ctx.fillStyle = '#fde68a';
        ctx.fillText(line2, bx + bw / 2, by + 28.5);
      }
      ctx.restore();
    }

    drawTowerAuras(ctx, state) {
      for (const t of state.towers) {
        const st = t.getStats();
        if (t.type === 'support') {
          const pulse = 0.5 + 0.5 * Math.sin(state.time * 3.2 + t.col);
          ctx.save();
          ctx.fillStyle = `rgba(160, 108, 240, ${0.07 + pulse * 0.04})`;
          ctx.strokeStyle = `rgba(138, 76, 224, ${0.30 + pulse * 0.16})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.getRange(), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (t.type === 'spa' || st.decamoAura || st.shredAura) {
          const pulse = 0.5 + 0.5 * Math.sin(state.time * 3.0 + t.row);
          ctx.save();
          ctx.fillStyle = st.shredAura
            ? `rgba(240, 128, 64, ${0.06 + pulse * 0.03})`
            : `rgba(72, 198, 235, ${0.05 + pulse * 0.03})`;
          ctx.strokeStyle = st.decamoAura
            ? `rgba(56, 189, 248, ${0.32 + pulse * 0.18})`
            : `rgba(232, 118, 56, ${0.28 + pulse * 0.14})`;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.getRange(), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }
    }

    // 지휘관 실제 패시브 오라(반경 115px) 뚜렷한 시각화 + 범위 내 버프 아군 타워 발밑 하이라이트
    drawCommanderAura(ctx, state) {
      if (state.inLobby || !state.player) return;
      const p = state.player;
      const t = state.time || 0;
      const auraRgb = p.auraRgba || '255, 214, 72';
      const auraR = 115;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.6);

      ctx.save();
      // 1. 115px 반경 그라데이션 필드 (가장자리 림이 은은하게 빛나 범위를 한눈에 파악)
      const g = ctx.createRadialGradient(p.x, p.y, 12, p.x, p.y, auraR);
      g.addColorStop(0, `rgba(${auraRgb}, ${0.14 + pulse * 0.05})`);
      g.addColorStop(0.72, `rgba(${auraRgb}, ${0.07 + pulse * 0.03})`);
      g.addColorStop(0.94, `rgba(${auraRgb}, ${0.18 + pulse * 0.07})`);
      g.addColorStop(1, `rgba(${auraRgb}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, auraR, 0, Math.PI * 2);
      ctx.fill();

      // 2. 선명한 외곽 오라 링
      ctx.strokeStyle = `rgba(${auraRgb}, ${0.68 + pulse * 0.24})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, auraR, 0, Math.PI * 2);
      ctx.stroke();

      // 3. 천천히 회전하는 내부 전술 점선 링
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(t * 0.42);
      ctx.strokeStyle = `rgba(${auraRgb}, ${0.48 + pulse * 0.18})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, auraR - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 4. 외곽 궤도 빛 입자 4개
      for (let i = 0; i < 4; i++) {
        const a = t * 0.9 + (i * Math.PI) / 2;
        const ox = p.x + Math.cos(a) * auraR;
        const oy = p.y + Math.sin(a) * auraR;
        ctx.fillStyle = `rgba(${auraRgb}, 0.92)`;
        ctx.beginPath();
        ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(ox, oy, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. 오라 반경(115px) 안에 들어와 지휘 버프를 받는 아군 타워 발밑 강조 링
      if (Array.isArray(state.towers)) {
        for (const tw of state.towers) {
          if (Math.hypot(tw.x - p.x, tw.y - p.y) > auraR) continue;
          ctx.strokeStyle = `rgba(${auraRgb}, ${0.72 + pulse * 0.22})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(tw.x, tw.y + 14, 24 + pulse * 1.5, 10.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    getSmoothAngle(tower) {
      const target = typeof tower.angle === 'number' ? tower.angle : 0;
      if (!this._smoothAngles.has(tower)) {
        this._smoothAngles.set(tower, target);
        return target;
      }
      const cur = this._smoothAngles.get(tower);
      let diff = target - cur;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const next = cur + diff * 0.28;
      this._smoothAngles.set(tower, next);
      return next;
    }

    // [1단계] 지면 그림자 · 레벨별 진화 받침대(Lv.1~2 나무/돌 · Lv.3~4 청자/석탑 · Lv.5~6 황금 영기 오라)
    drawTowerPedestal(ctx, x, y, level, isSelected, hasBuff, branch, def, time) {
      ctx.save();
      ctx.translate(x, y);

      // Lv.5~6 (내부 인덱스 4~5) 황금 홍삼·마이산 영기 오라 (회전하는 바닥 마법진 + 상승 영기 입자)
      if (level >= 4 || branch) {
        const isBlueEvo = branch && def && def.evolutions && def.evolutions[1] && def.evolutions[1].id === branch;
        const auraGold = isBlueEvo ? '56, 189, 248' : '255, 198, 42';
        const auraWarm = isBlueEvo ? '125, 226, 255' : '255, 138, 36';
        const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);

        // 바닥 발광 후광
        const halo = ctx.createRadialGradient(0, 12, 4, 0, 12, 31);
        halo.addColorStop(0, `rgba(${auraGold}, ${0.34 + pulse * 0.14})`);
        halo.addColorStop(0.65, `rgba(${auraWarm}, ${0.16 + pulse * 0.08})`);
        halo.addColorStop(1, `rgba(${auraGold}, 0)`);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.ellipse(0, 13, 31, 15, 0, 0, Math.PI * 2);
        ctx.fill();

        // 회전하는 2.5D 바닥 마법진 링
        ctx.save();
        ctx.translate(0, 13);
        ctx.scale(1, 0.46);
        ctx.rotate(time * 1.15);
        ctx.strokeStyle = `rgba(${auraGold}, ${0.72 + pulse * 0.2})`;
        ctx.lineWidth = 2.0;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // 마이산 영기 룬 4방 보석점
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          ctx.fillStyle = `rgba(255, 248, 190, ${0.85 + pulse * 0.15})`;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 26, Math.sin(a) * 26, 3.0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 떠오르는 작은 영기 불꽃 입자
        for (let i = 0; i < 3; i++) {
          const phase = (time * 1.4 + i * 0.33) % 1;
          const px = Math.sin(time * 2.5 + i * 2.1) * 18;
          const py = 14 - phase * 34;
          ctx.fillStyle = `rgba(${auraGold}, ${(1 - phase) * 0.85})`;
          ctx.beginPath();
          ctx.arc(px, py, 2.2 * (1 - phase * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 대각선 2.5D 지면 그림자
      ctx.fillStyle = 'rgba(20, 34, 16, 0.32)';
      ctx.beginPath();
      ctx.ellipse(3, 18.5, 23, 9.5, 0.08, 0, Math.PI * 2);
      ctx.fill();

      // 서포트 버프 적용 링
      if (hasBuff) {
        ctx.strokeStyle = 'rgba(168, 102, 246, 0.82)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 14.5, 24.5, 11.2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 레벨별 3단계 입체 받침대 (Lv.1~2 / Lv.3~4 / Lv.5~6)
      if (level <= 1) {
        // Lv.1~2: 소박한 나무·자연석 2.5D 받침대
        // 측면 두께
        ctx.fillStyle = '#8b6844';
        ctx.strokeStyle = '#4e3720';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 16, 20.5, 8.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 상단 나무·돌 판
        const g1 = ctx.createLinearGradient(-18, 8, 18, 18);
        g1.addColorStop(0, isSelected ? '#fff3bd' : '#e6cfa8');
        g1.addColorStop(1, isSelected ? '#f2cc6b' : '#c2a06f');
        ctx.fillStyle = g1;
        ctx.strokeStyle = isSelected ? '#e89d20' : '#7c5d3b';
        ctx.lineWidth = isSelected ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 13, 19.5, 8.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 나뭇결·돌 이음선
        ctx.strokeStyle = 'rgba(92, 64, 34, 0.32)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-12, 13);
        ctx.lineTo(12, 13);
        ctx.moveTo(0, 7);
        ctx.lineTo(0, 19);
        ctx.stroke();
      } else if (level <= 3) {
        // Lv.3~4: 진안 도통리 청자 & 마이산 석탑 문양 받침대
        // 하단 석탑 기단
        ctx.fillStyle = '#6f7378';
        ctx.strokeStyle = '#3b4046';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 16.5, 22, 9.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 석탑 돌 블록 홈
        ctx.strokeStyle = 'rgba(36, 40, 44, 0.45)';
        ctx.lineWidth = 1.2;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 7.5, 16);
          ctx.lineTo(i * 7.5, 22);
          ctx.stroke();
        }
        // 상단 진안 비색 청자(Celadon) 광택 링
        const celGrad = ctx.createLinearGradient(-20, 6, 20, 18);
        celGrad.addColorStop(0, isSelected ? '#fff2b2' : '#a8e3d4');
        celGrad.addColorStop(0.55, isSelected ? '#f2c85b' : '#58b09c');
        celGrad.addColorStop(1, '#2f7a6c');
        ctx.fillStyle = celGrad;
        ctx.strokeStyle = isSelected ? '#e89d20' : '#24594e';
        ctx.lineWidth = isSelected ? 2.5 : 1.7;
        ctx.beginPath();
        ctx.ellipse(0, 12.5, 20.5, 8.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 상감 백자 테두리 문양 + 은빛 리벳 4개
        ctx.strokeStyle = 'rgba(235, 255, 248, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(0, 12.5, 15.5, 6.2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#e8f5f0';
        for (const [rx, ry] of [[-16, 12.5], [16, 12.5], [0, 6.5], [0, 18.5]]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Lv.5~6 (만렙/진화): 황금 홍삼·마이산 제단 받침대
        // 황금 단상 측면
        const sideG = ctx.createLinearGradient(-22, 12, 22, 22);
        sideG.addColorStop(0, '#c88412');
        sideG.addColorStop(0.5, '#ffe066');
        sideG.addColorStop(1, '#8f5206');
        ctx.fillStyle = sideG;
        ctx.strokeStyle = '#5c3200';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.ellipse(0, 17, 23, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 상단 로열 비취-황금 옥좌판
        const topG = ctx.createRadialGradient(-4, 9, 2, 0, 12.5, 22);
        topG.addColorStop(0, '#fff7c2');
        topG.addColorStop(0.55, '#ffd042');
        topG.addColorStop(1, '#c97e10');
        ctx.fillStyle = topG;
        ctx.strokeStyle = isSelected ? '#ffffff' : '#7d4604';
        ctx.lineWidth = isSelected ? 2.5 : 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 12.2, 21.5, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 내부 옥색 상감 원 + 4방 루비/비취 보석
        ctx.fillStyle = 'rgba(42, 134, 114, 0.45)';
        ctx.beginPath();
        ctx.ellipse(0, 12.2, 14.5, 5.8, 0, 0, Math.PI * 2);
        ctx.fill();
        for (const [rx, ry] of [[-17.5, 12.2], [17.5, 12.2], [0, 5.5], [0, 18.8]]) {
          ctx.fillStyle = '#ff4d4d';
          ctx.strokeStyle = '#fff5c2';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    drawTower(ctx, t, state) {
      const isSelected = state.selectedTower === t;
      const def = t.getDef();
      const time = state.time;
      const phase = t.col * 1.13 + t.row * 0.77;
      const hasBuff = t.fireRateBuff > 0 || t.discountBuff > 0;
      const smoothAngle = this.getSmoothAngle(t);

      // ① 지면 그림자 & 레벨 진화 받침대 + Lv.5~6 황금 영기 오라
      this.drawTowerPedestal(ctx, t.x, t.y, t.level, isSelected, hasBuff, t.branch, def, time);

      // ② 캐릭터/몸체 (숨쉬기 Idle 모션) + ③ 타겟 회전 무기 & 반동/포구 섬광
      ctx.save();
      const recoil = t.recoil > 0 ? t.recoil : 0;
      const stunShake = t.stunTimer > 0 ? Math.sin(time * 42) * 2 : 0;
      const isStaticStruct = t.type === 'farm' || t.type === 'doltab' || t.type === 'spa';
      const breath = isStaticStruct ? 0 : Math.sin(time * 3.4 + phase);
      const bob = isStaticStruct ? 0 : breath * 1.3;
      const sx = (1 - breath * 0.024) * (1 + recoil * 0.08);
      const sy = (1 + breath * 0.032) * (1 - recoil * 0.07);

      ctx.translate(t.x + stunShake, t.y + bob);
      ctx.scale(sx, sy);
      if (t.stunTimer > 0) ctx.globalAlpha = 0.72;

      this.drawTowerArt(ctx, t.type, 0, 0, t.level, smoothAngle, recoil, time, t.branch);
      ctx.restore();

      // 보스 충격파 기절(Stun) 표시
      if (t.stunTimer > 0) {
        ctx.save();
        for (let i = 0; i < 3; i++) {
          const a = time * 6.5 + (i * Math.PI * 2) / 3;
          ctx.fillStyle = '#ffe04d';
          ctx.strokeStyle = '#9e6200';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(t.x + Math.cos(a) * 14, t.y - 22 + Math.sin(a) * 4, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(72, 42, 112, 0.88)';
        roundRectPath(ctx, t.x - 19, t.y - 37, 38, 13, 6);
        ctx.fill();
        ctx.fillStyle = '#ffe46b';
        ctx.font = '800 9px "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⚡${t.stunTimer.toFixed(1)}s`, t.x, t.y - 27.5);
        ctx.restore();
      }

      // Lv.1~Lv.6 / 진화 배지 표시 (내부 인덱스 0~5 -> 표시 level + 1)
      if (t.level > 0 || t.branch) {
        const maxIdx = def && def.levels ? def.levels.length - 1 : 5;
        const isMax = t.level >= maxIdx;
        const label = t.branch ? '✨진화' : isMax ? 'MAX' : `Lv.${t.level + 1}`;
        ctx.save();
        ctx.fillStyle = t.branch ? '#ffb703' : isMax ? '#ffbf2e' : t.level >= 2 ? '#2b8a78' : '#5fb85b';
        ctx.strokeStyle = t.branch ? '#7c3f00' : isMax ? '#8f5900' : t.level >= 2 ? '#164d42' : '#2d6b29';
        ctx.lineWidth = 1.4;
        const bw = t.branch ? 36 : 30;
        roundRectPath(ctx, t.x - bw / 2, t.y + 17, bw, 13, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = t.branch || isMax ? '#4a2c00' : '#ffffff';
        ctx.font = '800 9px "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, t.x, t.y + 26.5);
        ctx.restore();
      }
    }

    // 30종 타워 커스텀 2.5D 벡터 스프라이트 (커스텀 PNG/WebP 존재 시 우선 출력 + 절차적 폴백)
    drawTowerArt(ctx, type, x, y, level, angle, recoil, time, branch = null) {
      ctx.save();
      ctx.translate(x, y);

      const customSpr = this.assets ? this.assets.getTowerImage(type, level, branch) : null;
      if (customSpr) {
        // 커스텀 투명 PNG/WebP 스프라이트 렌더링 (타겟 좌우 시선 반전 + 발사 포구 섬광 유지)
        ctx.save();
        if (Math.cos(angle) < -0.18) ctx.scale(-1, 1);
        drawSpriteFitted(ctx, customSpr, 0, -4, 54, 54);
        ctx.restore();

        if (recoil > 0.42) {
          ctx.save();
          ctx.rotate(angle);
          this.drawMuzzleFlash(ctx, 20, 0, '#fff7c2', '#ff8c42', recoil);
          ctx.restore();
        }
        ctx.restore();
        return;
      }

      // ② 각 진안 특산물/명소 30종 실물 고증 커스텀 SVG 벡터 본체 (미로드 시 절차적 Canvas 폴백)
      const svgIcon = window.JinanTD && window.JinanTD.TowerIcons
        ? window.JinanTD.TowerIcons.getCanvasImage(type)
        : null;
      if (svgIcon) {
        const tierScale = level >= 4 ? 1.12 : level >= 2 ? 1.05 : 1.0;
        const breathe = 1 + Math.sin(time * 3.4 + (x + y) * 0.02) * 0.028;
        const drawSize = 36 * tierScale;
        ctx.save();
        if (Math.cos(angle) < -0.22 && type !== 'farm' && type !== 'support' && type !== 'doltab' && type !== 'spa' && type !== 'unilam' && type !== 'windcave' && type !== 'gubong' && type !== 'seongsu') {
          ctx.scale(-breathe, 1 / breathe);
        } else {
          ctx.scale(breathe, 1 / breathe);
        }
        ctx.drawImage(svgIcon, -drawSize / 2, -drawSize / 2 - 2, drawSize, drawSize);
        ctx.restore();
      } else {
        this.drawTowerBody(ctx, type, level, angle, recoil, time);
      }

      // ③ 타겟 방향으로 부드럽게 회전하는 무기/발사 파츠 + 반동 + 포구 섬광(Muzzle Flash)
      this.drawTowerWeapon(ctx, type, level, angle, recoil, time);

      // Lv.5~6 만렙 황금 왕관/후광 장식 포인트
      if (level >= 4 && type !== 'farm' && type !== 'spa' && type !== 'doltab') {
        const crownY = -20 + Math.sin(time * 4.5) * 1.1;
        ctx.save();
        ctx.translate(0, crownY);
        ctx.fillStyle = '#ffd541';
        ctx.strokeStyle = '#8a5200';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-6.5, 2);
        ctx.lineTo(-7.5, -4);
        ctx.lineTo(-2.5, -0.5);
        ctx.lineTo(0, -6);
        ctx.lineTo(2.5, -0.5);
        ctx.lineTo(7.5, -4);
        ctx.lineTo(6.5, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }

    drawTowerBody(ctx, type, level, angle, recoil, time) {
      const tier = level >= 4 ? 2 : level >= 2 ? 1 : 0; // 0: Lv1~2, 1: Lv3~4, 2: Lv5~6

      if (type === 'apple') {
        // 1. 진안 고랭지 사과 — 과육 입체 그라데이션 + 광택 + 잎사귀 + 턱받이/갑주
        const g = ctx.createRadialGradient(-5, -5, 2, 0, 1, 16);
        g.addColorStop(0, '#ff8e8e');
        g.addColorStop(0.45, tier === 2 ? '#ff4638' : '#e63946');
        g.addColorStop(1, '#8c1722');
        ctx.fillStyle = g;
        ctx.strokeStyle = tier === 2 ? '#ffd24c' : '#6e1018';
        ctx.lineWidth = tier === 2 ? 2.2 : 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.bezierCurveTo(-11, -15, -17, -4, -13, 8);
        ctx.bezierCurveTo(-10, 15, -3, 14, 0, 12.5);
        ctx.bezierCurveTo(3, 14, 10, 15, 13, 8);
        ctx.bezierCurveTo(17, -4, 11, -15, 0, -11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 과육 광택
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.ellipse(-6.5, -4.5, 4.2, 2.2, -0.55, 0, Math.PI * 2);
        ctx.fill();
        // 꼭지 + 잎맥이 있는 사과잎
        ctx.strokeStyle = '#633818';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -10.5);
        ctx.quadraticCurveTo(1, -16, 2.5, -18);
        ctx.stroke();
        ctx.fillStyle = '#53bd4b';
        ctx.strokeStyle = '#256620';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(7, -14.5, 6, 3.2, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (tier >= 1) {
          // Lv.3+ 수호대 머리띠
          ctx.fillStyle = tier === 2 ? '#ffd541' : '#3a86ff';
          roundRectPath(ctx, -13, -7.5, 26, 3.8, 2);
          ctx.fill();
        }
        this.drawCuteFace(ctx, 0, 2, 4.4);
      } else if (type === 'watermelon') {
        // 2. 진안 고원 수박 — 짙은 줄무늬 껍질 + 붉은 과육 바이저
        const g = ctx.createRadialGradient(-5, -5, 2, 0, 2, 17);
        g.addColorStop(0, '#6ed478');
        g.addColorStop(0.6, '#399e49');
        g.addColorStop(1, '#1b5926');
        ctx.fillStyle = g;
        ctx.strokeStyle = tier === 2 ? '#ffd24c' : '#14421d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 1, 15.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 수박 지그재그 줄무늬
        ctx.strokeStyle = '#184a21';
        ctx.lineWidth = 2.2;
        for (const ox of [-7, 0, 7]) {
          ctx.beginPath();
          ctx.moveTo(ox, -13);
          ctx.quadraticCurveTo(ox * 1.3, 1, ox, 15);
          ctx.stroke();
        }
        // 과육 페이스 쉴드
        ctx.fillStyle = '#ff6b7d';
        ctx.strokeStyle = '#f2ffd9';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 2.5, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.drawCuteFace(ctx, 0, 2, 3.7);
        if (tier >= 1) {
          // Lv.3+ 철제 박격포 띠
          ctx.strokeStyle = tier === 2 ? '#ffd541' : '#9aa7b8';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 1, 15.5, 0.25, Math.PI - 0.25);
          ctx.stroke();
        }
      } else if (type === 'pig') {
        // 3. 흑돼지 '깜도야' — 흑돼지 갑옷 기사 (어깨 견갑 + 철투구/황금 투구)
        // 망토 (Lv.3+)
        if (tier >= 1) {
          ctx.fillStyle = tier === 2 ? '#c92a2a' : '#7b2cbf';
          ctx.beginPath();
          ctx.moveTo(-12, -2);
          ctx.lineTo(-17, 13);
          ctx.lineTo(17, 13);
          ctx.lineTo(12, -2);
          ctx.closePath();
          ctx.fill();
        }
        // 귀
        ctx.fillStyle = '#3b3230';
        ctx.strokeStyle = '#1c1514';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(-10.5, -10.5, 5.2, 6.2, -0.5, 0, Math.PI * 2);
        ctx.ellipse(10.5, -10.5, 5.2, 6.2, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 몸통 (입체 흑광택)
        const pg = ctx.createRadialGradient(-4, -5, 2, 0, 2, 16);
        pg.addColorStop(0, '#615451');
        pg.addColorStop(0.65, '#3b312f');
        pg.addColorStop(1, '#1f1918');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(0, 1.5, 15.2, 13.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 강철 갑옷 흉갑 & 어깨 견갑
        ctx.fillStyle = tier === 2 ? '#e6a825' : tier === 1 ? '#8fa1b5' : '#6c757d';
        ctx.strokeStyle = tier === 2 ? '#784800' : '#343a40';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(-13.5, 3, 4.8, 5.5, -0.3, 0, Math.PI * 2);
        ctx.ellipse(13.5, 3, 4.8, 5.5, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 투구 챙 (Lv.3+)
        if (tier >= 1) {
          ctx.fillStyle = tier === 2 ? '#ffd541' : '#adb5bd';
          roundRectPath(ctx, -12.5, -10, 25, 5, 2.5);
          ctx.fill();
          ctx.stroke();
        }
        // 분홍 돼지코
        ctx.fillStyle = '#ff9eb5';
        ctx.strokeStyle = '#99475c';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(0, 4.2, 6.5, 4.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#5c2330';
        ctx.beginPath();
        ctx.arc(-2.1, 4.2, 1.3, 0, Math.PI * 2);
        ctx.arc(2.1, 4.2, 1.3, 0, Math.PI * 2);
        ctx.fill();
        // 강렬한 눈
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-5.4, -2.5, 2.5, 0, Math.PI * 2);
        ctx.arc(5.4, -2.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#181110';
        ctx.beginPath();
        ctx.arc(-5.2, -2.5, 1.4, 0, Math.PI * 2);
        ctx.arc(5.2, -2.5, 1.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'chili') {
        // 4. 진안 청정 고추 — 날렵한 홍고추 명사수 + 녹색 꼭지 두건
        const g = ctx.createRadialGradient(-4, -4, 2, 0, 2, 16);
        g.addColorStop(0, '#ff7354');
        g.addColorStop(0.5, '#e02f22');
        g.addColorStop(1, '#7d110a');
        ctx.fillStyle = g;
        ctx.strokeStyle = tier === 2 ? '#ffd24c' : '#630c06';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.ellipse(0, 2, 12.2, 15.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 광택
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.beginPath();
        ctx.ellipse(-5, -2, 2.8, 6.5, -0.2, 0, Math.PI * 2);
        ctx.fill();
        // 초록 꼭지 레인저 모자
        ctx.fillStyle = '#3da83a';
        ctx.strokeStyle = '#1c5c19';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -10, 9.8, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.quadraticCurveTo(6, -22, 10, -18);
        ctx.stroke();
        if (tier >= 1) {
          // 불꽃 목도리
          ctx.fillStyle = tier === 2 ? '#ffd541' : '#ff922b';
          roundRectPath(ctx, -11, 7, 22, 4.2, 2);
          ctx.fill();
        }
        this.drawCuteFace(ctx, 0, 1, 4.1);
      } else if (type === 'redginseng') {
        // 5. 진안 홍삼 도사 — 6년근 홍삼 뿌리 결 + 사포닌 황금 기운 + 도사 갓
        const glow = 0.5 + 0.5 * Math.sin(time * 5);
        ctx.fillStyle = `rgba(255, 198, 62, ${0.20 + glow * 0.14})`;
        ctx.beginPath();
        ctx.arc(0, 0, 21, 0, Math.PI * 2);
        ctx.fill();
        // 홍삼 잔뿌리 다리 & 곁가지
        ctx.fillStyle = '#c26227';
        ctx.strokeStyle = '#692d0c';
        ctx.lineWidth = 1.6;
        roundRectPath(ctx, -10.5, 5, 6.8, 11, 3);
        ctx.fill();
        ctx.stroke();
        roundRectPath(ctx, 3.7, 5, 6.8, 11, 3);
        ctx.fill();
        ctx.stroke();
        // 홍삼 몸통 (뿌리 마디 결 그라데이션)
        const rg = ctx.createLinearGradient(-13, -12, 13, 12);
        rg.addColorStop(0, '#f2a452');
        rg.addColorStop(0.5, '#cf6c28');
        rg.addColorStop(1, '#8c3d11');
        ctx.fillStyle = rg;
        ctx.strokeStyle = tier === 2 ? '#ffd541' : '#5e2709';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.ellipse(0, 0, 13.5, 14.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 홍삼 표면 가로 뿌리 결 라인
        ctx.strokeStyle = 'rgba(92, 38, 10, 0.42)';
        ctx.lineWidth = 1.1;
        for (const ry of [-5, 4, 8.5]) {
          ctx.beginPath();
          ctx.moveTo(-9, ry);
          ctx.quadraticCurveTo(0, ry + 1.8, 9, ry);
          ctx.stroke();
        }
        // 붉은-황금 도사 갓
        ctx.fillStyle = '#b8291e';
        ctx.strokeStyle = '#5e100a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-14, -9.5);
        ctx.lineTo(0, -23);
        ctx.lineTo(14, -9.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd541';
        ctx.beginPath();
        ctx.arc(0, -23, 3.4, 0, Math.PI * 2);
        ctx.fill();
        // Lv.3+ 공전하는 사포닌 황금 구슬
        if (tier >= 1) {
          for (let i = 0; i < (tier === 2 ? 3 : 2); i++) {
            const oa = time * 3.2 + (i * Math.PI * 2) / (tier === 2 ? 3 : 2);
            ctx.fillStyle = '#ffe052';
            ctx.beginPath();
            ctx.arc(Math.cos(oa) * 19, Math.sin(oa) * 9 - 2, 2.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        this.drawCuteFace(ctx, 0, -0.5, 4.1);
      } else if (type === 'farm') {
        // 6. 진안 표고·인삼 농장 — 2.5D 계단식 이랑 + 해가림막/기와창고 + 자라는 작물
        ctx.fillStyle = '#8d5e38';
        ctx.strokeStyle = '#4f321b';
        ctx.lineWidth = 1.8;
        roundRectPath(ctx, -19, -5, 38, 22, 7);
        ctx.fill();
        ctx.stroke();
        // 밭 고랑
        ctx.fillStyle = '#6b4322';
        roundRectPath(ctx, -15, -1, 30, 4, 2);
        ctx.fill();
        roundRectPath(ctx, -15, 7, 30, 4, 2);
        ctx.fill();
        // Lv.3+ 인삼 해가림막 지붕
        if (tier >= 1) {
          ctx.fillStyle = tier === 2 ? '#d98a1c' : '#2c4c72';
          ctx.strokeStyle = tier === 2 ? '#784604' : '#182b42';
          ctx.lineWidth = 1.4;
          roundRectPath(ctx, -17, -17, 34, 8, 3);
          ctx.fill();
          ctx.stroke();
        }
        const cropCount = Math.min(3, 1 + Math.floor((level + 1) / 2));
        const xs = cropCount === 1 ? [0] : cropCount === 2 ? [-8, 8] : [-10, 0, 10];
        const sway = Math.sin(time * 2.6) * 1.3;
        for (const cx of xs) {
          ctx.fillStyle = tier === 2 ? '#ffd24c' : '#4ec452';
          ctx.strokeStyle = tier === 2 ? '#8f5a00' : '#246e26';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.ellipse(cx - 3 + sway, -7, 4.8, 2.8, -0.5, 0, Math.PI * 2);
          ctx.ellipse(cx + 3 + sway, -7, 4.8, 2.8, 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = tier >= 1 ? '#e63946' : '#c9894b';
          ctx.beginPath();
          ctx.arc(cx + sway, -11, tier === 2 ? 3.8 : 3.0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (tier === 2) {
          const fy = -23 + Math.sin(time * 4.5) * 2.4;
          ctx.fillStyle = '#ffd541';
          ctx.strokeStyle = '#995f06';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, fy, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#8a5200';
          ctx.font = '800 7px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('₩', 0, fy + 2.5);
        }
      } else if (type === 'support') {
        // 7. 진안 풍물단 부스 — 태극 대북 + 회전 상모 리본 + 오방색 깃발
        const beat = Math.sin(time * 7) * 1.4;
        ctx.fillStyle = '#c93838';
        ctx.strokeStyle = '#6e1616';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.ellipse(0, 3, 15.5, 12.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 태극 북면
        ctx.fillStyle = '#fff5dc';
        ctx.beginPath();
        ctx.ellipse(0, 3, 10.5, 8.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2b6cb0';
        ctx.beginPath();
        ctx.arc(-2.5, 3, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e03131';
        ctx.beginPath();
        ctx.arc(2.5, 3, 3.4, 0, Math.PI * 2);
        ctx.fill();
        // 상모 리본 물결 애니메이션
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.bezierCurveTo(-14, -22 + beat, 14, -24 - beat, Math.sin(time * 6) * 14, -15);
        ctx.stroke();
        // 깃대 + 오방색 깃발
        ctx.strokeStyle = '#5c2d91';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(0, -21 + beat * 0.5);
        ctx.stroke();
        ctx.fillStyle = tier === 2 ? '#ffd24c' : '#9c5cf0';
        ctx.beginPath();
        ctx.moveTo(0, -21 + beat * 0.5);
        ctx.lineTo(14, -16 + beat * 0.5);
        ctx.lineTo(0, -11 + beat * 0.5);
        ctx.closePath();
        ctx.fill();
        if (tier >= 1) {
          // Lv.3+ 좌우 황금 꽹과리
          ctx.fillStyle = '#f2c144';
          ctx.strokeStyle = '#8f5a0a';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(-15, -3 + beat * 0.4, 4.2, 0, Math.PI * 2);
          ctx.arc(15, -3 - beat * 0.4, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (type === 'strawberry') {
        // 8. 진안 딸기 — 루비빛 하트 과육 + 황금 씨앗 + 5잎 꼭지
        const g = ctx.createRadialGradient(-4, -4, 2, 0, 2, 16);
        g.addColorStop(0, '#ff7597');
        g.addColorStop(0.55, '#e62e53');
        g.addColorStop(1, '#8c0f2b');
        ctx.fillStyle = g;
        ctx.strokeStyle = tier === 2 ? '#ffd24c' : '#6e0c21';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, 14.5);
        ctx.bezierCurveTo(-14, 7, -15, -9, -5, -12);
        ctx.quadraticCurveTo(0, -13.5, 5, -12);
        ctx.bezierCurveTo(15, -9, 14, 7, 0, 14.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 황금 딸기 씨앗 점
        ctx.fillStyle = '#ffe58f';
        for (const [sx, sy] of [[-6, -3], [6, -3], [-4, 4], [4, 4], [0, 8], [-8, 1], [8, 1]]) {
          ctx.beginPath();
          ctx.arc(sx, sy, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
        // 초록 별 꼭지
        ctx.fillStyle = '#40b848';
        ctx.strokeStyle = '#1e6622';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-10, -10);
        ctx.lineTo(-4, -13);
        ctx.lineTo(0, -17);
        ctx.lineTo(4, -13);
        ctx.lineTo(10, -10);
        ctx.lineTo(4, -8);
        ctx.lineTo(0, -10);
        ctx.lineTo(-4, -8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        this.drawCuteFace(ctx, 0, 0, 3.9);
      } else if (type === 'balloonflower') {
        // 9. 진안 도라지 — 5각 보라 별꽃 + 흰 뿌리 기단 + 발광 수술
        ctx.fillStyle = '#f2e8d5';
        ctx.strokeStyle = '#8f7d63';
        ctx.lineWidth = 1.4;
        roundRectPath(ctx, -7, 4, 14, 10, 4);
        ctx.fill();
        ctx.stroke();
        // 5장 보라빛 도라지 꽃잎
        const g = ctx.createRadialGradient(0, -3, 2, 0, -3, 17);
        g.addColorStop(0, '#d0bfff');
        g.addColorStop(0.55, '#7950f2');
        g.addColorStop(1, '#44269e');
        ctx.fillStyle = g;
        ctx.strokeStyle = tier === 2 ? '#ffd541' : '#321a78';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 16.5 : 8.5;
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const px = Math.cos(a) * r;
          const py = -2 + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 중앙 황금 꽃술
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.arc(0, -2, 4.8 + Math.sin(time * 5) * 0.6, 0, Math.PI * 2);
        ctx.fill();
        this.drawCuteFace(ctx, 0, -1.5, 3.2);
      } else if (type === 'omija') {
        // 10. 진안 오미자 — 진홍빛 오미자 열매 송이 + 덩굴 아치
        ctx.strokeStyle = '#4a7c38';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, -4, 13, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        const berries = [
          [-7, -5], [0, -7], [7, -5],
          [-9, 1], [-3, 1], [3, 1], [9, 1],
          [-5, 7], [1, 8], [6, 7], [0, 12],
        ];
        for (const [bx, by] of berries) {
          const bg = ctx.createRadialGradient(bx - 1.5, by - 1.5, 0.5, bx, by, 5);
          bg.addColorStop(0, '#ff87a3');
          bg.addColorStop(0.5, '#c2185b');
          bg.addColorStop(1, '#6e0b31');
          ctx.fillStyle = bg;
          ctx.strokeStyle = '#4a0720';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(bx, by, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        if (tier >= 1) {
          // Lv.3+ 오미(5색) 영액 링
          const cols = ['#ff4d4d', '#ffd43b', '#40c057', '#339af0', '#ffffff'];
          for (let i = 0; i < 5; i++) {
            const a = time * 2.4 + (i * Math.PI * 2) / 5;
            ctx.fillStyle = cols[i];
            ctx.beginPath();
            ctx.arc(Math.cos(a) * 16, Math.sin(a) * 10 - 2, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (type === 'tomato') {
        // 11. 진안 토마토 — 탱글탱글 주홍빛 토마토 포병 + 별 꼭지 모자
        const g = ctx.createRadialGradient(-5, -4, 2, 0, 2, 16);
        g.addColorStop(0, '#ff9478');
        g.addColorStop(0.5, '#eb3b28');
        g.addColorStop(1, '#8f1a0e');
        ctx.fillStyle = g;
        ctx.strokeStyle = tier === 2 ? '#ffd541' : '#691007';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.ellipse(0, 2, 15.5, 13.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.beginPath();
        ctx.ellipse(-6, -3.5, 4.2, 2.2, -0.45, 0, Math.PI * 2);
        ctx.fill();
        // 별모양 초록 꼭지
        ctx.fillStyle = '#3ca63c';
        ctx.strokeStyle = '#1e5e1e';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 9 : 3.8;
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const px = Math.cos(a) * r;
          const py = -10.5 + Math.sin(a) * r * 0.58;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        this.drawCuteFace(ctx, 0, 2.5, 4.3);
      } else if (type === 'celadon') {
        // 12. 도통리 청자 — 고려 비색 상감청자 매병(유려한 곡선 + 상감 문양)
        const g = ctx.createLinearGradient(-14, -14, 14, 14);
        g.addColorStop(0, '#b5f0df');
        g.addColorStop(0.45, '#4da895');
        g.addColorStop(1, '#1d5c50');
        ctx.fillStyle = g;
        ctx.strokeStyle = tier === 2 ? '#ffd541' : '#144239';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-5, -15);
        ctx.lineTo(5, -15);
        ctx.quadraticCurveTo(7, -11, 13.5, -5);
        ctx.bezierCurveTo(16, 2, 10, 10, 8, 14);
        ctx.lineTo(-8, 14);
        ctx.bezierCurveTo(-10, 10, -16, 2, -13.5, -5);
        ctx.quadraticCurveTo(-7, -11, -5, -15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 비색 유약 광택 & 상감 운학 문양
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.beginPath();
        ctx.ellipse(-6.5, -3, 2.8, 6, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(240, 255, 250, 0.78)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(2, 1, 5.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-3, 1);
        ctx.quadraticCurveTo(2, -3, 7, 1);
        ctx.stroke();
      } else if (type === 'persimmon') {
        // 13. 진안 씨 없는 곶감 — 주황빛 말린 곶감 + 하얀 분(시상) + 건조대
        if (tier >= 1) {
          ctx.strokeStyle = '#754c24';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-16, -15);
          ctx.lineTo(16, -15);
          ctx.moveTo(-14, -15);
          ctx.lineTo(-14, 14);
          ctx.moveTo(14, -15);
          ctx.lineTo(14, 14);
          ctx.stroke();
        }
        const g = ctx.createRadialGradient(-4, -3, 2, 0, 2, 15);
        g.addColorStop(0, '#ffa94d');
        g.addColorStop(0.55, '#d96b1f');
        g.addColorStop(1, '#85360a');
        ctx.fillStyle = g;
        ctx.strokeStyle = tier === 2 ? '#ffd541' : '#5e2405';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 2.5, 14.5, 11.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 하얀 시상(곶감 분) 가루
        ctx.fillStyle = 'rgba(255, 250, 240, 0.42)';
        ctx.beginPath();
        ctx.ellipse(-4, -2, 6, 3.2, -0.2, 0, Math.PI * 2);
        ctx.ellipse(5, 5, 4.5, 2.4, 0.2, 0, Math.PI * 2);
        ctx.fill();
        // 마른 감꼭지
        ctx.fillStyle = '#5c3c1e';
        roundRectPath(ctx, -5.5, -11.5, 11, 4.5, 2);
        ctx.fill();
        this.drawCuteFace(ctx, 0, 3, 4.0);
      } else if (type === 'melon') {
        // 14. 진안 멜론 — 격자 네트(그물망) 멜론 + 덩굴손
        const g = ctx.createRadialGradient(-4, -4, 2, 0, 1, 16);
        g.addColorStop(0, '#c8f09c');
        g.addColorStop(0.6, '#74b843');
        g.addColorStop(1, '#3b6e1e');
        ctx.fillStyle = g;
        ctx.strokeStyle = tier === 2 ? '#ffd541' : '#2a5214';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(0, 1, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 멜론 특유 네트 그물망 결
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 1, 14, 0, Math.PI * 2);
        ctx.clip();
        ctx.strokeStyle = 'rgba(246, 238, 200, 0.55)';
        ctx.lineWidth = 1.1;
        for (let i = -18; i <= 18; i += 7) {
          ctx.beginPath();
          ctx.moveTo(i - 12, -14);
          ctx.lineTo(i + 12, 16);
          ctx.moveTo(i + 12, -14);
          ctx.lineTo(i - 12, 16);
          ctx.stroke();
        }
        ctx.restore();
        // T자 멜론 꼭지
        ctx.strokeStyle = '#5a7a2c';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(0, -18);
        ctx.moveTo(-6, -18);
        ctx.lineTo(6, -18);
        ctx.stroke();
        this.drawCuteFace(ctx, 0, 2, 4.1);
      } else if (type === 'unilam') {
        // 15. 운일암반일암 — 해(반일암)·달(운일암) 이원 기암 신전
        // 왼쪽 해(따뜻한 황금 암석)
        ctx.fillStyle = '#e6a84c';
        ctx.strokeStyle = '#6e4511';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(-15, 13);
        ctx.lineTo(-12, -8);
        ctx.lineTo(-1, -16);
        ctx.lineTo(-1, 13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 오른쪽 달(서늘한 남색 암석)
        ctx.fillStyle = '#476296';
        ctx.strokeStyle = '#1e2c4a';
        ctx.beginPath();
        ctx.moveTo(1, 13);
        ctx.lineTo(1, -16);
        ctx.lineTo(12, -8);
        ctx.lineTo(15, 13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 중앙 계곡 수정 코어 (해·달 상징)
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.arc(-5.5, -2, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c5e8ff';
        ctx.beginPath();
        ctx.arc(5.5, -2, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#476296';
        ctx.beginPath();
        ctx.arc(7, -3, 2.7, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'windcave') {
        // 16. 풍혈냉천 — 빙결 암석 동굴 아치 + 회전 냉기 결정
        ctx.fillStyle = '#5c7c99';
        ctx.strokeStyle = '#294057';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-16, 13);
        ctx.lineTo(-13, -10);
        ctx.lineTo(0, -17);
        ctx.lineTo(13, -10);
        ctx.lineTo(16, 13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 얼음 동굴 입구
        const ig = ctx.createRadialGradient(0, 3, 2, 0, 3, 11);
        ig.addColorStop(0, '#c2f5ff');
        ig.addColorStop(0.6, '#228be6');
        ig.addColorStop(1, '#103866');
        ctx.fillStyle = ig;
        ctx.beginPath();
        ctx.arc(0, 12, 10, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        // 회전하는 얼음 결정
        ctx.save();
        ctx.translate(0, -4);
        ctx.rotate(time * 2.2);
        ctx.strokeStyle = '#d0f4ff';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -7, Math.sin(a) * -7);
          ctx.lineTo(Math.cos(a) * 7, Math.sin(a) * 7);
          ctx.stroke();
        }
        ctx.restore();
      } else if (type === 'perilla') {
        // 17. 진안 깻잎 — 겹겹이 톱니 잎맥 깻잎 + 회오리 바람결
        for (const [ang, sc, col] of [[-0.5, 0.85, '#247a38'], [0.5, 0.85, '#2b8c40'], [0, 1, '#3fb856']]) {
          ctx.save();
          ctx.rotate(ang);
          ctx.scale(sc, sc);
          ctx.fillStyle = col;
          ctx.strokeStyle = '#185225';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, 13);
          ctx.bezierCurveTo(-15, 7, -14, -9, 0, -16);
          ctx.bezierCurveTo(14, -9, 15, 7, 0, 13);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // 잎맥
          ctx.strokeStyle = 'rgba(210, 255, 200, 0.55)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(0, 11);
          ctx.lineTo(0, -12);
          ctx.moveTo(0, 2);
          ctx.lineTo(-6, -3);
          ctx.moveTo(0, 2);
          ctx.lineTo(6, -3);
          ctx.stroke();
          ctx.restore();
        }
        this.drawCuteFace(ctx, 0, 1, 3.8);
      } else if (type === 'deodeok') {
        // 18. 진안 더덕 — 단단한 주름 더덕 뿌리 창병 + 덩굴 잎
        const g = ctx.createLinearGradient(-10, -14, 10, 14);
        g.addColorStop(0, '#f2d9b3');
        g.addColorStop(0.5, '#c99357');
        g.addColorStop(1, '#7d4d1d');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#523010';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, 15);
        ctx.bezierCurveTo(-11, 8, -12, -8, -5, -13);
        ctx.lineTo(5, -13);
        ctx.bezierCurveTo(12, -8, 11, 8, 0, 15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 더덕 특유의 가로 주름 마디
        ctx.strokeStyle = 'rgba(84, 48, 16, 0.45)';
        ctx.lineWidth = 1.2;
        for (const ry of [-6, 0, 6]) {
          ctx.beginPath();
          ctx.moveTo(-8, ry);
          ctx.quadraticCurveTo(0, ry + 2, 8, ry);
          ctx.stroke();
        }
        // 4잎 더덕 새순
        ctx.fillStyle = '#4cb848';
        ctx.beginPath();
        ctx.ellipse(-6, -15, 5, 2.5, -0.4, 0, Math.PI * 2);
        ctx.ellipse(6, -15, 5, 2.5, 0.4, 0, Math.PI * 2);
        ctx.fill();
        this.drawCuteFace(ctx, 0, 0, 3.8);
      } else if (type === 'hanwoo') {
        // 19. 진안 홍삼한우 — 웅장한 뿔·황금 코뚜레·홍삼 갑주 황소 전사
        // 양쪽 곡선 뿔
        ctx.strokeStyle = tier === 2 ? '#ffd541' : '#f2ebd9';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-10, -8);
        ctx.quadraticCurveTo(-18, -16, -13, -22);
        ctx.moveTo(10, -8);
        ctx.quadraticCurveTo(18, -16, 13, -22);
        ctx.stroke();
        // 붉은 갈색 몸통/얼굴
        const hg = ctx.createRadialGradient(-4, -4, 2, 0, 2, 16);
        hg.addColorStop(0, '#c96542');
        hg.addColorStop(0.6, '#943a20');
        hg.addColorStop(1, '#521b0c');
        ctx.fillStyle = hg;
        ctx.strokeStyle = '#3b1207';
        ctx.lineWidth = 1.9;
        roundRectPath(ctx, -14, -10, 28, 24, 10);
        ctx.fill();
        ctx.stroke();
        // 주둥이 + 황금 코뚜레
        ctx.fillStyle = '#e6b89c';
        ctx.beginPath();
        ctx.ellipse(0, 7, 10, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd541';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 10.5, 4.2, 0, Math.PI * 2);
        ctx.stroke();
        // 강인한 눈
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-5.5, -2, 2.6, 0, Math.PI * 2);
        ctx.arc(5.5, -2, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#240f08';
        ctx.beginPath();
        ctx.arc(-5.3, -2, 1.4, 0, Math.PI * 2);
        ctx.arc(5.3, -2, 1.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'geumcheok') {
        // 20. 마이산 금척 — 황금 자(金尺) 신성 오벨리스크 + 눈금 룬
        const hover = Math.sin(time * 4) * 2;
        ctx.fillStyle = 'rgba(255, 212, 64, 0.25)';
        ctx.beginPath();
        ctx.arc(0, -2 + hover, 18, 0, Math.PI * 2);
        ctx.fill();
        const gg = ctx.createLinearGradient(-8, -20, 8, 12);
        gg.addColorStop(0, '#fff5b8');
        gg.addColorStop(0.5, '#f2b71d');
        gg.addColorStop(1, '#9c6205');
        ctx.fillStyle = gg;
        ctx.strokeStyle = '#633c00';
        ctx.lineWidth = 1.8;
        roundRectPath(ctx, -6.5, -19 + hover, 13, 32, 3);
        ctx.fill();
        ctx.stroke();
        // 금척 눈금 표시
        ctx.strokeStyle = '#6e4200';
        ctx.lineWidth = 1.3;
        for (let ry = -14; ry <= 8; ry += 4.5) {
          ctx.beginPath();
          ctx.moveTo(-6, ry + hover);
          ctx.lineTo(ry % 9 === 0 ? 1 : -2, ry + hover);
          ctx.stroke();
        }
        // 상단 보석
        ctx.fillStyle = '#ff4d4d';
        ctx.beginPath();
        ctx.arc(0, -15 + hover, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'gubong') {
        // 21. 구봉산 아홉 봉우리 — 화강암 3중 암봉 + 정상 붉은 구름전망대
        ctx.fillStyle = '#8b9299';
        ctx.strokeStyle = '#484f57';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-17, 13);
        ctx.lineTo(-10, -7);
        ctx.lineTo(-4, 2);
        ctx.lineTo(0, -15);
        ctx.lineTo(5, 1);
        ctx.lineTo(11, -8);
        ctx.lineTo(17, 13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 정상 붉은 전망대
        ctx.fillStyle = '#d93829';
        ctx.strokeStyle = '#751810';
        ctx.lineWidth = 1.3;
        roundRectPath(ctx, -8, -19, 16, 6, 2);
        ctx.fill();
        ctx.stroke();
        // 구름 띠
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.beginPath();
        ctx.arc(-7, 7, 4.5, 0, Math.PI * 2);
        ctx.arc(0, 6, 5.5, 0, Math.PI * 2);
        ctx.arc(7, 7, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'seongsu') {
        // 22. 성수산 수호 — 천년 소나무 + 상이암 은신감지 청옥 등불
        ctx.fillStyle = '#6b4226';
        roundRectPath(ctx, -4, 2, 8, 12, 2);
        ctx.fill();
        for (const [oy, hw, col] of [[2, 16, '#1f6338'], [-6, 13, '#2d854b'], [-13, 9.5, '#47ab62']]) {
          ctx.fillStyle = col;
          ctx.strokeStyle = '#144224';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(0, oy - 11);
          ctx.lineTo(-hw, oy + 4);
          ctx.lineTo(hw, oy + 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        // 은신 감지 청옥 눈(보석)
        const pulse = 0.65 + 0.35 * Math.sin(time * 5);
        ctx.fillStyle = `rgba(92, 224, 255, ${pulse})`;
        ctx.strokeStyle = '#0e5c78';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, -5, 5.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, -5, 1.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'cherryroad') {
        // 23. 마이산 벚꽃길 — 왕벚나무 분재 수호자 + 회전 꽃잎
        ctx.fillStyle = '#5c3926';
        roundRectPath(ctx, -4, 0, 8, 14, 3);
        ctx.fill();
        ctx.fillStyle = '#f28eb0';
        ctx.beginPath();
        ctx.arc(-8, -5, 9, 0, Math.PI * 2);
        ctx.arc(8, -5, 9, 0, Math.PI * 2);
        ctx.arc(0, -12, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd1e2';
        ctx.beginPath();
        ctx.arc(-4, -13, 6.5, 0, Math.PI * 2);
        ctx.arc(5, -7, 5.5, 0, Math.PI * 2);
        ctx.fill();
        // 공전하는 벚꽃잎 3개
        for (let i = 0; i < 3; i++) {
          const a = time * 3.5 + (i * Math.PI * 2) / 3;
          ctx.fillStyle = '#ff9ec2';
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * 16, -4 + Math.sin(a) * 8, 3.2, 1.7, a, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (type === 'flower') {
        // 24. 진안 화훼 — 고원 꽃바구니 부케 포탑 (장미·금잔화·수국)
        ctx.fillStyle = '#b88248';
        ctx.strokeStyle = '#69441c';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-12, 2);
        ctx.lineTo(12, 2);
        ctx.lineTo(9, 14);
        ctx.lineTo(-9, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        this.drawTinyFlower(ctx, -7.5, -4, '#ff4d6d', 6.2);
        this.drawTinyFlower(ctx, 7.5, -4, '#c77dff', 6.2);
        this.drawTinyFlower(ctx, 0, -11, '#ffd43b', 6.8);
      } else if (type === 'cheongsilbae') {
        // 25. 은수사 청실배 — 비취빛 고목 배 + 사찰 옥방울
        const g = ctx.createRadialGradient(-4, -2, 2, 0, 3, 15);
        g.addColorStop(0, '#d8f57f');
        g.addColorStop(0.55, '#82b832');
        g.addColorStop(1, '#3e6612');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#2b4a0c';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.bezierCurveTo(7, -14, 8, -5, 13, 2);
        ctx.bezierCurveTo(15, 10, 8, 15, 0, 15);
        ctx.bezierCurveTo(-8, 15, -15, 10, -13, 2);
        ctx.bezierCurveTo(-8, -5, -7, -14, 0, -15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e8f7b0';
        ctx.beginPath();
        ctx.ellipse(-4.5, 2, 2.5, 4.5, -0.3, 0, Math.PI * 2);
        ctx.fill();
        this.drawCuteFace(ctx, 0, 4, 3.8);
      } else if (type === 'haneulma') {
        // 26. 진안 하늘마 — 구름 위를 떠다니는 보랏빛 하트 하늘마
        const fl = Math.sin(time * 3.8) * 2.2;
        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        ctx.beginPath();
        ctx.arc(-7, 10, 5, 0, Math.PI * 2);
        ctx.arc(0, 11, 6, 0, Math.PI * 2);
        ctx.arc(7, 10, 5, 0, Math.PI * 2);
        ctx.fill();
        const g = ctx.createRadialGradient(-4, -5 + fl, 2, 0, -1 + fl, 14);
        g.addColorStop(0, '#c8a6e8');
        g.addColorStop(0.55, '#7e52a8');
        g.addColorStop(1, '#442466');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#2d1447';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, 10 + fl);
        ctx.bezierCurveTo(-14, 2 + fl, -15, -12 + fl, -5, -13 + fl);
        ctx.quadraticCurveTo(0, -9 + fl, 5, -13 + fl);
        ctx.bezierCurveTo(15, -12 + fl, 14, 2 + fl, 0, 10 + fl);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        this.drawCuteFace(ctx, 0, -2 + fl, 3.8);
      } else if (type === 'reishi') {
        // 27. 진안 영지버섯 — 옻칠 광택 적갈색 영지 갓 + 황금 생장 테두리
        ctx.fillStyle = '#5e2310';
        roundRectPath(ctx, -4.5, 0, 9, 14, 3);
        ctx.fill();
        const caps = tier >= 1 ? [[-8, 0, 10], [8, 0, 10], [0, -8, 13]] : [[0, -6, 14]];
        for (const [cx, cy, cr] of caps) {
          const rg = ctx.createRadialGradient(cx - 2, cy - 3, 1, cx, cy, cr);
          rg.addColorStop(0, '#e85d2a');
          rg.addColorStop(0.65, '#9c2b12');
          rg.addColorStop(0.88, '#ffd466');
          rg.addColorStop(1, '#fff3bf');
          ctx.fillStyle = rg;
          ctx.strokeStyle = '#5c1808';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(cx, cy, cr, cr * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (type === 'spa') {
        // 28. 진안홍삼스파 — 편백나무 온천탕 + 붉은 홍삼탕 + 상승 온천 김
        ctx.fillStyle = '#b57b42';
        ctx.strokeStyle = '#633c18';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 4, 17.5, 11.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const wg = ctx.createRadialGradient(-3, 2, 2, 0, 4, 14);
        wg.addColorStop(0, '#ffc078');
        wg.addColorStop(0.6, '#f76707');
        wg.addColorStop(1, '#b83c08');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.ellipse(0, 3.5, 13.5, 8.2, 0, 0, Math.PI * 2);
        ctx.fill();
        // 상승하는 온천 수증기
        for (let i = -1; i <= 1; i++) {
          const rise = (time * 18 + (i + 2) * 8) % 22;
          ctx.strokeStyle = `rgba(255, 248, 232, ${Math.max(0, 0.85 - rise / 24)})`;
          ctx.lineWidth = 2.1;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(i * 6.5, -2 - rise * 0.6);
          ctx.quadraticCurveTo(i * 6.5 + 3, -7 - rise * 0.8, i * 6.5 - 1, -12 - rise);
          ctx.stroke();
        }
        if (tier >= 1) {
          // Lv.3+ 은신해제 청옥 온천 등불
          ctx.fillStyle = '#48d1ff';
          ctx.strokeStyle = '#0c5c7a';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, -16, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (type === 'doltab') {
        // 29. 마이산 돌탑 — 천연석 적층 원뿔 돌탑 + 회전 시간정지 룬
        const layers = [
          { w: 28, h: 7, oy: 10 },
          { w: 22, h: 6.5, oy: 4 },
          { w: 16.5, h: 6, oy: -2 },
          { w: 11.5, h: 5.5, oy: -8 },
          { w: 7, h: 5, oy: -13 },
        ];
        layers.forEach((l, i) => {
          ctx.fillStyle = i % 2 === 0 ? '#a8a296' : '#c7c0b2';
          ctx.strokeStyle = '#5c554a';
          ctx.lineWidth = 1.4;
          roundRectPath(ctx, -l.w / 2, l.oy - l.h / 2, l.w, l.h, 3);
          ctx.fill();
          ctx.stroke();
        });
        // 공전하는 청옥-황금 결계 룬
        for (let i = 0; i < (tier === 2 ? 4 : 2); i++) {
          const a = time * 2.6 + (i * Math.PI * 2) / (tier === 2 ? 4 : 2);
          ctx.fillStyle = i % 2 === 0 ? '#66e3ff' : '#ffd541';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 18, -2 + Math.sin(a) * 8, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (type === 'yongdam') {
        // 30. 용담호 용 — 똬리를 튼 청룡 + 황금 여의주 + 물보라 소용돌이
        ctx.strokeStyle = '#1b6ca8';
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 2, 12.5, 0.3, Math.PI * 1.75);
        ctx.stroke();
        ctx.strokeStyle = '#56c2f5';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 2, 12.5, 0.4, Math.PI * 1.65);
        ctx.stroke();
        // 용 머리
        ctx.fillStyle = '#1f7ec4';
        ctx.strokeStyle = '#0e3c61';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(2, -9, 9.5, 7, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 황금 뿔 + 눈
        ctx.strokeStyle = '#ffd541';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-2, -14);
        ctx.lineTo(-6, -21);
        ctx.moveTo(4, -14);
        ctx.lineTo(8, -21);
        ctx.stroke();
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.arc(6, -10, 2.1, 0, Math.PI * 2);
        ctx.fill();
        // 중앙 여의주
        const orbY = 3 + Math.sin(time * 4.5) * 1.8;
        ctx.fillStyle = '#ffe066';
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, orbY, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // 폴백 안전장치 (참나무 표고 등 레거시 타입 대응 — 이모지 없음)
        ctx.fillStyle = '#fff3e2';
        ctx.strokeStyle = '#8c6b50';
        ctx.lineWidth = 1.8;
        roundRectPath(ctx, -9, -1, 18, 15, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#9c6234';
        ctx.beginPath();
        ctx.arc(0, -2, 15.5, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        this.drawCuteFace(ctx, 0, 6, 3.8);
      }
    }

    // ③ 타겟 방향 회전 무기/발사 파츠 + Lv.3~4 쌍열/강화 + Lv.5~6 황금 장식 + 반동/포구 섬광
    drawTowerWeapon(ctx, type, level, angle, recoil, time) {
      // 비전투(농장/풍물/영지/스파/돌탑/용담호) 타워는 무기 포신 대신 고유 오라 모션 사용
      if (
        type === 'farm' ||
        type === 'support' ||
        type === 'reishi' ||
        type === 'spa' ||
        type === 'doltab' ||
        type === 'yongdam'
      ) {
        return;
      }

      const tier = level >= 4 ? 2 : level >= 2 ? 1 : 0;
      const kick = recoil * 5.2;

      ctx.save();
      ctx.rotate(angle);

      const isCannon = type === 'apple' || type === 'strawberry' || type === 'tomato' || type === 'omija';
      const isMortar = type === 'watermelon' || type === 'persimmon' || type === 'melon';
      const isMeleeLance = type === 'pig' || type === 'hanwoo' || type === 'deodeok';
      const isBowRail =
        type === 'chili' || type === 'celadon' || type === 'geumcheok' || type === 'cheongsilbae' || type === 'haneulma';

      if (isCannon) {
        // 포탑 발사관 (Lv.1~2 단열 · Lv.3~4 쌍열 포신 · Lv.5~6 황금 테두리 중포신)
        const baseX = 9 - kick;
        const barrelFill = tier === 2 ? '#ffd24c' : tier === 1 ? '#8fa1b5' : '#6c757d';
        const barrelStroke = tier === 2 ? '#7a4900' : '#2f3640';
        ctx.fillStyle = barrelFill;
        ctx.strokeStyle = barrelStroke;
        ctx.lineWidth = 1.4;
        if (tier >= 1) {
          // 쌍열 포신
          roundRectPath(ctx, baseX, -5.8, 12.5, 4.4, 2);
          ctx.fill();
          ctx.stroke();
          roundRectPath(ctx, baseX, 1.4, 12.5, 4.4, 2);
          ctx.fill();
          ctx.stroke();
        } else {
          roundRectPath(ctx, baseX, -3.2, 11.5, 6.4, 2.5);
          ctx.fill();
          ctx.stroke();
        }
        // 포구 섬광(Muzzle Flash)
        if (recoil > 0.42) {
          this.drawMuzzleFlash(ctx, baseX + 14.5, 0, '#ffe066', '#ff6b4a', recoil);
        }
      } else if (isMortar) {
        // 광역 박격포 튜브
        const baseX = 8 - kick * 1.1;
        ctx.fillStyle = tier === 2 ? '#e6a825' : '#586370';
        ctx.strokeStyle = '#252b33';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(baseX, -5);
        ctx.lineTo(baseX + 12, -7.5);
        ctx.lineTo(baseX + 12, 7.5);
        ctx.lineTo(baseX, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (tier >= 1) {
          ctx.fillStyle = tier === 2 ? '#fff0a6' : '#aeb9c7';
          ctx.fillRect(baseX + 8.5, -7, 2.5, 14);
        }
        if (recoil > 0.42) {
          this.drawMuzzleFlash(ctx, baseX + 15, 0, '#a6f09c', '#ffe066', recoil * 1.15);
        }
      } else if (isMeleeLance) {
        // 근접/관통 돌격 창·도끼·드릴 (공격 시 전방으로 찌르기 돌진!)
        const thrust = recoil * 7.5;
        const baseX = 8 + thrust;
        ctx.strokeStyle = tier === 2 ? '#d98a12' : '#5c3c1e';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(baseX - 4, 0);
        ctx.lineTo(baseX + 11, 0);
        ctx.stroke();
        // 창날 / 황금 도끼날
        ctx.fillStyle = tier === 2 ? '#ffd541' : '#d0dae5';
        ctx.strokeStyle = tier === 2 ? '#784600' : '#3a4654';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(baseX + 18, 0);
        ctx.lineTo(baseX + 9, -5.5);
        ctx.lineTo(baseX + 11, 0);
        ctx.lineTo(baseX + 9, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (recoil > 0.45) {
          this.drawMuzzleFlash(ctx, baseX + 18, 0, '#ffffff', '#ff922b', recoil);
        }
      } else if (isBowRail) {
        // 명사수 활 / 청자·금척 레일 보우
        const baseX = 10 - kick * 0.7;
        ctx.strokeStyle = tier === 2 ? '#ffd541' : tier === 1 ? '#58c4b0' : '#a86428';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(baseX, 0, 9.5, -0.95, 0.95);
        ctx.stroke();
        // 시위
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(baseX + Math.cos(-0.95) * 9.5, Math.sin(-0.95) * 9.5);
        ctx.lineTo(baseX - kick * 0.8, 0);
        ctx.lineTo(baseX + Math.cos(0.95) * 9.5, Math.sin(0.95) * 9.5);
        ctx.stroke();
        if (recoil > 0.42) {
          this.drawMuzzleFlash(ctx, baseX + 11, 0, '#fff394', '#ff5938', recoil);
        }
      } else {
        // 원소/대공/은신 감지 회전 오브·마법 포구 (redginseng, balloonflower, windcave, unilam, perilla, gubong, seongsu, cherryroad, flower)
        const orbX = 16 - kick * 0.8;
        const orbCol =
          type === 'windcave'
            ? '#74e8ff'
            : type === 'cherryroad' || type === 'flower'
              ? '#ff9ec4'
              : type === 'perilla' || type === 'seongsu'
                ? '#7ef282'
                : type === 'balloonflower'
                  ? '#c49eff'
                  : '#ffe052';
        ctx.fillStyle = orbCol;
        ctx.strokeStyle = tier === 2 ? '#ffffff' : 'rgba(40, 30, 20, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(orbX, 0, tier === 2 ? 5.2 : 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (tier >= 1) {
          ctx.strokeStyle = orbCol;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(orbX, 0, 7.2 + Math.sin(time * 6) * 0.8, -0.8, 0.8);
          ctx.stroke();
        }
        if (recoil > 0.42) {
          this.drawMuzzleFlash(ctx, orbX + 5, 0, '#ffffff', orbCol, recoil);
        }
      }

      ctx.restore();
    }

    drawMuzzleFlash(ctx, x, y, innerCol, outerCol, intensity) {
      const r = 6.5 + intensity * 6;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = Math.min(1, intensity * 1.35);
      ctx.fillStyle = outerCol;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? r : r * 0.42;
        const a = (i * Math.PI) / 4;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = innerCol;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawCuteFace(ctx, cx, cy, eyeDist) {
      ctx.fillStyle = '#2d241d';
      ctx.beginPath();
      ctx.arc(cx - eyeDist, cy, 2.1, 0, Math.PI * 2);
      ctx.arc(cx + eyeDist, cy, 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(cx - eyeDist - 0.7, cy - 0.7, 0.8, 0, Math.PI * 2);
      ctx.arc(cx + eyeDist - 0.7, cy - 0.7, 0.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 125, 146, 0.55)';
      ctx.beginPath();
      ctx.arc(cx - eyeDist - 2.4, cy + 2.5, 2.2, 0, Math.PI * 2);
      ctx.arc(cx + eyeDist + 2.4, cy + 2.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 비행 몬스터 공중 부유 높이·풍선 좌표 계산 (렌더러 & 격추 이펙트 단일 기준)
    getFlyingBalloonMetrics(e, time) {
      const phase = typeof e.balloonPhase === 'number' ? e.balloonPhase : (e.seed || 0);
      const hoverWave = Math.sin(time * 4.4 + phase);
      const flyLift = 21 + hoverWave * 3.5; // 바닥 기준 -17.5 ~ -24.5px 부드러운 호버링
      const bodyY = e.y - flyLift;
      const isBoss = Boolean(e.isBoss);
      const isEliteTier = Boolean(isBoss || (e.def && e.def.isElite) || (e.maxHp >= 280));

      // 이동 방향 반대쪽으로 미세하게 끌리며 좌우 ±2.6px 살랑거림
      const trailX = (e.facingLeft ? 1 : -1) * 3.0;
      const swayX = Math.sin(time * 3.2 + phase * 1.37) * 2.6;
      const balloonBob = Math.sin(time * 4.4 + phase - 0.55) * 1.4;
      const anchorX = e.x;
      const anchorY = bodyY - e.radius * 0.62;

      const balloons = [];
      if (isEliteTier) {
        // 정예·고체력·보스 비행 몬스터: 살짝 더 큰 보라/황금 2개 묶음 풍선
        const rx = isBoss ? 11.0 : 9.0;
        const ry = isBoss ? 13.4 : 11.0;
        const spread = isBoss ? 10.5 : 8.2;
        const baseY = bodyY - e.radius - (isBoss ? 29 : 24) + balloonBob;
        balloons.push({
          x: e.x + trailX + swayX - spread,
          y: baseY - 1.5,
          rx,
          ry,
          tilt: -0.17 + swayX * 0.018,
          color: '#9b51e0',
          stroke: '#3c1366',
          knotColor: '#7b32c2',
        });
        balloons.push({
          x: e.x + trailX + swayX + spread,
          y: baseY + 1.2,
          rx,
          ry,
          tilt: 0.17 + swayX * 0.018,
          color: '#ffbe26',
          stroke: '#784700',
          knotColor: '#de9500',
        });
      } else {
        // 일반 비행 몬스터: 배경·체력바와 확실히 구분되는 선명한 빨강/노랑 풍선 1개
        const useYellow = Math.floor(Math.abs(phase) * 10) % 2 === 1;
        const rx = 8.2;
        const ry = 10.2;
        balloons.push({
          x: e.x + trailX + swayX,
          y: bodyY - e.radius - 23 + balloonBob,
          rx,
          ry,
          tilt: (trailX + swayX) * 0.028,
          color: useYellow ? '#ffd426' : '#ff3b5c',
          stroke: useYellow ? '#784e00' : '#6e0d20',
          knotColor: useYellow ? '#e0a500' : '#d61c3f',
        });
      }

      let topY = bodyY - e.radius - 24;
      for (const b of balloons) {
        const bt = b.y - b.ry;
        if (bt < topY) topY = bt;
      }

      return {
        phase,
        hoverWave,
        flyLift,
        bodyY,
        isEliteTier,
        anchorX,
        anchorY,
        balloons,
        topY,
      };
    }

    // 절차적 Canvas 풍선 & 살짝 휘어진 연결 줄 렌더링 (경량 연산 · 다수 물량 60fps 유지)
    drawBalloonBundle(ctx, e, time, metrics) {
      const { anchorX, anchorY, balloons } = metrics;

      // 1) 연결 줄 (몬스터 상단 중심 → 풍선 하단 매듭, 살짝 휘어진 곡선)
      ctx.strokeStyle = 'rgba(74, 86, 104, 0.68)';
      ctx.lineWidth = 1.25;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < balloons.length; i++) {
        const b = balloons[i];
        const knotX = b.x - Math.sin(b.tilt) * (b.ry + 1.5);
        const knotY = b.y + Math.cos(b.tilt) * (b.ry + 1.5);
        const ctrlX = (anchorX + knotX) * 0.5 + (b.x - anchorX) * 0.25;
        const ctrlY = (anchorY + knotY) * 0.5 + 2.2;
        ctx.moveTo(anchorX, anchorY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, knotX, knotY);
      }
      ctx.stroke();

      // 2) 물방울/타원형 풍선 본체 + 하단 삼각형 매듭 + 좌측 상단 흰색 반사광
      for (let i = 0; i < balloons.length; i++) {
        const b = balloons[i];
        const rx = b.rx;
        const ry = b.ry;

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.tilt);

        // 하단 작은 삼각형 매듭
        ctx.fillStyle = b.knotColor;
        ctx.strokeStyle = b.stroke;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, ry - 0.6);
        ctx.lineTo(-2.4, ry + 3.2);
        ctx.lineTo(2.4, ry + 3.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 풍선 본체 (상단은 둥글고 하단은 매듭 쪽으로 살짝 모이는 물방울 타원)
        ctx.fillStyle = b.color;
        ctx.strokeStyle = b.stroke;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(0, ry);
        ctx.bezierCurveTo(-rx * 0.96, ry * 0.55, -rx * 1.06, -ry * 0.45, 0, -ry);
        ctx.bezierCurveTo(rx * 1.06, -ry * 0.45, rx * 0.96, ry * 0.55, 0, ry);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 좌측 상단 광택 반사광 (작은 흰색 타원 + 포인트)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.76)';
        ctx.beginPath();
        ctx.ellipse(-rx * 0.36, -ry * 0.34, rx * 0.24, ry * 0.30, -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.arc(-rx * 0.14, -ry * 0.64, Math.max(1.0, rx * 0.12), 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    // 격추된 비행 몬스터의 빠른 추락 & 페이드아웃 연출 (0.24초 · 시각 전용)
    drawFallingEnemy(ctx, f, time) {
      const t = Math.min(1, Math.max(0, 1 - f.life / f.maxLife));
      const fallEase = t * t; // 중력 가속 낙하
      const curY = f.startY + (f.groundY - f.startY) * fallEase;
      const alpha = Math.max(0, 1 - t * t * 0.95);
      if (alpha <= 0.01) return;

      ctx.save();
      ctx.globalAlpha = alpha;

      // 바닥 그림자 (떨어지며 본체와 가까워지고 함께 페이드아웃)
      ctx.fillStyle = 'rgba(24, 30, 26, 0.32)';
      ctx.beginPath();
      const shScale = 0.56 + fallEase * 0.28;
      ctx.ellipse(f.x + 2, f.groundY + f.radius * 0.72, f.radius * shScale, f.radius * (0.24 + fallEase * 0.10), 0, 0, Math.PI * 2);
      ctx.fill();

      // 본체 회전 추락
      ctx.translate(f.x, curY);
      if (f.facingLeft) ctx.scale(-1, 1);
      ctx.rotate(f.spinDir * t * 0.95);
      const shrink = 1 - t * 0.14;
      ctx.scale(shrink, shrink);
      this.drawEnemyBody(ctx, f, time, 0, t < 0.22);

      ctx.restore();
    }

    drawEnemy(ctx, e, time) {
      const strideRate = e.type === 'hopper' ? 11 : e.isBoss ? 4.8 : 8.5;
      const stride = Math.sin(time * strideRate + e.seed);
      const hop = e.flying ? 0 : Math.abs(stride) * (e.type === 'hopper' ? 8.5 : e.isBoss ? 2.4 : 3.2);
      const wobble = e.flying ? 0 : stride * (e.isBoss ? 0.05 : 0.08);
      const flyMetrics = e.flying ? this.getFlyingBalloonMetrics(e, time) : null;
      const x = e.x;
      const y = e.flying ? flyMetrics.bodyY : e.y - hop;

      // 보스 전용 바닥 진동 파장 (걸음마다 퍼져나가는 충격 파동)
      if (e.isBoss) {
        const waveP = (time * 1.45 + e.seed) % 1;
        const style = e.def.bossStyle || 'storm';
        const waveCol =
          style === 'molten'
            ? '255, 112, 42'
            : style === 'fallen'
              ? '102, 232, 255'
              : '165, 132, 240';
        ctx.save();
        ctx.strokeStyle = `rgba(${waveCol}, ${(1 - waveP) * 0.52})`;
        ctx.lineWidth = 2.4 * (1 - waveP * 0.5);
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + e.radius * 0.65, e.radius * (0.9 + waveP * 1.05), e.radius * (0.38 + waveP * 0.44), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 보스 기절 충격파 예고 링
      if (e.isBoss && e.stunTelegraph > 0) {
        const progress = 1 - e.stunTelegraph / 0.85;
        const maxR = e.def.stunRadius || 165;
        ctx.save();
        ctx.fillStyle = `rgba(148, 86, 224, ${0.08 + progress * 0.16})`;
        ctx.strokeStyle = `rgba(255, 214, 68, ${0.55 + progress * 0.4})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, maxR * Math.max(0.2, progress), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 은신(Hidden) 침입자: 바닥과 주변을 감싸는 어두운 그림자 안개 오라
      if (e.hidden) {
        ctx.save();
        const mistG = ctx.createRadialGradient(x, y, 2, x, y, e.radius * 1.75);
        mistG.addColorStop(0, 'rgba(38, 46, 82, 0.36)');
        mistG.addColorStop(0.6, 'rgba(72, 92, 156, 0.22)');
        mistG.addColorStop(1, 'rgba(38, 46, 82, 0)');
        ctx.fillStyle = mistG;
        ctx.beginPath();
        ctx.arc(x, y, e.radius * 1.75, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 3; i++) {
          const a = time * 2.8 + e.seed + (i * Math.PI * 2) / 3;
          ctx.fillStyle = 'rgba(130, 168, 255, 0.42)';
          ctx.beginPath();
          ctx.ellipse(x + Math.cos(a) * (e.radius + 4), y + Math.sin(a) * (e.radius * 0.55), 5.5, 2.8, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.save();
      if (e.hidden) {
        ctx.globalAlpha = 0.54;
      }

      // 2.5D 지면 그림자 (비행 적은 실제 경로 바닥에 작고 연하게 분리 렌더링)
      if (e.flying) {
        const shBreath = 1 - flyMetrics.hoverWave * 0.06;
        ctx.fillStyle = 'rgba(24, 30, 26, 0.34)';
        ctx.beginPath();
        ctx.ellipse(e.x + 2, e.y + e.radius * 0.72, e.radius * 0.56 * shBreath, e.radius * 0.24 * shBreath, 0, 0, Math.PI * 2);
        ctx.fill();

        // 풍선 & 연결 줄 (몬스터 등/머리 뒤에서 자연스럽게 올라가도록 본체 직전 드로잉)
        this.drawBalloonBundle(ctx, e, time, flyMetrics);
      } else {
        ctx.fillStyle = 'rgba(26, 36, 20, 0.28)';
        ctx.beginPath();
        ctx.ellipse(e.x + 2, e.y + e.radius * 0.72, e.radius * 0.92, e.radius * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.translate(x, y);
      if (e.facingLeft) ctx.scale(-1, 1);
      ctx.rotate(wobble);

      const flash = e.hitFlash > 0;
      this.drawEnemyBody(ctx, e, time, stride, flash);

      ctx.restore();

      // 상태 이상 링 (둔화 / 화상 / 기절 / 은신 해제)
      if (e.decamoed && !e.hidden) {
        ctx.strokeStyle = 'rgba(56, 200, 255, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(x, y, e.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (e.slowTimer > 0) {
        ctx.strokeStyle = 'rgba(82, 196, 255, 0.88)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(x, y, e.radius + 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (e.burnTimer > 0) {
        ctx.strokeStyle = 'rgba(255, 115, 45, 0.92)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(x, y, e.radius + 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (e.stunTimer > 0) {
        for (let i = 0; i < 3; i++) {
          const a = time * 6 + (i * Math.PI * 2) / 3;
          ctx.fillStyle = '#ffe04d';
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * 12, y - e.radius - 6 + Math.sin(a) * 4, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 특수 속성 배지 목록 계산
      const badges = [];
      if (e.hidden) badges.push({ text: '👻은신', bg: '#455a8a', fg: '#e3f4ff' });
      else if (e.decamoed) badges.push({ text: '👁️해제', bg: '#1e88b5', fg: '#ffffff' });
      if (e.lead) badges.push({ text: '⚙️강철', bg: '#3e4652', fg: '#ffe082' });
      if (e.flying) badges.push({ text: '🎈비행', bg: '#2582c4', fg: '#ffffff' });
      if (e.armorShredded > 0) {
        badges.push({ text: `💔${Math.round(e.defense * 100)}%`, bg: '#b85a1c', fg: '#fff3d1' });
      } else if (e.defense > 0) {
        badges.push({ text: `🛡️${Math.round(e.defense * 100)}%`, bg: '#496387', fg: '#e8f1ff' });
      }
      if (e.aoeResist > 0 || (e.def && e.def.aoeResist > 0)) {
        badges.push({ text: '🛡️폭저', bg: '#7c3f00', fg: '#ffe8a3' });
      }
      if (e.def && e.def.isBreaker) badges.push({ text: '💥분열', bg: '#b85d19', fg: '#fff4d6' });

      const showBar = e.hp < e.maxHp || e.isBoss || badges.length > 0;
      if (showBar) {
        const ratio = Math.max(0, e.hp / e.maxHp);
        if (e.isBoss) {
          // 보스 전용 화려한 체력바 (비행 보스는 풍선 상단 위로 겹침 방지)
          const bw = 92;
          const bh = 9;
          const bx = x - bw / 2;
          const by = e.flying ? flyMetrics.topY - 22 : y - e.radius - 46;
          ctx.save();
          // 보스 이름표
          ctx.fillStyle = 'rgba(22, 14, 36, 0.82)';
          roundRectPath(ctx, bx - 4, by - 14, bw + 8, 13, 5);
          ctx.fill();
          ctx.fillStyle = '#ffe066';
          ctx.font = '800 9px "Noto Sans KR", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`👑 ${e.def.name}`, x, by - 4.5);

          ctx.fillStyle = 'rgba(28, 18, 34, 0.85)';
          ctx.strokeStyle = '#ffd541';
          ctx.lineWidth = 1.6;
          roundRectPath(ctx, bx - 1.5, by - 1.5, bw + 3, bh + 3, 4);
          ctx.fill();
          ctx.stroke();

          const hpG = ctx.createLinearGradient(bx, by, bx + bw, by);
          hpG.addColorStop(0, '#ff4d6d');
          hpG.addColorStop(0.5, '#ff922b');
          hpG.addColorStop(1, '#ffd43b');
          ctx.fillStyle = hpG;
          roundRectPath(ctx, bx, by, bw * ratio, bh, 3);
          ctx.fill();
          ctx.restore();
        } else {
          const bw = 32;
          const bh = 4.5;
          const bx = x - bw / 2;
          // 비행 몬스터는 체력바·배지를 풍선 꼭대기 위쪽에 배치해 겹침 방지
          const by = e.flying ? flyMetrics.topY - 12 : y - e.radius - 14;
          ctx.fillStyle = 'rgba(45, 36, 28, 0.58)';
          roundRectPath(ctx, bx - 1, by - 1, bw + 2, bh + 2, 3);
          ctx.fill();
          ctx.fillStyle = ratio > 0.5 ? '#66d964' : ratio > 0.25 ? '#ffc947' : '#ff6675';
          roundRectPath(ctx, bx, by, bw * ratio, bh, 2.5);
          ctx.fill();

          // [폭발 저항(중장갑)] 체력바 좌측 미니 방패 아이콘
          if (e.aoeResist > 0 || (e.def && e.def.aoeResist > 0)) {
            ctx.save();
            ctx.font = '700 10px "Noto Sans KR", sans-serif';
            ctx.textAlign = 'right';
            ctx.fillText('🛡️', bx - 2.5, by + 5.5);
            ctx.restore();
          }

          // 체력바 바로 옆에 속성 미니 배지 렌더링
          if (badges.length > 0) {
            ctx.save();
            ctx.font = '800 8.5px "Noto Sans KR", sans-serif';
            ctx.textAlign = 'left';
            let curX = bx + bw + 4;
            const badgeY = by - 4;
            for (const b of badges) {
              const tw = ctx.measureText(b.text).width + 7;
              ctx.fillStyle = b.bg;
              roundRectPath(ctx, curX, badgeY, tw, 12, 4);
              ctx.fill();
              ctx.fillStyle = b.fg;
              ctx.fillText(b.text, curX + 3.5, badgeY + 9);
              curX += tw + 2;
            }
            ctx.restore();
          }
        }
      }
    }

    drawEnemyBody(ctx, e, time, stride, flash) {
      const legSwing = stride * 4.2;
      const customEnemySpr = this.assets ? this.assets.getEnemyImage(e.type) : null;

      if (customEnemySpr) {
        const size = e.radius * (e.isBoss ? 2.7 : 2.55);
        drawSpriteFitted(ctx, customEnemySpr, 0, -2, size, size);
        if (flash) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.beginPath();
          ctx.arc(0, -2, e.radius * 0.95, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (e.type === 'caterpillar') {
        // 사과밭 애벌레 — 꿈틀거리는 마디 몸체 + 움직이는 다리 + 더듬이
        const w = Math.sin(time * 10 + e.seed) * 2.2;
        ctx.strokeStyle = '#2d611a';
        ctx.lineWidth = 2;
        for (const fx of [-10, -2, 6]) {
          ctx.beginPath();
          ctx.moveTo(fx, 6);
          ctx.lineTo(fx + Math.sin(time * 12 + fx) * 2.5, 11);
          ctx.stroke();
        }
        [-11, -2, 8].forEach((ox, idx) => {
          const gy = idx === 1 ? -w : w * 0.6;
          const r = idx === 2 ? 9.5 : 8;
          const cg = ctx.createRadialGradient(ox - 2, gy - 3, 1, ox, gy, r);
          cg.addColorStop(0, flash ? '#ffffff' : '#b2f279');
          cg.addColorStop(0.65, flash ? '#ffffff' : '#65c443');
          cg.addColorStop(1, '#36781f');
          ctx.fillStyle = cg;
          ctx.strokeStyle = '#265715';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(ox, gy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        // 더듬이 & 눈
        ctx.strokeStyle = '#2d611a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(10, -8);
        ctx.quadraticCurveTo(14, -14, 17, -12);
        ctx.stroke();
        ctx.fillStyle = '#1b2615';
        ctx.beginPath();
        ctx.arc(11.5, -1, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'hopper') {
        // 고원 메뚜기 — 접히는 도약 다리 + 반투명 날개 + 더듬이
        ctx.fillStyle = 'rgba(225, 255, 210, 0.65)';
        ctx.beginPath();
        ctx.ellipse(-2, -6 - Math.abs(stride) * 2, 10, 3.6, -0.35, 0, Math.PI * 2);
        ctx.fill();
        const hg = ctx.createLinearGradient(-12, -8, 12, 8);
        hg.addColorStop(0, flash ? '#ffffff' : '#c6f06e');
        hg.addColorStop(1, flash ? '#ffffff' : '#6ea828');
        ctx.fillStyle = hg;
        ctx.strokeStyle = '#395e12';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 8.5, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 도약 뒷다리
        ctx.strokeStyle = '#395e12';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-2, 2);
        ctx.lineTo(-9, -8 - stride * 2);
        ctx.lineTo(-15 + legSwing * 0.4, 8);
        ctx.stroke();
        ctx.fillStyle = '#1d290c';
        ctx.beginPath();
        ctx.arc(8.5, -2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'boar') {
        // 강철 멧돼지 — 움직이는 발굽 + 리벳 박힌 강철 투구 & 어깨 방패 장갑!
        // 움직이는 네 다리
        ctx.strokeStyle = '#3b2419';
        ctx.lineWidth = 3.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-8, 8);
        ctx.lineTo(-9 - legSwing, 15);
        ctx.moveTo(7, 8);
        ctx.lineTo(8 + legSwing, 15);
        ctx.stroke();

        const bg = ctx.createRadialGradient(-4, -4, 2, 0, 1, 17);
        bg.addColorStop(0, flash ? '#ffffff' : '#a87860');
        bg.addColorStop(0.65, flash ? '#ffffff' : '#7a503c');
        bg.addColorStop(1, '#472c1f');
        ctx.fillStyle = bg;
        ctx.strokeStyle = '#331d14';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 1, 16.5, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 장갑 강철 투구 + 리벳 방패판 (e.defense > 0 시각 직관화)
        const armGrad = ctx.createLinearGradient(-10, -13, 12, 4);
        armGrad.addColorStop(0, '#ced8e3');
        armGrad.addColorStop(0.5, '#7c8b9c');
        armGrad.addColorStop(1, '#424c59');
        ctx.fillStyle = armGrad;
        ctx.strokeStyle = '#252b33';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(1, -2, 13.5, Math.PI * 1.05, Math.PI * 1.98);
        ctx.lineTo(9, 4);
        ctx.lineTo(-10, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 방패 리벳
        ctx.fillStyle = '#eef4fa';
        for (const [rx, ry] of [[-7, -4], [0, -7], [7, -4]]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        // 어금니 + 붉은 눈
        ctx.fillStyle = '#fff9e6';
        ctx.beginPath();
        ctx.moveTo(11, 5);
        ctx.lineTo(19, -2);
        ctx.lineTo(15, 7);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ff5959';
        ctx.beginPath();
        ctx.arc(10, -1.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'magpie') {
        // 비행 곶감 까치 — 퍼덕이는 날개 + 꼬리깃 + 짙은 남빛 깃털
        const flap = Math.sin(time * 22 + e.seed) * 7;
        // 꼬리 깃털
        ctx.fillStyle = '#232e42';
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-22, -4);
        ctx.lineTo(-20, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = flash ? '#ffffff' : '#324059';
        ctx.strokeStyle = '#151c29';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.ellipse(0, 0, 13.5, 9.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(2, 4, 8.2, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // 퍼덕이는 날개
        ctx.fillStyle = '#202b3d';
        ctx.strokeStyle = '#d4e2f5';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(-2, -6 + flap * 0.55, 10.5, 4.5, -0.35 + flap * 0.04, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffb82e';
        ctx.beginPath();
        ctx.moveTo(12, -2.2);
        ctx.lineTo(20, 0);
        ctx.lineTo(12, 3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(8, -2.5, 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'mistSlime' || e.type === 'miniMist') {
        // 은신 물안개 슬라임 — 유령빛 반투명 젤리 + 내부 기포
        const r = e.radius;
        const squish = Math.sin(time * 7.5 + e.seed) * 0.11;
        ctx.scale(1 + squish, 1 - squish);
        const sg = ctx.createRadialGradient(-r * 0.25, -r * 0.3, 2, 0, 0, r);
        sg.addColorStop(0, flash ? '#ffffff' : '#d2f6ff');
        sg.addColorStop(0.55, flash ? '#ffffff' : (e.type === 'mistSlime' ? '#58bfe8' : '#8edfff'));
        sg.addColorStop(1, '#266894');
        ctx.fillStyle = sg;
        ctx.strokeStyle = '#1b4a6e';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 2, r, Math.PI, 0);
        ctx.quadraticCurveTo(r, r * 0.78, 0, r * 0.78);
        ctx.quadraticCurveTo(-r, r * 0.78, -r, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.62)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.32, -r * 0.25, r * 0.25, r * 0.14, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#102d42';
        ctx.beginPath();
        ctx.arc(r * 0.18, 0, r * 0.14, 0, Math.PI * 2);
        ctx.arc(r * 0.52, 0, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'ironBeetle') {
        // 무쇠 장수풍뎅이 (납/중장갑) — 움직이는 철제 다리 + 볼트 리벳 장갑 등딱지 + 강철 뿔
        ctx.strokeStyle = '#252b33';
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        for (const [lx, ph] of [[-9, 0], [0, 1.5], [8, 3]]) {
          ctx.beginPath();
          ctx.moveTo(lx, 8);
          ctx.lineTo(lx + Math.sin(time * 9 + ph) * 3.5, 15.5);
          ctx.stroke();
        }
        const ig = ctx.createLinearGradient(-16, -13, 16, 14);
        ig.addColorStop(0, flash ? '#ffffff' : '#96a5b8');
        ig.addColorStop(0.5, flash ? '#ffffff' : '#535e6e');
        ig.addColorStop(1, '#262d38');
        ctx.fillStyle = ig;
        ctx.strokeStyle = '#181d24';
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.ellipse(0, 1, 17.5, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 장갑판 분할선 + 리벳 5개
        ctx.strokeStyle = 'rgba(24, 30, 38, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-14, 1);
        ctx.lineTo(14, 1);
        ctx.stroke();
        ctx.fillStyle = '#dce6f2';
        for (const [rx, ry] of [[-10, -4], [0, -6], [9, -4], [-7, 6], [6, 6]]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        // 금속 광택 & 갈라진 장수풍뎅이 강철 뿔
        ctx.strokeStyle = '#b4c2d4';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(14, -1);
        ctx.lineTo(23, -8);
        ctx.moveTo(19, -5);
        ctx.lineTo(23, -2);
        ctx.stroke();
        ctx.fillStyle = '#ff5252';
        ctx.beginPath();
        ctx.arc(10.5, -2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'breaker' || e.type === 'miniBreaker') {
        // 마이산 바위 분열체 — 걸어가는 바위 골렘 다리 + 용암빛 분열 균열
        const r = e.radius;
        ctx.strokeStyle = '#474139';
        ctx.lineWidth = e.type === 'breaker' ? 4 : 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, r * 0.55);
        ctx.lineTo(-r * 0.45 - legSwing * 0.6, r * 0.95);
        ctx.moveTo(r * 0.4, r * 0.55);
        ctx.lineTo(r * 0.45 + legSwing * 0.6, r * 0.95);
        ctx.stroke();

        const bg = ctx.createLinearGradient(-r, -r, r, r);
        bg.addColorStop(0, flash ? '#ffffff' : '#bab2a2');
        bg.addColorStop(0.6, flash ? '#ffffff' : (e.type === 'breaker' ? '#857d70' : '#9e9587'));
        bg.addColorStop(1, '#4f4940');
        ctx.fillStyle = bg;
        ctx.strokeStyle = '#36312a';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(-r, 4);
        ctx.lineTo(-r * 0.72, -r * 0.85);
        ctx.lineTo(r * 0.2, -r);
        ctx.lineTo(r, -r * 0.3);
        ctx.lineTo(r * 0.85, r * 0.7);
        ctx.lineTo(-r * 0.6, r * 0.75);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (e.type === 'breaker') {
          ctx.strokeStyle = '#ffae38';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-4, -10);
          ctx.lineTo(1, 0);
          ctx.lineTo(-5, 9);
          ctx.moveTo(1, 0);
          ctx.lineTo(9, 4);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.arc(r * 0.35, -2, e.type === 'breaker' ? 2.9 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.isBoss) {
        // 거대 보스 전용 2.5D 벡터 스프라이트 (육중한 발걸음 + 뿔·갑주·견갑·왕관·오라)
        const style = e.def.bossStyle || 'storm';
        const palette = {
          storm: { hi: '#9c8ac2', body: '#5f4c85', dark: '#2d2047', armor: '#8c99ad', crown: '#ffd541', eye: '#ffe96b' },
          easy: { hi: '#8ca3cc', body: '#4b5e82', dark: '#222f47', armor: '#b8c7dc', crown: '#e2ecfa', eye: '#7ee2ff' },
          molten: { hi: '#ff7d3b', body: '#c93814', dark: '#5e1102', armor: '#4f3a36', crown: '#ffcf38', eye: '#fff394' },
          fallen: { hi: '#6a4b9c', body: '#2d1c47', dark: '#11071f', armor: '#3e4d66', crown: '#66f2ff', eye: '#70f5ff' },
        }[style] || { hi: '#9c8ac2', body: '#5f4c85', dark: '#2d2047', armor: '#8c99ad', crown: '#ffd541', eye: '#ffe96b' };

        const scale = e.radius / 25;
        ctx.scale(scale, scale);

        // 보스 발광 오라
        ctx.fillStyle =
          style === 'molten'
            ? 'rgba(255, 118, 42, 0.28)'
            : style === 'fallen'
              ? 'rgba(102, 232, 255, 0.24)'
              : 'rgba(148, 112, 230, 0.22)';
        ctx.beginPath();
        ctx.arc(0, -2, 31 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
        ctx.fill();

        // 육중한 보행 다리
        ctx.strokeStyle = palette.dark;
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-10, 14);
        ctx.lineTo(-11 - legSwing * 0.9, 24);
        ctx.moveTo(10, 14);
        ctx.lineTo(11 + legSwing * 0.9, 24);
        ctx.stroke();

        // 거대한 쌍 뿔
        ctx.strokeStyle = palette.crown;
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(-13, -15);
        ctx.quadraticCurveTo(-28, -24, -22, -35);
        ctx.moveTo(13, -15);
        ctx.quadraticCurveTo(28, -24, 22, -35);
        ctx.stroke();

        // 입체 본체
        const bossG = ctx.createRadialGradient(-6, -10, 4, 0, 0, 26);
        bossG.addColorStop(0, flash ? '#ffffff' : palette.hi);
        bossG.addColorStop(0.55, flash ? '#ffffff' : palette.body);
        bossG.addColorStop(1, palette.dark);
        ctx.fillStyle = bossG;
        ctx.strokeStyle = palette.dark;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(-12, 4, 15, 0, Math.PI * 2);
        ctx.arc(12, 4, 15, 0, Math.PI * 2);
        ctx.arc(0, -4, 19.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 중장갑 어깨 견갑 & 흉갑 리벳
        ctx.fillStyle = palette.armor;
        ctx.strokeStyle = palette.dark;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(-18, 2, 7.5, 9, -0.35, 0, Math.PI * 2);
        ctx.ellipse(18, 2, 7.5, 9, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        roundRectPath(ctx, -12, 6, 24, 10, 4);
        ctx.fill();
        ctx.stroke();

        // 제왕 왕관
        ctx.fillStyle = palette.crown;
        ctx.strokeStyle = palette.dark;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-12, -18);
        ctx.lineTo(-14, -31);
        ctx.lineTo(-4.5, -24);
        ctx.lineTo(0, -35);
        ctx.lineTo(4.5, -24);
        ctx.lineTo(14, -31);
        ctx.lineTo(12, -18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 번뜩이는 눈
        ctx.fillStyle = palette.eye;
        ctx.beginPath();
        ctx.arc(-6, -2, 4.2, 0, Math.PI * 2);
        ctx.arc(8, -2, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#140c1f';
        ctx.beginPath();
        ctx.arc(-5, -2, 2.0, 0, Math.PI * 2);
        ctx.arc(9, -2, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 방어 파쇄(Shred) 적용 시 갑옷 균열 표시
      if (e.armorShredded > 0) {
        ctx.strokeStyle = '#ff922b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-5, -6);
        ctx.lineTo(2, 0);
        ctx.lineTo(-3, 7);
        ctx.stroke();
      }
    }

    drawProjectiles(ctx, state) {
      for (const p of state.projectiles) {
        const ang = Math.atan2(p.vy || 0, p.vx || 1);
        const type = p.towerType;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);

        if (type === 'apple' || type === 'strawberry' || type === 'tomato' || type === 'omija') {
          // 과즙 스플래시 꼬리 궤적 + 광택 과육탄
          const col = type === 'omija' ? '#d6336c' : type === 'strawberry' ? '#ff4d79' : '#ef4c58';
          const trail = ctx.createLinearGradient(-18, 0, 2, 0);
          trail.addColorStop(0, 'rgba(255, 110, 120, 0)');
          trail.addColorStop(1, col);
          ctx.strokeStyle = trail;
          ctx.lineWidth = p.isCrit ? 5.2 : 3.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-16, 0);
          ctx.lineTo(0, 0);
          ctx.stroke();

          ctx.fillStyle = col;
          ctx.strokeStyle = '#fff5f5';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, 0, p.isCrit ? 6.2 : 5.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#5ec454';
          ctx.beginPath();
          ctx.arc(-2, -3.5, 2.1, 0, Math.PI * 2);
          ctx.fill();
        } else if (type === 'watermelon' || type === 'melon' || type === 'persimmon') {
          // 광역 과일 박격포탄 + 충격 꼬리
          const fill = type === 'persimmon' ? '#e87722' : type === 'melon' ? '#82c94b' : '#3ea34d';
          const rim = type === 'persimmon' ? '#fff0cc' : '#ff8091';
          ctx.strokeStyle = type === 'persimmon' ? 'rgba(245, 152, 56, 0.45)' : 'rgba(116, 224, 130, 0.45)';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(0, 0);
          ctx.stroke();
          ctx.fillStyle = fill;
          ctx.strokeStyle = rim;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (type === 'redginseng' || type === 'geumcheok') {
          // 홍삼 황금 기운 파동 / 마이산 금척 관통 광선 잔상
          const trail = ctx.createLinearGradient(-26, 0, 6, 0);
          trail.addColorStop(0, 'rgba(255, 212, 64, 0)');
          trail.addColorStop(0.5, 'rgba(255, 178, 36, 0.65)');
          trail.addColorStop(1, '#fff5b8');
          ctx.strokeStyle = trail;
          ctx.lineWidth = type === 'geumcheok' ? 5.5 : 6.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-24, 0);
          ctx.lineTo(6, 0);
          ctx.stroke();
          // 황금 에너지 파동 고리
          ctx.fillStyle = '#ffe052';
          ctx.strokeStyle = '#d9532f';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, type === 'geumcheok' ? 5.2 : 7.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (type === 'chili' || type === 'celadon' || type === 'gubong' || type === 'seongsu') {
          // 관통 화살 / 청자 검기 / 대공 고속 볼트 잔상
          const col = type === 'celadon' ? '#48d1b5' : type === 'chili' ? (p.isCrit ? '#ff3d2e' : '#ff7b3b') : '#66d9ff';
          const trail = ctx.createLinearGradient(-22, 0, 8, 0);
          trail.addColorStop(0, 'rgba(255, 255, 255, 0)');
          trail.addColorStop(1, col);
          ctx.strokeStyle = trail;
          ctx.lineWidth = p.isCrit ? 4.4 : 3.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-20, 0);
          ctx.lineTo(8, 0);
          ctx.stroke();
          // 화살촉
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.lineTo(3, -3.5);
          ctx.lineTo(3, 3.5);
          ctx.closePath();
          ctx.fill();
        } else if (type === 'windcave' || type === 'unilam') {
          // 빙결 얼음 파편 / 해달 수정탄
          ctx.strokeStyle = 'rgba(130, 232, 255, 0.55)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(-16, 0);
          ctx.lineTo(0, 0);
          ctx.stroke();
          ctx.fillStyle = '#a5f3ff';
          ctx.strokeStyle = '#1b8ce0';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(9, 0);
          ctx.lineTo(0, -4.5);
          ctx.lineTo(-7, 0);
          ctx.lineTo(0, 4.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (type === 'pig' || type === 'hanwoo' || type === 'deodeok') {
          // 흑돼지·한우·더덕 강철 충격파·관통창
          ctx.strokeStyle = 'rgba(255, 190, 120, 0.55)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(-16, 0);
          ctx.lineTo(4, 0);
          ctx.stroke();
          ctx.fillStyle = type === 'pig' ? '#ff9eb5' : '#e0a96d';
          ctx.strokeStyle = '#3b2b25';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, 6.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (type === 'cherryroad' || type === 'flower' || type === 'perilla' || type === 'balloonflower') {
          // 벚꽃·화훼·깻잎·도라지 회전 원소 수리검
          const col =
            type === 'perilla' ? '#40c057' : type === 'balloonflower' ? '#9775fa' : '#ff85b3';
          ctx.strokeStyle = 'rgba(255, 220, 240, 0.45)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(0, 0);
          ctx.stroke();
          ctx.rotate(state.time * 14);
          ctx.fillStyle = col;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          for (let i = 0; i < 3; i++) {
            ctx.rotate((Math.PI * 2) / 3);
            ctx.beginPath();
            ctx.ellipse(4, 0, 4.2, 2.1, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else {
          const def = window.JinanTD && window.JinanTD.TOWERS ? window.JinanTD.TOWERS[type] : null;
          const col = (def && def.accentColor) || '#ff9f43';
          ctx.strokeStyle = 'rgba(255, 240, 190, 0.55)';
          ctx.lineWidth = 3.6;
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(0, 0);
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, p.isCrit ? 6.4 : 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    drawParticles(ctx, state) {
      for (const pt of state.particles) {
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (pt.kind === 'ring') {
          const r = pt.startR + (pt.endR - pt.startR) * (1 - alpha);
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = 3 * alpha;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.stroke();
        } else if (pt.kind === 'popRing') {
          // 풍선 '팡!' 짧은 원형 충격파 + 4방향 경쾌한 팝 스파크
          const prog = 1 - alpha;
          const r = pt.startR + (pt.endR - pt.startR) * (1 - (1 - prog) * (1 - prog));
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(1.2, 3.2 * alpha);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = pt.color;
          ctx.lineWidth = Math.max(1, 2.0 * alpha);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, Math.max(2, r - 2.2), 0, Math.PI * 2);
          ctx.stroke();

          const spIn = r * 0.72;
          const spOut = r * 1.24;
          ctx.beginPath();
          for (let k = 0; k < 4; k++) {
            const ang = Math.PI * 0.25 + k * (Math.PI * 0.5);
            const ca = Math.cos(ang);
            const sa = Math.sin(ang);
            ctx.moveTo(pt.x + ca * spIn, pt.y + sa * spIn);
            ctx.lineTo(pt.x + ca * spOut, pt.y + sa * spOut);
          }
          ctx.stroke();
        } else if (pt.kind === 'balloonShard') {
          // 풍선 고무 조각 파티클 (회전하는 작은 삼각 파편)
          const sz = pt.size * (0.45 + 0.55 * alpha);
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot || 0);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.moveTo(0, -sz);
          ctx.lineTo(sz * 0.85, sz * 0.65);
          ctx.lineTo(-sz * 0.75, sz * 0.45);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawCherryPetals(ctx, state) {
      const theme = state.mapDef.theme;
      const mapId = state.mapDef.id;
      const time = state.time;

      // 1. 흩날리는 꽃잎·은행잎·단풍잎 파티클
      const hasPetals = theme.petals || mapId === 'maisan';
      const hasGinkgo = mapId === 'cheonhwangsa';
      const hasAutumn = theme.autumnLeaves || mapId === 'moraejae' || mapId === 'yongdam' || mapId === 'jucheon';

      if (hasPetals || hasGinkgo || hasAutumn) {
        ctx.save();
        const count = (mapId === 'yongdam' || mapId === 'jucheon') ? 12 : this.petals.length;
        for (let i = 0; i < count; i++) {
          const p = this.petals[i];
          const x = ((p.x + time * p.speed + Math.sin(time * 2 + p.sway) * 18) % 920) - 10;
          const y = ((p.y + time * p.speed * 0.68) % 620) - 10;
          const rot = time * 1.4 + p.sway;

          if (hasGinkgo) {
            // 황금 은행잎 (부채꼴 느낌)
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 212, 32, 0.85)' : 'rgba(248, 178, 22, 0.80)';
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(rot);
            ctx.beginPath();
            ctx.moveTo(0, 3);
            ctx.arc(0, 3, p.size * 1.35, -Math.PI * 0.85, -Math.PI * 0.15);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          } else if (hasAutumn) {
            ctx.fillStyle = i % 3 === 0
              ? 'rgba(218, 62, 34, 0.82)'
              : i % 3 === 1
                ? 'rgba(242, 134, 38, 0.82)'
                : 'rgba(248, 192, 52, 0.82)';
            ctx.beginPath();
            ctx.ellipse(x, y, p.size * 1.3, p.size * 0.62, rot, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 224, 236, 0.86)' : 'rgba(255, 176, 204, 0.82)';
            ctx.beginPath();
            ctx.ellipse(x, y, p.size * 1.08, p.size * 0.56, rot, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 2. 고원 운해(구봉산) & 은은한 호수·습지·계곡 물안개(용담호, 주천, 데미샘)
      const hasSeaOfClouds = mapId === 'gubong';
      const hasWaterMist = theme.mist || mapId === 'yongdam' || mapId === 'jucheon' || mapId === 'demisaem';

      if (hasSeaOfClouds) {
        ctx.save();
        for (let i = 0; i < 6; i++) {
          const mx = ((i * 190 + time * (11 + (i % 3) * 4)) % 1120) - 110;
          const my = 55 + i * 96 + Math.sin(time * 0.5 + i) * 10;
          const grad = ctx.createRadialGradient(mx, my, 12, mx, my, 130);
          grad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
          grad.addColorStop(0.55, 'rgba(240, 248, 255, 0.12)');
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(mx, my, 130, 34, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (hasWaterMist) {
        ctx.save();
        const mistCount = mapId === 'jucheon' ? 5 : 4;
        const maxAlpha = mapId === 'jucheon' ? 0.22 : 0.16;
        for (let i = 0; i < mistCount; i++) {
          const mx = ((i * 220 + time * (10 + i * 2)) % 1080) - 90;
          const my = 80 + i * 115;
          const grad = ctx.createRadialGradient(mx, my, 8, mx, my, 105);
          grad.addColorStop(0, `rgba(244, 252, 255, ${maxAlpha})`);
          grad.addColorStop(1, 'rgba(244, 252, 255, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(mx, my, 105, 28, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawSkillOverlays(ctx, state) {
      const { WIDTH, HEIGHT } = window.JinanTD.CONST;
      const a = Math.max(state.spaFlash || 0, state.ultFlash || 0);
      if (a > 0) {
        const theme = state.ultTheme || 'earthquake';
        ctx.save();
        if (theme === 'holy_heal') {
          // ② 빠망이: 성스러운 초록 치유 빛기둥
          ctx.fillStyle = `rgba(52, 211, 153, ${a * 0.28})`;
          ctx.fillRect(0, 0, WIDTH, HEIGHT);
          for (let i = 0; i < 7; i++) {
            const bx = 75 + i * 125;
            const grad = ctx.createLinearGradient(bx, HEIGHT, bx, 0);
            grad.addColorStop(0, `rgba(167, 243, 208, ${a * 0.72})`);
            grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(bx - 18, 0, 36, HEIGHT);
          }
        } else if (theme === 'crimson_fist') {
          // ③ 꿀주먹: 붉은 핵주먹 불꽃 오라 파동
          ctx.fillStyle = `rgba(239, 68, 68, ${a * 0.30})`;
          ctx.fillRect(0, 0, WIDTH, HEIGHT);
          ctx.strokeStyle = `rgba(255, 214, 72, ${a * 0.85})`;
          ctx.lineWidth = 6 * a;
          ctx.beginPath();
          ctx.arc(WIDTH * 0.5, HEIGHT * 0.5, (1 - a) * 420 + 40, 0, Math.PI * 2);
          ctx.stroke();
        } else if (theme === 'blue_lightning') {
          // ④ 번개발: 푸른 번개 스파크 & 스피드 라인
          ctx.fillStyle = `rgba(56, 189, 248, ${a * 0.28})`;
          ctx.fillRect(0, 0, WIDTH, HEIGHT);
          ctx.strokeStyle = `rgba(224, 242, 254, ${a * 0.92})`;
          ctx.lineWidth = 3.2;
          for (let i = 0; i < 6; i++) {
            const sx = 90 + i * 145;
            ctx.beginPath();
            ctx.moveTo(sx, 0);
            ctx.lineTo(sx - 24, HEIGHT * 0.33);
            ctx.lineTo(sx + 22, HEIGHT * 0.66);
            ctx.lineTo(sx - 12, HEIGHT);
            ctx.stroke();
          }
        } else if (theme === 'golden_tiger') {
          // ⑤ 효비: 황금 호랑이 파동 & 황금빛 광채
          ctx.fillStyle = `rgba(245, 179, 26, ${a * 0.30})`;
          ctx.fillRect(0, 0, WIDTH, HEIGHT);
          for (let r = 0; r < 3; r++) {
            ctx.strokeStyle = `rgba(254, 240, 138, ${a * (0.85 - r * 0.22)})`;
            ctx.lineWidth = 5 - r;
            ctx.beginPath();
            ctx.arc(WIDTH * 0.5, HEIGHT * 0.5, (1 - a) * 380 + r * 65 + 30, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else {
          // ① 힙망이: 대지진 황금 충격파 & 빛기둥
          ctx.fillStyle = `rgba(255, 184, 76, ${a * 0.32})`;
          ctx.fillRect(0, 0, WIDTH, HEIGHT);
          for (let i = 0; i < 6; i++) {
            const bx = 90 + i * 145;
            const grad = ctx.createLinearGradient(bx, 0, bx + 40, HEIGHT);
            grad.addColorStop(0, `rgba(255, 226, 138, ${a * 0.68})`);
            grad.addColorStop(1, 'rgba(255, 152, 72, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(bx - 22, 0);
            ctx.lineTo(bx + 22, 0);
            ctx.lineTo(bx + 80, HEIGHT);
            ctx.lineTo(bx + 5, HEIGHT);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
      }
      // 빠망이 기지 피해 면역 결계 지속 표시
      if (state.baseImmuneTimer > 0 && state.pathPoints && state.pathPoints.length > 0) {
        const endPt = state.pathPoints[state.pathPoints.length - 1];
        const pulse = 0.5 + 0.5 * Math.sin(state.time * 8);
        ctx.save();
        ctx.strokeStyle = `rgba(52, 211, 153, ${0.65 + pulse * 0.35})`;
        ctx.fillStyle = `rgba(167, 243, 208, ${0.22 + pulse * 0.12})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(endPt.x, endPt.y, 44 + pulse * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (state.pagodaFlash > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(118, 198, 255, ${state.pagodaFlash * 0.28})`;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.restore();
      }
    }

    drawFloatingTexts(ctx, state) {
      ctx.save();
      ctx.textAlign = 'center';
      for (const ft of state.floatingTexts) {
        const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = ft.big ? '800 17px "Noto Sans KR", sans-serif' : '800 13px "Noto Sans KR", sans-serif';
        ctx.strokeStyle = 'rgba(55, 42, 24, 0.78)';
        ctx.lineWidth = 3.2;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    }

    // 자유 활보 중앙 지휘관 '힙망이' 렌더링 (스프라이트 시트 애니메이션 + 스킬/지휘 오라 + 폴백)
    drawPlayer(ctx, p, state) {
      const time = state.time;
      const inSkill = Boolean(p.skillPose && p.skillPoseTimer > 0);
      const isCommanding = false;

      // 클릭 이동 목적지 마커
      if (p.targetX !== null && p.targetY !== null) {
        ctx.save();
        const pulse = 0.5 + 0.5 * Math.sin(time * 8);
        ctx.strokeStyle = `rgba(79, 179, 76, ${0.45 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.targetX, p.targetY, 7 + pulse * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(p.x, p.y);

      // 1. 발밑 지휘관 고유 테마 오라 (전 지휘관 상시 뚜렷하게 표시 + 궁극기 발동 시 확장 이펙트)
      const auraRgb = p.auraRgba || '255, 214, 72';
      if (inSkill) {
        const prog = Math.max(0, Math.min(1, p.skillPoseTimer / 1.5));
        const pulse = 0.5 + 0.5 * Math.sin(time * 12);
        const isSpa = p.skillPose === 'spa';
        const auraR = 40 + pulse * 8;
        const grad = ctx.createRadialGradient(0, 6, 4, 0, 6, auraR);
        grad.addColorStop(0, isSpa ? `rgba(${auraRgb}, 0.72)` : 'rgba(102, 224, 255, 0.58)');
        grad.addColorStop(0.65, isSpa ? `rgba(${auraRgb}, 0.32)` : 'rgba(255, 214, 78, 0.28)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 8, auraR, auraR * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = isSpa
          ? `rgba(${auraRgb}, ${0.65 + prog * 0.35})`
          : `rgba(128, 232, 255, ${0.55 + prog * 0.45})`;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(0, 12, 30 + (1 - prog) * 18, 13 + (1 - prog) * 8, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // 전 지휘관 공통 발밑 선명한 시그니처 오라 + 회전 링
        const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);
        const cg = ctx.createRadialGradient(0, 13, 3, 0, 13, 34);
        cg.addColorStop(0, `rgba(${auraRgb}, ${0.46 + pulse * 0.14})`);
        cg.addColorStop(0.7, `rgba(${auraRgb}, ${0.20 + pulse * 0.08})`);
        cg.addColorStop(1, `rgba(${auraRgb}, 0)`);
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(0, 14, 34, 15, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(0, 14);
        ctx.scale(1, 0.45);
        ctx.rotate(time * 1.4);
        ctx.strokeStyle = `rgba(${auraRgb}, ${0.80 + pulse * 0.18})`;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 2. 발밑 그림자
      ctx.fillStyle = 'rgba(26, 40, 20, 0.28)';
      ctx.beginPath();
      ctx.ellipse(2, 15, inSkill ? 20 : 15, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3. 힙망이 스프라이트 프레임 선택
      let frameName = 'front_idle';
      let flipX = false;
      if (inSkill) {
        frameName = p.skillPose === 'pagoda' ? 'skill_pagoda' : 'skill_spa';
      } else if (p.moving) {
        const dx = p.moveDx || 0;
        const dy = p.moveDy || 0;
        if (Math.abs(dy) > Math.abs(dx) && dy < 0) {
          frameName = 'back_walk';
        } else if (Math.abs(dy) > Math.abs(dx) && dy > 0) {
          frameName = 'front_walk';
        } else {
          frameName = 'side_walk';
          flipX = dx < 0 || (dx === 0 && p.facingLeft);
        }
      } else if (isCommanding) {
        frameName = 'tactical_command';
        flipX = Boolean(prox && prox.x < p.x - 4);
      }

      const useHipSheet = !p.id || p.id === 'hipmangi' || p.useHipmangiSheet;
      const hipFrame = useHipSheet && this.hipmangi ? this.hipmangi.getFrame(frameName) : null;
      const cmdAnimKey = inSkill ? 'skill' : p.moving ? 'walk' : isCommanding ? 'command' : 'idle';
      const cmdSheetFrame =
        !hipFrame && !useHipSheet && window.JinanTD && window.JinanTD.CommanderArt
          ? window.JinanTD.CommanderArt.getAnimatedFrame(p.id, cmdAnimKey, time, p.walkPhase)
          : null;
      const cmdSvgImg =
        !hipFrame && !cmdSheetFrame && window.JinanTD && window.JinanTD.CommanderArt
          ? window.JinanTD.CommanderArt.getCanvasImage(p.id || 'hipmangi')
          : null;

      if (hipFrame) {
        const breath = Math.sin(time * 3.4);
        const walkBounce = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 4.4 : 0;
        const walkTilt = p.moving ? Math.sin(p.walkPhase) * 0.065 : 0;
        const skillPop = inSkill ? 1 + Math.sin(Math.min(1, p.skillPoseTimer / 1.5) * Math.PI) * 0.12 : 1;

        const sx = (inSkill ? skillPop : p.moving ? 1 : 1 - breath * 0.025) * (flipX ? -1 : 1);
        const sy = inSkill ? skillPop : p.moving ? 1 : 1 + breath * 0.036;

        ctx.save();
        ctx.translate(0, 14 - walkBounce);
        ctx.rotate(walkTilt);
        ctx.scale(sx, sy);

        const maxH = inSkill ? (p.skillPose === 'spa' ? 80 : 66) : isCommanding ? 58 : 54;
        const maxW = inSkill ? 86 : 58;
        const sc = Math.min(maxW / hipFrame.width, maxH / hipFrame.height);
        const dw = hipFrame.width * sc;
        const dh = hipFrame.height * sc;
        ctx.drawImage(hipFrame, -dw / 2, -dh, dw, dh);
        ctx.restore();
      } else if (cmdSheetFrame) {
        // 빠망이·꿀주먹·번개발 5×5 전용 스프라이트 시트 멀티프레임 애니메이션 렌더링
        const breath = Math.sin(time * 3.4);
        const walkBounce = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3.6 : 0;
        const skillPop = inSkill ? 1 + Math.sin(Math.min(1, p.skillPoseTimer / 1.5) * Math.PI) * 0.14 : 1;
        const lookLeft = p.moving
          ? ((p.moveDx || 0) < 0 || ((p.moveDx || 0) === 0 && p.facingLeft))
          : (isCommanding && prox ? prox.x < p.x - 4 : p.facingLeft);

        const sx = (inSkill ? skillPop : p.moving ? 1 : 1 - breath * 0.02) * (lookLeft ? -1 : 1);
        const sy = inSkill ? skillPop : p.moving ? 1 : 1 + breath * 0.028;

        ctx.save();
        ctx.translate(0, 15 - walkBounce);
        ctx.scale(sx, sy);

        const maxH = inSkill ? 72 : isCommanding ? 60 : 58;
        const maxW = inSkill ? 76 : 62;
        const sc = Math.min(maxW / cmdSheetFrame.width, maxH / cmdSheetFrame.height);
        const dw = cmdSheetFrame.width * sc;
        const dh = cmdSheetFrame.height * sc;
        ctx.drawImage(cmdSheetFrame, -dw / 2, -dh, dw, dh);
        ctx.restore();
      } else if (cmdSvgImg) {
        // 시트 디코딩 전 1프레임 폴백 SVG 스프라이트
        const breath = Math.sin(time * 3.6);
        const walkBounce = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 4.8 : 0;
        const lookLeft = (p.moveDx || 0) < 0 || ((p.moveDx || 0) === 0 && p.facingLeft);
        const sx = (p.moving ? 1 : 1 - breath * 0.025) * (lookLeft ? -1 : 1);
        const sy = p.moving ? 1 : 1 + breath * 0.036;
        const size = 54;
        ctx.save();
        ctx.translate(0, 15 - walkBounce);
        ctx.scale(sx, sy);
        ctx.drawImage(cmdSvgImg, -size / 2, -size, size, size);
        ctx.restore();
      } else {
        // 힙망이 시트 로딩 전 1~2프레임 폴백 벡터 아바타
        const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3.8 : Math.sin(time * 3.2) * 1.1;
        const legSwing = p.moving ? Math.sin(p.walkPhase) * 4.2 : 0;
        ctx.save();
        ctx.translate(0, -bob);
        if (p.facingLeft) ctx.scale(-1, 1);
        ctx.strokeStyle = '#4f3622';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-4, 6);
        ctx.lineTo(-4 - legSwing, 13.5);
        ctx.moveTo(4, 6);
        ctx.lineTo(4 + legSwing, 13.5);
        ctx.stroke();
        ctx.fillStyle = '#3d8f44';
        ctx.strokeStyle = '#1b4720';
        ctx.lineWidth = 1.7;
        roundRectPath(ctx, -9.5, -4, 19, 13, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe2c2';
        ctx.strokeStyle = '#8c5d38';
        ctx.beginPath();
        ctx.arc(0, -13, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.drawCuteFace(ctx, 1.5, -12, 3.6);
        ctx.restore();
      }

      // 4. 발밑 지휘관 이름표 (선택된 지휘관 표시)
      const badgeLabel = p.badge || '🚩 힙망이';
      ctx.font = '800 9px "Noto Sans KR", sans-serif';
      const bw = Math.max(46, Math.ceil(ctx.measureText(badgeLabel).width + 14));
      ctx.fillStyle = isCommanding ? 'rgba(138, 82, 8, 0.92)' : 'rgba(38, 68, 34, 0.90)';
      roundRectPath(ctx, -bw / 2, 17, bw, 13.5, 6.5);
      ctx.fill();
      ctx.fillStyle = '#fff9db';
      ctx.textAlign = 'center';
      ctx.fillText(badgeLabel, 0, 26.8);

      ctx.restore();
    }

    // 근접 자동 상세 정보 카드 비활성화 (타워 클릭 시에만 상세내역 표시)
    drawProximityCard(ctx, state) {
      return;
    }

    _legacyDrawProximityCardDisabled(ctx, state) {
      const t = state.proximityTower;
      if (!t || state.inLobby) return;

      const { WIDTH, HEIGHT } = window.JinanTD.CONST;
      const { TOWER_FAMILIES } = window.JinanTD;
      const def = t.getDef();
      const stats = t.getStats();
      const evo = typeof t.getEvolution === 'function' ? t.getEvolution() : null;
      const maxIdx = def.levels.length - 1;
      const maxDisp = def.levels.length;
      const lvLabel = evo ? '✨진화 MAX' : t.level >= maxIdx ? `Lv.${maxDisp} MAX` : `Lv.${t.level + 1}/${maxDisp}`;
      const proxIcon = window.JinanTD && window.JinanTD.TowerIcons
        ? window.JinanTD.TowerIcons.getCanvasImage(t.type)
        : null;
      const titleText = proxIcon ? (evo ? evo.name : def.name) : `${def.emoji} ${evo ? evo.name : def.name}`;

      // 핵심 스탯 문자열
      let statLine = '';
      if (def.isFarm) {
        statLine = `웨이브 수입 +${stats.income || 0}🪙 · 누적 ${t.totalIncome || 0}🪙`;
      } else if (def.isSupport) {
        if (t.type === 'support' || t.type === 'spa') {
          const fr = Math.round((stats.fireRateBuff || 0) * 100);
          const dc = Math.round((stats.discountBuff || 0) * 100);
          statLine = `공속 +${fr}%${dc > 0 ? ` · 할인 -${dc}%` : ''} · 반경 ${stats.range}`;
        } else {
          statLine = `${stats.summon ? '주기 소환' : '특수 오라'} · 반경 ${stats.range} (비전투)`;
        }
      } else {
        const rate = t.getEffectiveFireRate();
        statLine = `⚔️ ${t.getEffectiveDamage()} · 🎯 ${t.getRange()} · ⚡ ${rate.toFixed(2)}/s · 처치 ${t.kills}`;
      }

      // 특성 배지 모음
      const traits = [];
      if (def.family && TOWER_FAMILIES && TOWER_FAMILIES[def.family]) {
        traits.push(`${def.family} ${TOWER_FAMILIES[def.family]}`);
      }
      if (!t.isNonCombat() && t.hasFlyingDetect()) traits.push('🪽대공');
      if (!t.isNonCombat() && t.hasHiddenDetect()) traits.push('👁️은신');
      if (!t.isNonCombat() && t.hasLeadPierce()) traits.push('⚙️강철관통');
      if (!t.isNonCombat() && t.hasArmorPierce()) traits.push('🛡️방관');
      if (stats.decamoAura) traits.push('👁️은신해제');
      if (stats.shredAura || stats.shredOnHit) traits.push(`💔방어-${Math.round((stats.shredAura || stats.shredOnHit) * 100)}%`);
      if (stats.splash) traits.push(`💥광역${stats.splash}`);
      if (stats.slowFactor) traits.push('❄️둔화');
      if (stats.burnDps) traits.push(`🔥화상${stats.burnDps}/s`);
      if (stats.burstCount > 1) traits.push(`⚡${stats.burstCount}연사`);
      const traitLine = traits.slice(0, 5).join(' · ');

      const rawDesc = evo ? `✨ ${evo.desc}` : def.shortDesc || def.role;
      const descLine = rawDesc.length > 34 ? `${rawDesc.slice(0, 33)}…` : rawDesc;

      const cardW = 248;
      const cardH = 88;
      let cx = t.x - cardW / 2;
      let cy = t.y - cardH - 34;
      let pointerDown = true;

      if (cy < 10) {
        cy = t.y + 34;
        pointerDown = false;
      }
      cx = Math.max(10, Math.min((WIDTH || 900) - cardW - 10, cx));
      cy = Math.max(10, Math.min((HEIGHT || 600) - cardH - 10, cy));

      ctx.save();
      // 말풍선 그림자 & 카드 배경
      ctx.fillStyle = 'rgba(42, 54, 28, 0.22)';
      roundRectPath(ctx, cx + 2, cy + 4, cardW, cardH, 13);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 253, 245, 0.97)';
      ctx.strokeStyle = evo ? '#e8a317' : '#65b357';
      ctx.lineWidth = 2.2;
      roundRectPath(ctx, cx, cy, cardW, cardH, 13);
      ctx.fill();
      ctx.stroke();

      // 말풍선 꼬리
      const tipX = Math.max(cx + 18, Math.min(cx + cardW - 18, t.x));
      ctx.fillStyle = 'rgba(255, 253, 245, 0.97)';
      ctx.beginPath();
      if (pointerDown) {
        ctx.moveTo(tipX - 7, cy + cardH - 1);
        ctx.lineTo(tipX, cy + cardH + 8);
        ctx.lineTo(tipX + 7, cy + cardH - 1);
      } else {
        ctx.moveTo(tipX - 7, cy + 1);
        ctx.lineTo(tipX, cy - 8);
        ctx.lineTo(tipX + 7, cy + 1);
      }
      ctx.closePath();
      ctx.fill();

      // 1행: 실물 고증 아이콘 + 이름 + 레벨 배지
      ctx.textAlign = 'left';
      let titleOffsetX = cx + 11;
      if (proxIcon) {
        ctx.drawImage(proxIcon, cx + 9, cy + 5, 19, 19);
        titleOffsetX = cx + 31;
      }
      ctx.fillStyle = '#33291e';
      ctx.font = '800 13px "Noto Sans KR", sans-serif';
      ctx.fillText(titleText, titleOffsetX, cy + 20);

      ctx.font = '800 10px "Noto Sans KR", sans-serif';
      const lvW = ctx.measureText(lvLabel).width + 12;
      ctx.fillStyle = evo || t.level >= maxIdx ? '#f5b31a' : '#57b053';
      roundRectPath(ctx, cx + cardW - lvW - 10, cy + 8, lvW, 16, 8);
      ctx.fill();
      ctx.fillStyle = evo || t.level >= maxIdx ? '#4a2b00' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(lvLabel, cx + cardW - lvW / 2 - 10, cy + 19.5);

      // 2행: 스탯 요약
      ctx.textAlign = 'left';
      ctx.fillStyle = '#2d5c28';
      ctx.font = '800 11px "Noto Sans KR", sans-serif';
      ctx.fillText(statLine, cx + 11, cy + 39);

      // 3행: 특성 태그
      ctx.fillStyle = '#3b649c';
      ctx.font = '700 10.5px "Noto Sans KR", sans-serif';
      ctx.fillText(traitLine || def.role, cx + 11, cy + 56);

      // 4행: 핵심 설명 + 조작 힌트
      ctx.fillStyle = '#6f6456';
      ctx.font = '600 10.5px "Noto Sans KR", sans-serif';
      ctx.fillText(descLine, cx + 11, cy + 74);

      ctx.restore();
    }
  }

  // ==================== SNS·카카오톡 공유 결과 카드 이미지 생성기 (1200×630) ====================
  async function buildShareCard({
    nickname = '진안수호자',
    mapName = '마이산 탑사 벚꽃길',
    diffName = '이지',
    stars = 3,
    score = 0,
    wave = 20,
    best = '',
    schoolText = '진안읍',
    rankText = '',
    width = SHARE_W,
    height = SHARE_H,
    isCover = false,
  } = {}) {
    if (document.fonts && document.fonts.ready) {
      try {
        await Promise.race([
          document.fonts.ready,
          new Promise((resolve) => setTimeout(resolve, 1500)),
        ]);
      } catch (_) {}
    }

    const W = Math.max(400, Number(width) || SHARE_W);
    const H = Math.max(400, Number(height) || SHARE_H);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // 1. 진안고원 초록/크림 그라디언트 배경
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#e3f4cf');
    bg.addColorStop(0.45, '#f8f4e8');
    bg.addColorStop(1, '#cde7ab');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 2. 배경 장식: 마이산 두 봉우리 실루엣 & 벚꽃잎 포인트
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#4e7c3e';
    ctx.beginPath();
    ctx.moveTo(W * 0.56, H);
    ctx.quadraticCurveTo(W * 0.67, H * 0.34, W * 0.74, H * 0.54);
    ctx.quadraticCurveTo(W * 0.81, H * 0.26, W * 0.94, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffb7c5';
    const petalPts = [
      [0.12, 0.22, 11], [0.87, 0.2, 13], [0.91, 0.44, 9],
      [0.09, 0.72, 10], [0.22, 0.84, 8], [0.78, 0.76, 11],
    ];
    for (const [px, py, pr] of petalPts) {
      ctx.beginPath();
      ctx.ellipse(W * px, H * py, pr * 1.4, pr * 0.75, px * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3. 메인 크림 카드 패널
    const pad = Math.round(Math.min(W, H) * 0.055);
    const cardX = pad;
    const cardY = pad;
    const cardW = W - pad * 2;
    const cardH = H - pad * 2;

    ctx.save();
    ctx.shadowColor = 'rgba(58, 92, 38, 0.16)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    roundRectPath(ctx, cardX, cardY, cardW, cardH, 30);
    ctx.fillStyle = 'rgba(255, 253, 246, 0.95)';
    ctx.fill();
    ctx.restore();

    roundRectPath(ctx, cardX, cardY, cardW, cardH, 30);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#b9d89c';
    ctx.stroke();

    // 상단 초록 악센트 바
    ctx.save();
    roundRectPath(ctx, cardX + 2, cardY + 2, cardW - 4, 14, 14);
    const topAccent = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
    topAccent.addColorStop(0, '#5fb85b');
    topAccent.addColorStop(0.55, '#86cf66');
    topAccent.addColorStop(1, '#f5b31a');
    ctx.fillStyle = topAccent;
    ctx.fill();
    ctx.restore();

    // 4. 좌상단 타이틀 로고
    const innerPadX = cardX + 46;
    const topY = cardY + 62;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#3a682a';
    ctx.font = '400 34px "Jua", "Noto Sans KR", sans-serif';
    ctx.fillText('⛰️ 진안고원 수호대', innerPadX, topY);

    ctx.fillStyle = '#74695a';
    ctx.font = '700 18px "Noto Sans KR", sans-serif';
    ctx.fillText('전북특별자치도 진안군 공식 로컬 타워 디펜스', innerPadX, topY + 34);

    // 5. 우상단 맵 이름 + 난이도 배지
    const badgeText = `${mapName} · ${diffName}`;
    ctx.font = '800 21px "Noto Sans KR", sans-serif';
    const badgeW = Math.min(cardW * 0.48, ctx.measureText(badgeText).width + 38);
    const badgeH = 44;
    const badgeX = cardX + cardW - 46 - badgeW;
    const badgeY = topY - 14;

    roundRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 22);
    ctx.fillStyle = '#edf8e2';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#97cc82';
    ctx.stroke();

    ctx.fillStyle = '#2d6226';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + badgeH / 2 + 1, badgeW - 22);

    // 6. 중앙 큰 점수 (또는 대표 타이틀)
    const centerX = W / 2;
    const scoreY = cardY + cardH * 0.44;
    ctx.textAlign = 'center';

    const scoreLabel = isCover
      ? String(score || '진안고원 수호대')
      : typeof score === 'number'
        ? `${Math.max(0, Math.round(score)).toLocaleString()}점`
        : String(score);

    ctx.save();
    ctx.font = isCover
      ? '400 84px "Jua", "Noto Sans KR", sans-serif'
      : '400 96px "Jua", "Noto Sans KR", sans-serif';
    ctx.fillStyle = '#2e5c24';
    ctx.shadowColor = 'rgba(95, 184, 91, 0.22)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.fillText(scoreLabel, centerX, scoreY, cardW - 96);
    ctx.restore();

    // 7. 중앙 아래 별점 ★☆ 3개
    const starCount = Math.max(0, Math.min(3, Math.floor(Number(stars) || 0)));
    const starsY = scoreY + 78;
    const starStr = '★'.repeat(starCount) + '☆'.repeat(3 - starCount);
    ctx.font = '700 54px "Noto Sans KR", sans-serif';
    ctx.fillStyle = '#f5a61a';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#8f5904';
    ctx.strokeText(starStr, centerX, starsY);
    ctx.fillText(starStr, centerX, starsY);

    // 8. 웨이브 / 최고 기록 보조 한 줄
    const subParts = [];
    if (isCover) {
      if (wave) subParts.push(String(wave));
      if (nickname) subParts.push(String(nickname));
    } else {
      subParts.push(`🌊 도달 웨이브 W${wave}`);
      if (best) subParts.push(`🏆 ${best}`);
    }
    const subLine = subParts.join('   ·   ');
    ctx.font = '800 24px "Noto Sans KR", sans-serif';
    ctx.fillStyle = '#534739';
    ctx.fillText(subLine, centerX, starsY + 56, cardW - 100);

    // 9. 하단 구분선 + 좌하단 닉네임 / 우하단 소속·순위 한 줄
    const footerLineY = cardY + cardH - 96;
    ctx.beginPath();
    ctx.moveTo(innerPadX, footerLineY);
    ctx.lineTo(cardX + cardW - 46, footerLineY);
    ctx.strokeStyle = '#e0ebd3';
    ctx.lineWidth = 2;
    ctx.stroke();

    const metaRowY = footerLineY + 34;
    ctx.textAlign = 'left';
    ctx.font = '800 22px "Noto Sans KR", sans-serif';
    ctx.fillStyle = '#3b3228';
    ctx.fillText(isCover ? '🎮 설치 없이 바로 플레이' : `🛡️ 수호자 ${nickname}`, innerPadX, metaRowY, cardW * 0.42);

    const rightParts = [];
    if (schoolText) rightParts.push(schoolText);
    if (rankText) rightParts.push(rankText);
    ctx.textAlign = 'right';
    ctx.font = '800 22px "Noto Sans KR", sans-serif';
    ctx.fillStyle = '#2f6c27';
    ctx.fillText(rightParts.join(' · ') || '전북 진안군 대항전', cardX + cardW - 46, metaRowY, cardW * 0.52);

    // 10. 최하단 URL
    ctx.textAlign = 'center';
    ctx.font = '700 18px "Noto Sans KR", sans-serif';
    ctx.fillStyle = '#7b7163';
    ctx.fillText('https://feelsolids-oss.github.io/gowon/', centerX, cardY + cardH - 22);

    const dataUrl = canvas.toDataURL('image/png');
    const blob = await new Promise((resolve) => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((b) => resolve(b), 'image/png');
      } else {
        resolve(null);
      }
    });

    let file = null;
    if (blob && typeof File === 'function') {
      try {
        file = new File([blob], 'jinan-defense-result.png', { type: 'image/png' });
      } catch (_) {
        file = null;
      }
    }

    return {
      canvas,
      blob,
      file,
      dataUrl,
      width: W,
      height: H,
      sizeBytes: blob ? blob.size : Math.round((dataUrl.length * 3) / 4),
    };
  }

  window.JinanTD.USE_RASTER_ASSETS = USE_RASTER_ASSETS;
  window.JinanTD.SHARE_W = SHARE_W;
  window.JinanTD.SHARE_H = SHARE_H;
  window.JinanTD.buildShareCard = buildShareCard;
  window.JinanTD.JinanRenderer = JinanRenderer;
})();
