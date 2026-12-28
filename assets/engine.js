/*
 * 톡출석 — attendance rule engine.
 * Input: parsed chat (TCParser.parse) + rules. Output: member × day matrix.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TCEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DOW = ['일', '월', '화', '수', '목', '금', '토'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function keyOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fromKey(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(k, n) { var d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); }
  function minutes(hhmm) { var p = String(hhmm || '0:0').split(':'); return (+p[0] || 0) * 60 + (+p[1] || 0); }

  /** Day a message counts toward, given "day starts at H o'clock". */
  function dayKeyFor(ts, dayStartHour) {
    var d = new Date(ts.getTime() - (dayStartHour || 0) * 3600 * 1000);
    return keyOf(d);
  }

  function defaultRules(parsed) {
    var msgs = parsed.messages;
    var end = msgs.length ? keyOf(msgs[msgs.length - 1].ts) : keyOf(new Date());
    var start = msgs.length ? keyOf(msgs[0].ts) : end;
    // default: last 4 weeks max
    var fourWeeks = addDays(end, -27);
    if (start < fourWeeks) start = fourWeeks;
    return {
      start: start, end: end,
      require: 'keywordOrPhoto',        // any | keyword | photo | keywordOrPhoto | keywordAndPhoto
      keywords: ['인증'],
      windowStart: '00:00', windowEnd: '23:59',
      dayStartHour: 0,
      activeDows: [0, 1, 2, 3, 4, 5, 6],
      penaltyPerMiss: 0,
      exclude: [],
      hideSilent: false
    };
  }

  function normalizeKeywords(list) {
    return (list || []).map(function (k) { return String(k).trim().toLowerCase(); }).filter(Boolean);
  }

  function evaluate(parsed, rules) {
    var kws = normalizeKeywords(rules.keywords);
    var ws = minutes(rules.windowStart), we = minutes(rules.windowEnd);
    var active = {}; (rules.activeDows || []).forEach(function (d) { active[d] = true; });
    var exclude = {}; (rules.exclude || []).forEach(function (n) { exclude[String(n).trim()] = true; });
    var msgs = parsed.messages;
    var lastKey = msgs.length ? dayKeyFor(msgs[msgs.length - 1].ts, rules.dayStartHour) : rules.end;
    var end = rules.end < lastKey ? rules.end : lastKey;
    var start = rules.start;

    // days
    var days = [];
    if (start <= end) {
      for (var k = start, guard = 0; k <= end && guard < 3700; k = addDays(k, 1), guard++) {
        var dw = fromKey(k).getDay();
        days.push({ key: k, dow: dw, dowLabel: DOW[dw], active: !!active[dw], label: (+k.slice(5, 7)) + '/' + (+k.slice(8, 10)) });
      }
    }
    var dayIndex = {}; days.forEach(function (d, i) { dayIndex[d.key] = i; });

    // membership from events + messages
    var members = {};
    function m(name) {
      if (!members[name]) members[name] = { name: name, firstKey: null, joinKey: null, leaveKey: null, lastMsgKey: null, msgCount: 0, periodMsgCount: 0, hits: {} };
      return members[name];
    }
    msgs.forEach(function (msg) {
      var mm = m(msg.name);
      var dk = dayKeyFor(msg.ts, rules.dayStartHour);
      if (!mm.firstKey) mm.firstKey = dk;
      mm.lastMsgKey = dk;
      mm.msgCount++;
      if (dayIndex[dk] === undefined) return;
      mm.periodMsgCount++;
      var t = msg.ts.getHours() * 60 + msg.ts.getMinutes();
      var inWin = ws <= we ? (t >= ws && t <= we) : (t >= ws || t <= we);
      if (!inWin) return;
      var low = (msg.text || '').toLowerCase();
      var kw = kws.length ? kws.some(function (x) { return low.indexOf(x) !== -1; }) : false;
      var photo = msg.kind === 'photo' || msg.kind === 'video';
      var h = mm.hits[dk] || (mm.hits[dk] = { any: false, kw: false, photo: false, first: null, count: 0 });
      h.any = true; h.count++;
      if (kw) h.kw = true;
      if (photo) h.photo = true;
      var satisfiedNow = rules.require === 'any' || (rules.require === 'keyword' && kw) || (rules.require === 'photo' && photo) ||
        (rules.require === 'keywordOrPhoto' && (kw || photo));
      if (!h.first && satisfiedNow) h.first = msg.ts;
      if (rules.require === 'keywordAndPhoto' && !h.first && h.kw && h.photo) h.first = msg.ts;
    });
    (parsed.events || []).forEach(function (ev) {
      var mm = m(ev.name);
      var dk = dayKeyFor(ev.ts, rules.dayStartHour);
      if (ev.type === 'join') { mm.joinKey = dk; mm.leaveKey = null; }
      else if (ev.type === 'leave') mm.leaveKey = dk;
    });

    function ok(h) {
      if (!h) return false;
      switch (rules.require) {
        case 'any': return h.any;
        case 'keyword': return h.kw;
        case 'photo': return h.photo;
        case 'keywordAndPhoto': return h.kw && h.photo;
        default: return h.kw || h.photo;
      }
    }

    var rows = [];
    Object.keys(members).forEach(function (name) {
      var mm = members[name];
      if (exclude[name]) return;
      // left for good before the period, or joined after it
      if (mm.leaveKey && mm.leaveKey < start && !(mm.lastMsgKey && mm.lastMsgKey >= start)) return;
      if (mm.joinKey && mm.joinKey > end) return;
      if (!mm.joinKey && mm.firstKey && mm.firstKey > end) return;
      var left = !!(mm.leaveKey && (!mm.lastMsgKey || mm.leaveKey >= mm.lastMsgKey));
      var cells = [], okN = 0, req = 0;
      days.forEach(function (d) {
        var cell = { state: 'off', time: null };
        if (!d.active) cell.state = 'off';
        else if (mm.joinKey && d.key < mm.joinKey) cell.state = 'na';
        else if (left && d.key > mm.leaveKey) cell.state = 'na';
        else {
          var h = mm.hits[d.key];
          req++;
          if (ok(h)) { okN++; cell.state = 'ok'; cell.time = h.first; }
          else cell.state = 'miss';
        }
        cells.push(cell);
      });
      if (rules.hideSilent && okN === 0) return;
      var misses = req - okN;
      rows.push({
        name: name, cells: cells, ok: okN, required: req, misses: misses,
        rate: req ? okN / req : 0,
        penalty: misses * (+rules.penaltyPerMiss || 0),
        left: left, joinedMid: !!(mm.joinKey && mm.joinKey > start),
        msgCount: mm.periodMsgCount
      });
    });

    rows.sort(function (a, b) { return b.rate - a.rate || b.ok - a.ok || a.name.localeCompare(b.name, 'ko'); });

    var lastActive = null;
    for (var i = days.length - 1; i >= 0; i--) if (days[i].active) { lastActive = i; break; }
    var rateSum = 0, reqRows = 0;
    rows.forEach(function (r) { if (r.required) { rateSum += r.rate; reqRows++; } });

    return {
      days: days, rows: rows,
      summary: {
        members: rows.length,
        avgRate: reqRows ? rateSum / reqRows : 0,
        totalPenalty: rows.reduce(function (s, r) { return s + r.penalty; }, 0),
        lastActiveIndex: lastActive,
        start: start, end: end
      }
    };
  }

  function won(n) { return (Math.round(n) || 0).toLocaleString('ko-KR') + '원'; }

  /** Kakao-ready notice text for one day. */
  function notice(result, dayIdx, opts) {
    opts = opts || {};
    var d = result.days[dayIdx];
    if (!d) return '';
    var okNames = [], missNames = [];
    result.rows.forEach(function (r) {
      var c = r.cells[dayIdx];
      if (c.state === 'ok') okNames.push(r.name);
      else if (c.state === 'miss') missNames.push(r.name);
    });
    var lines = [];
    lines.push('📋 ' + (+d.key.slice(5, 7)) + '월 ' + (+d.key.slice(8, 10)) + '일(' + d.dowLabel + ') 인증 현황');
    lines.push('✅ 인증 ' + okNames.length + '명 · ❌ 미인증 ' + missNames.length + '명');
    if (missNames.length) lines.push('미인증: ' + missNames.join(', '));
    else lines.push('모두 인증 완료! 🎉');
    if (opts.withPenalty) {
      var owing = result.rows.filter(function (r) { return r.penalty > 0; });
      if (owing.length) {
        lines.push('');
        lines.push('💰 누적 벌금 (' + result.summary.start.slice(5).replace('-', '/') + '~' + d.key.slice(5).replace('-', '/') + ')');
        owing.sort(function (a, b) { return b.penalty - a.penalty; }).forEach(function (r) { lines.push('· ' + r.name + ' ' + won(r.penalty)); });
      }
    }
    if (opts.footer) { lines.push(''); lines.push('— 톡출석으로 자동 집계'); if (opts.url) lines.push(opts.url); }
    return lines.join('\n').trim();
  }

  function csvCell(v) {
    var s = String(v == null ? '' : v);
    // CSV injection guard: a cell starting with = + - @ tab or CR could run as a formula.
    // A lone "-" (rest-day mark) is plain text in Excel/Numbers, so it stays as is.
    if (s !== '-' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function toCSV(result, opts) {
    opts = opts || {};
    var head = ['이름'].concat(result.days.map(function (d) { return d.label + '(' + d.dowLabel + ')'; }), ['인증', '필요', '달성률', '벌금', '비고']);
    var map = { ok: 'O', miss: 'X', na: '', off: '-' };
    var out = [head.map(csvCell).join(',')];
    result.rows.forEach(function (r) {
      var row = [r.name].concat(r.cells.map(function (c) { return map[c.state]; }),
        [r.ok, r.required, Math.round(r.rate * 100) + '%', r.penalty, (r.left ? '퇴장' : '') + (r.joinedMid ? (r.left ? ', ' : '') + '중간 입장' : '')]);
      out.push(row.map(csvCell).join(','));
    });
    return '\uFEFF' + out.join('\r\n');
  }

  return { evaluate: evaluate, defaultRules: defaultRules, notice: notice, toCSV: toCSV, keyOf: keyOf, addDays: addDays, dayKeyFor: dayKeyFor, won: won };
});
