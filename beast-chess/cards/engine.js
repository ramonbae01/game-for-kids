/* =========================================================
   🃏 피규어 카드 배틀 규칙 (화면과 Apps Script 서버가 똑같이 써요)
   - 카드 6장 팀, 1장이 싸우고 5장은 대기. 3장 먼저 쓰러뜨리면 승리
   - 한 턴: 에너지 1개 붙이기 → (교체) → 기술 쓰기. 기술을 쓰면 턴 끝
   ========================================================= */
var CE = (function () {
  var TYPES = ['water', 'fire', 'grass', 'mystic', 'power', 'electric'];   // 앞이 뒤를 이겨요 (한 바퀴)
  var WEAK = 20, GOAL = 3, MAXTURN = 60;
  var FX = ['none', 'heal', 'coin', 'stun', 'shield', 'poison', 'charge'];
  function beats(a, b) { return TYPES[(TYPES.indexOf(a) + 1) % 6] === b; }
  function weakOf(t) { return TYPES[(TYPES.indexOf(t) + 5) % 6]; }
  function rnd(s) { s.seed = (s.seed * 1664525 + 1013904223) % 4294967296; return s.seed / 4294967296; }
  function one(v, list, d) { return list.indexOf(v) >= 0 ? v : d; }
  function text(v, n, d) { v = String(v || '').replace(/[<>&"'`\\\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, n).trim(); return v || d; }

  /* AI가 고른 느낌(속성·성격·희귀도·효과)을 받아, 힘은 정해진 표로 공평하게 만들어요 */
  function make(x) {
    var t = one(x.type, TYPES, 'power'), st = one(x.style, ['attack', 'balance', 'tank'], 'balance'), r = Math.min(4, Math.max(1, Math.floor(+x.rarity || 1)));
    var hp = { attack: 85, balance: 115, tank: 140 }[st] + (r - 1) * 5;
    var d1 = { attack: 40, balance: 30, tank: 20 }[st], d2 = { attack: 80, balance: 70, tank: 60 }[st];
    var m = [x.move1 || {}, x.move2 || {}].map(function (q, i) {
      var e = one(q.effect, FX, 'none'); if (i && e === 'charge') e = 'none';
      var v = { none: 0, heal: i ? 20 : 10, coin: i ? 50 : 30, stun: 0, shield: i ? 20 : 10, poison: 10, charge: 1 }[e];
      return { n: text(q.name, 12, i ? '슈퍼 어택' : '박치기'), c: i ? 3 : 1, d: Math.max(10, (i ? d2 : d1) - { none: 0, heal: 10, coin: i ? 20 : 10, stun: i ? 10 : 0, shield: i ? 20 : 10, poison: 10, charge: 20 }[e]), e: e, v: v };
    });
    return { n: text(x.name, 10, '미스터리'), t: t, r: r, hp: hp, rt: st === 'tank' ? 2 : 1, mv: m, fl: text(x.flavor, 60, '') };
  }

  function start(teams, seed) {
    var s = { seed: (Math.floor(seed) || 1) % 4294967296, n: 1, turn: 0, ph: 'main', pick: -1, att: 0, ret: 0, win: -1, why: '',
      p: teams.map(function (t) { return { n: t.n, pt: 0, a: 0, b: t.cards.map(function (c) { return { c: c, hp: c.hp, en: 0, stun: 0, sh: 0, po: 0 }; }) }; }) };
    s.turn = rnd(s) < .5 ? 0 : 1; s.first = s.turn;
    return s;
  }
  function alive(P) { var o = []; P.b.forEach(function (x, i) { if (x.hp > 0 && i !== P.a) o.push(i); }); return o; }
  function snap(s) { return { turn: s.turn, n: s.n, ph: s.ph, pick: s.pick, att: s.att, ret: s.ret, win: s.win, p: s.p.map(function (P) { return { a: P.a, pt: P.pt, b: P.b.map(function (x) { return [x.hp, x.en, x.stun, x.sh, x.po]; }) }; }) }; }
  function canAttack(s, w, i) { var A = s.p[w].b[s.p[w].a]; return s.ph === 'main' && s.turn === w && s.win < 0 && !!A.c.mv[i] && A.en >= A.c.mv[i].c && !A.stun && s.n > 1; }

  /* who(0|1)가 act 를 해요. 일어난 일 목록을 돌려주고, 안 되는 일이면 오류 */
  function act(s, w, a) {
    var ev = [], P = s.p[w], O = s.p[1 - w], A;
    function put(k, o) { o = o || {}; o.k = k; o.w = o.w == null ? w : o.w; o.s = snap(s); ev.push(o); }
    function no(m) { throw new Error(m); }
    function finish(x, why) { s.win = x; s.why = why; s.ph = 'over'; put('win', { w: x, why: why }); }
    /* 쓰러진 카드 처리. 끝났거나 새 카드를 골라야 하면 true */
    function faint(v) {
      var D = s.p[v], x = D.b[D.a]; if (x.hp > 0) return false;
      x.hp = 0; x.en = 0; x.stun = x.sh = x.po = 0; s.p[1 - v].pt++;
      var end = s.p[1 - v].pt >= GOAL ? 'pt' : !alive(D).length ? 'none' : ''; if (!end) { s.ph = 'pick'; s.pick = v; }   // 알림에 '고르는 중'이 담기도록 먼저 바꿔요
      put('ko', { w: v, i: D.a }); if (end) finish(1 - v, end); return true;
    }
    function next() {
      s.turn = 1 - s.turn; s.n++; s.att = 0; s.ret = 0; s.ph = 'main'; s.pick = -1;
      var x = s.p[s.turn].b[s.p[s.turn].a]; x.sh = 0;
      if (s.n > MAXTURN) {
        var sc = s.p.map(function (q) { return q.pt * 10000 + q.b.reduce(function (t, y) { return t + y.hp; }, 0); });
        finish(sc[0] === sc[1] ? 1 - s.first : sc[0] > sc[1] ? 0 : 1, 'time'); return;
      }
      put('turn', { w: s.turn });
    }
    function endTurn() {
      var x = P.b[P.a]; x.stun = 0;
      if (x.po && x.hp > 0) { x.hp = Math.max(0, x.hp - 10); put('poison', { d: 10 }); if (x.hp <= 0) { if (faint(w)) return; } }
      next();
    }
    if (s.win >= 0) no('게임이 끝났어요');
    if (a.k === 'quit') { finish(1 - w, 'quit'); return ev; }
    if (s.ph === 'pick') {
      if (a.k !== 'pick' || s.pick !== w) no('새로 나올 카드를 기다리고 있어요');
      if (alive(P).indexOf(+a.i) < 0) no('그 카드는 나올 수 없어요');
      P.a = +a.i; s.pick = -1; s.ph = 'main'; put('in', { i: P.a }); next(); return ev;
    }
    if (s.turn !== w) no('상대 차례예요');
    A = P.b[P.a];
    if (a.k === 'en') {
      var T = P.b[+a.i]; if (s.att) no('에너지는 한 턴에 하나만 붙여요'); if (!T || T.hp <= 0) no('그 카드에는 붙일 수 없어요'); if (T.en >= 5) no('에너지가 가득 찼어요');
      T.en++; s.att = 1; put('en', { i: +a.i });
    } else if (a.k === 'ret') {
      if (s.ret) no('교체는 한 턴에 한 번이에요'); if (A.en < A.c.rt) no('교체하려면 에너지가 ' + A.c.rt + '개 필요해요'); if (alive(P).indexOf(+a.i) < 0) no('그 카드와는 바꿀 수 없어요');
      A.en -= A.c.rt; A.stun = A.sh = A.po = 0; s.ret = 1; P.a = +a.i; put('ret', { i: P.a });
    } else if (a.k === 'end') { endTurn();
    } else if (a.k === 'atk') {
      var i = +a.i, m = A.c.mv[i]; if (!m) no('없는 기술이에요'); if (s.n <= 1) no('맨 처음 턴에는 공격할 수 없어요'); if (A.stun) no('얼어서 공격할 수 없어요'); if (A.en < m.c) no('에너지가 모자라요');
      var D = O.b[O.a], wk = beats(A.c.t, D.c.t), d = m.d + (wk ? WEAK : 0), coin = null;
      if (m.e === 'coin' || m.e === 'stun') coin = rnd(s) < .5 ? 1 : 0;
      if (m.e === 'coin' && coin) d += m.v;
      var sh = Math.min(D.sh, d); d -= sh; D.hp = Math.max(0, D.hp - d);
      if (m.e === 'stun' && coin && D.hp > 0) D.stun = 1;
      if (m.e === 'poison' && D.hp > 0) D.po = 1;
      if (m.e === 'heal') A.hp = Math.min(A.c.hp, A.hp + m.v);
      if (m.e === 'shield') A.sh = m.v;
      if (m.e === 'charge' && A.en < 5) A.en++;
      put('atk', { i: i, d: d, wk: wk ? 1 : 0, coin: coin, sh: sh });
      if (D.hp <= 0) {
        // 쓰러뜨렸으면 상대가 새 카드를 고른 뒤 상대 차례가 돼요
        A.stun = 0;
        if (faint(1 - w)) return ev;
      }
      endTurn();
    } else no('알 수 없는 행동이에요');
    return ev;
  }

  function legal(s, w) {
    var o = [], P = s.p[w]; if (s.win >= 0) return o;
    if (s.ph === 'pick') return s.pick === w ? alive(P).map(function (i) { return { k: 'pick', i: i }; }) : o;
    if (s.turn !== w) return o;
    if (!s.att) P.b.forEach(function (x, i) { if (x.hp > 0 && x.en < 5) o.push({ k: 'en', i: i }); });
    if (!s.ret && P.b[P.a].en >= P.b[P.a].c.rt) alive(P).forEach(function (i) { o.push({ k: 'ret', i: i }); });
    [0, 1].forEach(function (i) { if (canAttack(s, w, i)) o.push({ k: 'atk', i: i }); });
    o.push({ k: 'end' });
    return o;
  }

  /* ---------- 컴퓨터 ---------- */
  function clone(s) { return JSON.parse(JSON.stringify(s)); }
  function bestHit(a, d, en) { var b = 0; a.c.mv.forEach(function (m) { if (en >= m.c) b = Math.max(b, m.d + (m.e === 'coin' ? m.v / 2 : 0) + (beats(a.c.t, d.c.t) ? WEAK : 0)); }); return b; }
  function score(s, w) {
    var v = 0; if (s.win >= 0) return s.win === w ? 1e6 : -1e6;
    [w, 1 - w].forEach(function (q, k) {
      var P = s.p[q], g = k ? -1 : 1, t = P.pt * 260;
      P.b.forEach(function (x, i) { if (x.hp <= 0) return; t += x.hp * .5 + Math.min(x.en, 3) * (i === P.a ? 20 : 13) + (x.en > 3 ? 1 : 0); if (x.stun) t -= 25; if (x.po) t -= 20; t += x.sh * .5; });
      v += g * t;
    });
    var me = s.p[w].b[s.p[w].a], op = s.p[1 - w].b[s.p[1 - w].a];
    if (me.hp > 0 && op.hp > 0) { var h = op.stun ? 0 : Math.max(0, bestHit(op, me, op.en + 1) - me.sh), m2 = bestHit(me, op, me.en + 1); if (h >= me.hp) v -= 170; else v -= h * .5; v += m2 >= op.hp ? 80 : m2 * .4; }
    return v;
  }
  /* 지금 할 행동 하나. lv: 0 쉬움, 1 보통, 2 어려움 */
  function ai(s, w, lv, R) {
    R = R || Math.random; var L = legal(s, w); if (!L.length) return null;
    if (s.ph === 'pick') { L.sort(function (a, b) { function f(x) { var q = s.p[w].b[x.i], o = s.p[1 - w].b[s.p[1 - w].a]; return q.hp * .5 + q.en * 30 + (beats(q.c.t, o.c.t) ? 40 : 0) - (beats(o.c.t, q.c.t) ? 30 : 0); } return f(b) - f(a); }); return L[lv === 0 ? Math.floor(R() * L.length) : 0]; }
    if (lv === 0 && R() < .45) { var at = L.filter(function (a) { return a.k === 'atk'; }), en = L.filter(function (a) { return a.k === 'en'; }); if (en.length) return en[Math.floor(R() * en.length)]; if (at.length) return at[0]; return { k: 'end' }; }
    function go(q, depth) {                      // 이번 턴에 할 수 있는 순서를 모두 해 봐요
      var best = { v: -1e9, a: null };
      legal(q, w).forEach(function (a) {
        var c = clone(q); c.seed = Math.floor(R() * 4294967296); act(c, w, a);
        var v = (a.k === 'atk' || a.k === 'end' || c.win >= 0 || depth > 2) ? score(c, w) : go(c, depth + 1).v;
        if (a.k === 'ret') v -= 12; if (lv < 2) v += (R() - .5) * (lv ? 30 : 160);
        if (v > best.v) best = { v: v, a: a };
      });
      return best;
    }
    return go(s, 0).a;
  }
  return { TYPES: TYPES, FX: FX, WEAK: WEAK, GOAL: GOAL, beats: beats, weakOf: weakOf, make: make, start: start, act: act, legal: legal, snap: snap, canAttack: canAttack, alive: alive, ai: ai, text: text };
})();
