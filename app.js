/* 해지 미로 — 일반 스크립트(ES2017). 한국어 문구는 copy.js(COPY), 순수 계산은 logic.js(HJ). */
(function () {
  'use strict';

  var BOOTH_URL = 'https://seonbom.com/expo';
  var BOOTH_URL_DEFAULT = 'https://seonbom.com/expo';
  var SITE_LABEL = 'realcdh.github.io/haeji-miro';   // 결과 카드에 찍는 주소(배포 주소가 바뀌면 여기를 고침)
  var BADGE_SRC = 'https://seonbom.com/badge.svg';
  var HINT_AFTER_MS = 20000;

  var C = COPY;
  var screenEl = document.getElementById('screen');
  var barEl = document.getElementById('statusbar');
  var toastEl = document.getElementById('toast');
  var hintEl = document.getElementById('hint');

  var challenge = HJ.parseChallenge(location.search);
  var state = null;
  var timers = [];
  var tickId = null;
  var toastId = null;

  /* ---------- 작은 도우미 ---------- */
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  function h(tag, props, kids) {
    var e = document.createElement(tag);
    var k;
    if (props) {
      for (k in props) {
        if (!Object.prototype.hasOwnProperty.call(props, k)) { continue; }
        var v = props[k];
        if (v === null || v === undefined || v === false) { continue; }
        if (k === 'class') { e.className = v; }
        else if (k === 'text') { e.textContent = v; }
        else if (k.slice(0, 2) === 'on') { e.addEventListener(k.slice(2), v); }
        else { e.setAttribute(k, v); }
      }
    }
    if (kids) {
      for (var i = 0; i < kids.length; i++) {
        var c = kids[i];
        if (c === null || c === undefined) { continue; }
        e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      }
    }
    return e;
  }

  function addTimer(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearTimers() { while (timers.length) { clearTimeout(timers.pop()); } }

  function sockSvg(c1, c2) {
    var s = document.createElement('span');
    s.innerHTML =
      '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
      '<g transform="rotate(-8 30 50)"><path d="M12 8h26v38l22 14c5 3 6 10 2 14l-4 5c-4 5-11 5-16 1L12 56z" fill="' + c1 + '"/>' +
      '<rect x="12" y="8" width="26" height="9" fill="#fff4e0"/><path d="M12 28h26v5H12zM12 40h26v5H12z" fill="#fff" opacity=".6"/></g>' +
      '<g transform="rotate(10 72 52)"><path d="M60 14h24v34l12 8c4 3 4 9 1 12l-4 4c-4 4-9 4-13 0L60 58z" fill="' + c2 + '"/>' +
      '<rect x="60" y="14" width="24" height="8" fill="#fff4e0"/><circle cx="72" cy="34" r="3" fill="#fff" opacity=".7"/><circle cx="72" cy="46" r="3" fill="#fff" opacity=".7"/></g></svg>';
    return s.firstChild;
  }
  function userSvg() {
    var s = document.createElement('span');
    s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/></svg>';
    return s.firstChild;
  }

  function toast(text) {
    toastEl.textContent = text;
    toastEl.className = 'toast on';
    clearTimeout(toastId);
    toastId = setTimeout(function () { toastEl.className = 'toast'; }, 1800);
  }

  function shake(el) {
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
    setTimeout(function () { el.classList.remove('shake'); }, 450);
  }

  /* ---------- 상태 막대·시계 ---------- */
  // 다른 앱으로 넘어가 있던 시간은 빼고 잰다(도전장 비교가 공정하도록)
  var hiddenAt = null;
  document.addEventListener('visibilitychange', function () {
    if (!state || state.t0 === null || state.rec) { hiddenAt = null; return; }
    if (document.hidden) { hiddenAt = now(); }
    else if (hiddenAt !== null) { state.t0 += now() - hiddenAt; hiddenAt = null; }
  });
  function elapsedMs() { return state && state.t0 !== null ? now() - state.t0 : 0; }

  function drawBar() {
    var s = HJ.formatSeconds(HJ.toSeconds(elapsedMs()));
    barEl.innerHTML = '';
    barEl.appendChild(h('span', { text: C.status.time + ' ' }, [h('b', { id: 'sb-time', text: s }), C.status.sec]));
    barEl.appendChild(h('span', { text: C.status.traps + ' ' }, [h('b', { id: 'sb-traps', text: String(state.traps) })]));
    barEl.appendChild(h('span', { text: C.status.wasted + ' ' }, [h('b', { id: 'sb-wasted', text: String(state.wasted) })]));
  }
  function updateBar() {
    var t = document.getElementById('sb-time');
    if (!t) { return; }
    t.textContent = HJ.formatSeconds(HJ.toSeconds(elapsedMs()));
    document.getElementById('sb-traps').textContent = String(state.traps);
    document.getElementById('sb-wasted').textContent = String(state.wasted);
    if (state.stage === 1 && !state.hintShown && elapsedMs() >= HINT_AFTER_MS) {
      state.hintShown = true;
      hintEl.textContent = C.common.hint;
      hintEl.hidden = false;
    }
  }
  function startTick() { stopTick(); tickId = setInterval(updateBar, 100); }
  function stopTick() { if (tickId) { clearInterval(tickId); tickId = null; } }

  function addTrap(gate) { state.traps++; state.trapsBy[gate]++; updateBar(); }
  function addWaste() { state.wasted++; updateBar(); }

  /* ---------- 화면 교체 ---------- */
  function mount(el, inApp) {
    clearTimers();
    screenEl.className = 'screen' + (inApp ? ' in-app' : '');
    screenEl.innerHTML = '';
    screenEl.appendChild(el);
    window.scrollTo(0, 0);
  }

  function newState() {
    return { t0: null, stage: 0, traps: 0, wasted: 0, trapsBy: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, stack: [], hintShown: false, rec: null, adShown: false, adHit: false };
  }

  /* ---------- 0. 시작 ---------- */
  function showStart() {
    stopTick();
    clearTimers();
    state = newState();
    barEl.hidden = true;
    hintEl.hidden = true;
    var kids = [
      h('h1', { class: 'title', text: C.start.title }),
      h('p', { class: 'subtitle', text: C.start.subtitle })
    ];
    if (challenge) {
      kids.push(h('div', { class: 'band', text: HJ.fill(C.start.challenge, { c: HJ.formatSeconds(challenge.c), h: challenge.h, w: challenge.w }) }));
    }
    var lead = h('div', { class: 'lead' }, C.start.desc.map(function (t) { return h('p', { text: t }); }));
    var socks = h('div', { class: 'sock-row' }, [sockSvg('#ff6f61', '#2fbf9b')]);
    kids.push(h('div', { style: 'height:12px' }));
    kids.push(lead);
    kids.push(socks);
    kids.push(h('button', { class: 'btn', type: 'button', text: C.start.button, onclick: beginRun }));
    kids.push(h('p', { class: 'fine', text: C.start.fake }));
    mount(h('div', { class: 'pad' }, kids), false);
  }

  function beginRun() {
    state.t0 = now();
    state.stage = 1;
    state.stack = ['home'];
    barEl.hidden = false;
    drawBar();
    startTick();
    renderStage1();
  }

  /* ---------- 가짜 앱 부품 ---------- */
  function appHead(titleText, withBack, rightEl) {
    var left = withBack
      ? h('button', { class: 'fa-back', type: 'button', 'aria-label': C.common.back, text: '‹ ' + C.common.back, onclick: back1 })
      : h('h1', null, [sockSvg('#ff6f61', '#2fbf9b'), C.app.name]);
    var mid = withBack ? h('h1', { text: titleText }) : null;
    var kids = [left];
    if (mid) { kids.push(mid); }
    kids.push(rightEl || h('span', { style: 'min-width:44px' }));
    return h('div', { class: 'fa-head' }, kids);
  }
  function rows(list, handlers) {
    return h('div', { class: 'list' }, list.map(function (t, i) {
      return h('button', { class: 'row', type: 'button', text: t, onclick: handlers[i] });
    }));
  }

  /* ---------- 1. 숨은 해지 메뉴 ---------- */
  function top1() { return state.stack[state.stack.length - 1]; }
  function push1(route, waste) { if (waste) { addWaste(); } state.stack.push(route); renderStage1(); }
  function back1() { if (state.stack.length > 1) { state.stack.pop(); } renderStage1(); }
  function openInfo(key) { push1('info:' + key, true); }

  function renderStage1() {
    var r = top1();
    var A = C.app;
    var el;
    if (r === 'home') {
      var myBtn = h('button', { class: 'fa-icon', type: 'button', 'aria-label': A.home.btnMy, onclick: function () { push1('my', false); } }, [userSvg()]);
      el = h('div', null, [
        appHead(null, false, myBtn),
        h('div', { class: 'fa-body' }, [
          h('div', { class: 'banner' }, [sockSvg('#ff6f61', '#2fbf9b'), h('div', null, [h('h2', { text: A.home.bannerTitle }), h('p', { text: A.home.bannerSub })])]),
          h('div', { class: 'tiles' }, [
            h('button', { class: 'tile', type: 'button', text: A.home.btnMonth, onclick: function () { openInfo('thisMonth'); } }),
            h('button', { class: 'tile', type: 'button', text: A.home.btnInvite, onclick: function () { openInfo('invite'); } }),
            h('button', { class: 'tile', type: 'button', text: A.home.btnEvent, onclick: function () { openInfo('event'); } })
          ])
        ])
      ]);
    } else if (r === 'my') {
      var keys = ['profile', 'noti', 'pay', 'addr', null, 'cs', 'terms'];
      var hs = keys.map(function (k) {
        return k ? function () { openInfo(k); } : function () { push1('sec', false); };
      });
      el = h('div', null, [appHead(A.my.title, true), h('div', { class: 'fa-body' }, [rows(A.my.rows, hs)])]);
    } else if (r === 'sec') {
      var sk = ['devices', 'biometric', 'lock'];
      var sh = sk.map(function (k) { return function () { openInfo(k); }; });
      el = h('div', null, [appHead(A.sec.title, true), h('div', { class: 'fa-body' }, [
        rows(A.sec.rows, sh),
        h('div', { style: 'height:260px' }),
        h('div', null, [h('button', { class: 'tiny right', type: 'button', text: A.sec.etc, onclick: function () { push1('etc', false); } })])
      ])]);
    } else if (r === 'etc') {
      el = h('div', null, [appHead(A.etc.title, true), h('div', { class: 'fa-body' }, [
        rows(A.etc.rows, [function () { push1('sub', false); }, function () { openInfo('appinfo'); }, function () { openInfo('license'); }])
      ])]);
    } else if (r === 'sub') {
      el = h('div', null, [appHead(A.sub.title, true), h('div', { class: 'fa-body' }, [
        h('div', { class: 'plan' }, [h('b', { text: A.sub.plan }), h('p', { text: A.sub.planSub })]),
        rows(A.sub.rows, [function () { openInfo('skip'); }, function () { openInfo('cycle'); }]),
        h('div', { style: 'height:90px' }),
        h('button', { class: 'tiny', type: 'button', text: A.sub.cancelLink, onclick: function () { push1('cancelInfo', false); } })
      ])]);
    } else if (r === 'cancelInfo') {
      el = h('div', null, [appHead(A.cancelInfo.title, true), h('div', { class: 'fa-body' }, [
        h('div', { class: 'infobox' }, A.cancelInfo.body.map(function (t) { return h('p', { text: t }); })),
        h('button', { class: 'btn sm', type: 'button', text: A.cancelInfo.next, onclick: function () { startGate(2); } })
      ])]);
    } else {
      var info = A.info[r.slice(5)];
      el = h('div', null, [appHead(info.title, true), h('div', { class: 'fa-body' }, [
        h('div', { class: 'infobox' }, [h('h2', { text: info.title })].concat(info.body.map(function (t) { return h('p', { text: t }); })))
      ])]);
    }
    mount(el, true);
    if (r === 'home' && !state.adShown) { state.adShown = true; showAd(); }
  }

  function showAd() {
    var G = C.ad;
    var ov = h('div', { class: 'ad-ov' });
    function closeAd() { if (ov.parentNode) { ov.parentNode.removeChild(ov); } }
    ov.appendChild(h('div', { class: 'ad-box', role: 'dialog' }, [
      h('button', { class: 'ad-x', type: 'button', 'aria-label': G.closeLabel, text: G.close, onclick: closeAd }),
      h('h2', { text: G.title }),
      h('button', { class: 'big-keep', type: 'button', text: G.accept, onclick: function () { state.adHit = true; addWaste(); toast(G.toast); closeAd(); } })
    ]));
    screenEl.appendChild(ov);
  }

  /* ---------- 관문 이동 ---------- */
  function startGate(n) {
    state.stage = n;
    hintEl.hidden = true;
    if (n === 2) { renderGate2(); }
    else if (n === 3) { state.pop = 0; renderGate3(); }
    else if (n === 4) { renderGate4(); }
    else if (n === 5) { renderGate5(); }
  }

  /* ---------- 2. 잘못된 계층구조 ---------- */
  function renderGate2() {
    var G = C.gate2;
    var el = h('div', null, [appHead(null, false), h('div', { class: 'fa-body g2' }, [
      h('h2', { text: G.title }),
      h('ul', { class: 'benefits' }, G.benefits.map(function (t) { return h('li', { text: t }); })),
      h('button', { class: 'big-keep', type: 'button', text: G.keep, onclick: function () { addTrap(2); toast(G.toast); renderGate2(); } }),
      h('button', { class: 'leave-link', type: 'button', text: G.leave, onclick: function () { startGate(3); } })
    ])]);
    mount(el, true);
  }

  /* ---------- 3. 반복 간섭 ---------- */
  var G3_ORDER = [['accept', 'decline'], ['decline', 'accept'], ['accept', 'decline']];
  function renderGate3() {
    var G = C.gate3;
    var i = state.pop;
    var offer = G.offers[i];
    var btn = {
      accept: h('button', { class: 'pb-accept-' + i, type: 'button', text: G.accept, onclick: function () { addTrap(3); toast(G.toast); state.pop = 0; renderGate3(); } }),
      decline: h('button', { class: 'pb-decline-' + i, type: 'button', text: G.decline, onclick: function () { if (i >= 2) { startGate(4); } else { state.pop = i + 1; renderGate3(); } } })
    };
    var order = G3_ORDER[i];
    var el = h('div', null, [appHead(null, false), h('div', { class: 'dim' }, [
      h('div', { class: 'popup' }, [
        h('div', { class: 'step-dots', text: (i + 1) + ' / 3' }),
        h('h2', { text: offer.title }),
        h('p', { text: offer.body }),
        h('div', { class: 'pbtns' }, [btn[order[0]], btn[order[1]]])
      ])
    ])]);
    mount(el, true);
  }

  /* ---------- 4. 미리 체크된 선택지 ---------- */
  function renderGate4() {
    var G = C.gate4;
    var reason = null;
    var need = h('p', { class: 'need', role: 'alert' });
    var box = h('div', { class: 'g4' });
    var pause = h('input', { type: 'checkbox', id: 'g4pause' });
    pause.checked = true;
    var radios = G.reasons.map(function (t, i) {
      var inp = h('input', { type: 'radio', name: 'g4reason', value: String(i) });
      inp.addEventListener('change', function () { reason = i; need.textContent = ''; });
      return h('label', { class: 'radio' }, [inp, h('span', { text: t })]);
    });
    var next = h('button', { class: 'next-btn', type: 'button', text: G.next, onclick: function () {
      if (reason === null) { need.textContent = G.need; shake(box); return; }
      if (pause.checked) { addTrap(4); toast(G.toast); renderGate4(); return; }
      startGate(5);
    } });
    box.appendChild(h('h2', { text: G.title }));
    radios.forEach(function (r) { box.appendChild(r); });
    box.appendChild(h('label', { class: 'check' }, [pause, h('span', { text: G.pause })]));
    box.appendChild(need);
    box.appendChild(next);
    mount(h('div', null, [appHead(null, false), h('div', { class: 'fa-body' }, [box])]), true);
  }

  /* ---------- 5. 압박하는 말 ---------- */
  function renderGate5() {
    var G = C.gate5;
    var chat = h('div', { class: 'chat' });
    var wrap = h('div', { class: 'fa-body' }, [chat]);
    mount(h('div', null, [appHead(null, false), wrap]), true);
    var i = 0;
    function nextMsg() {
      var typing = h('div', { class: 'typing', 'aria-hidden': 'true' }, [h('i'), h('i'), h('i')]);
      chat.appendChild(typing);
      addTimer(function () {
        chat.removeChild(typing);
        chat.appendChild(h('div', { class: 'msg' }, [h('small', { text: G.botName }), G.messages[i]]));
        i++;
        if (i < G.messages.length) { addTimer(nextMsg, 250); } else { addTimer(showButtons, 300); }
      }, 800 + Math.floor(Math.random() * 401));
    }
    function showButtons() {
      wrap.appendChild(h('div', { class: 'chat-actions' }, [
        h('button', { class: 'big-keep alt', type: 'button', text: G.keep, onclick: function () { addTrap(5); toast(G.toast); renderGate5(); } }),
        h('button', { class: 'leave-link', type: 'button', text: G.leave, onclick: renderFinal })
      ]));
    }
    nextMsg();
  }

  function renderFinal() {
    var G = C.gate5;
    state.stage = 6;
    mount(h('div', null, [appHead(null, false), h('div', { class: 'fa-body' }, [
      h('div', { class: 'final' }, [
        h('h2', { text: G.confirmTitle }),
        h('p', { text: G.confirmBody }),
        h('button', { class: 'btn', type: 'button', text: G.confirmBtn, onclick: finish })
      ])
    ])]), true);
  }

  /* ---------- 끝 ---------- */
  function finish() {
    var ms = elapsedMs();
    stopTick();
    hintEl.hidden = true;
    state.rec = { sec: HJ.toSeconds(ms), traps: state.traps, wasted: state.wasted };
    updateBar();
    mount(h('div', { class: 'pad' }, [
      h('div', { class: 'sock-row' }, [sockSvg('#ff6f61', '#2fbf9b')]),
      h('h1', { class: 'title', style: 'font-size:26px;text-align:center', text: C.done.text }),
      h('button', { class: 'btn', type: 'button', text: C.done.button, onclick: showResult })
    ]), false);
  }

  /* ---------- 결과 ---------- */
  function cardUrlText() {
    return SITE_LABEL;   // 로컬 시험에서도 배포 주소를 찍는다
  }

  function makeCard(rec, gradeText) {
    var cv = document.createElement('canvas');
    cv.width = 1080; cv.height = 1350;
    var x = cv.getContext('2d');
    var font = '-apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 1080, 1350);
    x.fillStyle = '#ff6f61'; x.fillRect(0, 0, 1080, 300);
    x.fillStyle = '#ffffff'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.font = '800 96px ' + font; x.fillText(C.card.title, 72, 160);
    x.font = '600 38px ' + font; x.fillText(C.card.sub, 76, 232);
    // 짝짝이 양말
    drawSock(x, 770, 50, 1.5, '#ffffff', -8);
    drawSock(x, 900, 70, 1.3, '#2fbf9b', 10);
    x.fillStyle = '#111'; x.textAlign = 'center';
    x.font = '800 70px ' + font; x.fillText(gradeText, 540, 470);
    x.fillStyle = '#666'; x.font = '600 40px ' + font; x.fillText(C.card.timeLabel, 540, 590);
    x.textAlign = 'left';
    x.font = '800 260px ' + font;
    var tw = x.measureText(HJ.formatSeconds(rec.sec)).width;
    x.font = '800 90px ' + font;
    var uw = x.measureText(C.result.secUnit).width;
    var startX = Math.max(24, (1080 - (tw + 16 + uw)) / 2);
    x.fillStyle = '#2447d6'; x.font = '800 260px ' + font; x.fillText(HJ.formatSeconds(rec.sec), startX, 830);
    x.fillStyle = '#111'; x.font = '800 90px ' + font; x.fillText(C.result.secUnit, startX + tw + 16, 830);
    // 함정·헛걸음
    x.textAlign = 'center'; x.font = '700 56px ' + font; x.fillStyle = '#111';
    x.fillText(HJ.fill(C.result.traps, { n: rec.traps }), 300, 990);
    x.fillText(HJ.fill(C.result.wasted, { n: rec.wasted }), 780, 990);
    x.fillStyle = '#e6e6e6'; x.fillRect(538, 940, 4, 70);
    if (challenge) {
      x.fillStyle = '#2447d6'; x.font = '800 48px ' + font;
      x.fillText(HJ.fill(C.card.vs, { c: HJ.formatSeconds(challenge.c), m: HJ.formatSeconds(rec.sec) }), 540, 1085);
    }
    x.fillStyle = '#888'; x.font = '500 34px ' + font; x.fillText(C.card.fake, 540, 1150);
    x.fillStyle = '#555'; x.font = '600 30px ' + font; x.fillText(C.card.expo, 540, 1205);
    x.fillStyle = '#111'; x.font = '700 44px ' + font; x.fillText(cardUrlText(), 540, 1262);
    x.fillStyle = '#2447d6'; x.fillRect(0, 1320, 1080, 30);
    return cv;
  }
  function drawSock(x, px, py, s, color, rot) {
    x.save();
    x.translate(px, py); x.rotate(rot * Math.PI / 180); x.scale(s, s);
    x.fillStyle = color;
    x.beginPath();
    x.moveTo(0, 0); x.lineTo(46, 0); x.lineTo(46, 80); x.lineTo(86, 106); x.quadraticCurveTo(100, 118, 90, 130);
    x.lineTo(80, 140); x.quadraticCurveTo(66, 150, 52, 140); x.lineTo(0, 100); x.closePath(); x.fill();
    x.fillStyle = 'rgba(17,17,17,.15)'; x.fillRect(0, 0, 46, 16);
    x.restore();
  }

  function showResult() {
    var rec = state.rec;
    var g = HJ.grade(rec.traps, rec.sec);
    var gradeText = C.result.grades[g];
    var R = C.result;
    var kids = [];
    // 1. 큰 기록
    kids.push(h('div', { class: 'res' }, [
      h('h2', { text: R.heading }),
      h('p', { class: 'grade', text: gradeText }),
      h('div', { class: 'time' }, [HJ.formatSeconds(rec.sec), h('span', { text: R.secUnit })]),
      h('div', { class: 'pills' }, [
        h('span', { class: 'pill', text: HJ.fill(R.traps, { n: rec.traps }) }),
        h('span', { class: 'pill', text: HJ.fill(R.wasted, { n: rec.wasted }) })
      ])
    ]));
    // 2. 나 vs 친구
    var board = challenge ? HJ.compareBoard(rec, challenge) : null;
    if (board) {
      var cell = function (who, label, d) {
        return h('div', { class: 'vs-cell' + (board.winner === who ? ' win' : '') }, [
          h('b', { text: label }),
          h('span', { class: 'vs-sec', text: HJ.formatSeconds(d.sec) + R.secUnit }),
          h('span', { text: HJ.fill(R.traps, { n: d.traps }) }),
          h('span', { text: HJ.fill(R.wasted, { n: d.wasted }) })
        ]);
      };
      var tpl = board.result === 'win' ? R.cmpWin : (board.result === 'lose' ? R.cmpLose : R.cmpDraw);
      kids.push(h('div', { class: 'vs' }, [
        h('div', { class: 'vs-row' }, [cell('friend', R.vsFriend, board.friend), cell('me', R.vsMe, board.me)]),
        h('p', { class: 'cmp', text: HJ.fill(tpl, { c: HJ.formatSeconds(challenge.c), d: HJ.formatSeconds(board.diff) }) })
      ]));
    }
    // 3. 버튼 두 개 + 안내
    var linkBox = h('input', { class: 'link-box', type: 'text', readonly: 'readonly', hidden: 'hidden', 'aria-label': R.share });
    var url = HJ.buildChallengeUrl(location.href, rec);
    kids.push(h('div', { class: 'btn-pair' }, [
      h('button', { class: 'btn sm', type: 'button', text: R.share, onclick: function () { shareLink(url, rec, linkBox, board); } }),
      h('a', { class: 'btn sm alt', href: BOOTH_URL, target: '_blank', rel: 'noopener', text: C.booth.button })
    ]));
    kids.push(linkBox);
    kids.push(h('p', { class: 'fine', text: R.boothNote }));
    // 4. 결과 카드
    var dataUrl = '';
    try { dataUrl = makeCard(rec, gradeText).toDataURL('image/png'); } catch (e) { dataUrl = ''; }
    if (dataUrl) {
      kids.push(h('img', { class: 'card-img', src: dataUrl, alt: R.cardAlt, width: '1080', height: '1350' }));
      if (!/KAKAOTALK|Instagram|FBAN|FBAV|Line\/|NAVER|DaumApps/i.test(navigator.userAgent || '')) {   // 인앱 브라우저는 download 속성을 무시하고 페이지를 떠날 수 있음
        kids.push(h('a', { class: 'btn sm', href: dataUrl, download: 'haeji-miro.png', text: R.saveCard }));
      }
      kids.push(h('p', { class: 'save-hint', text: R.saveHint }));
    }
    // 5. 다시 하기
    kids.push(h('button', { class: 'btn sm ghost', type: 'button', text: R.again, onclick: restart }));
    // 6. 등급 기준 표
    kids.push(h('h2', { class: 'sec-title', text: R.gradeTitle }));
    kids.push(h('table', { class: 'gtable' }, [h('tbody', null, R.gradeRules.map(function (r) {
      return h('tr', { class: r[0] === g ? 'me' : null }, [h('th', { text: R.grades[r[0]] }), h('td', { text: r[1] })]);
    }))]));
    // 7. 함정 해설
    var X = C.explain;
    kids.push(h('h2', { class: 'sec-title', text: X.heading }));
    for (var i = 0; i < X.cards.length; i++) {
      var cd = X.cards[i];
      var n = (i === 0) ? rec.wasted : state.trapsBy[i + 1];
      var scene = n > 0 ? HJ.fill(cd.scene1, { n: n }) : cd.scene0;
      if (i === 0 && state.adHit) { scene += ' ' + cd.adNote; }
      var body = [
        h('h3', { text: cd.gate }),
        h('p', { class: 'scene', text: X.sceneLabel + ': ' + scene }),
        h('span', { class: 'type', text: X.typeLabel + ' · ' + cd.type })
      ];
      cd.evidence.forEach(function (t) { body.push(h('p', { text: t })); });
      cd.sources.forEach(function (t) { body.push(h('p', { class: 'src', text: t })); });
      kids.push(h('div', { class: 'xcard' }, body));
    }
    // 8. 진짜 해지가 막히면
    kids.push(h('div', { class: 'box' }, [
      h('h3', { text: C.real.title }),
      h('p', { text: C.real.lines[0] }),
      h('p', { text: C.real.lines[1] }),
      h('a', { href: C.real.link, target: '_blank', rel: 'noopener', text: C.real.linkLabel })
    ]));
    // 9. 부스 + 배지(한 상자)
    var badgeA = h('a', { href: HJ.badgeHref(BOOTH_URL, BOOTH_URL_DEFAULT), target: '_blank', rel: 'noopener' },
      [h('img', { src: BADGE_SRC, alt: C.booth.badgeAlt, width: '180', height: '40' })]);
    kids.push(h('div', { class: 'box' }, [
      h('p', { text: C.booth.text }),
      h('div', { class: 'badge-wrap' }, [badgeA])
    ]));
    // 10. 바닥글
    var F = C.footer;
    kids.push(h('div', { class: 'footer' }, [
      h('p', { text: F.fake }),
      h('p', { text: F.credit }),
      h('p', { text: F.sourcesTitle }),
      h('ul', null, F.sources.map(function (s) {
        return h('li', null, [s.label + ' ', h('a', { href: s.url, target: '_blank', rel: 'noopener', text: s.url })]);
      }))
    ]));

    barEl.hidden = true;
    mount(h('div', { class: 'pad' }, kids), false);
  }

  function shareLink(url, rec, linkBox, board) {
    var R = C.result;
    function showBox() {
      linkBox.value = url;
      linkBox.hidden = false;
      try { linkBox.focus(); linkBox.select(); linkBox.setSelectionRange(0, url.length); } catch (e) { /* 무시 */ }
      toast(R.linkHint);
    }
    function copy() {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { toast(R.copied); }, showBox);
      } else { showBox(); }
    }
    if (navigator.share) {
      navigator.share({
        title: R.shareTitle,
        text: HJ.fill(board && board.result === 'win' ? R.shareWin : (board && board.result === 'lose' ? R.shareLose : R.shareText),
          { t: HJ.formatSeconds(rec.sec), h: rec.traps, w: rec.wasted, c: board ? HJ.formatSeconds(board.friend.sec) : '', d: board ? HJ.formatSeconds(board.diff) : '' }),
        url: url
      }).catch(function (err) { if (!err || err.name !== 'AbortError') { copy(); } });
    } else { copy(); }
  }

  function restart() {
    challenge = null;
    try { history.replaceState(null, '', HJ.stripUrl(location.href)); } catch (e) { /* 무시 */ }
    showStart();
  }

  document.title = C.docTitle;
  showStart();
})();
