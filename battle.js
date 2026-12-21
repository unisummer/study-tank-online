// 공부하는 탱크 — 서버 대전 진행 (3단계)
// 서버가 차례·바람·발사 결과·라운드 보상을 정하고, 휴대폰은 결과를 받아 보여 준다.
const E = require('./engine');

const FLYSPD = 0.78; // 휴대폰이 포탄 비행을 이 속도로 보여 줌(index.html의 FLYSPD와 같게) — 그만큼 다음 차례를 늦게 시작
const TEAMCOL = [['#3fa7ff', '#5cc8ff', '#2f7fe0', '#8fd3ff'], ['#ff5a5f', '#ff8a5c', '#e0434f', '#ff9fb0'], ['#3ccf6e', '#7be08f', '#28a957', '#a4efb5'], ['#ffd43b', '#ffe066', '#f0b400', '#fff0a0'], ['#a77bff', '#c4a3ff', '#8a5ae0', '#d9c7ff'], ['#ff9a2e', '#ffb766', '#e07a10', '#ffcf99'], ['#2ee6d6', '#7ff0e6', '#1bb8aa', '#b5f7f1'], ['#ff6fc8', '#ff9ad9', '#e04aa8', '#ffc3e8']];
const COLORS = ['#3fa7ff', '#ff5a5f', '#ffb400', '#b06bff', '#2ecc71', '#ff8fd0', '#ff7f27', '#bfbfbf'];
const AI_AMMO = () => ({ scatter: 1, mid: 1, multi: 1, homing: 1, gasS: 1, big: 1, dig: 1, mirv: 1, roller: 1, [E.SUPER[Math.floor(Math.random() * E.SUPER.length)]]: 1 });
const INTER_MAX = 90000;   // 라운드 사이 최대 대기(상점 이용 중일 때)
const AWAY_TO_AI = 60000;
// 라운드 보상 — 사람이 많은 판일수록 크게. 컴퓨터 탱크는 반만 셈 (컴퓨터로 채워 보상 부풀리기 방지)
const RW = { rankPerBeat: 60, teamWinPerEnemy: 100, teamLosePerEnemy: 30, aliveBonus: 50, aiWeight: 0.5 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

class Battle {
  constructor(room, io) {
    this.room = room; this.io = io;   // io: {bc(obj), to(uid,obj), online(uid)}
    this.teamMode = room.mode === 'team';
    const tc = [0, 0, 0, 0, 0, 0, 0, 0];
    this.players = room.slots.map((s, i) => ({
      uid: s.uid || 0, name: s.name, ai: !!s.ai, team: this.teamMode ? s.team : i,
      color: this.teamMode ? TEAMCOL[s.team][tc[s.team]++ % 4] : COLORS[i % 8], points: 0, kills: 0, dmg: 0, away: 0, aiSkin: Math.random() < 0.5 ? 'tank' : ['u_sky','u_peach','u_lav','u_candy','u_snow','u_night','u_fire','u_lemon'][Math.floor(Math.random() * 8)],
    }));
    this.round = 0; this.total = room.rounds; this.teamWins = [0, 0, 0, 0, 0, 0, 0, 0]; this.turnSec = room.turn || 20;
    this.state = 'start'; this.timers = new Set(); this.next = new Set();
    this.later(() => this.startRound(), 1200);
  }
  later(fn, ms) { const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) fn(); }, ms); this.timers.add(t); return t; }
  stop() { this.dead = true; for (const t of this.timers) clearTimeout(t); this.timers.clear(); }
  bc(o) { this.io.bc(o); }
  loadout(uid) { return (this.room.loadouts && this.room.loadouts[uid]) || {}; }

  tankView(t) { return { i: t.i, uid: t.uid, name: t.name, team: t.team, isAI: t.isAI, color: t.color, x: Math.round(t.x), y: Math.round(t.y), hp: t.hp, hpMax: t.hpMax, alive: t.alive, angle: +t.angle.toFixed(3), shield: !!t.shield, mshield: t.mshield || 0, rainbow: t.rainbow || 0, chute: !!t.chute, spider: !!t.spider, rot: +(t.rot || 0).toFixed(2), frozen: t.frozen ? 1 : 0, fuelMax: t.fuelMax, dmgMul: t.dmgMul, roundKills: t.roundKills || 0, tier: t.tier || null, skin: t.skin || 'tank' , boat: !!t.boat, buried: !!t.buried }; }
  roundInfo() { return { mapArg: this.mapArg || this.room.map, round: this.round, total: this.total, seed: this.seed, kind: this.world.kind, teamMode: this.teamMode, teamWins: this.teamWins, tanks: this.tanks.map(t => this.tankView(t)), crates: this.sim.crates.map(c => ({ id: c.id, x: c.x, y: c.y })), turnSec: this.turnSec, data: this.room.data, tw: this.sim.twView ? this.sim.twView() : [], env: this.sim.envView() }; }

  startRound() {
    this.envDone = false;
    this.round++; this.state = 'start';
    const n = this.players.length;
    this.seed = Math.floor(Math.random() * 1e9);
    // 랜덤 맵이어도 첫 라운드는 쉬운 기본 맵(언덕 평원)
    this.mapArg = this.room.map === 'random' && this.round === 1 ? 'hills' : this.room.map;
    this.world = E.genWorld(this.seed, this.mapArg, n);
    let spawns = E.pickSpawns(this.world, n, this.world.R);
    if (this.teamMode) {
      // 팀마다 붙어 있는 자리를 준다 (팀 순서는 매 라운드 무작위)
      const sorted = spawns.slice().sort((a, b) => a.x - b.x);
      const teams = [...new Set(this.players.map(p => p.team))].sort(() => Math.random() - 0.5);
      const block = {}; let k = 0; for (const tm of teams) { const cnt = this.players.filter(p => p.team === tm).length; block[tm] = sorted.slice(k, k + cnt); k += cnt; }
      const ia = {}; spawns = this.players.map(p => block[p.team][ia[p.team] = (ia[p.team] || 0), ia[p.team]++] || sorted[0]);
    }
    this.tanks = this.players.map((p, i) => {
      const lo = p.ai ? {} : this.loadout(p.uid); const up = lo.up || {};
      const armor = clamp(up.armor | 0, 0, 10), barrel = clamp(up.barrel | 0, 0, 10), engine = clamp(up.engine | 0, 0, 10);
      const hpMax = Math.round(100 * (1 + 0.03 * armor));
      return { i, uid: p.uid, name: p.name, team: p.team, isAI: p.ai, color: p.color, x: spawns[i].x, y: spawns[i].y, vx: 0, vy: 0, air: false, peak: 0,
        hp: hpMax, hpMax, alive: true, angle: spawns[i].x < this.world.WW / 2 ? -Math.PI / 4 : -Math.PI * 3 / 4, dmgMul: 1 + 0.03 * barrel, fuelMax: 100 * (1 + 0.03 * engine),
        skin: p.ai ? p.aiSkin : (lo.skin || 'tank'), shield: lo.startSh === 'shield' && !p.ai, mshield: lo.startSh === 'mshield' && !p.ai ? 1 : 0, tier: p.uid && this.io.tier ? this.io.tier(p.uid) : null, rainbow: lo.startSh === 'rainbow' && !p.ai ? 3 : 0, chute: false, boat: !!lo.startBoat && !p.ai, spider: false, rot: 0, roundKills: 0, ammo: p.ai ? AI_AMMO() : null };
    });
    this.sim = E.makeSim(this.world, this.tanks, { teamMode: this.teamMode });
    this.roundGold = {}; this.ops = []; this.cycle = 1;
    this.sim.dropCrate();
    this.turnStart = Math.floor(Math.random() * n); this.turn = -1; this.turnsTaken = 0; this.charged = true;
    this.tanks.forEach((t, i) => { t.delay = ((i - this.turnStart + n) % n) * 0.01; });
    this.bc({ t: 'b_round', info: this.roundInfo() });
    // 라운드 시작 연출(모든 탱크를 한 명씩 비춤, 최대 4.8초)이 끝난 뒤 첫 차례
    this.later(() => this.nextTurn(true), 1300 + Math.min(4800, 750 * n));
  }
  addGold(goldByI) { for (const i in goldByI) { const g = this.roundGold[i] || (this.roundGold[i] = {}); for (const l in goldByI[i]) { g[l] = (g[l] || 0) + goldByI[i][l]; if (this.players[i]) this.players[i].goldSum = (this.players[i].goldSum || 0) + goldByI[i][l]; } } }
  weight(list) { return list.reduce((a, o) => a + (this.players[o.i].ai && !this.players[o.i].uid ? RW.aiWeight : 1), 0); }
  fmt(x) { return Number.isInteger(x) ? String(x) : x.toFixed(1); }
  // ⏱ 딜레이 순서(포트리스2식): 차례가 끝나면 '6 + 쓴 시간(초) + 전략 무기 4 + 운(0~4)'만큼 딜레이가 쌓이고, 딜레이가 가장 적은 탱크가 다음 차례
  //   → 빨리 쏘는 사람이 더 자주 차례를 받아 전체 템포가 빨라짐. 같은 사람이 연달아 두 번 하지는 않음
  pickNext() { const n = this.tanks.length; let best = -1, bd = Infinity, bk = Infinity;
    const alive = this.tanks.filter(t => t.alive).length;
    for (let k = 1; k <= n; k++) { const i = ((this.turn < 0 ? -1 : this.turn) + k + n) % n, t = this.tanks[i]; if (!t.alive) continue; if (i === this.turn && alive > 1) continue; /* 방금 한 사람은 바로 또 하지 않음 */ const d = t.delay || 0; if (d < bd - 1e-9 || (Math.abs(d - bd) < 1e-9 && k < bk)) { bd = d; best = i; bk = k; } }
    return best; }
  chargeTurn() { if (this.charged || this.turn < 0 || !this.tanks[this.turn] || !this.turnAt) return; const t = this.tanks[this.turn];
    const used = Math.min(this.turnSec, Math.max(0, ((this.firedAt || Date.now()) - this.turnAt) / 1000)); t.delay = (t.delay || 0) + 6 + used + (this.shotExtra || 0) + Math.random() * 4; this.charged = true; }  // 운: 0~4 무작위를 더해 순서를 꼭 맞혀 계산할 수 없게
  orderView() { return this.tanks.filter(t => t.alive && t.i !== this.turn).sort((a, b) => (a.delay || 0) - (b.delay || 0)).map(t => t.i); }
  aliveTeams() { return [...new Set(this.tanks.filter(t => t.alive).map(t => t.team))]; }

  nextTurn(first) {
    if (this.dead) return;
    if (this.aliveTeams().length <= 1) return this.endRound();
    if (!this.envDone) { // 환경 요소 차례 (번개·운석·화산·밀물 …)
      for (const x of this.tanks) if (x.mshield === 2) x.mshield = 0; // 🔰 강화 방어막은 맞은 차례가 끝나면 사라짐
      this.envDone = true; if (!first) this.chargeTurn(); const ni = this.pickNext();
      const r = this.sim.resolveEnv(ni);
      for (const e of r.ev) { if (e.e === 'boom') this.ops.push([e.dirt ? 1 : 0, e.x, e.y, e.r]); else if (e.e === 'fill') this.ops.push([2, e.x1, e.y1, e.x2, e.y2]); else if (e.e === 'clear') this.ops.push([3, e.x1, e.y1, e.x2, e.y2]); }
      this.addGold(r.gold);
      if (r.fired || r.ev.length) this.bc({ t: 'b_env', res: r, final: this.tanks.map(x => this.tankView(x)), env: this.sim.envView() });
      if (r.fired) { this.state = 'resolve'; this.later(() => this.nextTurn(first), Math.round(r.dur * 1000 / FLYSPD) + 700); return; }
      return this.nextTurn(first);
    }
    this.envDone = false;
    if (!first) this.chargeTurn();
    const idx = this.pickNext(); const extra = {};
    if (idx < 0) return this.endRound();
    // 바퀴: 살아 있는 탱크 수만큼 차례가 돌면 한 바퀴
    if (!first) { this.turnsTaken = (this.turnsTaken || 0) + 1; }
    {
      if (!first && this.turnsTaken >= this.tanks.filter(t => t.alive).length) {
        this.turnsTaken = 0; this.cycle++;
        const g = {}; for (const t of this.tanks) if (t.alive && !t.isAI) g[t.i] = { 생존: 10 }; this.addGold(g); extra.survive = 10;
        if (Math.random() < 0.45) { const near = this.tanks[idx] && this.tanks[idx].alive ? this.tanks[idx] : this.tanks.filter(t => t.alive)[0]; const c = this.sim.dropCrate(near ? near.x : null); if (c) extra.crate = { id: c.id, x: c.x, y: c.y }; }
        if (this.cycle > 12) return this.endRound('time');
      }
    }
    this.turn = idx; const t = this.tanks[idx]; this.turnAt = Date.now(); this.firedAt = 0; this.shotExtra = 0; this.charged = false;
    this.flags = { double: false, warp: false, repairUsed: false };
    this.sim.newWind(); const twN = this.sim.twTurn ? this.sim.twTurn() : null; this.state = 'aim';
    let frz = 0; if (t.frozen) { t.frozen = 0; frz = 1; } // 🧊 냉기 기둥 포탄에 맞아 얼었던 탱크: 이번 차례는 못 움직임
    const p = this.players[idx];
    const away = !t.isAI && !this.io.online(t.uid);
    const ms = t.isAI ? 0 : (away ? 4000 : this.turnSec * 1000);
    this.deadline = Date.now() + ms;
    this.bc({ t: 'b_turn', i: idx, frz, msh: this.tanks.map(x => x.mshield || 0), order: this.orderView(), wind: +this.sim.wind.toFixed(2), ms, cycle: this.cycle, extra, tw: this.sim.twView ? this.sim.twView() : [], twNew: twN ? (twN.fire ? 2 : 1) : 0, env: this.sim.envView() });
    if (t.isAI) this.later(() => this.aiAct(t), 900);
    else { const myRound = this.round, myTurn = this.turnId = (this.turnId || 0) + 1; this.later(() => { if (this.state === 'aim' && this.turn === idx && this.round === myRound && this.turnId === myTurn) { this.bc({ t: 'b_sys', text: `${t.name} 시간 끝!` }); this.nextTurn(); } }, ms + 300); }
    void p;
  }
  aiAct(t) {
    if (this.state !== 'aim' || this.tanks[this.turn] !== t) return;
    const plan = this.sim.aiPlan(t, 1);
    this.bc({ t: 'b_aim', i: t.i, a: +plan.a.toFixed(3), pw: Math.round(plan.pw), w: plan.w });
    this.later(() => this.doShot(t, plan.a, plan.pw, plan.w, {}), 800);
  }
  doShot(t, ang, pow, w, flags) {
    if (this.state !== 'aim') return;
    this.state = 'resolve'; this.turnId = (this.turnId || 0) + 1; if (!this.firedAt) this.firedAt = Date.now(); if (E.SUPER.includes(w) || w === 'nuke') this.shotExtra = 4;
    const res = this.sim.resolveShot(t, ang, pow, w, flags);
    for (const e of res.ev) if (e.e === 'boom') this.ops.push([e.dirt ? 1 : 0, e.x, e.y, e.r]);
    this.addGold(res.gold);
    for (const tk of this.tanks) { const p = this.players[tk.i]; p.kills = (p.kills || 0); }
    this.bc({ t: 'b_shot', i: t.i, a: +ang.toFixed(4), pw: +pow.toFixed(2), w, warp: !!flags.warp, dbl: !!flags.double, res, final: this.tanks.map(x => this.tankView(x)) });
    this.later(() => this.nextTurn(), Math.round(res.dur * 1000 / FLYSPD) + 900);
  }

  /* ---- 휴대폰에서 온 것 ---- */
  curOf(uid) { const t = this.tanks && this.tanks[this.turn]; return t && this.state === 'aim' && !t.isAI && t.uid === uid ? t : null; }
  onPos(uid, m) {
    const t = this.curOf(uid); if (!t) return;
    t.x = clamp(+m.x || t.x, 12, this.world.WW - 12); t.y = clamp(+m.y || t.y, 0, this.world.WH + 40); t.angle = +m.a || t.angle; t.rot = +m.r || 0;
    this.bc({ t: 'b_pos', i: t.i, x: Math.round(t.x), y: Math.round(t.y), a: +t.angle.toFixed(3), r: +(t.rot || 0).toFixed(2), sp: m.sp ? 1 : 0 });
    const hz = this.sim.hazTouch ? this.sim.hazTouch(t.i) : []; if (hz.length) this.bc({ t: 'b_haz', hz });
    const cg = this.sim.coinTouchT ? this.sim.coinTouchT(t.i) : []; if (cg.length) this.bc({ t: 'b_coin', i: t.i, ids: cg, g: 10 * cg.length, x: Math.round(t.x), y: Math.round(t.y - 20) }); // 🪙 이동하다 동전 줍기
    const ev = this.sim.touchCrates(t); if (ev) { for (const e of ev) if (e.e === 'gold') this.addGold({ [e.i]: { [e.l]: e.a } }); this.bc({ t: 'b_ev', ev }); }
  }
  onItem(uid, m) {
    const t = this.curOf(uid); if (!t) return; const k = String(m.k || ''); let ok = true; let team = null;
    // 수리 키트·방어막(무지개 포함)은 한 라운드에 각각 3번까지 (12/11 선생님 결정, 시작 방어막은 세지 않음)
    if (E.HEAL[k]) { if (this.flags.repairUsed || t.hp >= t.hpMax || (t.healN || 0) >= 3) ok = false; else { t.hp = Math.min(t.hpMax, t.hp + E.HEAL[k]); this.flags.repairUsed = true; t.healN = (t.healN || 0) + 1; } }
    else if (k === 'shield') { if (t.shield || t.rainbow > 0 || t.mshield || (t.shieldN || 0) >= 3) ok = false; else { t.shield = true; t.shieldN = (t.shieldN || 0) + 1; } }
    else if (k === 'mshield') { if (t.shield || t.rainbow > 0 || t.mshield || (t.shieldN || 0) >= 3) ok = false; else { t.mshield = 1; t.shieldN = (t.shieldN || 0) + 1; } } // 🔰 강화 방어막
    else if (k === 'rainbow') { if (t.shield || t.rainbow > 0 || t.mshield || (t.shieldN || 0) >= 3) ok = false; else { t.rainbow = 3; t.shieldN = (t.shieldN || 0) + 1; } }
    else if (k === 'prank') { if ((t.prankN || 0) >= 1) ok = false; else { // 😜 유호연의 장난: 시전자를 뺀 모든 탱크에 스파이더 + 맵 곳곳으로 흩어짐
      t.prankN = 1; const w = this.world, ev = this.sim.envView(), sea = ev && ev.water != null ? ev.water : (w.bedrockY >= w.WH ? w.WH - 8 : null);
      const al = this.tanks.filter(o => o.alive && o !== t), sp = E.prankSpots((x, y) => E.isSolidW(w, x, y), w.WW, w.WH, al.length, Math.random, sea, [{ x: t.x, y: t.y }]), cv = [];
      al.forEach((o, j) => { const p = sp[j]; if (!p) return; if (p.c === 2) { E.carveW(w, p.x, p.y, p.cr); cv.push([p.x, p.y, p.cr]); } const q = E.prankPose(p); Object.assign(o, { x: q.x, y: q.y, rot: q.rot, spider: true, vx: 0, vy: 0, air: false, chuteOpen: false, buried: false, detachT: 0 }); });
      team = { views: al.map(o => this.tankView(o)), cv }; } }
    else if (k === 'bless') { if ((t.blessN || 0) >= 1) ok = false; else { t.blessN = 1; team = this.tanks.filter(o => o.alive && (this.teamMode ? o.team === t.team : o === t)); for (const o of team) { o.hp = Math.min(o.hpMax, o.hp + 10); if (!o.shield && !(o.rainbow > 0) && !o.mshield) o.shield = true; } team = team.map(o => this.tankView(o)); } }   // 🌸 유하영의 축복: 팀 전원 체력 +10, 방어막 1개 (라운드당 1번)
    else if (k === 'chute') t.chute = true;
    else if (k === 'boat') { if (t.boat) ok = false; else t.boat = true; }
    else if (k === 'spider') t.spider = true;
    else if (k === 'double') this.flags.double = true;
    else if (k === 'warp') this.flags.warp = true;
    else if (k === 'scope' || k === 'tele' || k === 'rope') { /* 휴대폰에서만 효과 (순간이동은 위치로 전달) */ }
    else ok = false;
    this.bc({ t: 'b_item', i: t.i, k, ok, tank: this.tankView(t), team });
  }
  onSkip(uid) { // 턴 종료 버튼: 쏘지 않고 차례 넘기기
    const t = this.curOf(uid); if (!t) return;
    this.bc({ t: 'b_sys', text: `${t.name} 턴 종료` }); this.turnId = (this.turnId || 0) + 1; this.nextTurn();
  }
  onFire(uid, m) {
    const t = this.curOf(uid); if (!t) return;
    if (m.x !== undefined) { t.x = clamp(+m.x, 12, this.world.WW - 12); t.y = clamp(+m.y, 0, this.world.WH + 40); }
    const w = E.WSTAT[m.w] && !['mirvc', 'deathc', 'airb', 'napf', 'tri2', 'tri3'].includes(m.w) ? m.w : 'basic';
    const ang = +m.a, pow = clamp(+m.pw || 50, 5, 200); if (!isFinite(ang)) return;
    this.doShot(t, ang, pow, w, { double: this.flags.double || !!m.dbl, warp: this.flags.warp || !!m.warp, secondW: m.w2 && E.WSTAT[m.w2] ? m.w2 : 'basic' });
  }
  // 내 차례에 직접 움직이다 물에 빠졌는데 구명정이 있을 때 (휴대폰이 알려 줌)
  onBoat(uid, m) { const t = this.curOf(uid); if (!t || !t.boat) return; this.sim.ev = []; this.sim.t = 0; const ok = this.sim.boatSave(t, +m.x || t.x); const ev = this.sim.ev; this.sim.ev = null; if (ok) this.bc({ t: 'b_ev', ev }); }
  onFell(uid) { const t = this.curOf(uid); if (!t) return; this.sim.ev = []; this.sim.t = 0; this.sim.gold = {}; this.sim.killTank(t, 'fall'); const ev = this.sim.ev; this.sim.ev = null; this.addGold(this.sim.gold); this.bc({ t: 'b_ev', ev }); this.state = 'resolve'; this.later(() => this.nextTurn(), 1200); }
  onNext(uid) { this.next.add(uid); if (this.shopping && this.shopping.delete(uid)) this.bcShopping(); this.checkNext(); }
  // 라운드 사이 상점: 상점에 있는 사람이 있으면 자동 시작을 미룸 (라운드가 끝나고 최대 90초)
  onShop(uid, v) { if (this.state !== 'inter') return; this.shopping = this.shopping || new Set(); if (v) this.shopping.add(uid); else this.shopping.delete(uid); this.bcShopping(); }
  bcShopping() { const names = [...(this.shopping || [])].map(u => (this.players.find(p => p.uid === u) || {}).name).filter(Boolean); this.bc({ t: 'b_shopping', names, left: Math.max(0, this.interStart + INTER_MAX - Date.now()) }); }
  autoNext() { if (this.state !== 'inter') return; const shop = [...(this.shopping || [])].filter(u => this.io.online(u)); if (shop.length && Date.now() < this.interStart + INTER_MAX) { this.later(() => this.autoNext(), 2000); return; } this.goNext(); }
  checkNext() { if (this.state !== 'inter') return; const humans = this.players.filter(p => !p.ai && this.io.online(p.uid)); if (humans.every(p => this.next.has(p.uid))) this.goNext(); }
  goNext() { if (this.state !== 'inter') return; this.state = 'start'; this.next.clear(); if (this.shopping) this.shopping.clear(); if (this.round >= this.total) this.matchEnd(); else this.startRound(); }
  onAway(uid) { const p = this.players.find(p => p.uid === uid); if (!p || p.ai) return; p.away = Date.now(); this.later(() => { if (p.away && Date.now() - p.away >= AWAY_TO_AI - 100 && !this.io.online(uid)) this.toAI(p, '연결이 끊긴 지 60초가 지나 컴퓨터가 대신해요'); }, AWAY_TO_AI); this.checkNext(); }
  onBack(uid, send) { const p = this.players.find(p => p.uid === uid); if (p) { p.away = 0; if (p.awayAI) { /* 컴퓨터가 대신하던 사람이 돌아오면 다시 직접 조종 */ p.awayAI = false; p.ai = false; const i = this.players.indexOf(p); if (this.tanks && this.tanks[i]) this.tanks[i].isAI = false; this.bc({ t: 'b_human', i }); this.bc({ t: 'b_sys', text: `${p.name} 님이 돌아왔어요! 다시 직접 조종해요` }); } } send({ t: 'b_sync', info: this.tanks ? this.roundInfo() : null, ops: this.ops || [], turn: this.turn, state: this.state, ms: Math.max(0, (this.deadline || 0) - Date.now()), wind: this.sim ? this.sim.wind : 0, tw: this.sim && this.sim.twView ? this.sim.twView() : [], env: this.sim && this.sim.envView ? this.sim.envView() : null, players: this.players.map(p => ({ name: p.name, team: p.team, uid: p.uid, ai: p.ai })) }); }
  toAI(p, why) { p.ai = true; if (p.uid) p.awayAI = true; const i = this.players.indexOf(p); if (this.tanks && this.tanks[i]) { this.tanks[i].isAI = true; this.tanks[i].ammo = AI_AMMO(); if (this.state === 'aim' && this.turn === i) this.later(() => this.aiAct(this.tanks[i]), 600); } this.bc({ t: 'b_sys', text: `${p.name}: ${why}` }); this.bc({ t: 'b_ai', i }); this.checkNext(); }

  /* ---- 라운드 · 경기 끝 ---- */
  endRound(why) {
    if (this.state === 'inter' || this.state === 'over') return;
    this.state = 'inter'; this.next.clear();
    const n = this.tanks.length; let winTeam = -1;
    const alive = this.tanks.filter(t => t.alive).sort((a, b) => b.hp - a.hp), dead = this.tanks.filter(t => !t.alive).sort((a, b) => b.deathOrder - a.deathOrder);
    const order = alive.concat(dead); const bonus = {};
    if (this.teamMode) {
      const hpOf = tm => this.tanks.filter(t => t.team === tm && t.alive).reduce((a, t) => a + t.hp, 0);
      // 살아남은 팀 중 체력 합이 가장 많은 팀이 승리 (같으면 무작위)
      const tl = [...new Set(this.tanks.map(t => t.team))].map(tm => ({ tm, hp: hpOf(tm) + Math.random() * 0.1 })).sort((a, b) => b.hp - a.hp); winTeam = tl[0].tm;
      this.teamWins[winTeam]++;
      for (const t of this.tanks) { t.rank = t.team === winTeam ? 1 : 2; if (t.team === winTeam) this.players[t.i].points += 2; if (!t.isAI) { const en = this.weight(this.tanks.filter(o => o.team !== t.team)); bonus[t.i] = t.team === winTeam ? { [`팀 승리 (상대 ${this.fmt(en)}대)`]: Math.round(RW.teamWinPerEnemy * en) } : { [`팀 패배 위로 (상대 ${this.fmt(en)}대)`]: Math.round(RW.teamLosePerEnemy * en) }; if (t.alive) bonus[t.i]['끝까지 생존'] = RW.aliveBonus; } }
    } else {
      order.forEach((t, k) => { t.rank = k + 1; this.players[t.i].points += n - 1 - k; });
      const maxK = i => Math.max(0, ...this.tanks.filter(t => t.i !== i).map(t => t.roundKills || 0));
      for (const t of this.tanks) { if (t.isAI) continue; const b = {}; const below = this.weight(order.slice(t.rank)); const rr = Math.round(RW.rankPerBeat * below); if (rr > 0) b[`${n}명 중 ${t.rank}등 보상`] = rr;
        if (t.rank === 1 && (t.roundKills || 0) > 0 && t.roundKills >= maxK(t.i)) { const sum = Object.values(this.roundGold[t.i] || {}).reduce((a, b) => a + b, 0); if (sum) b['완벽 보상(처치+생존)'] = sum + (rr || 0); }
        bonus[t.i] = b; }
    }
    this.addGold(bonus);
    for (const t of this.tanks) { const p = this.players[t.i]; p.kills += t.roundKills || 0; p.dmg += t.dmgDealt || 0; }
    this.bc({ t: 'b_round_end', round: this.round, total: this.total, why: why || '', winTeam, teamWins: this.teamWins,
      ranks: this.tanks.map(t => ({ i: t.i, rank: t.rank, alive: t.alive, kills: t.roundKills || 0 })), gold: this.roundGold, points: this.players.map(p => p.points) });
    // 나간 사람 몫은 서버가 계정에 바로 넣음 (휴대폰이 없으니)
    if (this.io.creditAway) for (const t of this.tanks) { if (t.isAI && !t.uid) continue; const p = this.players[t.i]; if (!p || !p.uid || this.io.online(p.uid)) continue; const sum = Object.values(this.roundGold[t.i] || {}).reduce((a, b) => a + b, 0); if (sum > 0) this.io.creditAway(p.uid, sum, this.room.data === 'eng'); }
    this.interStart = Date.now(); if (this.shopping) this.shopping.clear();
    this.later(() => this.autoNext(), 25000);
  }
  matchEnd() {
    this.state = 'over';
    const st = this.players.map((p, i) => ({ i, name: p.name, uid: p.uid, team: p.team, ai: p.ai, points: p.points, kills: p.kills, dmg: p.dmg, gold: p.goldSum || 0 })).sort((a, b) => b.points - a.points || b.kills - a.kills);
    const ratings = this.io.rate ? this.io.rate(st, this.teamMode, this.teamWins) : {};
    this.bc({ t: 'b_match_end', standings: st, teamMode: this.teamMode, teamWins: this.teamWins, ratings });
    this.room.state = 'wait'; this.room.battle = null; this.room.slots.forEach(s => { if (!s.ai) s.ready = false; });
    this.stop(); this.io.done();
  }
}
module.exports = { Battle };
