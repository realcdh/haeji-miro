/* 순수 함수 모음(문구 없음). 브라우저에서는 window.HJ, node에서는 require로 쓴다. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  else { root.HJ = api; }
})(this, function () {
  'use strict';

  var NUM = /^\d{1,4}(\.\d{1,2})?$/;
  var INT = /^\d{1,3}$/;

  // '?c=41.2&h=2&w=5' -> {c, h, w} 또는 null (숫자만, 범위 검사, 세 값 모두 필요)
  function parseChallenge(search) {
    if (typeof search !== 'string') { return null; }
    var s = search.charAt(0) === '?' ? search.slice(1) : search;
    if (!s) { return null; }
    var map = {};
    var parts = s.split('&');
    for (var i = 0; i < parts.length; i++) {
      var kv = parts[i].split('=');
      if (kv.length !== 2) { continue; }
      if (kv[0] === 'c' || kv[0] === 'h' || kv[0] === 'w') { map[kv[0]] = kv[1]; }
    }
    if (map.c === undefined || map.h === undefined || map.w === undefined) { return null; }
    if (!NUM.test(map.c) || !INT.test(map.h) || !INT.test(map.w)) { return null; }
    var c = parseFloat(map.c);
    var h = parseInt(map.h, 10);
    var w = parseInt(map.w, 10);
    if (!(c > 0 && c <= 3600)) { return null; }
    if (h > 99 || w > 999) { return null; }
    return { c: Math.round(c * 10) / 10, h: h, w: w };
  }

  // 밀리초 -> 0.1초 단위 숫자
  function toSeconds(ms) {
    return Math.round(ms / 100) / 10;
  }

  // 초(숫자) -> '41.2'
  function formatSeconds(sec) {
    return (Math.round(sec * 10) / 10).toFixed(1);
  }

  function grade(traps, sec) {
    if (traps <= 0) { return sec <= 30 ? 'master' : 'steady'; }
    if (traps <= 2) { return 'average'; }
    return 'forever';
  }

  // base: 쿼리·해시를 뺀 현재 주소
  function stripUrl(href) {
    return String(href).split('#')[0].split('?')[0];
  }

  function buildChallengeUrl(base, rec) {
    return stripUrl(base) + '?c=' + formatSeconds(rec.sec) + '&h=' + rec.traps + '&w=' + rec.wasted;
  }

  // 친구와 비교: win / lose / draw 와 차이(초)
  function compare(mySec, friendSec) {
    var d = Math.round(Math.abs(friendSec - mySec) * 10) / 10;
    if (d === 0) { return { result: 'draw', diff: 0 }; }
    return { result: mySec < friendSec ? 'win' : 'lose', diff: d };
  }

  // 나 vs 친구 비교판 데이터. winner: me / friend / none
  function compareBoard(me, friend) {
    var cmp = compare(me.sec, friend.c);
    return {
      result: cmp.result,
      diff: cmp.diff,
      winner: cmp.result === 'win' ? 'me' : (cmp.result === 'lose' ? 'friend' : 'none'),
      me: { sec: me.sec, traps: me.traps, wasted: me.wasted },
      friend: { sec: friend.c, traps: friend.h, wasted: friend.w }
    };
  }

  // 기본 주소면 ?f=badge 없이 그대로
  function badgeHref(boothUrl, defaultUrl) {
    if (boothUrl === defaultUrl) { return boothUrl; }
    return boothUrl + (boothUrl.indexOf('?') === -1 ? '?' : '&') + 'f=badge';
  }

  function fill(tpl, vars) {
    return String(tpl).replace(/\{(\w+)\}/g, function (m, k) {
      return vars && vars[k] !== undefined ? vars[k] : m;
    });
  }

  return {
    parseChallenge: parseChallenge,
    toSeconds: toSeconds,
    formatSeconds: formatSeconds,
    grade: grade,
    stripUrl: stripUrl,
    buildChallengeUrl: buildChallengeUrl,
    compare: compare,
    compareBoard: compareBoard,
    badgeHref: badgeHref,
    fill: fill
  };
});
