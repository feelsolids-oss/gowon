(function () {
  window.JinanTD = window.JinanTD || {};

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  class JinanRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.ambientSeeds = [];
      for (let i = 0; i < 40; i++) {
        this.ambientSeeds.push({
          x: (i * 197 + 41) % 900,
          y: (i * 131 + 29) % 600,
          phase: i * 0.7,
        });
      }
      this.petals = [];
      for (let i = 0; i < 22; i++) {
        this.petals.push({
          x: (i * 73) % 900,
          y: (i * 47) % 600,
          speed: 18 + (i % 5) * 6,
          sway: i * 1.1,
          size: 3.5 + (i % 3),
        });
      }
    }

    render(state) {
      const ctx = this.ctx;
      const { WIDTH, HEIGHT } = window.JinanTD.CONST;
      ctx.clearRect(0, 0, WIDTH, HEIGHT);

      this.drawGrassBackground(ctx, state);
      this.drawPond(ctx, state);
      this.drawStream(ctx, state);
      this.drawPath(ctx, state);
      this.drawBridges(ctx, state);
      this.drawCliffTiles(ctx, state);
      this.drawGroundDecor(ctx, state);
      this.drawHoverPreview(ctx, state);
      this.drawTowerAuras(ctx, state);
      this.drawStartAndGoal(ctx, state);

      // Y-정렬로 지형물·타워·적 자연스럽게 겹쳐 그리기
      const drawables = [];
      const solidTypes = new Set(['cherry', 'pagoda', 'meta', 'rock', 'pine']);
      for (const d of state.mapDef.decor) {
        if (solidTypes.has(d.type)) {
          drawables.push({
            y: d.row * 60 + 38,
            draw: () => this.drawSolidDecor(ctx, d, state.time),
          });
        }
      }
      if (state.mapDef.id === 'maisan') {
        drawables.push({
          y: 44,
          draw: () => this.drawMaisanPeaks(ctx, 7 * 60 + 30, 36, state.time),
        });
      }
      for (const t of state.towers) {
        drawables.push({
          y: t.y + 10,
          draw: () => this.drawTower(ctx, t, state),
        });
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
      this.drawProximityCard(ctx, state);
    }

    drawGrassBackground(ctx, state) {
      const { TILE, COLS, ROWS } = window.JinanTD.CONST;
      const theme = state.mapDef.theme;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? theme.grassA : theme.grassB;
          ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
        }
      }

      ctx.strokeStyle = 'rgba(104, 160, 74, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (const s of this.ambientSeeds) {
        const col = Math.floor(s.x / TILE);
        const row = Math.floor(s.y / TILE);
        if (state.blockedTiles.has(`${col},${row}`)) continue;
        const sway = Math.sin(state.time * 2.2 + s.phase) * 1.5;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.quadraticCurveTo(s.x + sway - 2, s.y - 5, s.x + sway - 3, s.y - 8);
        ctx.moveTo(s.x + 3, s.y);
        ctx.quadraticCurveTo(s.x + 4 + sway, s.y - 4, s.x + 5 + sway, s.y - 7);
        ctx.stroke();
      }
    }

    // 용담호 렌더링
    drawPond(ctx, state) {
      const tiles = state.mapDef.pondTiles;
      if (!tiles || tiles.length === 0) return;

      const { TILE } = window.JinanTD.CONST;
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

      ctx.fillStyle = '#d4c59e';
      roundRectPath(ctx, x - 4, y - 4, w + 8, h + 8, 28);
      ctx.fill();

      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, '#6ed3f2');
      grad.addColorStop(1, '#43a8d8');
      ctx.fillStyle = grad;
      roundRectPath(ctx, x, y, w, h, 24);
      ctx.fill();

      // 물결 & 용담호 라벨
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const rx = x + 36 + i * 52;
        const ry = y + 26 + (i % 2) * 48;
        const pulse = Math.sin(state.time * 2.4 + i * 1.7) * 4;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 14 + pulse, 5 + pulse * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      this.drawLilyPad(ctx, x + 42, y + 76, 15, 0.4);
      this.drawLilyPad(ctx, x + w - 38, y + 34, 14, 2.3);
      this.drawTinyFlower(ctx, x + w - 38, y + 32, '#ff9fc2', 5.5);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.font = '800 12px "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.mapDef.pondLabel || '용담호', x + w / 2, y + h / 2 + 5);
    }

    // 운일암반일암 주자천 계곡
    drawStream(ctx, state) {
      const col = state.mapDef.streamCol;
      if (col === null || col === undefined) return;
      const { TILE, HEIGHT } = window.JinanTD.CONST;
      const x = col * TILE + 6;
      const w = TILE - 12;

      ctx.fillStyle = '#c4ba9a';
      ctx.fillRect(x - 5, 0, w + 10, HEIGHT);

      const grad = ctx.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, '#58c3e6');
      grad.addColorStop(0.5, '#86e2f7');
      grad.addColorStop(1, '#4eb4db');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, w, HEIGHT);

      // 흐르는 물줄기 거품
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 10; i++) {
        const y = ((i * 70 + state.time * 42) % (HEIGHT + 40)) - 20;
        const ox = x + 12 + (i % 3) * 12;
        ctx.beginPath();
        ctx.moveTo(ox, y);
        ctx.lineTo(ox, y + 18);
        ctx.stroke();
      }
    }

    drawBridges(ctx, state) {
      const col = state.mapDef.streamCol;
      const rows = state.mapDef.bridgeRows;
      if (col === null || !rows || rows.length === 0) return;
      const { TILE } = window.JinanTD.CONST;

      for (const r of rows) {
        const x = col * TILE - 12;
        const y = r * TILE + 10;
        const w = TILE + 24;
        const h = TILE - 20;

        // 구름다리 나무 상판
        ctx.fillStyle = '#c98e52';
        ctx.strokeStyle = '#7d4f22';
        ctx.lineWidth = 2;
        roundRectPath(ctx, x, y, w, h, 6);
        ctx.fill();
        ctx.stroke();

        // 나무 판자 줄
        ctx.strokeStyle = 'rgba(110, 65, 24, 0.45)';
        ctx.lineWidth = 1.6;
        for (let px = x + 10; px < x + w - 4; px += 10) {
          ctx.beginPath();
          ctx.moveTo(px, y + 2);
          ctx.lineTo(px, y + h - 2);
          ctx.stroke();
        }

        // 출렁다리 주황 로프 난간
        ctx.strokeStyle = '#e8683a';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(x - 2, y + 3);
        ctx.quadraticCurveTo(x + w / 2, y - 6, x + w + 2, y + 3);
        ctx.moveTo(x - 2, y + h - 3);
        ctx.quadraticCurveTo(x + w / 2, y + h + 6, x + w + 2, y + h - 3);
        ctx.stroke();
      }
    }

    drawLilyPad(ctx, x, y, r, notchAngle) {
      ctx.fillStyle = '#5eb862';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, r, notchAngle + 0.3, notchAngle + Math.PI * 2 - 0.3);
      ctx.closePath();
      ctx.fill();
    }

    drawPath(ctx, state) {
      const allPaths = state.paths && state.paths.length > 0 ? state.paths : [state.pathPoints];
      const validPaths = allPaths.filter((pts) => pts && pts.length >= 2);
      if (validPaths.length === 0) return;
      const theme = state.mapDef.theme;

      const traceAll = () => {
        ctx.beginPath();
        for (const pts of validPaths) {
          pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        }
      };

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 외곽→테두리→내부를 모든 경로에 일괄 적용해 교차로가 자연스럽게 합쳐지게 렌더링
      ctx.strokeStyle = theme.pathOuter;
      ctx.lineWidth = 52;
      traceAll();
      ctx.stroke();

      ctx.strokeStyle = theme.pathBorder;
      ctx.lineWidth = 44;
      traceAll();
      ctx.stroke();

      ctx.strokeStyle = theme.pathInner;
      ctx.lineWidth = 36;
      traceAll();
      ctx.stroke();

      // 중앙 교차로 광장 연출 (TDS Crossroads 오마주)
      if (state.mapDef.isCrossroads && state.mapDef.crossroadsCenter) {
        const { TILE } = window.JinanTD.CONST;
        const [cc, cr] = state.mapDef.crossroadsCenter;
        const cx = cc * TILE + TILE / 2;
        const cy = cr * TILE + TILE / 2;

        // 넓은 석재 교차로 원형 광장
        ctx.fillStyle = '#d3cdc2';
        ctx.strokeStyle = '#9e978b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 40, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 4방향 횡단보도 줄무늬
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        for (let i = -1; i <= 1; i++) {
          ctx.fillRect(cx - 38, cy + i * 9 - 2.5, 11, 5); // 서
          ctx.fillRect(cx + 27, cy + i * 9 - 2.5, 11, 5); // 동
          ctx.fillRect(cx + i * 9 - 2.5, cy - 38, 5, 11); // 북
          ctx.fillRect(cx + i * 9 - 2.5, cy + 27, 5, 11); // 남
        }

        // 중앙 교차로 엠블럼 링
        ctx.fillStyle = '#efe8da';
        ctx.strokeStyle = '#c49a45';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#7c5d1c';
        ctx.font = '800 9.5px "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('교차로', cx, cy + 3.5);
      }

      ctx.strokeStyle = 'rgba(210, 174, 120, 0.45)';
      ctx.lineWidth = 4;
      ctx.setLineDash([4, 24]);
      traceAll();
      ctx.stroke();
      ctx.setLineDash([]);

      if (state.wave === 0 || !state.waveActive) {
        const dashOffset = -(state.time * 28) % 48;
        validPaths.forEach((pts, pIdx) => {
          ctx.strokeStyle = pIdx === 1 ? 'rgba(62, 134, 224, 0.44)' : 'rgba(230, 132, 46, 0.38)';
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 40]);
          ctx.lineDashOffset = dashOffset;
          ctx.beginPath();
          pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();
        });
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    drawCliffTiles(ctx, state) {
      const cliffs = state.mapDef.cliffTiles;
      if (!cliffs || cliffs.length === 0) return;
      const { TILE } = window.JinanTD.CONST;

      ctx.save();
      for (const [c, r] of cliffs) {
        const x = c * TILE + 4;
        const y = r * TILE + 4;
        const w = TILE - 8;
        const h = TILE - 8;

        // 고지대(Cliff) 입체 언덕 그림자 및 돌단
        ctx.fillStyle = 'rgba(78, 66, 46, 0.25)';
        roundRectPath(ctx, x, y + 4, w, h, 12);
        ctx.fill();

        ctx.fillStyle = '#b9ad94';
        ctx.strokeStyle = '#7e735c';
        ctx.lineWidth = 2;
        roundRectPath(ctx, x, y, w, h - 2, 12);
        ctx.fill();
        ctx.stroke();

        // 상단 밝은 고원 잔디-석판
        ctx.fillStyle = '#dce8c5';
        roundRectPath(ctx, x + 4, y + 3, w - 8, h - 10, 8);
        ctx.fill();

        // 타워가 아직 없으면 고지대 라벨 표시
        const occupied = state.towers.some((t) => t.col === c && t.row === r);
        if (!occupied) {
          ctx.fillStyle = '#5e5642';
          ctx.font = '800 10px "Noto Sans KR", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⛰️고지대', c * TILE + TILE / 2, r * TILE + TILE / 2 + 3);
        }
      }
      ctx.restore();
    }

    drawGroundDecor(ctx, state) {
      const { TILE } = window.JinanTD.CONST;
      for (const d of state.mapDef.decor) {
        if (d.type !== 'bush' && d.type !== 'flower') continue;
        if (state.towers.some((t) => t.col === d.col && t.row === d.row)) continue;

        const cx = d.col * TILE + TILE / 2;
        const cy = d.row * TILE + TILE / 2;

        if (d.type === 'bush') {
          ctx.fillStyle = 'rgba(65, 110, 45, 0.18)';
          ctx.beginPath();
          ctx.ellipse(cx, cy + 10, 17, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#6ec25a';
          ctx.beginPath();
          ctx.arc(cx - 8, cy + 4, 10, 0, Math.PI * 2);
          ctx.arc(cx + 8, cy + 4, 10, 0, Math.PI * 2);
          ctx.arc(cx, cy - 2, 12, 0, Math.PI * 2);
          ctx.fill();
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

    // 마이산 말귀 쌍봉 일러스트 (암마이봉·수마이봉)
    drawMaisanPeaks(ctx, cx, cy, time) {
      ctx.save();
      // 그림자
      ctx.fillStyle = 'rgba(60, 88, 45, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 16, 78, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // 암마이봉 (왼쪽, 약간 둥글고 높음)
      ctx.fillStyle = '#8b9987';
      ctx.strokeStyle = '#5c695a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx - 72, cy + 16);
      ctx.quadraticCurveTo(cx - 50, cy - 42, cx - 22, cy - 30);
      ctx.quadraticCurveTo(cx - 5, cy - 12, cx + 4, cy + 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 수마이봉 (오른쪽, 뾰족한 말귀 모양)
      ctx.fillStyle = '#9aa895';
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 16);
      ctx.quadraticCurveTo(cx + 18, cy - 40, cx + 42, cy - 26);
      ctx.quadraticCurveTo(cx + 62, cy - 4, cx + 74, cy + 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 봉우리 하이라이트 & 초록 이끼
      ctx.fillStyle = '#73b366';
      ctx.beginPath();
      ctx.ellipse(cx - 32, cy + 9, 26, 7, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 28, cy + 9, 28, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // 떠다니는 작은 구름
      const drift = Math.sin(time * 0.8) * 6;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(cx + drift - 5, cy - 16, 7, 0, Math.PI * 2);
      ctx.arc(cx + drift + 5, cy - 17, 9, 0, Math.PI * 2);
      ctx.arc(cx + drift + 14, cy - 15, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fffdf5';
      ctx.font = '800 11px "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('마이산', cx, cy + 11);
      ctx.restore();
    }

    drawSolidDecor(ctx, d, time) {
      const x = d.col * 60 + 30;
      const y = d.row * 60 + 34;
      const sway = Math.sin(time * 1.7 + d.col) * 1.4;

      if (d.type === 'cherry') {
        // 마이산 벚꽃나무
        ctx.fillStyle = 'rgba(56, 94, 42, 0.2)';
        ctx.beginPath();
        ctx.ellipse(x, y + 18, 22, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8f5e3c';
        roundRectPath(ctx, x - 5, y - 4, 10, 22, 4);
        ctx.fill();
        ctx.fillStyle = '#ffadc6';
        ctx.beginPath();
        ctx.arc(x - 11 + sway, y - 9, 13, 0, Math.PI * 2);
        ctx.arc(x + 11 + sway, y - 9, 13, 0, Math.PI * 2);
        ctx.arc(x + sway, y - 19, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd1e0';
        ctx.beginPath();
        ctx.arc(x - 4 + sway, y - 20, 9, 0, Math.PI * 2);
        ctx.arc(x + 7 + sway, y - 11, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.type === 'pagoda') {
        // 마이산 신비의 돌탑
        ctx.fillStyle = 'rgba(56, 94, 42, 0.2)';
        ctx.beginPath();
        ctx.ellipse(x, y + 16, 18, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        const layers = [
          { w: 28, h: 9, oy: 10 },
          { w: 22, h: 8, oy: 2 },
          { w: 16, h: 7, oy: -5 },
          { w: 11, h: 6, oy: -11 },
          { w: 7, h: 5, oy: -16 },
        ];
        layers.forEach((l, idx) => {
          ctx.fillStyle = idx % 2 === 0 ? '#a8a296' : '#c0b9ac';
          ctx.strokeStyle = '#6f695e';
          ctx.lineWidth = 1.6;
          roundRectPath(ctx, x - l.w / 2, y + l.oy - l.h / 2, l.w, l.h, 3);
          ctx.fill();
          ctx.stroke();
        });
      } else if (d.type === 'meta') {
        // 부귀 메타세쿼이아 (키 크고 뾰족한 갈색/초록 가로수)
        ctx.fillStyle = 'rgba(56, 94, 42, 0.22)';
        ctx.beginPath();
        ctx.ellipse(x, y + 18, 17, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8b5a36';
        roundRectPath(ctx, x - 4, y + 2, 8, 16, 3);
        ctx.fill();
        const isAutumn = (d.col + d.row) % 2 === 0;
        const c1 = isAutumn ? '#e08b44' : '#4a9e52';
        const c2 = isAutumn ? '#f2ab5e' : '#65bd69';
        [0, -10, -20].forEach((oy, idx) => {
          const halfW = 16 - idx * 3.5;
          ctx.fillStyle = idx === 2 ? c2 : c1;
          ctx.beginPath();
          ctx.moveTo(x + sway * (idx + 1) * 0.4, y + oy - 16);
          ctx.lineTo(x - halfW, y + oy + 6);
          ctx.lineTo(x + halfW, y + oy + 6);
          ctx.closePath();
          ctx.fill();
        });
      } else if (d.type === 'pine') {
        ctx.fillStyle = 'rgba(56, 94, 42, 0.2)';
        ctx.beginPath();
        ctx.ellipse(x, y + 17, 18, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7e5233';
        roundRectPath(ctx, x - 4, y + 2, 8, 15, 3);
        ctx.fill();
        ctx.fillStyle = '#3f8a4c';
        ctx.beginPath();
        ctx.moveTo(x + sway, y - 26);
        ctx.lineTo(x - 16, y + 4);
        ctx.lineTo(x + 16, y + 4);
        ctx.closePath();
        ctx.fill();
      } else if (d.type === 'rock') {
        // 구봉산 기암괴석
        ctx.fillStyle = 'rgba(56, 94, 42, 0.22)';
        ctx.beginPath();
        ctx.ellipse(x, y + 15, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9aa0a6';
        ctx.strokeStyle = '#646b73';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 18, y + 14);
        ctx.lineTo(x - 12, y - 8);
        ctx.lineTo(x + 2, y - 14);
        ctx.lineTo(x + 17, y - 2);
        ctx.lineTo(x + 19, y + 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#c5cbd1';
        ctx.beginPath();
        ctx.moveTo(x - 8, y - 4);
        ctx.lineTo(x + 1, y - 10);
        ctx.lineTo(x + 7, y - 2);
        ctx.closePath();
        ctx.fill();
      }
    }

    drawStartAndGoal(ctx, state) {
      const allPaths = state.paths && state.paths.length > 0 ? state.paths : [state.pathPoints];
      const validPaths = allPaths.filter((pts) => pts && pts.length >= 2);
      if (validPaths.length === 0) return;

      const isMulti = validPaths.length > 1;
      const labels = ['A', 'B'];
      const shake = state.houseShake > 0 ? Math.sin(state.time * 55) * 4 * state.houseShake : 0;
      const goalType = state.mapDef.goalType;

      // 1. 각 경로 입구 표지판
      validPaths.forEach((pts, idx) => {
        const start = pts[0];
        const next = pts[1];
        const fromTop = start.y < 10 && next.y > start.y;
        const sx = fromTop ? start.x : Math.max(20, start.x + 28);
        const sy = fromTop ? 28 : start.y;
        const signText = isMulti ? `${labels[idx] || idx + 1}${fromTop ? ' ▼' : ' ▶'}` : 'IN ▶';

        ctx.save();
        ctx.fillStyle = '#a87248';
        ctx.fillRect(sx - 3, sy - 20, 6, 14);
        ctx.fillStyle = isMulti && idx === 1 ? '#e2f0ff' : '#f8e5be';
        ctx.strokeStyle = isMulti && idx === 1 ? '#366cb0' : '#9c683e';
        ctx.lineWidth = 2;
        roundRectPath(ctx, sx - 18, sy - 34, 36, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isMulti && idx === 1 ? '#23599c' : '#d96b38';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(signText, sx, sy - 21);
        ctx.restore();
      });

      // 2. 각 경로 출구(기지) 건물
      validPaths.forEach((pts, idx) => {
        const end = pts[pts.length - 1];
        const hx = end.x - 10 + shake;
        const hy = end.y;
        this.drawGoalHouse(ctx, hx, hy, goalType, state.time, isMulti ? `기지 ${labels[idx] || idx + 1}` : null);
      });
    }

    drawGoalHouse(ctx, hx, hy, goalType, time, customLabel = null) {
      ctx.save();
      ctx.fillStyle = 'rgba(65, 92, 42, 0.26)';
      ctx.beginPath();
      ctx.ellipse(hx, hy + 24, 28, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      if (goalType === 'pagodaHouse') {
        // 마이산 천지탑(돌탑 사당)
        const tiers = [
          { w: 42, h: 10, oy: 16 },
          { w: 34, h: 9, oy: 6 },
          { w: 26, h: 8, oy: -3 },
          { w: 19, h: 7, oy: -11 },
          { w: 12, h: 6, oy: -18 },
        ];
        tiers.forEach((t, i) => {
          ctx.fillStyle = i % 2 === 0 ? '#b7b0a2' : '#d0c8b8';
          ctx.strokeStyle = '#6f6759';
          ctx.lineWidth = 2;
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
      } else if (goalType === 'spaHouse') {
        ctx.fillStyle = '#f5e2c4';
        ctx.strokeStyle = '#a87c4f';
        ctx.lineWidth = 2.2;
        roundRectPath(ctx, hx - 24, hy - 10, 48, 32, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ff9852';
        ctx.beginPath();
        ctx.ellipse(hx, hy + 4, 17, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffbe76';
        ctx.beginPath();
        ctx.ellipse(hx, hy + 3, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#d9534f';
        ctx.strokeStyle = '#992c29';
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
          ctx.fillStyle = i % 2 === 0 ? '#ff6b6b' : '#fff5e6';
          ctx.fillRect(hx - 25 + i * 10, hy - 20, 10, 14);
        }
        ctx.strokeStyle = '#c04444';
        ctx.lineWidth = 2;
        roundRectPath(ctx, hx - 25, hy - 20, 50, 14, 5);
        ctx.stroke();

        ctx.fillStyle = '#ffe599';
        roundRectPath(ctx, hx - 18, hy - 2, 36, 16, 4);
        ctx.fill();
        ctx.fillStyle = '#8b4513';
        ctx.font = '800 9.5px "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(customLabel || '장터', hx, hy + 10);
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

      if (state.placingType && state.hoverTile) {
        const { col, row } = state.hoverTile;
        const canPlace = state.canPlaceAt(col, row);
        const def = window.JinanTD.TOWERS[state.placingType];
        const lv0 = def.levels[0];
        const cx = col * TILE + TILE / 2;
        const cy = row * TILE + TILE / 2;

        ctx.save();
        ctx.fillStyle = canPlace ? 'rgba(95, 184, 91, 0.18)' : 'rgba(255, 92, 108, 0.18)';
        ctx.strokeStyle = canPlace ? 'rgba(68, 150, 65, 0.75)' : 'rgba(220, 62, 78, 0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, lv0.range, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = canPlace ? 'rgba(130, 224, 114, 0.36)' : 'rgba(255, 107, 122, 0.38)';
        roundRectPath(ctx, col * TILE + 4, row * TILE + 4, TILE - 8, TILE - 8, 12);
        ctx.fill();

        ctx.globalAlpha = 0.78;
        this.drawTowerArt(ctx, state.placingType, cx, cy, 0, 0, 0, state.time);
        ctx.restore();
      }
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

    drawTower(ctx, t, state) {
      const isSelected = state.selectedTower === t;
      const bounce = t.type === 'farm' ? 0 : Math.sin(state.time * 3.4 + t.col * 1.1 + t.row) * 1.5;

      ctx.save();
      ctx.fillStyle = 'rgba(62, 95, 40, 0.2)';
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + 18, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isSelected ? '#fff2b2' : '#e6d3ad';
      ctx.strokeStyle = isSelected ? '#e89d20' : '#bfa57a';
      ctx.lineWidth = isSelected ? 2.8 : 1.8;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + 14, 20, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 서포트 버프 표시 (공속/할인/사거리 오라 적용 중)
      if (t.fireRateBuff > 0 || t.discountBuff > 0) {
        ctx.strokeStyle = 'rgba(155, 92, 236, 0.78)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(t.x, t.y + 14, 24, 11, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 진화 분기 색 틴트 오라 (판 내 진화 완료 시)
      if (t.branch) {
        const evos = t.getDef().evolutions || [];
        const bIdx = evos.findIndex((e) => e.id === t.branch);
        const tintStroke = bIdx === 1 ? 'rgba(56, 189, 248, 0.9)' : 'rgba(255, 196, 36, 0.95)';
        const tintFill = bIdx === 1 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 206, 68, 0.24)';
        ctx.save();
        ctx.fillStyle = tintFill;
        ctx.strokeStyle = tintStroke;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(t.x, t.y + 2, 23 + Math.sin(state.time * 5) * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const recoil = t.recoil > 0 ? t.recoil : 0;
      const stunShake = t.stunTimer > 0 ? Math.sin(state.time * 42) * 2 : 0;
      ctx.translate(t.x + stunShake, t.y + bounce);
      ctx.scale(1 + recoil * 0.15, 1 - recoil * 0.13);
      if (t.stunTimer > 0) ctx.globalAlpha = 0.72;

      this.drawTowerArt(ctx, t.type, 0, 0, t.level, t.angle, recoil, state.time);
      ctx.restore();

      // 보스 충격파 기절(Stun) 표시
      if (t.stunTimer > 0) {
        ctx.save();
        for (let i = 0; i < 3; i++) {
          const a = state.time * 6.5 + (i * Math.PI * 2) / 3;
          ctx.fillStyle = '#ffe04d';
          ctx.strokeStyle = '#9e6200';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(t.x + Math.cos(a) * 14, t.y - 20 + Math.sin(a) * 4, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(72, 42, 112, 0.88)';
        roundRectPath(ctx, t.x - 19, t.y - 35, 38, 13, 6);
        ctx.fill();
        ctx.fillStyle = '#ffe46b';
        ctx.font = '800 9px "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⚡${t.stunTimer.toFixed(1)}s`, t.x, t.y - 25.5);
        ctx.restore();
      }

      // Lv.1~Lv.6 / 진화 배지 표시 (내부 인덱스 0~5 -> 표시 level + 1)
      if (t.level > 0 || t.branch) {
        const def = t.getDef();
        const maxIdx = def && def.levels ? def.levels.length - 1 : 5;
        const isMax = t.level >= maxIdx;
        const label = t.branch ? '✨진화' : isMax ? 'MAX' : `Lv.${t.level + 1}`;
        ctx.save();
        ctx.fillStyle = t.branch ? '#ffb703' : isMax ? '#ffbf2e' : '#5fb85b';
        ctx.strokeStyle = t.branch ? '#7c3f00' : isMax ? '#8f5900' : '#2d6b29';
        ctx.lineWidth = 1.4;
        const bw = t.branch ? 36 : 30;
        roundRectPath(ctx, t.x - bw / 2, t.y + 16, bw, 13, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = t.branch || isMax ? '#4a2c00' : '#ffffff';
        ctx.font = '800 9px "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, t.x, t.y + 25.5);
        ctx.restore();
      }
    }

    drawTowerArt(ctx, type, x, y, level, angle, recoil, time) {
      ctx.save();
      ctx.translate(x, y);

      if (type === 'apple') {
        // 진안 고랭지 사과 수호자
        ctx.fillStyle = level === 2 ? '#ff6b4a' : '#ef4c58';
        ctx.strokeStyle = '#9c222c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 2, 14.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 사과 하이라이트
        ctx.fillStyle = 'rgba(255,255,255,0.38)';
        ctx.beginPath();
        ctx.ellipse(-6, -4, 4, 2.5, -0.5, 0, Math.PI * 2);
        ctx.fill();

        // 꼭지 + 초록 잎
        ctx.strokeStyle = '#754624';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(1, -17);
        ctx.stroke();
        ctx.fillStyle = '#5ec454';
        ctx.beginPath();
        ctx.ellipse(6, -14, 5.5, 3, -0.4, 0, Math.PI * 2);
        ctx.fill();

        if (level >= 2) {
          ctx.fillStyle = '#ffd541';
          ctx.beginPath();
          ctx.arc(-5, -14, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        this.drawCuteFace(ctx, 0, 2, 4.4);
      } else if (type === 'watermelon') {
        // 진안 고원 수박 수호자
        ctx.fillStyle = '#47a855';
        ctx.strokeStyle = '#24662e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 2, 15.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 수박 줄무늬
        ctx.strokeStyle = '#24662e';
        ctx.lineWidth = 2.2;
        [-7, 0, 7].forEach((ox) => {
          ctx.beginPath();
          ctx.moveTo(ox, -12);
          ctx.quadraticCurveTo(ox * 1.25, 2, ox, 15);
          ctx.stroke();
        });

        // 웃는 얼굴 배경 반짝
        ctx.fillStyle = level >= 1 ? '#ff7d8d' : '#ff94a2';
        ctx.beginPath();
        ctx.arc(0, 3, 9.5, 0, Math.PI * 2);
        ctx.fill();
        this.drawCuteFace(ctx, 0, 2, 3.8);

        if (level >= 2) {
          ctx.fillStyle = '#7ee2ff';
          ctx.beginPath();
          ctx.arc(0, -15 + Math.sin(time * 5) * 1.5, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (type === 'pig') {
        // 진안 흑돼지 '깜도야'
        // 귀
        ctx.fillStyle = '#4a3f3d';
        ctx.strokeStyle = '#261e1d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(-10, -10, 5.5, 6.5, -0.5, 0, Math.PI * 2);
        ctx.ellipse(10, -10, 5.5, 6.5, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 통통한 검은 몸통
        ctx.fillStyle = '#4a3f3d';
        ctx.beginPath();
        ctx.ellipse(0, 2, 15.5, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Lv2 이상 빨간 머리띠
        if (level >= 1) {
          ctx.fillStyle = level === 2 ? '#ffd23f' : '#ff5a67';
          roundRectPath(ctx, -13, -9, 26, 4.5, 2);
          ctx.fill();
        }

        // 분홍 돼지코
        ctx.fillStyle = '#ff9eb5';
        ctx.strokeStyle = '#a85167';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 4, 6.5, 4.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#6b2c3b';
        ctx.beginPath();
        ctx.arc(-2.2, 4, 1.3, 0, Math.PI * 2);
        ctx.arc(2.2, 4, 1.3, 0, Math.PI * 2);
        ctx.fill();

        // 반짝이는 눈
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(-5.5, -2.5, 2.5, 0, Math.PI * 2);
        ctx.arc(5.5, -2.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1f1817';
        ctx.beginPath();
        ctx.arc(-5.3, -2.5, 1.4, 0, Math.PI * 2);
        ctx.arc(5.3, -2.5, 1.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'chili') {
        // 진안 청정 고추 명사수
        ctx.fillStyle = level === 2 ? '#ff3d2e' : '#e84135';
        ctx.strokeStyle = '#8f1b13';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 2, 12.5, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 초록 꼭지 모자
        ctx.fillStyle = '#4cb848';
        ctx.strokeStyle = '#286e25';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, -10, 9, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.quadraticCurveTo(5, -21, 9, -18);
        ctx.stroke();

        this.drawCuteFace(ctx, 0, 1, 4.1);

        // 조준 활
        ctx.save();
        ctx.rotate(angle);
        ctx.strokeStyle = level >= 1 ? '#ffd03b' : '#b86c28';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(11 - recoil * 3, 0, 8, -0.85, 0.85);
        ctx.stroke();
        ctx.restore();
      } else if (type === 'shiitake') {
        // 진안 참나무 표고버섯 (백화고)
        ctx.fillStyle = '#fff3e2';
        ctx.strokeStyle = '#8c6b50';
        ctx.lineWidth = 2;
        roundRectPath(ctx, -9, -1, 18, 16, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = level === 2 ? '#8b572a' : '#a86b3a';
        ctx.strokeStyle = '#5e391c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -2, 16.5, Math.PI, 0);
        ctx.quadraticCurveTo(16.5, 4, 0, 3);
        ctx.quadraticCurveTo(-16.5, 4, -16.5, -2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 백화고 특유의 하얀 별꽃 무늬
        ctx.strokeStyle = level >= 1 ? '#fff2b2' : '#f7e6cf';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(0, -4);
        ctx.moveTo(-5, -8);
        ctx.lineTo(5, -8);
        ctx.stroke();

        this.drawCuteFace(ctx, 0, 7, 3.8);
      } else if (type === 'redginseng') {
        // 진안 홍삼 도사 (황금빛 사포닌 오라!)
        const glow = 0.5 + 0.5 * Math.sin(time * 5);
        ctx.fillStyle = `rgba(255, 200, 82, ${0.22 + glow * 0.14})`;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();

        // 홍삼 뿌리 다리
        ctx.fillStyle = '#d47c3c';
        ctx.strokeStyle = '#7d3f14';
        ctx.lineWidth = 2;
        roundRectPath(ctx, -10, 6, 7, 10, 3);
        ctx.fill();
        ctx.stroke();
        roundRectPath(ctx, 3, 6, 7, 10, 3);
        ctx.fill();
        ctx.stroke();

        // 홍삼 본체
        ctx.fillStyle = level === 2 ? '#e88b35' : '#d97a36';
        ctx.beginPath();
        ctx.ellipse(0, 0, 13.5, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 붉은 도사 모자 + 황금 장식
        ctx.fillStyle = '#c93a2b';
        ctx.strokeStyle = '#751a11';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-12, -10);
        ctx.lineTo(0, -22);
        ctx.lineTo(12, -10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd541';
        ctx.beginPath();
        ctx.arc(0, -22, 3.2, 0, Math.PI * 2);
        ctx.fill();

        this.drawCuteFace(ctx, 0, 0, 4.2);

        // 손에 든 사포닌 황금 구슬
        const ox = Math.cos(angle) * (15 - recoil * 3);
        const oy = Math.sin(angle) * (15 - recoil * 3);
        ctx.fillStyle = '#ffe052';
        ctx.beginPath();
        ctx.arc(ox, oy, 4.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'farm') {
        // 진안 표고·인삼 농장 (Farm - 비전투 경제 타워)
        ctx.fillStyle = '#9e7048';
        ctx.strokeStyle = '#634125';
        ctx.lineWidth = 2;
        roundRectPath(ctx, -18, -6, 36, 22, 8);
        ctx.fill();
        ctx.stroke();

        // 밭 고랑
        ctx.fillStyle = '#7e5330';
        roundRectPath(ctx, -14, -2, 28, 4, 2);
        ctx.fill();
        roundRectPath(ctx, -14, 6, 28, 4, 2);
        ctx.fill();

        // 레벨별 자라나는 인삼·표고 작물 (Lv.0 -> Lv.5 황금 대농장)
        const cropCount = Math.min(3, 1 + Math.floor((level + 1) / 2));
        const xs = cropCount === 1 ? [0] : cropCount === 2 ? [-8, 8] : [-10, 0, 10];
        const sway = Math.sin(time * 2.6) * 1.4;
        for (const cx of xs) {
          ctx.fillStyle = level >= 4 ? '#ffd24c' : '#5fc257';
          ctx.strokeStyle = level >= 4 ? '#9e6800' : '#2f782b';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(cx - 3 + sway, -9, 5, 3, -0.5, 0, Math.PI * 2);
          ctx.ellipse(cx + 3 + sway, -9, 5, 3, 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // 인삼 열매/표고 갓 포인트
          ctx.fillStyle = level >= 3 ? '#ff6b57' : '#d9985a';
          ctx.beginPath();
          ctx.arc(cx + sway, -13, level >= 5 ? 4.2 : 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Lv.5 황금 코인 반짝임
        if (level >= 5) {
          const fy = -22 + Math.sin(time * 4.5) * 2.5;
          ctx.fillStyle = '#ffd541';
          ctx.strokeStyle = '#a86c08';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, fy, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (type === 'support') {
        // 진안 풍물단 부스 (Commander / DJ 역할)
        const beat = Math.sin(time * 7) * 1.2;

        // 무대 받침 + 붉은 북
        ctx.fillStyle = '#d94c4c';
        ctx.strokeStyle = '#7c2020';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 3, 15, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 북면 (태극/크림)
        ctx.fillStyle = '#fff5dc';
        ctx.beginPath();
        ctx.ellipse(0, 3, 10, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4e79d6';
        ctx.beginPath();
        ctx.arc(-2.5, 3, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e85050';
        ctx.beginPath();
        ctx.arc(2.5, 3, 3.2, 0, Math.PI * 2);
        ctx.fill();

        // 상모/지붕 장식 깃발
        ctx.strokeStyle = '#6c38b0';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(0, -19 + beat);
        ctx.stroke();

        ctx.fillStyle = level >= 3 ? '#ffd24c' : '#a86cf0';
        ctx.beginPath();
        ctx.moveTo(0, -20 + beat);
        ctx.lineTo(13, -15 + beat);
        ctx.lineTo(0, -10 + beat);
        ctx.closePath();
        ctx.fill();

        // 음표 반짝임
        const noteY = -22 + Math.sin(time * 5.2) * 3;
        ctx.fillStyle = level >= 5 ? '#ffe052' : '#c694ff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('♪', -12, noteY);
      } else {
        // 신규/범용 타워 안전장치 폴백: def.bgColor 원 + def.emoji + 레벨 핍(level+1개)
        const def = window.JinanTD && window.JinanTD.TOWERS ? window.JinanTD.TOWERS[type] : null;
        const bg = (def && def.bgColor) || '#eaf5dc';
        const stroke = (def && def.accentColor) || '#4e7a3d';
        const emoji = (def && def.emoji) || '🗼';

        ctx.fillStyle = bg;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 1, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = '18px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(emoji, 0, 2);

        // 레벨 핍 (level + 1개, 상단 호 형태)
        const pips = Math.max(1, Math.min(6, level + 1));
        const spread = Math.min(24, (pips - 1) * 5.2);
        for (let i = 0; i < pips; i++) {
          const px = pips === 1 ? 0 : -spread / 2 + (spread * i) / (pips - 1);
          const py = -18.5;
          ctx.fillStyle = level >= 5 ? '#ffd23f' : stroke;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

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

    drawEnemy(ctx, e, time) {
      const hop = Math.abs(Math.sin(time * (e.type === 'hopper' ? 11 : 6.5) + e.seed)) * (e.type === 'hopper' ? 8 : 3.5);
      const flyLift = e.flying ? 12 + Math.sin(time * 7 + e.seed) * 3 : 0;
      const x = e.x;
      const y = e.y - hop - flyLift;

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

      ctx.save();
      if (e.hidden) {
        ctx.globalAlpha = 0.56;
      }
      ctx.fillStyle = e.flying ? 'rgba(50, 45, 30, 0.14)' : 'rgba(70, 55, 30, 0.2)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + e.radius * 0.7, e.radius * (e.flying ? 0.65 : 0.85), e.radius * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(x, y);
      if (e.facingLeft) ctx.scale(-1, 1);

      const flash = e.hitFlash > 0;

      if (e.type === 'caterpillar') {
        const w = Math.sin(time * 9 + e.seed) * 2;
        ctx.fillStyle = flash ? '#fff' : '#7ed957';
        ctx.strokeStyle = '#3f8527';
        ctx.lineWidth = 2;
        [-11, -2, 8].forEach((ox, idx) => {
          ctx.beginPath();
          ctx.arc(ox, idx === 1 ? -w : w * 0.6, idx === 2 ? 9.5 : 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        ctx.fillStyle = '#222';
        ctx.beginPath();
        ctx.arc(11, -1, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'hopper') {
        ctx.fillStyle = flash ? '#fff' : '#a7df5c';
        ctx.strokeStyle = '#4e7c1e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 9, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-4, 2);
        ctx.lineTo(-10, -8);
        ctx.lineTo(-15, 6);
        ctx.stroke();
        ctx.fillStyle = '#222';
        ctx.beginPath();
        ctx.arc(8, -2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'boar') {
        // 욕심쟁이 멧돼지
        ctx.fillStyle = flash ? '#fff' : '#8c614c';
        ctx.strokeStyle = '#4d3124';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 1, 16, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 어금니
        ctx.fillStyle = '#fff9e6';
        ctx.beginPath();
        ctx.moveTo(11, 5);
        ctx.lineTo(18, -2);
        ctx.lineTo(15, 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#222';
        ctx.beginPath();
        ctx.arc(9, -3, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'magpie') {
        // 곶감 도둑 까치
        const flap = Math.sin(time * 22 + e.seed) * 6;
        ctx.fillStyle = flash ? '#fff' : '#35435c';
        ctx.strokeStyle = '#1a2230';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 13, 9.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 하얀 배
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.ellipse(2, 4, 8, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // 날개
        ctx.fillStyle = '#2b374d';
        ctx.beginPath();
        ctx.ellipse(-3, -6 + flap * 0.4, 9, 4.2, -0.35, 0, Math.PI * 2);
        ctx.fill();
        // 부리
        ctx.fillStyle = '#ffb82e';
        ctx.beginPath();
        ctx.moveTo(12, -2);
        ctx.lineTo(19, 0);
        ctx.lineTo(12, 3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(8, -2.5, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'mistSlime' || e.type === 'miniMist') {
        const r = e.radius;
        const squish = Math.sin(time * 7 + e.seed) * 0.1;
        ctx.scale(1 + squish, 1 - squish);
        ctx.fillStyle = flash ? '#fff' : (e.type === 'mistSlime' ? '#78d2f5' : '#a8e8ff');
        ctx.strokeStyle = '#338cb5';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 2, r, Math.PI, 0);
        ctx.quadraticCurveTo(r, r * 0.75, 0, r * 0.75);
        ctx.quadraticCurveTo(-r, r * 0.75, -r, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.32, -r * 0.25, r * 0.24, r * 0.14, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1b475e';
        ctx.beginPath();
        ctx.arc(r * 0.18, 0, r * 0.13, 0, Math.PI * 2);
        ctx.arc(r * 0.52, 0, r * 0.13, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'ironBeetle') {
        // 무쇠 장수풍뎅이 (Lead / 납 면역 중장갑)
        ctx.fillStyle = flash ? '#fff' : '#586270';
        ctx.strokeStyle = '#252b33';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 1, 17, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 금속 광택 & 리벳
        ctx.fillStyle = '#aeb9c7';
        ctx.beginPath();
        ctx.ellipse(-4, -5, 6.5, 3, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#cfd8e3';
        [[-8, 3], [0, 6], [6, 3]].forEach(([rx, ry]) => {
          ctx.beginPath();
          ctx.arc(rx, ry, 1.8, 0, Math.PI * 2);
          ctx.fill();
        });
        // 강철 뿔
        ctx.strokeStyle = '#9aa7b8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(14, -1);
        ctx.lineTo(22, -7);
        ctx.stroke();
        ctx.fillStyle = '#ff6b6b';
        ctx.beginPath();
        ctx.arc(10, -2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'breaker' || e.type === 'miniBreaker') {
        // 마이산 바위 분열체 / 꼬마 돌멩이 (Breaker)
        const r = e.radius;
        ctx.fillStyle = flash ? '#fff' : (e.type === 'breaker' ? '#8c8477' : '#aba294');
        ctx.strokeStyle = '#4f4940';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-r, 4);
        ctx.lineTo(-r * 0.7, -r * 0.85);
        ctx.lineTo(r * 0.2, -r);
        ctx.lineTo(r, -r * 0.3);
        ctx.lineTo(r * 0.85, r * 0.7);
        ctx.lineTo(-r * 0.6, r * 0.75);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 분열 예고 균열선 (Breaker)
        if (e.type === 'breaker') {
          ctx.strokeStyle = '#ffb347';
          ctx.lineWidth = 1.8;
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
        ctx.arc(r * 0.35, -2, e.type === 'breaker' ? 2.8 : 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.isBoss) {
        // 난이도별 보스 스타일 (중간보스 / Easy 먹구름 / Molten 화염용왕 / Fallen 대마왕)
        const style = e.def.bossStyle || 'storm';
        const palette = {
          storm: { body: '#6c5b8c', stroke: '#3a2c54', crown: '#ffd541', eye: '#ffe96b' },
          easy: { body: '#5a6b8c', stroke: '#2c3a54', crown: '#dbe4f0', eye: '#a8e4ff' },
          molten: { body: '#d9481f', stroke: '#701805', crown: '#ffcf38', eye: '#fff394' },
          fallen: { body: '#34244d', stroke: '#150b24', crown: '#66f2ff', eye: '#70f5ff' },
        }[style] || { body: '#6c5b8c', stroke: '#3a2c54', crown: '#ffd541', eye: '#ffe96b' };

        const scale = e.radius / 26;
        ctx.scale(scale, scale);

        if (style === 'molten' || style === 'fallen') {
          ctx.fillStyle = style === 'molten' ? 'rgba(255, 118, 42, 0.25)' : 'rgba(110, 232, 255, 0.22)';
          ctx.beginPath();
          ctx.arc(0, 0, 29, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = flash ? '#fff' : palette.body;
        ctx.strokeStyle = palette.stroke;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(-12, 4, 15, 0, Math.PI * 2);
        ctx.arc(12, 4, 15, 0, Math.PI * 2);
        ctx.arc(0, -4, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 왕관
        ctx.fillStyle = palette.crown;
        ctx.strokeStyle = palette.stroke;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-11, -18);
        ctx.lineTo(-13, -30);
        ctx.lineTo(-4, -24);
        ctx.lineTo(0, -34);
        ctx.lineTo(4, -24);
        ctx.lineTo(13, -30);
        ctx.lineTo(11, -18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 눈
        ctx.fillStyle = palette.eye;
        ctx.beginPath();
        ctx.arc(-6, -1, 4, 0, Math.PI * 2);
        ctx.arc(8, -1, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#181024';
        ctx.beginPath();
        ctx.arc(-5, -1, 2, 0, Math.PI * 2);
        ctx.arc(9, -1, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      if (e.slowTimer > 0) {
        ctx.strokeStyle = 'rgba(82, 196, 255, 0.85)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(x, y, e.radius + 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (e.burnTimer > 0) {
        ctx.strokeStyle = 'rgba(255, 115, 45, 0.9)';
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
      if (e.lead) badges.push({ text: '⚙️납', bg: '#3e4652', fg: '#ffe082' });
      if (e.flying) badges.push({ text: '🪽비행', bg: '#2f82b8', fg: '#ffffff' });
      if (e.armorShredded > 0) {
        badges.push({ text: `💔${Math.round(e.defense * 100)}%`, bg: '#b85a1c', fg: '#fff3d1' });
      } else if (e.defense > 0) {
        badges.push({ text: `🛡️${Math.round(e.defense * 100)}%`, bg: '#496387', fg: '#e8f1ff' });
      }
      if (e.def && e.def.isBreaker) badges.push({ text: '💥분열', bg: '#b85d19', fg: '#fff4d6' });

      const showBar = e.hp < e.maxHp || e.isBoss || badges.length > 0;
      if (showBar) {
        const bw = e.isBoss ? 52 : 32;
        const bh = e.isBoss ? 6 : 4.5;
        const bx = x - bw / 2;
        const by = y - e.radius - (e.isBoss ? 36 : 14);
        const ratio = Math.max(0, e.hp / e.maxHp);

        ctx.fillStyle = 'rgba(45, 36, 28, 0.58)';
        roundRectPath(ctx, bx - 1, by - 1, bw + 2, bh + 2, 3);
        ctx.fill();
        ctx.fillStyle = ratio > 0.5 ? '#66d964' : ratio > 0.25 ? '#ffc947' : '#ff6675';
        roundRectPath(ctx, bx, by, bw * ratio, bh, 2.5);
        ctx.fill();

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

    drawProjectiles(ctx, state) {
      for (const p of state.projectiles) {
        ctx.save();
        ctx.translate(p.x, p.y);
        if (p.towerType === 'apple') {
          ctx.fillStyle = '#ef4c58';
          ctx.beginPath();
          ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#5ec454';
          ctx.beginPath();
          ctx.arc(2, -4, 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.towerType === 'watermelon') {
          ctx.fillStyle = '#47a855';
          ctx.strokeStyle = '#ff8091';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (p.towerType === 'pig') {
          ctx.fillStyle = '#ff9eb5';
          ctx.strokeStyle = '#5c4641';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (p.towerType === 'chili') {
          ctx.rotate(Math.atan2(p.vy, p.vx));
          ctx.strokeStyle = p.isCrit ? '#ff3d2e' : '#ff7b3b';
          ctx.lineWidth = p.isCrit ? 4.2 : 3.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-10, 0);
          ctx.lineTo(8, 0);
          ctx.stroke();
        } else if (p.towerType === 'shiitake') {
          ctx.fillStyle = '#d4a373';
          ctx.beginPath();
          ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff5cc';
          ctx.beginPath();
          ctx.arc(-1.5, -1.5, 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.towerType === 'redginseng') {
          ctx.fillStyle = '#ffbf3c';
          ctx.strokeStyle = '#d9532f';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          // 신규/범용 투사체 안전장치 폴백: def.accentColor 작은 원
          const def = window.JinanTD && window.JinanTD.TOWERS ? window.JinanTD.TOWERS[p.towerType] : null;
          ctx.fillStyle = (def && def.accentColor) || '#ff9f43';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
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
      if (theme.petals || theme.autumnLeaves) {
        ctx.save();
        for (let i = 0; i < this.petals.length; i++) {
          const p = this.petals[i];
          const x = ((p.x + state.time * p.speed + Math.sin(state.time * 2 + p.sway) * 16) % 920) - 10;
          const y = ((p.y + state.time * p.speed * 0.7) % 620) - 10;
          ctx.fillStyle = theme.autumnLeaves
            ? (i % 2 === 0 ? 'rgba(232, 98, 46, 0.80)' : 'rgba(245, 174, 52, 0.82)')
            : 'rgba(255, 186, 208, 0.78)';
          ctx.beginPath();
          ctx.ellipse(x, y, p.size * (theme.autumnLeaves ? 1.25 : 1), p.size * 0.55, state.time + p.sway, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (theme.mist) {
        ctx.save();
        for (let i = 0; i < 4; i++) {
          const mx = ((i * 250 + state.time * 14) % 1040) - 70;
          const my = 70 + i * 135;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
          ctx.beginPath();
          ctx.ellipse(mx, my, 95, 24, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawSkillOverlays(ctx, state) {
      const { WIDTH, HEIGHT } = window.JinanTD.CONST;
      if (state.spaFlash > 0) {
        const a = state.spaFlash;
        ctx.save();
        ctx.fillStyle = `rgba(255, 168, 92, ${a * 0.34})`;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        for (let i = 0; i < 6; i++) {
          const bx = 90 + i * 145;
          const grad = ctx.createLinearGradient(bx, 0, bx + 40, HEIGHT);
          grad.addColorStop(0, `rgba(255, 226, 138, ${a * 0.68})`);
          grad.addColorStop(1, `rgba(255, 152, 72, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(bx - 22, 0);
          ctx.lineTo(bx + 22, 0);
          ctx.lineTo(bx + 80, HEIGHT);
          ctx.lineTo(bx + 5, HEIGHT);
          ctx.closePath();
          ctx.fill();
        }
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

    // 자유 활보 수호대장(내 캐릭터) 렌더링
    drawPlayer(ctx, p, state) {
      const time = state.time;
      const prox = state.proximityTower;

      // 근접한 타워와 부드러운 연결 점선 & 하이라이트 링
      if (prox) {
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 179, 26, 0.78)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + 6);
        ctx.lineTo(prox.x, prox.y + 8);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(255, 200, 56, 0.88)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(prox.x, prox.y + 14, 26 + Math.sin(time * 5) * 1.5, 12, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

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

      const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3.8 : Math.sin(time * 3.2) * 1.1;
      const legSwing = p.moving ? Math.sin(p.walkPhase) * 4.2 : 0;

      ctx.save();
      ctx.translate(p.x, p.y);

      // 발밑 그림자 & 은은한 탐색 링
      ctx.fillStyle = 'rgba(42, 56, 28, 0.24)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = prox ? 'rgba(245, 179, 26, 0.55)' : 'rgba(95, 184, 91, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 14, 18, 8, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(0, -bob);
      if (p.facingLeft) ctx.scale(-1, 1);

      // 걷는 다리
      ctx.strokeStyle = '#3f352b';
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, 6);
      ctx.lineTo(-4 - legSwing, 13);
      ctx.moveTo(4, 6);
      ctx.lineTo(4 + legSwing, 13);
      ctx.stroke();

      // 진안 수호대 망토 + 초록 튜닉
      ctx.fillStyle = '#3d8f44';
      ctx.strokeStyle = '#245929';
      ctx.lineWidth = 1.8;
      roundRectPath(ctx, -9.5, -4, 19, 13, 6);
      ctx.fill();
      ctx.stroke();

      // 황금 머플러
      ctx.fillStyle = '#ffd24c';
      roundRectPath(ctx, -9, -5.5, 18, 4.2, 2);
      ctx.fill();

      // 동그란 머리
      ctx.fillStyle = '#ffe2c2';
      ctx.strokeStyle = '#8c5d38';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -13, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 수호대장 탐험 모자
      ctx.fillStyle = '#4ea84b';
      ctx.strokeStyle = '#256123';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -16, 10.2, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 모자 챙
      ctx.fillStyle = '#3c8c39';
      roundRectPath(ctx, -12, -17, 24, 3.6, 2);
      ctx.fill();
      // 황금 산봉우리 배지
      ctx.fillStyle = '#ffd541';
      ctx.beginPath();
      ctx.moveTo(-3.5, -18.5);
      ctx.lineTo(0, -23);
      ctx.lineTo(3.5, -18.5);
      ctx.closePath();
      ctx.fill();

      // 얼굴 (오른쪽/왼쪽 방향 따라 살짝 오프셋)
      this.drawCuteFace(ctx, 1.5, -12, 3.6);

      ctx.restore();

      // 발밑 이름표 ("🚩 나")
      ctx.fillStyle = 'rgba(46, 84, 38, 0.88)';
      roundRectPath(ctx, -17, 17, 34, 13, 6);
      ctx.fill();
      ctx.fillStyle = '#fff9db';
      ctx.font = '800 9px "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🚩 나', 0, 26.5);

      ctx.restore();
    }

    // 내 캐릭터가 유닛 근처에 갔을 때 캔버스 위에 뜨는 상세 정보 카드
    drawProximityCard(ctx, state) {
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
      const titleText = `${def.emoji} ${evo ? evo.name : def.name}`;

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
      if (!t.isNonCombat() && t.hasLeadPierce()) traits.push('⚙️납관통');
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

      // 1행: 이름 + 레벨 배지
      ctx.textAlign = 'left';
      ctx.fillStyle = '#33291e';
      ctx.font = '800 13px "Noto Sans KR", sans-serif';
      ctx.fillText(titleText, cx + 11, cy + 20);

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

  window.JinanTD.JinanRenderer = JinanRenderer;
})();
