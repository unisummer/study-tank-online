/* =========================================================
   공부하는 탱크 — 공용 엔진 (서버와 휴대폰이 같이 씀)
   - 씨앗 번호 하나로 똑같은 맵을 만든다 (그림 기능 없이 계산만)
   - 서버는 이 엔진으로 포탄·폭발·피해·낙하·보급 상자·컴퓨터 탱크를 계산하고,
     휴대폰은 그 결과(사건 목록 + 위치 기록)를 받아 그대로 보여 준다.
   - 혼자 하기 게임(index.html)의 물리 코드를 그대로 옮겨 왔다.
   ========================================================= */
(function (root) {
'use strict';
const GRAV = 520, VMAX = 950, WINDMAX = 150;
const WSTAT = {
  basic: { dmg: 30, r: 30 }, zeus: { dmg: 0, r: 20, ult: 1 }, poseidon: { dmg: 0, r: 20, ult: 1 }, earth: { dmg: 0, r: 20, ult: 1 }, sun: { dmg: 0, r: 20, ult: 1 }, gasX: { dmg: 20, r: 40, gas: 1 }, fireX: { dmg: 30, r: 60, gas: 1 }, drill: { dmg: 36, r: 32 }, shock: { dmg: 10, r: 22, shock: 190 }, drillt: { dmg: 0, r: 9 }, scatter: { dmg: 17, r: 22 }, mid: { dmg: 38, r: 42 }, multi: { dmg: 8, r: 16 }, gasS: { dmg: 0, r: 8, gas: 1 }, gasM: { dmg: 0, r: 9, gas: 1 }, gasL: { dmg: 0, r: 10, gas: 1 }, fire: { dmg: 12, r: 22, gas: 1 }, homing: { dmg: 22, r: 26 }, homing0: { dmg: 22, r: 26 }, big: { dmg: 48, r: 56 }, dig: { dmg: 8, r: 78 },
  mirv: { dmg: 20, r: 26 }, roller: { dmg: 34, r: 34 }, dirtS: { dmg: 0, r: 36, dirt: 1 }, dirt: { dmg: 0, r: 62, dirt: 1 },
  dirtL: { dmg: 0, r: 105, dirt: 1 }, dirtX: { dmg: 0, r: 300, dirt: 1 }, triple: { dmg: 24, r: 34 }, leap: { dmg: 22, r: 30 }, napalm: { dmg: 9, r: 16 },
  air: { dmg: 20, r: 30 }, death: { dmg: 28, r: 44 }, nuke: { dmg: 90, r: 430 }, mirvc: { dmg: 20, r: 26 },
  deathc: { dmg: 28, r: 44 }, airb: { dmg: 20, r: 30 }, napf: { dmg: 9, r: 16 }, tri2: { dmg: 24, r: 46 }, tri3: { dmg: 26, r: 60 },
  bolt: { dmg: 18, r: 24 }, meteor: { dmg: 26, r: 44 }, lava: { dmg: 14, r: 22 },
};
const MULTI_OFF = [0, -1, 1, -2, 2, -3, 3, -4, 4].map(k => k * 0.012), MULTI_GAP = 0.045;
const SUPER = ['triple', 'leap', 'napalm', 'air', 'death', 'nuke', 'dirtL'];
const MAPKEYS = ['hills', 'sky', 'canyon', 'towers', 'scorched', 'donuts', 'sphinx', 'logbridge', 'island', 'grave', 'wisland', 'wcave', 'cheese', 'wland', 'flower', 'rainbow'];
const CRATE_POOL = [['nuke', 1], ['death', 2], ['air', 3], ['triple', 3], ['napalm', 3], ['leap', 3], ['dirtL', 2], ['gold', 3], ['repair', 2]];
const HEAL = { repairS: 15, repair: 20, repairL: 25 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// 씨앗 번호로 같은 난수가 나오게 (mulberry32)
function rng(seed) { let a = seed >>> 0; return function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/*EXTRA_MAPS_BEGIN — maps_extra.js에서 복사됨 (build.py가 맞춰 줌)*/
// 포트리스2 맵을 참고한 새 맵들 (혼자 하기와 온라인 엔진이 똑같은 코드를 씀)
// 재료: 1 흙, 2 돌, 3 나무 발판. col(x,y0,y1,m) 세로줄 채우기, rect, ellipse, plank, rand(a,b), R()
function paintExtraMap(kind, WW, WH, nTanks, rand, R, col, rect, ellipse, plank, valleys) {
  const cl = (v, a, b) => v < a ? a : v > b ? b : v;
  if (kind === 'sphinx') {
    // 스핑크스 계단: 양쪽 끝이 계단처럼 높이 솟고 가운데는 넓게 파인 이집트풍 맵 (끝의 높은 곳이 유리)
    const steps = 4 + Math.floor(R() * 2), sw = WW * rand(0.055, 0.07), top = WH * rand(0.26, 0.34), pit = WH * rand(0.78, 0.84), dh = (pit - top) / steps;
    for (let x = 0; x < WW; x++) {
      const e = Math.min(x, WW - 1 - x); const k = Math.floor(e / sw); let y = k >= steps ? pit : top + dh * k;
      y += Math.sin(x / 41) * 4; col(x, y, WH - 1, 1); col(x, y, y + 12, 2);   // 계단 윗면은 돌
    }
    // 가운데 작은 피라미드
    const px = WW / 2 + rand(-WW * 0.06, WW * 0.06), pw = rand(170, 260), ph = rand(110, 170);
    for (let x = Math.ceil(px - pw); x <= px + pw; x++) col(x, pit - ph * (1 - Math.abs(x - px) / pw), pit, 2);
  } else if (kind === 'logbridge') {
    // 외나무다리: 양쪽 끝 두꺼운 절벽 사이를 얇은 외나무다리 하나가 잇는 맵 (떨어지면 끝)
    const cw = WW * rand(0.12, 0.15), cy = WH * rand(0.46, 0.54);
    for (let x = 0; x < WW; x++) { const e = Math.min(x, WW - 1 - x); if (e < cw) col(x, cy - 30 + Math.sin(x / 70) * 10 - (cw - e) * 0.25, WH - 1, 1); }
    const ph = rand(0, 6);
    for (let x = Math.floor(cw - 30); x < WW - cw + 30; x++) { const y = cy + Math.sin(x / 260 + ph) * 26; col(x, y, y + 15, 3); }
    // 다리 아래 작은 섬 두어 개 (떨어지다 걸릴 수 있음)
    const k = 1 + Math.floor(R() * 2); for (let i = 0; i < k; i++) ellipse(cw + (WW - 2 * cw) * rand(0.2, 0.8), WH * rand(0.74, 0.84), rand(70, 120), rand(16, 26), 1);
  } else if (kind === 'island') {
    // 구름 섬: 가운데 큰 섬과 초가집, 양옆은 몽실몽실 구름 발판
    const ix = WW / 2, iw = WW * rand(0.16, 0.2), itop = WH * rand(0.48, 0.55);
    for (let x = Math.ceil(ix - iw); x <= ix + iw; x++) { const t = (x - ix) / iw; const y = itop + 40 * t * t + Math.sin(x / 33) * 5; col(x, y, itop + 140 + 230 * (1 - t * t), 1); }
    // 초가집 (나무 벽 + 흙 지붕)
    const hx = ix + rand(-iw * 0.3, iw * 0.3), hy = itop + 40 * Math.pow((hx - ix) / iw, 2);
    rect(hx - 50, hy - 70, 100, 70, 3); for (let x = Math.ceil(hx - 70); x <= hx + 70; x++) col(x, hy - 70 - 45 * (1 - Math.abs(x - hx) / 70), hy - 64, 1);
    // 구름: 양쪽에 층층이
    const side = (x0, x1) => { const rows = [0.3, 0.46, 0.62, 0.76]; for (const r of rows) { let x = x0 + rand(0, 120); while (x < x1 - 100) { const w = rand(150, 260), y = WH * r + rand(-30, 30); for (let j = 0; j < 4; j++) ellipse(x + w * (j + 0.5) / 4, y + rand(-6, 6), w / 4 + rand(10, 24), rand(16, 26), 1); x += w + rand(110, 200); } } };
    side(40, ix - iw - 80); side(ix + iw + 80, WW - 40);
  } else if (kind === 'grave') {
    // 비석 언덕: 얇은 땅 위에 비석이 서 있고, 가장자리로 갈수록 땅이 두꺼워짐. 가운데 아래에 얇은 층이 하나 더
    const base = WH * rand(0.5, 0.58), ph = rand(0, 6);
    const surf = x => base + Math.sin(x / 210 + ph) * 45 + Math.sin(x / 63) * 10;
    for (let x = 0; x < WW; x++) { const e = Math.min(x, WW - 1 - x) / (WW / 2); const th = 24 + Math.pow(1 - e, 3) * 420; col(x, surf(x), surf(x) + th, 1); }
    const lw = WW * rand(0.18, 0.24), ly = WH * rand(0.78, 0.84);
    for (let x = Math.floor(WW / 2 - lw); x < WW / 2 + lw; x++) { const y = ly + Math.sin(x / 90) * 12; col(x, y, y + 18, 1); }
    const k = Math.round(WW / 260);
    for (let i = 0; i < k; i++) { const x = (i + 0.5) / k * WW + rand(-60, 60), y = surf(x), w = rand(22, 30), h = rand(40, 62);
      for (let xx = Math.ceil(x - w / 2); xx <= x + w / 2; xx++) { const d = Math.abs(xx - x) / (w / 2); col(xx, y - h - Math.sqrt(Math.max(0, 1 - d * d)) * w * 0.45, y + 4, 2); } }
  } else if (kind === 'wisland') {
    // 웜즈 섬: 바다 위에 울퉁불퉁한 큰 섬 2~3개, 섬 속에 동굴 구멍이 숭숭, 떠 있는 바위 조각
    const n = 2 + Math.floor(R() * 2), gap = rand(140, 220), w = (WW - gap * (n + 1)) / n;
    const ph = [rand(0, 6), rand(0, 6), rand(0, 6), rand(0, 6)];
    const noise = (x, k) => Math.sin(x / 97 + ph[k]) * 40 + Math.sin(x / 41 + ph[k + 1]) * 16 + Math.sin(x / 17 + ph[k]) * 5;
    for (let i = 0; i < n; i++) { const x0 = gap + i * (w + gap), x1 = x0 + w, top = WH * rand(0.36, 0.5), bot = WH * rand(0.8, 0.9);
      for (let x = Math.floor(x0 - 40); x < x1 + 40; x++) { const t = (x - x0) / w; const edge = Math.min(1, Math.min(t, 1 - t) * 6 + 0.15); if (edge <= 0.05) continue;
        const y0 = top + noise(x, 0) + (1 - edge) * 260, y1 = bot + noise(x, 2) * 0.6 - (1 - edge) * 120; if (y1 > y0) col(x, y0, y1, 1); }
      // 동굴 구멍
      // 동굴 구멍 — 위쪽 땅까지 비스듬한 통로로 이어 둠(갇힌 구멍이 아니라 들어가고 나올 수 있게)
      const holes = 3 + Math.floor(R() * 4); for (let h = 0; h < holes; h++) { const hx = rand(x0 + 60, x1 - 60), hy = rand(top + 110, bot - 70), rx = rand(40, 90), ry = rand(28, 55); ellipse(hx, hy, rx, ry, 0);
        const dx = rand(-1, 1) * 80, len = hy - top + 60, st = Math.max(8, Math.ceil(len / 8)); for (let k2 = 0; k2 <= st; k2++) { const q = k2 / st; ellipse(hx + dx * q, hy - q * len, ry * 0.75 * (1 - q * 0.3), 14, 0); } }
    }
    // 떠 있는 바위
    const k = Math.round(WW / 700); for (let i = 0; i < k; i++) ellipse(rand(80, WW - 80), WH * rand(0.14, 0.32), rand(50, 110), rand(14, 26), 1);
  } else if (kind === 'wcave') {
    // 웜즈 동굴: 위에도 천장이 막힌 큰 동굴. 종유석·석순 기둥, 가운데 떠 있는 바위 (높이 쏘면 천장에 맞음)
    const ph = [rand(0, 6), rand(0, 6), rand(0, 6)];
    const ceil = x => WH * 0.13 + Math.sin(x / 120 + ph[0]) * 40 + Math.sin(x / 37 + ph[1]) * 12;
    const floor = x => WH * 0.8 + Math.sin(x / 140 + ph[2]) * 50 + Math.sin(x / 29 + ph[0]) * 10;
    for (let x = 0; x < WW; x++) { col(x, 0, ceil(x), 2); col(x, ceil(x) - 30, ceil(x), 1); col(x, floor(x), WH - 1, 1); }
    // 종유석(위에서 아래로)과 석순(아래에서 위로)
    const k = Math.round(WW / 260);
    for (let i = 0; i < k; i++) { const x = rand(60, WW - 60), w = rand(26, 60), up = R() < 0.5, len = rand(90, 260);
      for (let xx = Math.ceil(x - w); xx <= x + w; xx++) { const d = 1 - Math.abs(xx - x) / w; if (up) col(xx, floor(xx) - len * d, floor(xx), 1); else col(xx, ceil(xx), ceil(xx) + len * d, 1); } }
    // 천장과 바닥을 잇는 큰 기둥 몇 개
    const pc = 1 + Math.floor(WW / 1600); for (let i = 0; i < pc; i++) { const x = (i + 0.5) / pc * WW + rand(-120, 120), w = rand(40, 70); for (let xx = Math.ceil(x - w); xx <= x + w; xx++) col(xx, ceil(xx), floor(xx), 1); ellipse(x, (ceil(x) + floor(x)) / 2, w * 0.7, rand(50, 90), 0); }
    const fk = Math.round(WW / 600); for (let i = 0; i < fk; i++) ellipse(rand(100, WW - 100), WH * rand(0.4, 0.58), rand(60, 130), rand(16, 28), 1);
    // 천장 곳곳에 큰 구멍(하늘 창) — 완전히 막힌 동굴이 아니라 위로도 쏠 수 있게 (12/10)
    const sk = 2 + Math.round(WW / 1800); for (let i = 0; i < sk; i++) { const ox = (i + 0.5) / sk * WW + rand(-140, 140), ow = rand(110, 170);
      for (let xx = Math.ceil(ox - ow); xx <= ox + ow; xx++) { const d = Math.abs(xx - ox) / ow; col(xx, 0, ceil(xx) + 40 + 30 * (1 - d * d), 0); } }
    // 시작 자리: 바닥 위 (천장 위가 아니라 동굴 안)
    for (let i = 0; i < 24; i++) { const x = Math.round((i + 0.5) / 24 * WW); valleys.push({ x, y: -1 }); }
  } else if (kind === 'wland') {
    // 웜즈 대지: 바다 위에 하나로 이어진 큰 땅. 뾰족한 봉우리, 옆으로 튀어나온 턱(오버행), 양쪽이 뚫린 굴, 봉우리 사이 철제 다리
    // 위는 늘 열려 있고(천장 없음), 굴은 양 끝이 바깥과 이어져 막힌 곳이 적게
    const L = WW * rand(0.05, 0.09), Rx = WW * (1 - rand(0.05, 0.09)), ph = [rand(0, 6), rand(0, 6), rand(0, 6), rand(0, 6)];
    const nPk = Math.max(3, Math.round((Rx - L) / 620)), pk = [];
    for (let i = 0; i < nPk; i++) pk.push({ x: L + (Rx - L) * (i + 0.5) / nPk + rand(-70, 70), top: WH * rand(0.2, 0.36), w: rand(95, 170) });
    const base = x => WH * 0.6 + Math.sin(x / 230 + ph[0]) * 40 + Math.sin(x / 71 + ph[1]) * 14;
    const surf = x => { let y = base(x); for (const p of pk) { const t = (x - p.x) / p.w; y = Math.min(y, base(x) - (base(x) - p.top) * Math.exp(-t * t)); }
      const e = Math.min(1, Math.min(x - L, Rx - x) / 160); return y + (1 - Math.max(0, e)) * 300 + Math.sin(x / 23 + ph[2]) * 5; };
    const bot = x => WH * 0.9 + Math.sin(x / 120 + ph[3]) * 25;
    for (let x = Math.floor(L - 40); x < Rx + 40; x++) { const y0 = surf(x), y1 = bot(x); if (y1 > y0 + 10) col(x, y0, y1, 1); }
    // 봉우리 옆구리를 파서 오버행을 만들고, 반대쪽엔 옆으로 튀어나온 턱
    for (const p of pk) { const sd = R() < 0.5 ? -1 : 1, my = (p.top + base(p.x)) / 2;
      ellipse(p.x + sd * p.w * 1.15, my + rand(10, 50), rand(70, 110), rand(45, 70), 0);
      ellipse(p.x - sd * p.w * 0.95, p.top + rand(70, 130), rand(70, 120), rand(13, 20), 1); }
    // 양 끝이 바깥과 이어진 굴(아치) 두세 개
    const nt = 2 + Math.floor(R() * 2);
    for (let i = 0; i < nt; i++) { const xa = rand(L + 120, Rx - 520), xb = xa + rand(260, 460), dep = rand(70, 130), r = rand(26, 36);
      for (let x = xa; x <= xb; x += 10) { const t = (x - xa) / (xb - xa); const yy = (surf(xa) + 12) * (1 - t) + (surf(xb) + 12) * t + Math.sin(t * Math.PI) * dep; ellipse(x, yy, r, r * 0.85, 0); } }
    // 이웃한 두 봉우리 사이 철제 다리 하나
    if (pk.length >= 2) { const i = Math.floor(R() * (pk.length - 1)), a = pk[i], b = pk[i + 1], y = Math.max(a.top, b.top) + rand(40, 90);
      for (let x = Math.ceil(a.x); x <= b.x; x++) col(x, y, y + 11, 2); }
    // 하늘에 떠 있는 작은 바위
    const k = Math.round(WW / 900); for (let i = 0; i < k; i++) ellipse(rand(80, WW - 80), WH * rand(0.1, 0.2), rand(40, 80), rand(12, 20), 1);
  } else if (kind === 'cheese') {
    // 치즈 섬: 구멍 숭숭 뚫린 커다란 치즈 덩어리들, 아래는 물
    const blocks = 2 + Math.floor(WW / 1500);
    for (let b = 0; b < blocks; b++) { const w = WW / blocks * rand(0.62, 0.8), x0 = (b + 0.5) * WW / blocks - w / 2, top = WH * rand(0.34, 0.52), bot = WH * rand(0.78, 0.88), slope = rand(-0.12, 0.12);
      for (let x = Math.floor(x0); x < x0 + w; x++) { const y0 = top + (x - x0) * slope; col(x, y0, bot, 1); }
      // 구멍 — 큰 구멍은 위나 옆 구멍과 이어지도록 짧은 통로를 뚫음(완전히 갇힌 방이 없게)
      const holes = Math.round(w * (bot - top) / 9000), hs = []; for (let h = 0; h < holes; h++) { const r = rand(16, 54), hx = rand(x0 + r, x0 + w - r), hy = rand(top + r + 10, bot - r); ellipse(hx, hy, r, r, 0); hs.push({ hx, hy, r }); }
      hs.sort((a, b) => a.hy - b.hy); for (let i = 0; i < hs.length; i++) { const h = hs[i]; if (h.r < 30) continue; let up = null, bd = 1e9; for (let j = 0; j < i; j++) { const o = hs[j]; const d = Math.hypot(o.hx - h.hx, o.hy - h.hy); if (d < bd) { bd = d; up = o; } }
        const tx = up && bd < 220 ? up.hx : h.hx, ty = up && bd < 220 ? up.hy : top + (h.hx - x0) * slope - 10; const st = Math.max(6, Math.ceil(Math.hypot(tx - h.hx, ty - h.hy) / 7)); for (let k2 = 0; k2 <= st; k2++) { const q = k2 / st; ellipse(h.hx + (tx - h.hx) * q, h.hy + (ty - h.hy) * q, 15, 15, 0); } } }
  } else if (kind === 'flower') {
    // 꽃밭: 부드러운 꽃 언덕 + 키다리 꽃(줄기 위 꽃송이가 발판) + 꽃 덤불. 맨 아래는 부서지지 않는 암반
    // 재료: 4 분홍 꽃잎, 5 노랑 꽃술, 6 초록 줄기·잎, 7 하양 꽃잎, 8 보라 꽃잎, 9 주황 꽃잎
    const ph = [rand(0, 6), rand(0, 6), rand(0, 6)], PET = [4, 7, 8, 9, 4];
    const surf = x => WH * 0.66 + Math.sin(x / 260 + ph[0]) * 48 + Math.sin(x / 97 + ph[1]) * 16 + Math.sin(x / 37 + ph[2]) * 4;
    for (let x = 0; x < WW; x++) col(x, surf(x), WH - 1, 1);
    // 키다리 꽃: 줄기(살짝 휘어짐) + 잎 두 장 + 납작한 꽃송이(위에 올라설 수 있음)
    const nF = Math.max(3, Math.round(WW / 650));
    for (let i = 0; i < nF; i++) {
      const bx = WW * (0.08 + 0.84 * (i + 0.5) / nF) + rand(-60, 60), by = surf(bx) + 6, hy = by - rand(210, 400), amp = rand(-38, 38), pc = PET[Math.floor(R() * PET.length)];
      const sx = t => bx + Math.sin(t * Math.PI) * amp * (1 - t * 0.4);
      for (let y = Math.floor(hy); y <= by; y++) { const t = (by - y) / (by - hy); const x = sx(t); for (let k = -6; k <= 6; k++) col(x + k, y, y, 6); }
      for (const [tt, sd] of [[rand(0.28, 0.4), -1], [rand(0.5, 0.62), 1]]) { const lx = sx(tt), ly = by - (by - hy) * tt; ellipse(lx + sd * 26, ly - 4, rand(24, 32), rand(7, 10), 6); }
      const cx = sx(1), cy = hy, pr = rand(44, 60);
      for (let a = 0; a < 8; a++) { const an = a / 8 * Math.PI * 2; ellipse(cx + Math.cos(an) * pr * 0.78, cy + Math.sin(an) * pr * 0.3, pr * 0.62, pr * 0.27, pc); }
      ellipse(cx, cy - 2, pr * 0.5, pr * 0.24, 5);
    }
    // 언덕 위 꽃 덤불: 초록 덤불 위에 작은 꽃송이
    for (let x = rand(40, 120); x < WW - 40; x += rand(110, 210)) {
      const y = surf(x), bw = rand(26, 46), bh = rand(14, 22); ellipse(x, y + 4, bw, bh, 6);
      const n = 3 + Math.floor(R() * 3), pc = PET[Math.floor(R() * PET.length)];
      for (let j = 0; j < n; j++) { const fx = x + rand(-bw * 0.7, bw * 0.7), fy = y + 4 - bh * 0.75 + rand(-3, 4); ellipse(fx, fy, 6, 5, pc); ellipse(fx, fy, 2.5, 2.5, 5); }
    }
    // 하늘에 떠 있는 커다란 꽃잎 발판 하나둘
    const k = Math.max(1, Math.round(WW / 1800));
    for (let i = 0; i < k; i++) { const x = rand(WW * 0.15, WW * 0.85), y = WH * rand(0.2, 0.32), w = rand(60, 90); ellipse(x, y, w, rand(10, 14), PET[Math.floor(R() * PET.length)]); ellipse(x, y - 3, w * 0.25, 5, 5); }
  } else if (kind === 'rainbow') {
    // 무지개 다리: 바다 위 구름 섬들을 커다란 무지개 아치가 이어 줌. 아치 위를 걷고, 아치 밑으로 쏠 수 있음. 아래는 물
    // 재료: 10~15 빨·주·노·초·파·보 무지개 띠, 16 구름
    const RB = [10, 11, 12, 13, 14, 15], sw = 9;
    const nC = Math.max(3, Math.round(WW / 820)) + 1, cl2 = [];
    for (let i = 0; i < nC; i++) {
      const x = WW * (0.07 + 0.86 * i / (nC - 1)) + (i && i < nC - 1 ? rand(-50, 50) : 0), y = WH * rand(0.64, 0.75), w = rand(105, 150), h = rand(34, 46);
      ellipse(x, y, w, h, 16); ellipse(x - w * 0.5, y - h * 0.55, w * 0.45, h * 0.75, 16); ellipse(x + w * 0.45, y - h * 0.6, w * 0.5, h * 0.8, 16); ellipse(x, y - h * 0.9, w * 0.4, h * 0.7, 16);
      cl2.push({ x, top: y - h * 1.5, w });
    }
    // 이웃한 구름 사이 무지개 아치 (바깥 빨강 → 안쪽 보라)
    for (let i = 0; i < nC - 1; i++) {
      const a = cl2[i], b = cl2[i + 1], xa = a.x + a.w * 0.15, xb = b.x - b.w * 0.15, cx = (xa + xb) / 2, rx = (xb - xa) / 2, by = Math.max(a.top, b.top) + 30;
      const ry = Math.min(rx * rand(0.55, 0.85), by - WH * 0.16);
      for (let k2 = 0; k2 < RB.length; k2++) {
        const rxo = rx - k2 * sw, ryo = ry - k2 * sw, rxi = rxo - sw, ryi = ryo - sw;
        for (let x = Math.ceil(cx - rxo); x <= cx + rxo; x++) { const dx = x - cx, yo = by - ryo * Math.sqrt(Math.max(0, 1 - (dx / rxo) * (dx / rxo))), yi = Math.abs(dx) < rxi ? by - ryi * Math.sqrt(Math.max(0, 1 - (dx / rxi) * (dx / rxi))) : by; col(x, yo, yi, RB[k2]); }
      }
    }
    // 하늘에 뜬 작은 구름 발판과 짧은 무지개 다리
    const k = Math.max(2, Math.round(WW / 1300));
    for (let i = 0; i < k; i++) { const x = rand(WW * 0.12, WW * 0.88), y = WH * rand(0.18, 0.34), w = rand(50, 80); ellipse(x, y, w, rand(13, 18), 16); ellipse(x - w * 0.3, y - 10, w * 0.4, 13, 16); ellipse(x + w * 0.25, y - 12, w * 0.45, 14, 16); }
    for (let i = 0; i < Math.max(1, Math.round(WW / 2200)); i++) { const x0 = rand(WW * 0.2, WW * 0.7), len = rand(180, 280), y0 = WH * rand(0.3, 0.42);
      for (let x = x0; x < x0 + len; x++) { const t = (x - x0) / len, y = y0 - Math.sin(t * Math.PI) * 40; for (let k2 = 0; k2 < 3; k2++) col(x, y + k2 * 5, y + k2 * 5 + 4, RB[k2 * 2]); } }
  }
  void cl; void valleys;
}
// ---- 환경 요소: 회오리 (포트리스2 참고) ----
// 일반 회오리: 포탄을 휘감아 하늘로 올렸다가 근처로 떨어뜨림
// 불꽃 회오리: 포탄을 휘감아 올렸다가 아무 방향으로나 세게 던짐 + 그 포탄의 피해 2배
function twisterNew(WW, surf, rand, id) {
  const fire = rand(0, 1) < 0.35, x = rand(WW * 0.12, WW * 0.88);
  return { id, x, base: surf(x), h: rand(430, 650), w: fire ? 54 : 46, fire, life: 3 + Math.floor(rand(0, 4)), vx: rand(-80, 80) };
}
function twisterTurn(list, WW, surf, wind, rand, nextId) {
  for (const t of list) { t.life--; t.x = Math.max(60, Math.min(WW - 60, t.x + t.vx + wind * 2)); t.base = surf(t.x); }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].life <= 0) list.splice(i, 1);
  if (list.length < 2 && rand(0, 1) < 0.22) list.push(twisterNew(WW, surf, rand, nextId()));
  return list;
}
function twisterStep(p, h, list, rand, onEvt, wind) {
  if (!list || !list.length) return false;
  if (p.tw) {
    const t = list.find(o => o.id === p.tw.id); if (!t) { p.tw = null; return false; }
    p.tw.a += 11 * h; p.y -= 430 * h; const r = 8 + Math.max(0, (t.base - p.y) / t.h) * t.w; p.x = t.x + Math.sin(p.tw.a) * r;
    if (p.y <= t.base - t.h) {
      const tw0 = p.tw; p.tw = null; (p.twUsed || (p.twUsed = {}))[t.id] = 1;
      // 꼭대기에서 아무 방향으로 튕겨 나감: 내가 쏜 힘(세기)과 바람·회오리 움직임을 합침 (꼭대기에서 힘을 잃고 그 자리로 떨어지지 않게)
      const vx0 = tw0.vx0 || 0, vy0 = tw0.vy0 || 0, s0 = Math.hypot(vx0, vy0), w = (wind || 0) * 1.6, drift = (t.vx || 0) * 2;
      if (t.fire) { // 불꽃 회오리: 원래 힘보다 세게, 방향은 예측 불가
        const sp = Math.max(420, s0) * (0.9 + rand(0, 0.5)), ang = rand(-Math.PI * 0.92, -Math.PI * 0.08);
        p.vx = Math.cos(ang) * sp + vx0 * 0.35 + w + drift; p.vy = Math.sin(ang) * sp * 0.8; p.dmgX = 2; if (onEvt) onEvt('fire_out', p); }
      else { // 일반 회오리: 불꽃 회오리처럼 앞뒤 상관없이 아무 방향으로 날아감 (힘은 조금 약하게, 피해는 그대로)
        const sp = Math.max(360, s0) * (0.7 + rand(0, 0.5)), ang = rand(-Math.PI * 0.92, -Math.PI * 0.08);
        p.vx = Math.cos(ang) * sp + w + drift; p.vy = Math.sin(ang) * sp * 0.8; if (onEvt) onEvt('wind_out', p); }
    }
    return true;
  }
  for (const t of list) {
    if (p.twUsed && p.twUsed[t.id]) continue;
    const k = (t.base - p.y) / t.h;
    if (k > 0 && k < 1 && Math.abs(p.x - t.x) < t.w * (0.35 + 0.65 * k)) { p.tw = { id: t.id, a: 0, vx0: p.vx, vy0: p.vy }; if (onEvt) onEvt(t.fire ? 'fire_in' : 'wind_in', p); return true; }
  }
  return false;
}

/* ===== 환경 요소 12종 (회오리 말고) — 혼자 하기·서버가 함께 씀 =====
   C = {WW, WH, kind, R, wind, isSolid(x,y), spawn({x,y,vx,vy,w}), text(x,y,s,c,z), fill(x1,y1,x2,y2), clear(x1,y1,x2,y2)} */
const ENV_INFO = { cloud: '⚡ 번개 구름', meteor: '☄️ 운석 경보', bridge: '🌈 무지개 다리', hole: '🌀 블랙홀', gust: '💨 돌풍 띠', crystal: '🪞 반사 수정',
  tide: '🌊 밀물', volcano: '🌋 화산', ice: '🧊 빙판', balloon: '🎁 황금 풍선', qbox: '❓ 퀴즈 상자', boss: '👑 보스 비행선', pillar: '🔥 불기둥', frost: '❄️ 냉기 기둥' };
const ENV_ONE = ['tide', 'volcano', 'ice', 'boss'];   // 한 번에 하나만
const ENV_PRIZES = ['air', 'triple', 'napalm', 'death', 'leap', 'nuke'];
function envNew() { return { list: [], seq: 1, water: null }; }
function envPool(kind) {
  if (kind === 'wcave') return [['hole', 3], ['crystal', 3], ['gust', 2], ['qbox', 3], ['balloon', 2], ['tide', 2], ['bridge', 2], ['pillar', 3], ['frost', 3]];
  const p = [['cloud', 3], ['meteor', 2], ['bridge', 2], ['hole', 2], ['gust', 2], ['crystal', 2], ['balloon', 3], ['qbox', 3], ['boss', 1], ['pillar', 4], ['frost', 4]];
  if (!['hills', 'scorched', 'sphinx', 'flower'].includes(kind)) p.push(['tide', 2]);
  if (['hills', 'scorched', 'sphinx', 'canyon', 'grave', 'towers', 'sky', 'flower'].includes(kind)) p.push(['volcano', 2], ['ice', 2]);
  return p;
}
function envClamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function envSurf(C, x) { x = Math.round(x); for (let y = 0; y < C.WH; y++) if (C.isSolid(x, y)) return y; return C.WH; }
// 하늘의 빈 자리 찾기 (주변 반지름 rr 안에 땅이 없는 곳)
function envAir(C, rr, x0, x1, y0, y1) {
  const R = C.R;
  for (let k = 0; k < 40; k++) {
    const x = Math.round(x0 + R() * (x1 - x0)), y = Math.round(y0 + R() * (y1 - y0)); let ok = true;
    for (let a = 0; a < 12 && ok; a++) { const an = a / 12 * Math.PI * 2; if (C.isSolid(x + Math.cos(an) * rr, y + Math.sin(an) * rr) || C.isSolid(x + Math.cos(an) * rr * 0.5, y + Math.sin(an) * rr * 0.5)) ok = false; }
    if (ok && !C.isSolid(x, y)) { let g = y; while (g < C.WH && !C.isSolid(x, g)) g++; if (g - y > 110 || C.kind === 'wcave') return { x, y }; }
  }
  return null;
}
function envMake(k, st, C) {
  const R = C.R, rand = (a, b) => a + R() * (b - a), WW = C.WW, WH = C.WH, id = st.seq++;
  switch (k) {
    case 'cloud': return { t: k, id, x: Math.round(rand(200, WW - 200)), y: 70, vx: rand(-25, 25), cd: 3, life: 7 };
    case 'meteor': return { t: k, id, x: Math.round(rand(300, WW - 300)), dir: R() < 0.5 ? -1 : 1, life: 2 };
    case 'bridge': {
      for (let tr = 0; tr < 40; tr++) {
        const len = rand(320, 520), x1 = Math.round(rand(80, WW - 80 - len)), x2 = Math.round(x1 + len), y = Math.round(rand(WH * 0.18, WH * 0.75)); let ok = true;
        for (let x = x1; x <= x2 && ok; x += 10) if (C.isSolid(x, y - 40) || C.isSolid(x, y) || C.isSolid(x, y + 14)) ok = false;
        if (!ok) continue; let g = y; const mx = (x1 + x2) >> 1; while (g < WH && !C.isSolid(mx, g)) g++; if (g - y < 120 && C.kind !== 'wcave') continue;
        return { t: k, id, x1, x2, y, th: 12, life: 2 };
      }
      return null;
    }
    case 'hole': {
      const a = envAir(C, 40, WW * 0.08, WW * 0.45, 140, WH * 0.7), b = envAir(C, 40, WW * 0.55, WW * 0.92, 140, WH * 0.7);
      if (!a || !b) return null; if (R() < 0.5) return { t: k, id, ax: a.x, ay: a.y, bx: b.x, by: b.y, life: 4 }; return { t: k, id, ax: b.x, ay: b.y, bx: a.x, by: a.y, life: 4 };
    }
    case 'gust': return { t: k, id, y: Math.round(rand(WH * 0.15, WH * 0.5)), hh: 45, dir: R() < 0.5 ? -1 : 1, pow: 750, life: 3 };
    // 불기둥(포트리스2): 땅에서 하늘 끝까지 솟은 불. 지나간 포탄은 길·속도는 그대로, 피해만 2배 (움직임 방해 없음)
    case 'pillar': { const x = Math.round(rand(WW * 0.12, WW * 0.88)); return { t: k, id, x, base: envSurf(C, x), w: 34, life: 4 }; }
    case 'frost': { const x = Math.round(rand(WW * 0.12, WW * 0.88)); return { t: k, id, x, base: envSurf(C, x), w: 34, life: 4 }; }
    case 'crystal': { const a = envAir(C, 44, WW * 0.15, WW * 0.85, 140, WH * 0.7); return a ? { t: k, id, x: a.x, y: a.y, r: 30, hp: 3, life: 6 } : null; }
    case 'tide': return { t: k, id, step: 34, life: 4, first: 1 };
    case 'volcano': {
      let bx = -1, by = WH; for (let x = 160; x < WW - 160; x += 16) { const y = envSurf(C, x); if (y < by) { by = y; bx = x; } }
      if (bx < 0 || by > WH - 80) return null; return { t: k, id, x: bx, y: by, cd: 2, life: 6 };
    }
    case 'ice': { const len = rand(420, 720), x1 = Math.round(rand(60, WW - 60 - len)); return { t: k, id, x1, x2: Math.round(x1 + len), life: 6 }; }
    case 'balloon': { const a = envAir(C, 36, 150, WW - 150, 130, WH * 0.55); return a ? { t: k, id, x: a.x, y: a.y, vx: rand(-20, 20), life: 5, prize: R() < 0.6 ? 'gold' : ENV_PRIZES[Math.floor(R() * ENV_PRIZES.length)] } : null; }
    case 'qbox': { const a = envAir(C, 36, 150, WW - 150, 130, WH * 0.6); return a ? { t: k, id, x: a.x, y: a.y, life: 6 } : null; }
    case 'boss': { const dir = R() < 0.5 ? -1 : 1; return { t: k, id, x: dir > 0 ? -120 : WW + 120, y: 120, dir, sp: Math.round(WW / 6), hp: 150, hpMax: 150, life: 99, gold: 1500 + 100 * Math.floor(R() * 36) }; } /* 👑 격추 골드 1500~5000G (100G 단위, 나타날 때 정해짐) */
  }
  return null;
}
function envAnchor(o) { // 글자를 띄울 자리
  switch (o.t) { case 'bridge': return [(o.x1 + o.x2) / 2, o.y - 40]; case 'hole': return [o.ax, o.ay - 50]; case 'gust': return [0, o.y - 50]; case 'ice': return [(o.x1 + o.x2) / 2, 0];
    case 'meteor': return [o.x, 140]; case 'tide': return [0, 0]; default: return [o.x, o.y - 60]; }
}
// 차례가 바뀔 때 한 번 — 환경 요소 움직이기·터뜨리기·새로 생기기. 포탄을 쏘면 true
function envTurn(st, C, twCount) {
  const R = C.R, rand = (a, b) => a + R() * (b - a), WW = C.WW, WH = C.WH; let fired = false;
  const shoot = o => { C.spawn(o); fired = true; };
  const cx = x => envClamp(x, 120, WW - 120);
  for (const o of st.list) {
    if (o.gone) continue; o.age = (o.age || 0) + 1;
    switch (o.t) {
      case 'cloud':
        o.x = envClamp(o.x + (C.wind || 0) * 1.2 + o.vx, 80, WW - 80); o.cd--;
        if (o.cd === 1) C.text(o.x, o.y + 70, '⚡ 다음 차례에 번개!', '#fff27a', 20);
        if (o.cd <= 0) { o.cd = 3; shoot({ x: o.x + rand(-30, 30), y: o.y + 34, vx: 0, vy: 1400, w: 'bolt' }); C.text(o.x, o.y + 70, '⚡ 콰르릉!', '#fff27a', 26); }
        break;
      case 'meteor':
        if (o.age >= 1) { const n = 3 + Math.floor(R() * 3); for (let i = 0; i < n; i++) shoot({ x: o.x + rand(-260, 260) - o.dir * 380, y: -80 - rand(0, 260), vx: o.dir * rand(170, 260), vy: rand(220, 360), w: 'meteor' });
          C.text(cx(o.x), 150, '☄️ 운석이 떨어져요!', '#ffb38a', 26); o.life = 0; }
        break;
      case 'volcano':
        o.cd--; if (o.cd === 1) C.text(o.x, o.y - 70, '🌋 화산이 꿈틀거려요…', '#ffb38a', 20);
        if (o.cd <= 0) { o.cd = 2; const n = 6 + Math.floor(R() * 3); for (let i = 0; i < n; i++) shoot({ x: o.x + rand(-8, 8), y: o.y - 16, vx: rand(-330, 330), vy: rand(-820, -460), w: 'lava' }); C.text(o.x, o.y - 70, '🌋 펑! 화산 분출!', '#ff7a3d', 26); }
        break;
      case 'tide': { if (st.water == null) st.water = WH - 8; const lim = Math.round(WH * 0.55); if (st.water > lim) { st.water = Math.max(lim, st.water - o.step); C.text(cx(WW / 2), st.water - 60, o.first ? '🌊 밀물이 들어와요! 높은 곳으로!' : '🌊 물이 또 차올라요!', '#bfe9ff', 24); } o.first = 0; break; }
      case 'balloon': o.x = envClamp(o.x + (C.wind || 0) * 0.9 + o.vx, 60, WW - 60); break;
      case 'boss': o.x += o.dir * o.sp; if (o.x < -180 || o.x > WW + 180) { o.life = 0; C.text(cx(o.x), o.y + 60, '👑 보스 비행선이 떠났어요', '#ffe08a', 20); } break;
    }
    if (o.t !== 'boss') o.life--;
  }
  for (const o of st.list) if (!o.gone && o.life <= 0) { o.gone = true; if (o.t === 'bridge') C.clear(o.x1, o.y - 1, o.x2, o.y + o.th + 1); }
  st.list = st.list.filter(o => !o.gone);
  // 새 환경 요소
  if (st.list.length + (twCount || 0) < 3 && R() < 0.25) {
    const pool = envPool(C.kind).filter(([k]) => !(ENV_ONE.includes(k) && st.list.some(o => o.t === k)));
    const tot = pool.reduce((a, b) => a + b[1], 0); let x = R() * tot, k = pool[0][0]; for (const [kk, wt] of pool) { x -= wt; if (x <= 0) { k = kk; break; } }
    const o = envMake(k, st, C);
    if (o) {
      st.list.push(o); if (k === 'bridge') C.fill(o.x1, o.y, o.x2, o.y + o.th);
      if (k === 'tide' && st.water == null) st.water = WH - 8;
      const [ax, ay] = envAnchor(o); const msg = { cloud: '⚡ 번개 구름 등장! 3차례마다 번개', meteor: '☄️ 운석 경보! 다음 차례에 운석이 떨어져요', bridge: '🌈 무지개 다리! 2차례 뒤 사라져요', hole: '🌀 블랙홀 한 쌍! 들어간 포탄은 다른 구멍으로', gust: '💨 돌풍 띠! 이 높이를 지나는 포탄은 크게 밀려요', crystal: '🪞 반사 수정! 맞으면 포탄이 튕겨요 (3번)', tide: '🌊 밀물 시작! 물이 점점 차올라요', volcano: '🌋 화산 등장! 2차례마다 용암 분출', ice: '🧊 빙판! 미끄럽고 폭발에 잘 밀려요', balloon: '🎁 황금 풍선! 터뜨리면 200G + 동전 20개가 쏟아져요', qbox: '❓ 퀴즈 상자! 맞히고 문제를 풀면 1000G', boss: '👑 보스 비행선! 격추하면 ', pillar: '🔥 불기둥! 지나간 포탄은 피해 2배', frost: '❄️ 냉기 기둥! 지나간 포탄에 맞으면 꽁꽁 얼어요' }[k] + (k === 'boss' ? (o.gold || 1500) + 'G!' : '');
      C.text(ax || cx(WW / 2), Math.max(130, ay || 200), msg, '#ffffff', 22);
    }
  }
  return fired;
}
// 포탄이 한 걸음 움직일 때: 0 없음, 1 그 자리에서 터짐, 2 튕김·순간이동, 3 물에 빠짐
function envStep(p, h, st, on) {
  if (!st) return 0;
  if (p.envCd) p.envCd = Math.max(0, p.envCd - h);
  for (const o of st.list) {
    if (o.gone) continue;
    switch (o.t) {
      case 'gust': if (Math.abs(p.y - o.y) < o.hh) p.vx += o.dir * o.pow * h; break;
      case 'frost': if (Math.abs(p.x - o.x) < o.w && p.y < o.base + 10 && !(p.pil && p.pil[o.id])) { (p.pil || (p.pil = {}))[o.id] = 1; if (!p.frost) { p.frost = 1; if (on) on('frost', o, p); } } break;
      case 'pillar': if (Math.abs(p.x - o.x) < o.w && p.y < o.base + 10 && !(p.pil && p.pil[o.id])) { (p.pil || (p.pil = {}))[o.id] = 1; if ((p.dmgX || 1) < 2) { p.dmgX = 2; if (on) on('pillar', o, p); } } break;
      case 'hole': if (!p.envCd) { let dx = null, dy = null; if (Math.hypot(p.x - o.ax, p.y - o.ay) < 26) { dx = o.bx; dy = o.by; } else if (Math.hypot(p.x - o.bx, p.y - o.by) < 26) { dx = o.ax; dy = o.ay; }
          if (dx !== null) { const sp = Math.hypot(p.vx, p.vy) || 1; p.x = dx + p.vx / sp * 30; p.y = dy + p.vy / sp * 30; p.envCd = 0.4; if (on) on('hole', o, p); return 2; } } break;
      case 'crystal': { const ddx = p.x - o.x, ddy = p.y - o.y, d = Math.hypot(ddx, ddy);
        if (d < o.r && !p.envCd) { const nx = ddx / (d || 1), ny = ddy / (d || 1), dot = p.vx * nx + p.vy * ny; if (dot < 0) { p.vx -= 2 * dot * nx; p.vy -= 2 * dot * ny; } p.x = o.x + nx * (o.r + 2); p.y = o.y + ny * (o.r + 2); p.envCd = 0.12; o.hp--; if (o.hp <= 0) o.gone = true; if (on) on(o.gone ? 'crack' : 'refl', o, p); return 2; } break; }
      case 'balloon': case 'qbox': if (Math.hypot(p.x - o.x, p.y - o.y) < 26) return 1; break;
      case 'boss': if (Math.abs(p.x - o.x) < 80 && Math.abs(p.y - o.y) < 30) return 1; break;
    }
  }
  if (st.water != null && p.y > st.water + 6) return 3;
  return 0;
}
// 폭발이 환경 요소에 닿았을 때 (풍선·퀴즈 상자·보스)
function envBlast(st, x, y, r, dmg, owner, on) {
  if (!st || !owner || owner.env) return;
  { const got = coinBlast(st, x, y, r); if (got.length) on('coin', { x, y }, owner, got); }
  for (const o of st.list) {
    if (o.gone) continue;
    if ((o.t === 'balloon' || o.t === 'qbox') && Math.hypot(o.x - x, o.y - y) < r + 26) { o.gone = true; on(o.t, o, owner); }
    else if (o.t === 'boss') { const d = Math.hypot(o.x - x, o.y - y); if (d < r + 70) { const dd = Math.max(8, Math.round(dmg * (1 - Math.max(0, d - 40) / (r + 70) * 0.6))); o.hp -= dd; on('bossHit', o, owner, dd); if (o.hp <= 0) { o.gone = true; on('bossDown', o, owner); } } }
  }
}
function envOnIce(st, t) { if (!st) return false; for (const o of st.list) if (o.t === 'ice' && !o.gone && t.x >= o.x1 && t.x <= o.x2) return true; return false; }
function envView(st) { return st ? { list: st.list.filter(o => !o.gone).map(o => Object.assign({}, o)), water: st.water, gas: (st.gas || []).map(o => Object.assign({}, o)), coins: (st.coins || []).map(c => ({ id: c.id, x: c.x, y: c.y, life: c.life })) } : null; }

// ── 유도 미사일: 떨어지는 중에 적 탱크 반경 HOMING_R 안으로 들어오면 그 탱크를 향해 꺾여 날아감 (지형에 부딪히면 그 자리에서 터짐)
const HOMING_R = 130;
function homingStep(p, h, tanks, teamMode, onLock) {
  if (p.w !== 'homing') return false;
  if (!p.lock) {
    if (p.vy <= 0 || p.age < 0.25) return false;
    let best = null, bd = HOMING_R;
    for (const t of tanks) { if (!t.alive || t === p.owner || (teamMode && p.owner && t.team === p.owner.team)) continue; const d = Math.hypot(p.x - t.x, p.y - (t.y - 10)); if (d < bd) { bd = d; best = t; } }
    if (!best) return false; p.lock = best; if (onLock) onLock(p, best);
  }
  const t = p.lock; if (!t.alive) { p.lock = null; p.w = 'homing0'; return false; }
  const dx = t.x - p.x, dy = (t.y - 10) - p.y, d = Math.hypot(dx, dy) || 1, sp = Math.max(340, Math.hypot(p.vx, p.vy));
  const k = Math.min(1, h * 9); p.vx += (dx / d * sp - p.vx) * k; p.vy += (dy / d * sp - p.vy) * k;
  p.x += p.vx * h; p.y += p.vy * h; p.age += h; return true;
}

// ── 독가스탄·화염 폭탄: 떨어진 자리에 독구름/불길이 여러 차례 남음 (쏜 사람은 안 다침)
//   피해 시점: ① 떨어질 때 그 안에 있던 탱크에 기본 피해  ② 그 뒤로는 '피해 받을 사람이 플레이하는 차례'에만,
//   차례 시작 때 안에 있거나 움직이다 들어가면 → 한 구름(불길)당 한 차례에 한 번만 피해. 시간을 끈다고 피해가 늘지 않음.
//   독구름은 바람·돌풍 띠·회오리에 크게 밀리고, 불길은 바람에 조금만 밀림
// 12/11: 상태이상 피해 1.5배로 강화 + 초대형 독가스·초대형 불바다
const GAS = { gasS: { r: 70, dmg: 12, life: 6 }, gasM: { r: 90, dmg: 16, life: 8 }, gasL: { r: 115, dmg: 21, life: 10 },
  fire: { fire: 1, w: 100, dmg: 15, life: 10 }, gasX: { r: 300, dmg: 26, life: 8 }, fireX: { fire: 1, w: 480, dmg: 24, life: 8 } };
function gasNew(st, kind, x, y, oi, surf) {
  const g = GAS[kind]; if (!g || !st) return null; st.gas = st.gas || []; st.seq = st.seq || 1;
  const o = g.fire ? { id: 'g' + (st.seq++), q: kind, fire: 1, x: Math.round(x), y: Math.round(surf ? surf(x) : y), w: g.w, dmg: g.dmg, life: g.life, max: g.life, oi, hit: {} }
                   : { id: 'g' + (st.seq++), q: kind, x: Math.round(x), y: Math.round(y - g.r * 0.35), r: g.r, dmg: g.dmg, life: g.life, max: g.life, oi, hit: {} };
  st.gas.push(o); return o;
}
function gasIn(o, t) { if (o.fire) return Math.abs(t.x - o.x) < o.w + 8 && t.y > o.y - 60 && t.y < o.y + 70; return Math.hypot(t.x - o.x, (t.y - 10) - o.y) < o.r + 10; }
// 차례가 바뀔 때: 움직이고 줄어들기만 함 (피해 없음)
function gasTurn(st, C, twisters, surf) {
  if (!st) return; st.turnNo = (st.turnNo || 0) + 1; if (!st.gas || !st.gas.length) return;
  for (const o of st.gas) {
    if (o.fire) { o.x += (C.wind || 0) * 0.12; if (surf) o.y = surf(o.x); }
    else {
      o.x += (C.wind || 0) * 0.6;                                                                                   // 바람 (강풍일수록 멀리)
      for (const e of st.list) if (e.t === 'gust' && !e.gone && Math.abs(o.y - e.y) < e.hh + o.r * 0.5) o.x += e.dir * 110;   // 돌풍 띠
      for (const t of (twisters || [])) if (Math.abs(t.x - o.x) < t.w + o.r + 40) { o.x += (t.x - o.x) * 0.7; o.y = Math.max(90, o.y - 45); }  // 회오리
    }
    o.x = Math.round(o.x); o.y = Math.round(o.y); o.life--;
    if (o.x < -(o.r || o.w) || o.x > C.WW + (o.r || o.w)) o.life = 0;
  }
  st.gas = st.gas.filter(o => o.life > 0);
}
// 탱크 i가 구름/불길에 닿았는지 → 피해 목록. land=true면 떨어질 때(기본 피해)
function gasHits(st, tanks, onlyI, land, gasOnly) {
  const out = []; if (!st || !st.gas) return out; const no = st.turnNo || 0;
  for (const o of (gasOnly ? [gasOnly] : st.gas)) tanks.forEach((t, i) => {
    if (!t.alive || i === o.oi || (onlyI !== undefined && onlyI !== null && i !== onlyI)) return;
    if (!land && o.hit[i] === no) return;
    if (gasIn(o, t)) { o.hit[i] = no; out.push({ t, i, o, d: o.dmg }); }
  });
  return out;
}
function gasLabel(o) { return (o.fire ? '🔥 불길 -' : '☠ 독가스 -') + o.dmg; }

/* 😜 유호연의 장난: 살아 있는 탱크 n대를 맵 곳곳으로 흩어 놓을 자리 고르기 (혼자 하기·서버 공용)
   c:0 땅 위(서 있기) · c:1 발판·섬의 아랫면(거꾸로 매달리기) · c:2 땅속 작은 구멍(새로 파서 들어감, carve 반지름 cr)
   solid(x,y) = 땅인지, sea = 물 높이(없으면 null), rnd = 0~1 난수, keep = 피할 자리(시전자) — 시전자는 움직이지 않음 */
function prankSpots(solid, WW, WH, n, rnd, sea, keep) {
  const lim = Math.min(WH - 25, sea != null ? sea - 30 : WH - 25), floors = [], ceils = [], pockets = [];
  for (let x = 40; x < WW - 40; x += 19) {
    let prev = solid(x, 0);
    for (let y = 1; y < lim; y++) {
      const s = solid(x, y);
      if (s && !prev) { if (y > 50 && !solid(x, y - 30) && !solid(x - 10, y - 26) && !solid(x + 10, y - 26) && solid(x - 8, y + 2) && solid(x + 8, y + 2)) floors.push({ x, y, c: 0 }); }
      else if (!s && prev) { let free = y + 44 < lim; for (let k = 2; free && k < 42; k += 4) if (solid(x, y + k) || solid(x - 11, y + k) || solid(x + 11, y + k)) free = false; if (free && solid(x - 10, y - 2) && solid(x + 10, y - 2)) ceils.push({ x, y, c: 1 }); }
      prev = s;
    }
  }
  for (let x = 60; x < WW - 60; x += 37) for (let y = 60; y < lim - 10; y += 29) {
    let ok = true; for (const [dx, dy] of [[0, 0], [-46, 0], [46, 0], [0, -46], [0, 40], [-32, -32], [32, -32], [-32, 32], [32, 32]]) if (!solid(x + dx, y + dy)) { ok = false; break; }
    if (ok) pockets.push({ x, y, c: 2, cr: 27 });
  }
  const out = [], far = (p) => out.concat(keep || []).every(o => Math.hypot(o.x - p.x, o.y - p.y) > 150); /* keep = 그대로 있는 시전자 자리 */
  const pick = (L) => { if (!L.length) return null; for (let k = 0; k < 40; k++) { const p = L[Math.floor(rnd() * L.length)]; if (far(p)) return p; } return null; };
  for (let i = 0; i < n; i++) {
    const r = rnd(); let p = null;
    if (r < 0.42) p = pick(ceils); else if (r < 0.62) p = pick(pockets);
    if (!p) p = pick(floors) || pick(ceils) || pick(pockets) || floors[Math.floor(rnd() * Math.max(1, floors.length))] || null;
    if (p) out.push(Object.assign({}, p));
  }
  return out;
}
/* 고른 자리에 탱크를 놓을 때의 탱크 좌표(x, 발 위치 y, 회전) */
function prankPose(p) { return p.c === 1 ? { x: p.x, y: p.y + 21, rot: Math.PI } : p.c === 2 ? { x: p.x, y: p.y + 24, rot: 0 } : { x: p.x, y: p.y, rot: 0 }; }

/* 🪙 황금 풍선 동전 (12/21): 풍선을 터뜨린 사람은 200G, 풍선 주변으로 10G 동전 20개가 터지듯 흩어져 땅에 떨어짐.
   동전은 3차례 동안 남고, 탱크가 지나가거나(이동) 폭발이 닿으면(쏜 사람) 10G씩. 혼자 하기·서버 공용 */
const COIN_G = 10, COIN_N = 20, COIN_LIFE = 3;
function coinLand(isSolid, WH, sea, x, y) { const lim = Math.min(WH - 4, sea != null ? sea - 4 : WH - 4); let yy = Math.max(2, Math.round(y)); if (isSolid(x, yy)) { let k = 0; while (isSolid(x, yy) && k < 300) { yy--; k++; } return yy; } while (yy < lim && !isSolid(x, yy + 1)) yy++; return yy >= lim ? null : yy; }
function coinBurst(st, o, isSolid, WW, WH, sea, R) {
  st.coins = st.coins || []; const out = [];
  for (let i = 0, tries = 0; i < COIN_N && tries < COIN_N * 6; tries++) {
    const a = -Math.PI * (0.05 + 0.9 * R()), d = 60 + R() * 330, x = Math.round(Math.max(20, Math.min(WW - 20, o.x + Math.cos(a) * d * 1.3)));
    const y = coinLand(isSolid, WH, sea, x, o.y + Math.sin(a) * d * 0.3); if (y == null) continue;
    const c = { id: st.seq++, x, y: y - 7, life: COIN_LIFE, ox: Math.round(o.x), oy: Math.round(o.y) }; st.coins.push(c); out.push(c); i++;
  }
  return out;
}
/* 차례가 바뀔 때: 땅이 파였으면 다시 떨어뜨리고, 3차례 지나면 사라짐 */
function coinTurn(st, isSolid, WH, sea) { if (!st || !st.coins || !st.coins.length) return 0; const n0 = st.coins.length;
  st.coins = st.coins.filter(c => { c.life--; if (c.life <= 0) return false; const y = coinLand(isSolid, WH, sea, c.x, c.y + 7); if (y == null) return false; c.y = y - 7; delete c.ox; delete c.oy; return true; }); return n0 - st.coins.length; }
/* 탱크가 닿은 동전 / 폭발이 닿은 동전을 줍기 → 주운 동전 목록 */
function coinTouch(st, t) { if (!st || !st.coins || !st.coins.length || !t || !t.alive) return []; const got = []; st.coins = st.coins.filter(c => { if (Math.abs(c.x - t.x) < 24 && Math.abs(c.y - (t.y - 10)) < 26) { got.push(c.id); return false; } return true; }); return got; }
function coinBlast(st, x, y, r) { if (!st || !st.coins || !st.coins.length) return []; const got = []; st.coins = st.coins.filter(c => { if (Math.hypot(c.x - x, c.y - y) < r + 12) { got.push(c.id); return false; } return true; }); return got; }
/*EXTRA_MAPS_END*/
/* ---------- 맵 만들기 (재료: 1 흙, 2 돌, 3 나무 발판) ---------- */
function genWorld(seed, kind, nTanks) {
  const R = rng(seed); const rand = (a, b) => a + R() * (b - a);
  if (!MAPKEYS.includes(kind)) kind = MAPKEYS[Math.floor(R() * MAPKEYS.length)];
  let themeIdx = Math.floor(R() * 5); if (kind === 'flower') themeIdx = 5; else if (kind === 'rainbow') themeIdx = 6; /* 꽃밭·무지개는 전용 테마 */
  nTanks = nTanks || 4;
  const WW = Math.round(clamp(1800 + nTanks * 400, 2600, 5000)), WH = 1300;
  const mat = new Uint8Array(WW * WH);
  const col = (x, y0, y1, m) => { x |= 0; if (x < 0 || x >= WW) return; y0 = Math.max(0, Math.ceil(y0)); y1 = Math.min(WH - 1, Math.floor(y1)); for (let y = y0; y <= y1; y++) mat[y * WW + x] = m; };
  const rect = (x, y, w, h, m) => { for (let xx = Math.max(0, Math.round(x)); xx < Math.min(WW, Math.round(x + w)); xx++) col(xx, y, y + h - 1, m); };
  const ellipse = (cx, cy, rx, ry, m) => { for (let xx = Math.ceil(cx - rx); xx <= cx + rx; xx++) { const dx = (xx - cx) / rx; const h = ry * Math.sqrt(Math.max(0, 1 - dx * dx)); col(xx, cy - h, cy + h, m); } };
  const plank = (x, y, w, h) => rect(x, y, w, h, 3);
  let valleys = [];
  if (kind === 'hills') {
    const p = [rand(0, 6), rand(0, 6), rand(0, 6), rand(0, 6)];
    for (let x = 0; x < WW; x++) col(x, WH * 0.6 + Math.sin(x / 300 + p[0]) * 130 + Math.sin(x / 120 + p[1]) * 45 + Math.sin(x / 47 + p[2]) * 12 + Math.sin(x / 700 + p[3]) * 90, WH - 1, 1);
    const k = Math.round(WW / 900); for (let i = 0; i < k; i++) { const cx = (i + 0.5) / k * WW + rand(-150, 150), cy = WH * rand(0.22, 0.4); ellipse(cx, cy, rand(90, 160), rand(24, 40), 1); }
    for (let i = 0; i < 2; i++) plank(rand(0.1, 0.8) * WW, WH * rand(0.3, 0.45), rand(160, 260), 22);
  } else if (kind === 'sky') {
    [0.24, 0.42, 0.6, 0.78].forEach((ly, li) => {
      let x = rand(0, 180) + li * 60;
      while (x < WW - 120) {
        const w = rand(220, 480), y = WH * ly + rand(-35, 35);
        if (R() < 0.3) { const D = rand(70, 120) * 0.5; for (let xx = Math.round(x); xx < x + w; xx++) { const t = (xx - x) / w; col(xx, y, y + Math.max(14, D * 4 * t * (1 - t)), 1); } }
        else plank(x, y, w, rand(20, 26));
        x += w + rand(110, 240);
      }
    });
  } else if (kind === 'canyon') {
    const nm = WW > 3600 ? 3 : 2; const gap = WW * 0.16; const mw = (WW - gap * (nm - 1)) / nm;
    for (let m = 0; m < nm; m++) {
      const x0 = m * (mw + gap), x1 = x0 + mw, top = WH * rand(0.32, 0.48);
      for (let x = Math.ceil(x0); x <= x1; x++) { const edge = Math.min(x - x0, x1 - x); const drop = edge < 60 ? (60 - edge) * 2 : 0; col(x, top + Math.sin(x / 90 + m) * 25 + Math.sin(x / 37) * 8 + drop + (Math.abs(x - (x0 + x1) / 2) < mw * 0.18 ? -60 : 0), WH - 1, 1); }
      if (m < nm - 1) { plank(x1 - 20, top + rand(-10, 30), gap + 40, 18); rect(x1 + gap * 0.3, WH * rand(0.6, 0.7), gap * 0.4, 24, 2); }
    }
  } else if (kind === 'scorched') {
    const k = nTanks, seg = WW / k; const pts = [[0, WH * rand(0.1, 0.25)]];
    for (let i = 0; i < k; i++) { const vx = (i + 0.5) * seg + rand(-seg * 0.15, seg * 0.15), vy = WH * rand(0.74, 0.88); valleys.push(vx); pts.push([vx, vy]); pts.push([Math.min(WW, (i + 1) * seg + rand(-seg * 0.08, seg * 0.08)), WH * rand(0.08, 0.3)]); }
    pts[pts.length - 1][0] = WW;
    const ph = [rand(0, 6), rand(0, 6)];
    let j = 0;
    for (let x = 0; x < WW; x++) { while (j < pts.length - 2 && pts[j + 1][0] < x) j++; const [x0, y0] = pts[j], [x1, y1] = pts[j + 1]; const t = clamp((x - x0) / Math.max(1, x1 - x0), 0, 1); const e = (1 - Math.cos(t * Math.PI)) / 2; col(x, y0 + (y1 - y0) * e + Math.sin(x / 37 + ph[0]) * 9 + Math.sin(x / 13 + ph[1]) * 4, WH - 1, 1); }
    for (let i = 0; i < k; i++) if (R() < 0.6) { const x = (i + 1) * seg + rand(-60, 60); rect(x - rand(80, 140), WH * rand(0.35, 0.55), rand(90, 160), 22, 2); }
  } else if (['sphinx', 'logbridge', 'island', 'grave', 'wisland', 'wcave', 'cheese', 'wland', 'flower', 'rainbow'].includes(kind)) {
    paintExtraMap(kind, WW, WH, nTanks, rand, R, col, rect, ellipse, plank, valleys);
  } else if (kind === 'donuts') {
    // 도넛 섬: 하늘에 도넛 모양 땅이 잔뜩, 탱크는 저마다 도넛 안에서 시작 (껍질을 부숴야 밖으로 쏠 수 있음)
    const rings = []; const ok = (cx, cy, ro) => rings.every(o => Math.hypot(o.cx - cx, o.cy - cy) > o.ro + ro + 36);
    const seg = WW / nTanks;
    for (let i = 0; i < nTanks; i++) { for (let tries = 0; tries < 40; tries++) { const ro = rand(118, 158), cx = clamp((i + 0.5) * seg + rand(-seg * 0.2, seg * 0.2), ro + 30, WW - ro - 30), cy = WH * rand(0.2, 0.66); if (ok(cx, cy, ro) || tries === 39) { rings.push({ cx, cy, ro, t: rand(30, 40), spawn: true }); break; } } }
    const extra = Math.round(WW / 520);
    for (let i = 0; i < extra * 6 && rings.filter(r => !r.spawn).length < extra; i++) { const ro = rand(70, 140), cx = rand(ro + 20, WW - ro - 20), cy = WH * rand(0.12, 0.74); if (ok(cx, cy, ro)) rings.push({ cx, cy, ro, t: rand(24, 36), spawn: false }); }
    for (const r of rings) {
      const ri = r.ti = r.ro - r.t, floorY = r.cy + ri - 14;
      for (let x = Math.ceil(r.cx - r.ro); x <= r.cx + r.ro; x++) {
        const dx = x - r.cx, ho = Math.sqrt(Math.max(0, r.ro * r.ro - dx * dx)), hi = Math.abs(dx) < ri ? Math.sqrt(ri * ri - dx * dx) : -1;
        if (hi < 0) col(x, r.cy - ho, r.cy + ho, 1);
        else { if (Math.abs(dx) >= ri * 0.6) col(x, r.cy - ho, r.cy - hi, 1); col(x, Math.min(r.cy + hi, floorY), r.cy + ho, 1); }  // 위쪽은 뚫어 둠(갇히지 않게)
      }
      if (r.spawn) valleys.push({ x: Math.round(r.cx), y: Math.round(floorY) - 1 });
    }
    // 아래는 물 — 떨어지면 탈락
  } else { // towers
    const gy = WH * 0.84; let x = 0;
    while (x < WW) { const w = rand(380, 700); for (let xx = Math.round(x); xx <= Math.min(WW - 1, x + w); xx++) col(xx, gy + Math.sin(xx / 80) * 14, WH - 1, 1); x += w + rand(140, 230); }
    const k = Math.round(WW / 520);
    for (let i = 0; i < k; i++) {
      const tx = (i + 0.5) / k * WW + rand(-60, 60), tw = rand(70, 110), th2 = rand(260, 640), ty = gy - th2;
      rect(tx - tw / 2, ty, tw, th2 + 60, 2);
      for (let y = ty + 40; y < gy - 90; y += rand(130, 180)) { const side = R() < 0.5 ? -1 : 1; const pw = rand(120, 200); plank(side < 0 ? tx - tw / 2 - pw : tx + tw / 2, y, pw, 20); }
      if (i < k - 1 && R() < 0.6) { const nx = (i + 1.5) / k * WW; plank(tx + tw / 2, ty + rand(0, 60), Math.max(60, nx - tx - tw), 18); }
    }
  }
  const bedrockY = (kind === 'hills' || kind === 'scorched' || kind === 'sphinx' || kind === 'flower') ? WH - 40 : 99999;
  if (bedrockY < WH) rect(0, bedrockY, WW, WH - bedrockY, 2);
  const solid = new Uint8Array(WW * WH); for (let i = 0; i < mat.length; i++) solid[i] = mat[i] ? 1 : 0;
  return { WW, WH, mat, solid, kind, valleys, bedrockY, themeIdx, seed, nukeR: Math.round(WW / 6), R };
}

/* ---------- 땅 다루기 (혼자 하기의 carve/addDirt와 같은 계산) ---------- */
function isSolidW(w, x, y) { x |= 0; y |= 0; if (x < 0 || x >= w.WW || y < 0 || y >= w.WH) return false; return w.solid[y * w.WW + x] === 1; }
function carveW(w, cx, cy, r) {
  const WW = w.WW, x0 = Math.max(0, (cx - r) | 0), x1 = Math.min(WW - 1, (cx + r) | 0), y0 = Math.max(0, (cy - r) | 0), y1 = Math.min(w.WH - 1, w.bedrockY - 1, (cy + r) | 0), r2 = r * r;
  for (let y = y0; y <= y1; y++) { const dy = y - cy, row = y * WW; for (let x = x0; x <= x1; x++) { const dx = x - cx; if (dx * dx + dy * dy <= r2) w.solid[row + x] = 0; } }
}
function dirtW(w, cx, cy, r) {
  const WW = w.WW, x0 = Math.max(0, (cx - r) | 0), x1 = Math.min(WW - 1, (cx + r) | 0), y0 = Math.max(0, (cy - r) | 0), y1 = Math.min(w.WH - 1, (cy + r) | 0), r2 = r * r;
  for (let y = y0; y <= y1; y++) { const dy = y - cy; for (let x = x0; x <= x1; x++) { const dx = x - cx; if (dx * dx + dy * dy <= r2) w.solid[y * WW + x] = 1; } }
}
// 🛟 구명정 흙 바닥 (휴대폰 raftAt과 같은 모양)
function raftW(w, cx, top) { const hw = 58, bot = Math.min(w.WH - 1, top + 42); for (let x = Math.max(0, (cx - hw) | 0); x <= Math.min(w.WW - 1, (cx + hw) | 0); x++) { const k = Math.abs(x - cx) / hw, y0 = top + Math.round(k * k * 10), y1 = bot - Math.round(k * k * 30); for (let y = Math.max(0, y0); y <= y1; y++) w.solid[y * w.WW + x] = 1; } }
function fillW(w, x1, y1, x2, y2, v) { x1 = Math.max(0, x1 | 0); x2 = Math.min(w.WW - 1, x2 | 0); y1 = Math.max(0, y1 | 0); y2 = Math.min(w.WH - 1, w.bedrockY - 1, y2 | 0); for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) w.solid[y * w.WW + x] = v; }
function standSpots(w) { const out = [], s = (x, y) => isSolidW(w, x, y); for (let x = 50; x < w.WW - 50; x += 14) { for (let y = 45; y < w.WH - 40; y++) { if (s(x, y) && !s(x, y - 1) && !s(x, y - 24) && !s(x, y - 44) && (s(x - 8, y + 2) || s(x + 8, y + 2))) out.push({ x, y: y - 1 }); } } return out; }
function shuffleR(a, R) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function surfaceYW(w, x) { for (let y = 0; y < w.WH; y++) if (isSolidW(w, x, y)) return y; return w.WH + 50; }
function pickSpawns(w, n, R) {
  if (w.kind === 'wcave') { // 동굴 바닥 찾기: 동굴 가운데 높이에서 아래로 내려가 처음 닿는 땅
    const c = []; for (const v of w.valleys) { const y0 = Math.round(w.WH * 0.36); if (isSolidW(w, v.x, y0)) continue; let y = y0; while (y < w.WH - 2 && !isSolidW(w, v.x, y + 1)) y++; if (y < w.WH - 2) c.push({ x: v.x, y }); }
    if (c.length >= n) { const st = c.length / n; return shuffleR([...Array(n)].map((_, i) => c[Math.floor(i * st + st / 2)]), R); } }
  if (w.kind === 'donuts' && w.valleys.length >= n) return shuffleR(w.valleys.slice(0, n).map(v => ({ x: v.x, y: v.y })), R);
  if (w.kind === 'scorched' && w.valleys.length >= n) return shuffleR(w.valleys.slice(0, n).map(vx => { const x = Math.round(vx); return { x, y: surfaceYW(w, x) - 1 }; }), R);
  const spots = shuffleR(standSpots(w), R); let minD = w.WW / (n + 0.5) * 0.85; const res = [];
  while (res.length < n && minD > 20) { res.length = 0; for (const s0 of spots) { if (res.every(r => Math.hypot(r.x - s0.x, (r.y - s0.y) * 0.8) > minD)) res.push(s0); if (res.length >= n) break; } minD *= 0.85; }
  while (res.length < n) res.push(spots[Math.floor(R() * spots.length)] || { x: w.WW / 2, y: 100 });
  return shuffleR(res, R);
}

/* =========================================================
   대전 계산 (서버가 돌림)
   tank: {i, uid, name, team, isAI, x, y, hp, hpMax, alive, angle, dmgMul, shield, rainbow, chute, spider, ...}
   ========================================================= */
function makeSim(w, tanks, opts) {
  opts = opts || {};
  const WW = w.WW, WH = w.WH;
  const isSolid = (x, y) => isSolidW(w, x, y);
  const R = Math.random;
  const rand = (a, b) => a + R() * (b - a);
  const S = { w, tanks, wind: 0, crates: [], crateSeq: 1, deathSeq: 0, teamMode: !!opts.teamMode, t: 0, ev: null, proj: null, delayed: null, gold: {} };
  const sameTeam = (a, b) => a && b && a.team === b.team;
  WSTAT.nuke.r = w.nukeR;
  // 사건 기록
  const E = (o) => { if (S.ev) { o.t = +S.t.toFixed(3); S.ev.push(o); } };
  const text = (x, y, s, c, size) => E({ e: 'text', x: Math.round(x), y: Math.round(y), s, c: c || '#fff', z: size || 16 });
  const goldFor = (t, label, amt) => { if (!t || t.isAI || amt <= 0) return; const g = S.gold[t.i] || (S.gold[t.i] = {}); g[label] = (g[label] || 0) + amt; E({ e: 'gold', i: t.i, l: label, a: amt }); };
  S.goldFor = goldFor;

  function muzzle(t, a) { const r = t.rot || 0; return { x: t.x + Math.sin(r) * 4 + Math.cos(a) * 22, y: t.y - (t.skin && t.skin !== 'tank' ? 26 : 10) - Math.cos(r) * 4 + Math.sin(a) * 22 }; }
  function tankHit(p) { for (const t of tanks) { if (!t.alive) continue; if (t === p.owner && p.age < 0.3) continue; if (Math.hypot(p.x - t.x, p.y - (t.y - 10)) < 18) return t; } return null; }
  function surfaceAt(x, y0) { let y = y0 - 20; while (y < WH && !isSolid(x, y)) y++; return y; }
  function coverMul(x0, y0, x1, y1) { const L = Math.hypot(x1 - x0, y1 - y0); if (L < 20) return 1; const n = Math.floor(L / 4); let sol = 0, tot = 0; for (let i = 0; i <= n; i++) { const d = i * 4; if (d < 6 || d > L - 14) continue; tot++; if (isSolid(x0 + (x1 - x0) * d / L, y0 + (y1 - y0) * d / L)) sol++; } return tot ? 1 - 0.7 * (sol / tot) : 1; }

  const FF_MUL = 0.5; // 팀 대전 아군 피해 배율(결정 12/14: 절반)
  function hurt(t, dmg, src, cov) {
    if (!t.alive || dmg <= 0) return;
    if (src && src !== t && S.teamMode && sameTeam(src, t)) dmg *= FF_MUL;
    if (t.rainbow > 0) { t.rainbow--; E({ e: 'hit', i: t.i, d: 0, rb: t.rainbow }); return; }
    let sh = 0; if (t.mshield) { dmg *= 0.5; if (t.mshield === 1) { t.mshield = 2; sh = 2; } else sh = 3; } /* 🔰 강화 방어막: 맞은 차례 동안 피해 절반 */ else if (t.shield) { dmg *= 0.5; t.shield = false; sh = 1; }
    dmg = Math.min(t.hp, Math.max(1, Math.round(dmg))); t.hp -= dmg;
    E({ e: 'hit', i: t.i, d: dmg, sh, cov: cov !== undefined && cov < 0.8 ? Math.round((1 - cov) * 100) : 0, hp: t.hp });
    if (src && src !== t) { if (sameTeam(src, t) && S.teamMode) { E({ e: 'ff', i: t.i, by: src.i }); } else { t.lastHit = src; src.dmgDealt = (src.dmgDealt || 0) + dmg; goldFor(src, '피해 보상', dmg); } }
    if (t.hp <= 0) killTank(t);
  }
  function killTank(t, why) {
    t.alive = false; t.hp = 0; S.deathSeq++; t.deathOrder = S.deathSeq;
    const k = t.lastHit; if (k && k !== t) { k.kills = (k.kills || 0) + 1; k.roundKills = (k.roundKills || 0) + 1; goldFor(k, '처치', 100); if ((t.roundKills || 0) >= 2) goldFor(k, '현상금', t.roundKills * 50); }
    E({ e: 'kill', i: t.i, by: k ? k.i : -1, why: why || '' });
  }
  S.killTank = killTank;

  /* ---- 보급 상자 ---- */
  function rollCrate() { const tot = CRATE_POOL.reduce((a, b) => a + b[1], 0); let x = R() * tot; for (const [k, wt] of CRATE_POOL) { x -= wt; if (x <= 0) return k; } return 'gold'; }
  // 보급 상자: nearX를 주면 그 탱크 근처에 떨어짐 (20%는 거의 머리 위, 나머지는 옆으로 60~380 떨어진 곳)
  S.dropCrate = function (nearX) {
    let x = Math.round(rand(150, WW - 150)), y = 0;
    if (nearX != null) { const off = R() < 0.2 ? rand(-25, 25) : (R() < 0.5 ? -1 : 1) * rand(60, 380); x = Math.round(Math.max(150, Math.min(WW - 150, nearX + off))); } if (w.kind === 'wcave') { for (let k = 0; k < 20 && isSolid(x, WH * 0.36); k++) x = Math.round(rand(150, WW - 150)); y = Math.round(WH * 0.36); } while (y < WH && !(isSolid(x, y + 1) || isSolid(x - 10, y + 1) || isSolid(x + 10, y + 1))) y++;
    if (y >= WH - 2) return null;
    const c = { id: S.crateSeq++, x, y, item: rollCrate() }; S.crates.push(c); return c;
  };
  function giveCrate(c, t) {
    c.gone = true; const k = c.item;
    if (k === 'gold') goldFor(t, '보급 상자', 150);
    else if (k === 'repair') { if (t.isAI) t.hp = Math.min(t.hpMax, t.hp + 20); }
    else if (t.isAI && t.ammo) t.ammo[k] = (t.ammo[k] || 0) + 1;
    E({ e: 'crate', id: c.id, i: t.i, item: k });
  }
  S.giveCrate = giveCrate;
  function hitCrates(x, y, r, owner) { for (const c of S.crates) if (!c.gone && Math.hypot(c.x - x, c.y - 12 - y) < r && owner && owner.alive) giveCrate(c, owner); }
  S.touchCrates = function (t) { for (const c of S.crates) if (!c.gone && t.alive && Math.hypot(t.x - c.x, (t.y - 10) - (c.y - 12)) < 30) { const ev = S.ev; S.ev = S.ev || []; giveCrate(c, t); const out = S.ev; S.ev = ev; S.crates = S.crates.filter(c => !c.gone); return out; } return null; };
  function crateFall() { for (const c of S.crates) { if (c.gone) continue; let k = 0; while (k < 3 && !(isSolid(c.x, c.y + 1) || isSolid(c.x - 10, c.y + 1) || isSolid(c.x + 10, c.y + 1))) { c.y++; k++; } if (c.y > WH + 20) { c.gone = true; E({ e: 'crate_gone', id: c.id }); } for (const t of tanks) if (t.alive && Math.hypot(t.x - c.x, (t.y - 10) - (c.y - 12)) < 30) { giveCrate(c, t); break; } } S.crates = S.crates.filter(c => !c.gone); }

  /* ---- 포탄 ---- */
  let pid = 1;
  const mkP = (o) => Object.assign({ id: pid++, age: 0, mode: 'fly' }, o);
  // 환경 요소: 회오리
  S.twisters = []; let twSeq = 1;
  const surfTop = x => surfaceYW(w, Math.round(x)) > w.WH ? w.WH : surfaceYW(w, Math.round(x));
  function twEvt(kind, p) { const x = Math.round(p.x), y = Math.round(p.y) - 30;
    if (kind === 'wind_in') E({ e: 'text', x, y, s: '회오리에 휘말렸다!', c: '#e8f4ff', z: 16 });
    else if (kind === 'fire_in') E({ e: 'text', x, y, s: '불꽃 회오리!', c: '#ffb347', z: 18 });
    else if (kind === 'fire_out') E({ e: 'text', x, y, s: '어디로 갈까?!', c: '#ff8a5c', z: 18 }); }
  S.twTurn = function () { const before = S.twisters.length; twisterTurn(S.twisters, WW, surfTop, S.wind || 0, rand, () => twSeq++); return S.twisters.length > before ? S.twisters[S.twisters.length - 1] : null; };
  S.env = envNew(); const ENVO = { i: -1, env: true, dmgMul: 1, alive: true, isAI: true, team: -99 };
  function envFx(k, o, a, b) { // a = 포탄(p) 또는 쏜 탱크
    const id = o.id;
    if (k === 'hole') text(a.x, a.y - 30, '🌀 쑥!', '#d9b3ff', 18);
    else if (k === 'pillar') text(a.x, a.y - 30, '🔥 피해 2배!', '#ffb347', 18);
    else if (k === 'frost') text(a.x, a.y - 30, '❄️ 얼음 포탄!', '#bfefff', 18);
    else if (k === 'refl') { text(o.x, o.y - 40, '🪞 팅!', '#bff6ff', 18); E({ e: 'envset', id, hp: o.hp }); }
    else if (k === 'crack') { text(o.x, o.y - 40, '🪞 수정이 깨졌어요!', '#bff6ff', 20); E({ e: 'envgone', id }); }
    else if (k === 'balloon') { const t = a; goldFor(t, '황금 풍선', 200); const cs = coinBurst(S.env, o, isSolid, WW, WH, seaLevel(), R); E({ e: 'prize', i: t.i, item: 'coins', src: 'balloon', id, x: Math.round(o.x), y: Math.round(o.y), coins: cs.map(c => ({ id: c.id, x: c.x, y: c.y, life: c.life, ox: c.ox, oy: c.oy })) }); } // 🪙 터뜨린 사람 200G + 동전 20개
    else if (k === 'coin') { const t = a, ids = b; goldFor(t, '황금 동전', COIN_G * ids.length); E({ e: 'coin', i: t.i, ids, x: Math.round(o.x), y: Math.round(o.y) }); }
    else if (k === 'qbox') { const t = a; let item = 'quiz'; if (t.isAI) { item = R() < 0.5 ? ENV_PRIZES[Math.floor(R() * ENV_PRIZES.length)] : 'none'; if (item !== 'none' && t.ammo) t.ammo[item] = (t.ammo[item] || 0) + 1; } E({ e: 'prize', i: t.i, item, src: 'qbox', id, x: Math.round(o.x), y: Math.round(o.y) }); }
    else if (k === 'bossHit') E({ e: 'envhp', id, hp: Math.max(0, o.hp), d: b, x: Math.round(o.x), y: Math.round(o.y) });
    else if (k === 'bossDown') { goldFor(a, '보스 격추', o.gold || 1500); E({ e: 'prize', i: a.i, item: 'boss', src: 'boss', g: o.gold || 1500, id, x: Math.round(o.x), y: Math.round(o.y) }); }
  }
  S.envView = () => envView(S.env);
  /* 휴대폰이 보낸 이동으로 동전에 닿았는지 (서버 onPos) — 줍고 골드 기록만, 알림은 battle.js가 b_coin으로 */
  S.coinTouchT = (i) => { const t = tanks[i]; const got = coinTouch(S.env, t); if (got.length && t && !t.isAI) { const g = S.gold[t.i] || (S.gold[t.i] = {}); g['황금 동전'] = (g['황금 동전'] || 0) + COIN_G * got.length; } return got; };
  // 자기 차례에 움직이다 독구름/불길에 들어감 → 한 번 피해 (이걸로는 죽지 않고 1은 남김)
  S.hazTouch = function (i) { const out = []; for (const h of gasHits(S.env, tanks, i, false)) { const t = h.t; const src = tanks[h.o.oi]; const ff = src && src !== t && S.teamMode && sameTeam(src, t); const d = Math.min(Math.round(h.d * (ff ? FF_MUL : 1)), t.hp - 1); if (d <= 0) continue; t.hp -= d; if (src && src !== t && !ff) { t.lastHit = src; src.dmgDealt = (src.dmgDealt || 0) + d; } out.push({ i, d, hp: t.hp, x: Math.round(t.x), y: Math.round(t.y), s: gasLabel(h.o), fire: h.o.fire ? 1 : 0, src: h.o.oi }); } return out; };
  S.resolveEnv = function (nextI) {
    WSTAT.nuke.r = w.nukeR; S.ev = []; S.proj = []; S.delayed = []; S.t = 0; S.gold = {};
    const C = { WW, WH, kind: w.kind, R, wind: S.wind, isSolid,
      spawn: o => S.proj.push(mkP(Object.assign({ owner: ENVO }, o))),
      text: (x, y, s, c, z) => text(x, y, s, c, z),
      fill: (x1, y1, x2, y2) => { fillW(w, x1, y1, x2, y2, 1); E({ e: 'fill', x1, y1, x2, y2 }); },
      clear: (x1, y1, x2, y2) => { fillW(w, x1, y1, x2, y2, 0); E({ e: 'clear', x1, y1, x2, y2 }); } };
    gasTurn(S.env, C, S.twisters, surfTop);
    if (nextI !== undefined && nextI !== null && tanks[nextI]) for (const h of gasHits(S.env, tanks, nextI, false)) { hurt(h.t, h.d, tanks[h.o.oi]); text(h.t.x, h.t.y - 46, gasLabel(h.o), h.o.fire ? '#ffb347' : '#b6ff6b', 18); }
    if (S.env.coins && S.env.coins.length) { coinTurn(S.env, isSolid, WH, seaLevel()); E({ e: 'coinset', coins: envView(S.env).coins }); } // 🪙 동전: 3차례 지나면 사라짐
    const fired = envTurn(S.env, C, S.twisters.length);
    const frames = [];
    const snap = () => frames.push([+S.t.toFixed(3), S.proj.filter(p => !p.dead).map(p => [p.id, Math.round(p.x), Math.round(p.y), p.w, p.mode === 'roll' ? 1 : 0]), tanks.map(t => t.alive ? [Math.round(t.x), Math.round(t.y), +(t.rot || 0).toFixed(2), t.chuteOpen ? 1 : 0] : 0)]);
    snap(); const dt = 1 / 60; let quiet = 0, step = 0;
    while (S.t < 20) {
      S.t += dt; step++;
      for (const d of S.delayed) { d.t -= dt; if (d.t <= 0) { d.done = true; if (d.fn) d.fn(); else if (d.boom) explode(d.p); else S.proj.push(d.p); } }
      S.delayed = S.delayed.filter(d => !d.done);
      for (const p of S.proj) if (!p.dead) updProj(p, dt);
      S.proj = S.proj.filter(p => !p.dead);
      for (const t of tanks) tankPhysics(t, dt);
      crateFall();
      if (step % 3 === 0) snap();
      const busy = S.proj.length || S.delayed.length || tanks.some(t => t.alive && t.air);
      quiet = busy ? 0 : quiet + dt; if (quiet > 0.4) break;
    }
    snap();
    const out = { fired, dur: +S.t.toFixed(3), frames, ev: S.ev, gold: S.gold };
    S.ev = null; S.proj = null; S.delayed = null;
    return out;
  };
  S.twView = () => S.twisters.map(t => ({ id: t.id, x: Math.round(t.x), base: Math.round(t.base), h: Math.round(t.h), w: t.w, fire: t.fire, life: t.life }));
  function startRoll(p) { let n = 0; while (isSolid(p.x, p.y) && n < 14) { p.y--; n++; } p.mode = 'roll'; p.rollT = 0; const l = surfaceAt(p.x - 12, p.y), r = surfaceAt(p.x + 12, p.y); p.dir = Math.abs(l - r) > 3 ? (l > r ? -1 : 1) : (Math.sign(p.vx) || 1); }
  function updRoll(p, dt) {
    p.rollT += dt; const steps = Math.round((p.rollSpeed || 150) * dt);
    for (let s = 0; s < steps; s++) {
      const nx = p.x + p.dir; let ny = p.y, c = 0; while (isSolid(nx, ny) && c < 4) { ny--; c++; } if (isSolid(nx, ny)) { explode(p); return; }
      p.x = nx; p.y = ny; let f = 0; while (!isSolid(p.x, p.y + 1) && f < 3) { p.y++; f++; }
      if (p.y > WH || p.x < 0 || p.x >= WW) { p.dead = true; return; }
      for (const t of tanks) if (t.alive && t !== p.owner && Math.abs(t.x - p.x) < 18 && Math.abs(t.y - 10 - p.y) < 20) { explode(p); return; }
    }
    if (p.rollT > (p.rollMax || 2.2)) explode(p);
  }
  function updProj(p, dt) {
    if (p.mode === 'roll') return updRoll(p, dt);
    const sp = Math.hypot(p.vx, p.vy); const n = Math.max(1, Math.ceil(sp * dt / 3)); const h = dt / n;
    for (let i = 0; i < n; i++) {
      if (p.drilling) { drillStep(p, h); if (p.dead) return; continue; }
      if (S.twisters.length && twisterStep(p, h, S.twisters, rand, twEvt, S.wind)) { p.age += h; continue; }
      if (S.env.list.length || S.env.water != null) { const er = envStep(p, h, S.env, envFx); if (er === 1) { explode(p); return; } if (er === 3) { p.dead = true; E({ e: 'splash', x: Math.round(p.x), y: Math.round(S.env.water) }); return; } }
      const pvy = p.vy; if (!homingStep(p, h, tanks, S.teamMode, q => text(q.x, q.y - 22, '🎯 유도!', '#7dffb1', 18))) { p.vx += S.wind * h; p.vy += GRAV * h; p.x += p.vx * h; p.y += p.vy * h; p.age += h; }
      if (p.w === 'mirv' && pvy < 0 && p.vy >= 0) { p.w = 'mirvc'; [-2, -1, 1, 2].forEach(k => S.proj.push(mkP({ x: p.x, y: p.y, vx: p.vx + k * 55, vy: p.vy, w: 'mirvc', owner: p.owner, age: 1 }))); E({ e: 'split', x: Math.round(p.x), y: Math.round(p.y), big: 0 }); }
      if (p.w === 'death' && pvy < 0 && p.vy >= 0) { p.w = 'deathc'; for (let k = -5; k <= 5; k++) if (k) S.proj.push(mkP({ x: p.x, y: p.y, vx: p.vx + k * 42, vy: p.vy + rand(-30, 30), w: 'deathc', owner: p.owner, age: 1 })); E({ e: 'split', x: Math.round(p.x), y: Math.round(p.y), big: 1 }); }
      if (p.x < -300 || p.x > WW + 300 || p.y > WH + 60) { p.dead = true; if (p.warp) text(p.owner.x, p.owner.y - 50, '이동 실패 (맵 밖)'); return; }
      if (p.w !== 'napf' && tankHit(p)) { explode(p); return; }
      if (isSolid(p.x, p.y)) { if (p.w === 'drill' && !p.drilled) { startDrill(p); continue; } if (p.w === 'roller') { startRoll(p); return; } if (p.w === 'napf') { startRoll(p); p.rollMax = rand(0.4, 1.4); p.rollSpeed = 110; return; } explode(p); return; }
    }
  }
  /* 🔩 드릴탄: 땅에 닿으면 그 방향으로 땅을 뚫고 190만큼 들어가 땅속에서 폭발 */
  function startDrill(p) { const L = Math.hypot(p.vx, p.vy) || 1; p.dx = p.vx / L; p.dy = p.vy / L; if (p.dy < 0.25) { p.dy = 0.25; const k = Math.hypot(p.dx, p.dy); p.dx /= k; p.dy /= k; } p.drilling = true; p.drilled = true; p.dleft = 190; p.dacc = 0; p.vx = p.dx * 300; p.vy = p.dy * 300; E({ e: 'drill', x: Math.round(p.x), y: Math.round(p.y) }); }
  function drillStep(p, h) { const st = 300 * h; p.x += p.dx * st; p.y += p.dy * st; p.age += h; p.dleft -= st; p.dacc += st;
    if (p.dacc >= 7) { p.dacc = 0; carveW(w, p.x, p.y, 9); E({ e: 'boom', x: +p.x.toFixed(1), y: +p.y.toFixed(1), r: 9, w: 'drillt' }); }
    if (p.x < 0 || p.x >= WW || p.y > WH) { p.dead = true; return; }
    if (tankHit(p) || p.dleft <= 0) { p.drilling = false; explode(p); } }
  /* ⚡🌊☀️ 필살기 (index.html의 ultApplyS와 같은 규칙): 제우스 = 반지름 450 안 적 체력 절반, 포세이돈 = 모든 적 피해 35 + 밀어냄, 태양신 = 모든 적 체력 1/4만 (최소 25) */
  function directHurt(t, d, src) { const sh = t.shield, rb = t.rainbow, ms = t.mshield; t.shield = false; t.rainbow = 0; t.mshield = 0; hurt(t, d, src); if (t.alive) { t.shield = sh; t.rainbow = rb; t.mshield = ms; } }
  // 12/11: 제우스 40%+10, 포세이돈 25%+5, 태양신 30%+8 — 방어막은 % 부분만 반으로(쓰고 사라짐), 무지개 방어막은 못 막음
  function ultHurt(t, k, src) { const ms = t.mshield, sh = t.shield || ms; const U = { zeus: [0.40, 10], poseidon: [0.25, 5], earth: [0.05, 5], sun: [0.30, 8] }[k]; const d = Math.max(1, Math.round(t.hp * U[0] * (sh ? 0.5 : 1)) + U[1]); /* 12/11: % + 고정 피해(확정), 방어막은 % 부분만 반으로 */ const rb = t.rainbow; t.shield = false; t.rainbow = 0; t.mshield = 0; if (sh) text(t.x, t.y - 100, (ms ? '🔰 강화 방어막!' : '🛡 방어막!') + ' % 피해 절반', '#88ffff', 18); hurt(t, d, src); if (t.alive) { t.rainbow = rb; if (ms) t.mshield = 2; } }
  // 🟫 대지신의 분노 (index.html earthPlan·earthFill과 같은 규칙)
  function earthPlan(L) { const R = Math.random, deps = []; for (const t of L) { const full = R() < 0.45, top = full ? t.y - 80 - R() * 36 : t.y - 30 - R() * 16; deps.push({ x: Math.round(t.x), hw: Math.round(75 + R() * 35), top: Math.round(top), H: Math.round(t.y + 12 - top) }); }
    for (let i = 0; i < 26; i++) { const x = Math.round(40 + R() * (WW - 80)); let sy = 0; while (sy < WH && !isSolid(x, sy)) sy++; if (sy >= WH - 30) continue; const h = 12 + R() * 28; deps.push({ x, hw: Math.round(h * 2.2 + 10 + R() * 20), top: Math.round(sy - h), H: Math.round(h + 6) }); } return deps; }
  function earthFill(d) { for (let x = Math.max(0, d.x - d.hw); x <= Math.min(WW - 1, d.x + d.hw); x++) { const k = (x - d.x) / d.hw, y0 = Math.round(d.top + d.H * k * k); if (y0 < 0 || y0 >= WH || isSolid(x, y0)) continue; let y = y0; while (y < WH - 1 && !isSolid(x, y) && y - y0 < 200) y++; if (!isSolid(x, y)) continue; for (let yy = y0; yy < y; yy++) w.solid[yy * WW + x] = 1; } }
  function ultApply(p) { const k = p.w, own = p.owner;
    const L = tanks.filter(t => t.alive && t !== own && !(S.teamMode && t.team === own.team) && (k !== 'zeus' || Math.hypot(t.x - p.x, (t.y - 10) - p.y) < 450));
    if (k === 'zeus') { E({ e: 'bolt', x: Math.round(p.x), y: Math.round(p.y), c: 1 }); for (const t of L) { E({ e: 'bolt', x: Math.round(t.x), y: Math.round(t.y) }); carveW(w, t.x, t.y + 4, 16); E({ e: 'boom', x: Math.round(t.x), y: Math.round(t.y + 4), r: 16, w: 'ultc' }); ultHurt(t, 'zeus', own); } if (!L.length) text(p.x, p.y - 60, '범위 안에 적이 없어요…', '#ffffff', 20); }
    else if (k === 'poseidon') { E({ e: 'wave', d: own.x < WW / 2 ? 1 : -1 }); for (const t of L) { ultHurt(t, 'poseidon', own); if (t.alive) { const d = t.x >= own.x ? 1 : -1; t.vx = d * 320; t.vy = -240; t.air = true; t.peak = t.y; t.y -= 2; t.chuteOpen = false; } } }
    else if (k === 'earth') { const deps = earthPlan(L); for (const d of deps) earthFill(d); for (const t of L) { t.buried = true; t.vx = 0; t.vy = 0; } E({ e: 'earth', d: deps, bur: L.map(t => t.i) }); for (const t of L) ultHurt(t, 'earth', own); }
    else if (k === 'sun') { for (const t of L) { E({ e: 'sunray', x: Math.round(t.x), y: Math.round(t.y) }); carveW(w, t.x, t.y + 6, 40); E({ e: 'boom', x: Math.round(t.x), y: Math.round(t.y + 6), r: 40, w: 'ultc' }); ultHurt(t, 'sun', own); } } }
  function warpLand(p) {
    p.dead = true; const o = p.owner; if (!o.alive) return; let x = clamp(p.x, 20, WW - 20), y = Math.min(p.y, WH - 2), k = 0;
    while ((isSolid(x, y - 2) || isSolid(x, y - 24)) && k < 120) { y--; k++; }
    o.x = x; o.y = y; o.vy = 0; o.vx = 0; o.air = true; o.peak = y; o.detachT = 0;
    E({ e: 'warp', i: o.i, x: Math.round(x), y: Math.round(y) });
  }
  function explode(p) {
    if (p.warp) { warpLand(p); return; }
    p.dead = true; const W = WSTAT[p.w];
    if (W.ult) { E({ e: 'ult', k: p.w, x: Math.round(p.x), y: Math.round(p.y), i: p.owner.i }); S.delayed.push({ t: p.w === 'zeus' ? 3.9 : 2.6, fn: () => ultApply(p) }); return; } /* 제우스는 범위 원 1.3초가 먼저 */
    if (W.gas && !p.owner.env) { const g = gasNew(S.env, p.w, p.x, p.y, tanks.indexOf(p.owner), surfTop); if (g) { E({ e: 'gas', g: Object.assign({}, g, { hit: undefined }), px: Math.round(p.x), py: Math.round(p.y) }); text(p.x, p.y - 40, g.fire ? '🔥 불길!' : '☠ 독구름!', g.fire ? '#ffb347' : '#b6ff6b', 22); for (const h of gasHits(S.env, tanks, null, true, g)) { hurt(h.t, h.d, tanks[h.o.oi]); text(h.t.x, h.t.y - 46, gasLabel(h.o), h.o.fire ? '#ffb347' : '#b6ff6b', 18); } } }
    if (!p.owner.env) hitCrates(p.x, p.y, W.r + 24, p.owner);
    const sub = (wk, o) => mkP(Object.assign({ x: p.x, y: p.y, vx: 0, vy: 0, w: wk, owner: p.owner, age: 1 }, o));
    if (p.w === 'triple') S.delayed.push({ t: 0.35, p: sub('tri2'), boom: 1 }, { t: 0.75, p: sub('tri3'), boom: 1 });
    if (p.w === 'leap') { p.bounce = (p.bounce || 0) + 1; if (p.bounce < 4) { let y = p.y, k = 0; while (isSolid(p.x, y) && k < 30) { y--; k++; } const q = sub('leap', { y: y - 4, vx: clamp(p.vx * 0.7, -260, 260) + rand(-20, 20), vy: -Math.max(260, Math.abs(p.vy) * 0.6) }); q.bounce = p.bounce; q.age = 0.5; S.delayed.push({ t: 0.05, p: q }); } }
    if (p.w === 'napalm') { for (let i = 0; i < 12; i++) { let y = p.y, k = 0; while (isSolid(p.x, y) && k < 30) { y--; k++; } S.delayed.push({ t: 0.02 * i, p: sub('napf', { y: y - 2, x: p.x + rand(-10, 10), vx: rand(-160, 160), vy: rand(-180, -60) }) }); } }
    if (p.w === 'air') { text(p.x, p.y - 60, '하늘 폭격!', '#ffd43b', 26); for (let i = 0; i < 9; i++) S.delayed.push({ t: 0.5 + i * 0.12, p: sub('airb', { x: p.x + (i - 4) * 34 + rand(-12, 12), y: -40 - rand(0, 120), vx: rand(-15, 15), vy: 250 }) }); }
    if (W.dirt) { dirtW(w, p.x, p.y, W.r); E({ e: 'boom', x: +p.x.toFixed(2), y: +p.y.toFixed(2), r: W.r, w: p.w, dirt: 1 }); return; }
    const hits = []; for (const t of tanks) { if (!t.alive) continue; const d = Math.hypot(t.x - p.x, (t.y - 10) - p.y); const Rr = W.r + 14; if (d < Rr) { const f = 1 - Math.max(0, d - 8) / Rr * 0.75; const cov = coverMul(p.x, p.y, t.x, t.y - 10); hits.push([t, W.dmg * f * cov * (p.owner.dmgMul || 1) * (p.dmgX || 1), cov]); } }
    if (p.dmgX > 1 && hits.length) E({ e: 'text', x: Math.round(p.x), y: Math.round(p.y) - 50, s: '🔥 불꽃 피해 2배!', c: '#ff6b3d', z: 22 });
    carveW(w, p.x, p.y, W.r);
    E({ e: 'boom', x: +p.x.toFixed(2), y: +p.y.toFixed(2), r: W.r, w: p.w });
    envBlast(S.env, p.x, p.y, W.r, W.dmg * (p.owner.dmgMul || 1) * (p.dmgX || 1), p.owner, envFx);
    for (const [t, dmg, cov] of hits) { hurt(t, dmg, p.owner.env ? null : p.owner, cov); if (t.alive && envOnIce(S.env, t)) { t.vx = (t.x >= p.x ? 1 : -1) * 240; t.vy = -170; t.air = true; t.peak = t.y; t.y -= 2; }
      if (p.frost && t.alive) { t.frozen = 1; E({ e: 'frozen', i: t.i }); text(t.x, t.y - 90, '🧊 꽁꽁! 다음 차례에 못 움직여요', '#cff4ff', 18); } }
    if (W.shock) { E({ e: 'shock', x: Math.round(p.x), y: Math.round(p.y), R: W.shock }); for (const t of tanks) { if (!t.alive) continue; const d = Math.hypot(t.x - p.x, (t.y - 10) - p.y); if (d < W.shock) { const k = 1 - d / W.shock; t.vx = (t.x >= p.x ? 1 : -1) * (120 + 230 * k); t.vy = -(130 + 230 * k); t.air = true; t.peak = t.y; t.y -= 2; t.chuteOpen = false; text(t.x, t.y - 70, '💨 날아감!', '#e6f4ff', 18); } } }
  }

  /* ---- 탱크 낙하 (혼자 하기 tankPhysics와 같음) ---- */
  function surfNormal(cx, cy, r) { let sx = 0, sy = 0, c = 0; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a); if (isSolid(cx + dx * r, cy + dy * r) || isSolid(cx + dx * r * 0.6, cy + dy * r * 0.6)) { sx += dx; sy += dy; c++; } } if (!c) return null; const L = Math.hypot(sx, sy); if (L < 0.01) return { x: 0, y: -1 }; return { x: -sx / L, y: -sy / L }; }
  function solidNear(cx, cy, r) { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; if (isSolid(cx + Math.cos(a) * r, cy + Math.sin(a) * r)) return true; } return isSolid(cx, cy); }
  function spiderPhysics(t, dt) {
    t.detachT = Math.max(0, (t.detachT || 0) - dt);
    const cx = t.x, cy = t.y - 10; const n = t.detachT > 0 ? null : surfNormal(cx, cy, 17);
    if (!n) { t.rot = (t.rot || 0) * 0.9; return false; }
    t.air = false; t.chuteOpen = false; t.vx = 0; t.vy = 0; t.nx = n.x; t.ny = n.y;
    const target = Math.atan2(n.x, -n.y); let dr = target - (t.rot || 0); while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI; t.rot = (t.rot || 0) + dr * Math.min(1, dt * 12);
    let x = cx, y = cy, k = 0; while (solidNear(x, y, 9) && k < 12) { x += n.x; y += n.y; k++; }
    k = 0; while (!solidNear(x, y, 12) && k < 6) { x -= n.x; y -= n.y; k++; }
    t.x = clamp(x, 12, WW - 12); t.y = y + 10; return true;
  }
  function seaLevel() { if (S.env.water != null) return S.env.water; return w.bedrockY >= WH ? WH - 8 : null; }
  function boatSave(t, wantX) { const wy = seaLevel(); if (!t.boat || wy == null) return false; if (wantX == null && t.y <= wy + 4) return false; t.boat = false; const x = clamp(wantX != null ? wantX : t.x, 12, WW - 12), top = Math.round(wy - 10); raftW(w, x, top); t.x = x; t.y = top; t.vy = 0; t.vx = 0; t.air = false; t.chuteOpen = false; E({ e: 'boat', i: t.i, x: Math.round(x), top }); text(x, top - 60, '🛟 구명정! 흙 바닥이 생겼어요', '#bfe9ff', 20); return true; }
  S.boatSave = boatSave;
  function tankPhysics(t, dt) {
    if (!t.alive) return;
    if (S.env.coins && S.env.coins.length) { const got = coinTouch(S.env, t); if (got.length) { goldFor(t, '황금 동전', COIN_G * got.length); E({ e: 'coin', i: t.i, ids: got, x: Math.round(t.x), y: Math.round(t.y - 20) }); } }
    if (t.boat && boatSave(t)) return;
    if (S.env.water != null && t.y > S.env.water + 6) { text(t.x, S.env.water - 40, '풍덩! 물에 잠겼어요', '#bfe9ff', 22); killTank(t, 'fall'); return; }
    if (t.spider && spiderPhysics(t, dt)) return;
    if (t.buried && !isSolid(t.x, t.y - 8) && !isSolid(t.x - 8, t.y - 8) && !isSolid(t.x + 8, t.y - 8)) { t.buried = false; text(t.x, t.y - 60, '흙에서 빠져나왔어요!', '#ffe8b0', 16); }
    if (!t.spider && !t.buried) { let n = 0; while (isSolid(t.x, t.y - 2) && n < 120) { t.y--; n++; } t.rot = 0; }
    const grounded = isSolid(t.x, t.y + 1) || isSolid(t.x - 9, t.y + 1) || isSolid(t.x + 9, t.y + 1);
    if (grounded && (t.vy || 0) >= 0) { t.air = false; t.vy = 0; t.vx = 0; t.chuteOpen = false; }
    else {
      if (!t.air) { t.air = true; t.peak = t.y; t.vy = t.vy || 0; t.vx = t.vx || 0; }
      t.vy = Math.min(t.vy + GRAV * dt, 900);
      if (t.chute && t.vy > 0 && t.y - t.peak > 30) { t.chuteOpen = true; t.vy = Math.min(t.vy, 75); const wantVx = S.wind * 0.7; t.vx += (wantVx - t.vx) * Math.min(1, dt * 2); }
      const dy = t.vy * dt; const steps = Math.ceil(Math.abs(dy)); const sy = dy / Math.max(1, steps);
      for (let i = 0; i < steps; i++) { if (sy > 0 && (isSolid(t.x, t.y + 1) || isSolid(t.x - 9, t.y + 1) || isSolid(t.x + 9, t.y + 1))) break; if (sy < 0 && isSolid(t.x, t.y - 24)) { t.vy = 0; break; } t.y += sy; }
      if (t.vy < 0) t.peak = Math.min(t.peak, t.y);
      if (t.vx) { const nx = t.x + t.vx * dt; if (!isSolid(nx, t.y - 6) && !isSolid(nx, t.y - 18)) t.x = nx; else t.vx = 0; }
      if (t.x <= 12 || t.x >= WW - 12) t.vx = 0;
      if (t.y > WH + 30) { text(t.x, WH - 40, '추락!', '#fff', 22); killTank(t, 'fall'); }
    }
    t.x = clamp(t.x, 12, WW - 12);
  }
  S.tankPhysics = tankPhysics;

  /* ---- 한 번의 발사를 끝까지 계산 → 결과 묶음 ---- */
  S.resolveShot = function (shooter, ang, pow, wk, flags) {
    flags = flags || {};
    WSTAT.nuke.r = w.nukeR; S.ev = []; S.proj = []; S.delayed = []; S.t = 0; S.gold = {};
    const frames = [];
    const v = pow / 100 * VMAX; const m = muzzle(shooter, ang);
    const mk = a => mkP({ x: m.x, y: m.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: wk, owner: shooter });
    shooter.angle = ang;
    if (flags.warp) { const pr = mk(ang); pr.w = 'basic'; pr.warp = true; S.proj.push(pr); }
    else if (wk === 'scatter') [-1, 0, 1].forEach(i => S.proj.push(mk(ang + i * 0.085)));
    else if (wk === 'multi') MULTI_OFF.forEach((d, k) => { const dir = Math.cos(ang) >= 0 ? -1 : 1; const p = mk(ang + dir * d); const f = 1 + 1.73 * d; p.vx *= f; p.vy *= f; if (k === 0) S.proj.push(p); else S.delayed.push({ t: k * MULTI_GAP, p }); });
    else S.proj.push(mk(ang));
    let second = flags.double && !flags.warp ? { delay: 0.45, w: flags.secondW || wk } : null;
    const dt = 1 / 60; let quiet = 0, step = 0;
    const snap = () => {
      frames.push([+S.t.toFixed(3), S.proj.filter(p => !p.dead).map(p => [p.id, Math.round(p.x), Math.round(p.y), p.w, p.mode === 'roll' ? 1 : 0]),
        tanks.map(t => t.alive ? [Math.round(t.x), Math.round(t.y), +(t.rot || 0).toFixed(2), t.chuteOpen ? 1 : 0] : 0)]);
    };
    snap();
    while (S.t < 25) {
      S.t += dt; step++;
      if (second) { second.delay -= dt; if (second.delay <= 0) { if (shooter.alive) { const p = mk(ang); p.w = second.w; S.proj.push(p); E({ e: 'fire2', i: shooter.i }); } second = null; } }
      for (const d of S.delayed) { d.t -= dt; if (d.t <= 0) { d.done = true; if (d.fn) d.fn(); else if (d.boom) explode(d.p); else S.proj.push(d.p); } }
      S.delayed = S.delayed.filter(d => !d.done);
      for (const p of S.proj) if (!p.dead) updProj(p, dt);
      S.proj = S.proj.filter(p => !p.dead);
      for (const t of tanks) tankPhysics(t, dt);
      crateFall();
      if (step % 3 === 0) snap();
      const busy = S.proj.length || S.delayed.length || second || tanks.some(t => t.alive && t.air);
      quiet = busy ? 0 : quiet + dt;
      if (quiet > 0.4) break;
    }
    snap();
    const out = { dur: +S.t.toFixed(3), frames, ev: S.ev, gold: S.gold };
    S.ev = null; S.proj = null; S.delayed = null;
    return out;
  };

  /* ---- 컴퓨터 탱크 조준 ---- */
  function simulate(t, ang, pow, wind, maxT) {
    const v = pow / 100 * VMAX; const m = muzzle(t, ang); let x = m.x, y = m.y, vx = Math.cos(ang) * v, vy = Math.sin(ang) * v, age = 0; const h = 1 / 120;
    for (let i = 0; i < maxT * 120; i++) {
      vx += wind * h; vy += GRAV * h; x += vx * h; y += vy * h; age += h;
      if (x < -300 || x > WW + 300 || y > WH + 60) return { x, y, out: true };
      if (isSolid(x, y)) return { x, y };
      for (const o of tanks) { if (!o.alive) continue; if (o === t && age < 0.3) continue; if (Math.hypot(x - o.x, y - (o.y - 10)) < 18) return { x, y, hit: o }; }
    }
    return { x, y };
  }
  S.aiPlan = function (t, diff, preferUid) {
    const alive = tanks.filter(o => o.alive);
    const foes = alive.filter(o => o !== t && !(S.teamMode && sameTeam(o, t))); const mates = S.teamMode ? alive.filter(o => o !== t && sameTeam(o, t)) : [];
    if (!foes.length) return { a: -Math.PI / 2, pw: 30, w: 'basic' };
    const humans = foes.filter(o => !o.isAI);
    let target = (humans.length && R() < 0.4) ? humans[Math.floor(R() * humans.length)] : foes.reduce((b, o) => Math.abs(o.x - t.x) < Math.abs(b.x - t.x) ? o : b, foes[0]);
    let best = { d: 1e9, a: -Math.PI / 4, pw: 60 };
    for (let deg = 8; deg <= 172; deg += 4) { const a = -deg * Math.PI / 180; for (let pw = 22; pw <= 200; pw += (pw < 100 ? 3 : 6)) { const r = simulate(t, a, pw, S.wind, 6); if (r.out) continue; let d = Math.hypot(r.x - target.x, r.y - (target.y - 10)) + (r.hit === t ? 500 : 0) + (Math.hypot(r.x - t.x, r.y - t.y) < 70 ? 300 : 0); for (const mt of mates) if (Math.hypot(r.x - mt.x, r.y - (mt.y - 10)) < 70) d += 400; if (d < best.d) best = { d, a, pw }; } }
    const noise = [[11, 6], [5, 2.6], [2, 1]][diff === undefined ? 1 : diff];
    let wpn = 'basic'; const ammo = t.ammo || {}; const opts2 = Object.keys(ammo).filter(k => ammo[k] > 0 && !WSTAT[k].dirt); const sup = opts2.filter(k => SUPER.includes(k));
    if (sup.length && R() < 0.5) wpn = sup[0]; else if (opts2.length && R() < 0.35) wpn = opts2[Math.floor(R() * opts2.length)];
    if (wpn !== 'basic') ammo[wpn]--;
    return { a: best.a + rand(-noise[1], noise[1]) * Math.PI / 180, pw: clamp(best.pw + rand(-noise[0], noise[0]) * (best.pw > 100 ? 1.6 : 1), 10, 200), w: wpn };
  };
  S.newWind = function () { S.wind = clamp((S.wind || 0) / WINDMAX * 0.4 + rand(-0.8, 0.8), -1, 1) * WINDMAX; return S.wind; };
  S.heal = HEAL;
  return S;
}

const API = { GRAV, VMAX, WINDMAX, WSTAT, SUPER, MAPKEYS, HEAL, rng, genWorld, isSolidW, carveW, dirtW, pickSpawns, makeSim, surfaceYW, prankSpots, prankPose };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.TankEngine = API;
})(typeof window !== 'undefined' ? window : this);
