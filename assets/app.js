/* 톡출석 — UI */
(function () {
  'use strict';
  var cfg = window.TC_CONFIG || {};
  var P = window.TCParser, E = window.TCEngine, L = window.TCLicense;
  var $ = function (id) { return document.getElementById(id); };
  var DOWS = ['일', '월', '화', '수', '목', '금', '토'];
  var state = { parsed: null, rules: null, result: null, hiddenDays: 0, noticeIdx: null, names: [] };

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pro() { return L.isPro(); }
  function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2200); }
  function hm(d) { return d ? (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes() : ''; }

  // ---------- theme ----------
  (function theme() {
    var saved = null; try { saved = localStorage.getItem('tc.theme'); } catch (e) { /* */ }
    if (saved) document.documentElement.setAttribute('data-theme', saved);
    var q = location.search.match(/[?&]theme=(light|dark)/); if (q) document.documentElement.setAttribute('data-theme', q[1]);
    $('themeBtn').addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      var next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('tc.theme', next); } catch (e) { /* */ }
    });
  })();

  // ---------- static bits ----------
  document.querySelectorAll('[data-buy]').forEach(function (a) { a.href = cfg.gumroadUrl || '#'; });
  document.querySelectorAll('[data-price]').forEach(function (n) { n.textContent = cfg.priceLabel; });
  document.querySelectorAll('[data-price-note]').forEach(function (n) { n.textContent = cfg.priceNote; });

  document.querySelectorAll('[role="tab"]').forEach(function (tab) {
    tab.addEventListener('click', function () {
      document.querySelectorAll('[role="tab"]').forEach(function (t) {
        var on = t === tab; t.setAttribute('aria-selected', on); $(t.getAttribute('aria-controls')).hidden = !on;
      });
    });
  });

  // hero mock table
  (function mock() {
    var names = [['김하늘', 'oooooo'], ['정유나', 'oooooo'], ['이준호', 'ooxooo'], ['박서연', 'oxoooo'], ['한도윤', 'xoxoox'], ['최민재', 'ooxoox']];
    var days = ['21', '22', '23', '24', '25', '26'];
    var h = '<thead><tr><th class="name">이름</th>' + days.map(function (d) { return '<th>12/' + d + '</th>'; }).join('') + '</tr></thead><tbody>';
    names.forEach(function (n) {
      h += '<tr><td class="name"><b>' + n[0] + '</b></td>' + n[1].split('').map(function (c) {
        return c === 'o' ? '<td class="c ok"><i>✓</i></td>' : '<td class="c miss"><i>✕</i></td>';
      }).join('') + '</tr>';
    });
    $('mockTable').innerHTML = h + '</tbody>';
  })();

  // ---------- pro button / license dialog ----------
  function paintPro() {
    var on = pro();
    $('proBadge').classList.toggle('on', on);
    $('proBadge').textContent = on ? 'PRO ✓' : 'PRO';
    $('proLabel').textContent = on ? '사용 중' : '키 입력';
    $('proBtn').setAttribute('aria-label', on ? 'Pro 사용 중' : 'Pro 라이선스 키 입력');
    document.body.classList.toggle('is-pro', on);
  }
  function openLicense(reason) {
    var dlg = $('licDlg'), msg = $('licMsg');
    msg.hidden = true; msg.className = 'msg';
    var info = L.info();
    if (pro()) {
      $('licH').textContent = 'Pro 사용 중';
      $('licDesc').textContent = '이 브라우저에서 Pro가 켜져 있어요.' + (info && info.email ? ' (' + info.email + ')' : '');
      $('licKey').value = info && info.key ? info.key : '';
      $('licKey').parentNode.hidden = !!cfg.offlinePro;
      if (cfg.offlinePro) $('licDesc').textContent = '오프라인 Pro판이라 모든 기능이 열려 있어요. 인터넷 연결 없이 이 파일만으로 동작해요.';
      $('licGo').textContent = cfg.offlinePro ? '확인' : '이 기기에서 해제';
      $('licGo').dataset.mode = 'off';
    } else {
      $('licH').textContent = 'Pro 잠금 해제';
      $('licDesc').textContent = (reason ? reason + ' ' : '') + (L.ready() ? '구매 확인 메일에 있는 라이선스 키를 붙여넣어 주세요.' : '지금은 판매 준비 중이에요. 곧 열립니다.');
      $('licKey').value = '';
      $('licGo').textContent = '확인';
      $('licGo').dataset.mode = 'on';
    }
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    setTimeout(function () { $('licKey').focus(); }, 30);
  }
  $('proBtn').addEventListener('click', function () { openLicense(); });
  $('licGo').addEventListener('click', function (ev) {
    ev.preventDefault();
    var msg = $('licMsg');
    if (this.dataset.mode === 'off' && (window.TC_CONFIG || {}).offlinePro) { $('licDlg').close(); return; }
    if (this.dataset.mode === 'off') { L.deactivate(); paintPro(); $('licDlg').close(); toast('이 기기에서 Pro를 해제했어요'); recompute(); return; }
    var btn = this; btn.disabled = true; btn.textContent = '확인 중…';
    L.activate($('licKey').value).then(function () {
      msg.hidden = false; msg.className = 'msg ok'; msg.textContent = 'Pro가 열렸어요. 고맙습니다! ☕';
      paintPro(); recompute();
      setTimeout(function () { $('licDlg').close(); }, 900);
    }, function (err) {
      msg.hidden = false; msg.className = 'msg err'; msg.textContent = err.message;
    }).then(function () { btn.disabled = false; if (btn.dataset.mode === 'on') btn.textContent = '확인'; });
  });
  paintPro();
  L.refresh().then(paintPro);

  // ---------- file loading ----------
  var drop = $('drop'), status = $('status');
  function setStatus(html, err) { status.className = 'status' + (err ? ' err' : ''); status.innerHTML = html; }
  function readFile(file) {
    if (!file) return;
    if (file.size > 80 * 1024 * 1024) { setStatus('파일이 너무 커요(80MB 초과). 기간을 나눠서 내보내 주세요.', true); return; }
    setStatus('“' + esc(file.name) + '” 읽는 중…');
    var fr = new FileReader();
    fr.onload = function () {
      var text = P.decode(fr.result);
      var B = window.TCBackup, items = B && /^\s*\{/.test(text) ? B.parse(text) : null;
      if (items) { importSettings(items, true); return; }
      try { load(text, null, file.name); }
      catch (e) { setStatus('파일을 읽다가 문제가 생겼어요. 다른 파일로 다시 시도해 주세요.', true); }
    };
    fr.onerror = function () { setStatus('파일을 열 수 없어요. 다시 골라 주세요.', true); };
    fr.readAsArrayBuffer(file);
  }
  $('file').addEventListener('change', function () { readFile(this.files[0]); this.value = ''; });

  // ---------- settings moved from the old address (backup file or #tc-import=) ----------
  function importSettings(items, fromFile) {
    var B = window.TCBackup, sum = B.summary(items), n = B.apply(items, null, !!fromFile);
    var parts = [];
    if (sum.rules) parts.push('방 규칙 ' + sum.rules + '개');
    if (sum.license) parts.push('Pro 키');
    setStatus(n ? '이전 주소의 설정(' + (parts.join(', ') || '화면 모드') + ')을 가져왔어요. 이제 카톡 대화 파일을 올리면 저장된 규칙이 그대로 적용돼요.' : '가져올 새 설정이 없어요. 이미 이 주소에 같은 설정이 있어요.');
    var th = items['tc.theme']; if (th) document.documentElement.setAttribute('data-theme', th);
    paintPro(); L.refresh().then(paintPro);
    toast(n ? '설정을 옮겼어요' : '이미 옮겨진 설정이에요');
  }
  (function hashImport() {
    var B = window.TCBackup; if (!B) return;
    var got = B.fromHash(location.hash);
    if (!got) return;
    history.replaceState(null, '', location.pathname + location.search + (got.rest ? '#' + got.rest : ''));
    if (got.items) importSettings(got.items, false);
    else setStatus('설정을 옮기는 링크가 손상됐어요. 이전 주소에서 “백업 파일 받기”로 받은 파일을 여기에 올려 주세요.', true);
  })();
  ['dragenter', 'dragover'].forEach(function (t) { document.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (t) { document.addEventListener(t, function (e) { e.preventDefault(); if (t === 'drop' || e.target === document.documentElement) drop.classList.remove('over'); }); });
  document.addEventListener('drop', function (e) { var f = e.dataTransfer && e.dataTransfer.files[0]; if (f) readFile(f); });
  $('sampleBtn').addEventListener('click', function () { var s = window.TCSample(); load(s.text, s.rules, '샘플'); });
  $('againBtn').addEventListener('click', function () {
    $('app').hidden = true; $('landing').hidden = false; setStatus('');
    history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo(0, 0); $('file').click();
  });

  function load(text, preset, fname) {
    var parsed = P.parse(text);
    if (!parsed.format || !parsed.messages.length) {
      setStatus('<b>카톡 대화 파일 형식을 찾지 못했어요.</b><br>카카오톡의 “대화 내보내기”로 만든 .txt(맥은 .csv) 파일인지 확인해 주세요. 첫 줄이 “○○ 님과 카카오톡 대화”로 시작해야 해요.', true);
      return;
    }
    state.parsed = parsed;
    var rules = E.defaultRules(parsed);
    var saved = null; try { saved = JSON.parse(localStorage.getItem('tc.rules:' + parsed.title) || 'null'); } catch (e) { /* */ }
    Object.assign(rules, preset || saved || {});
    state.rules = rules;
    var names = {}; parsed.messages.forEach(function (m) { names[m.name] = (names[m.name] || 0) + 1; });
    state.names = Object.keys(names).sort(function (a, b) { return names[b] - names[a]; });
    state.noticeIdx = null;

    $('roomTitle').textContent = parsed.title || fname || '단톡방';
    var fmtName = { pc: 'PC', mobile: '모바일', 'mac-csv': '맥' }[parsed.format] || '';
    $('roomMeta').textContent = fmtName + ' 내보내기 · 메시지 ' + parsed.messages.length.toLocaleString('ko-KR') + '개 · ' +
      E.keyOf(parsed.messages[0].ts).replace(/-/g, '.') + ' ~ ' + E.keyOf(parsed.messages[parsed.messages.length - 1].ts).replace(/-/g, '.');
    paintRules();
    $('landing').hidden = true; $('app').hidden = false;
    window.scrollTo(0, 0);
    recompute();
    $('roomTitle').setAttribute('tabindex', '-1'); $('roomTitle').focus({ preventScroll: true });
  }

  // ---------- rules form ----------
  function paintRules() {
    var r = state.rules;
    $('rStart').value = r.start; $('rEnd').value = r.end;
    var first = E.keyOf(state.parsed.messages[0].ts), last = E.keyOf(state.parsed.messages[state.parsed.messages.length - 1].ts);
    $('rStart').min = $('rEnd').min = first; $('rStart').max = $('rEnd').max = last;
    document.querySelectorAll('input[name="req"]').forEach(function (i) { i.checked = i.value === r.require; });
    $('rKw').value = (r.keywords || []).join(', ');
    $('rWs').value = r.windowStart; $('rWe').value = r.windowEnd;
    $('rDay').value = String(r.dayStartHour || 0);
    $('rDows').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(function (d) {
      return '<button type="button" data-d="' + d + '" aria-pressed="' + (r.activeDows.indexOf(d) !== -1) + '" aria-label="' + DOWS[d] + '요일">' + DOWS[d] + '</button>';
    }).join('');
    $('rPen').value = pro() && r.penaltyPerMiss ? r.penaltyPerMiss : '';
    $('rHide').checked = !!r.hideSilent;
    $('rPeople').innerHTML = state.names.map(function (n, i) {
      return '<label><input type="checkbox" data-n="' + i + '"' + (r.exclude.indexOf(n) !== -1 ? ' checked' : '') + '> ' + esc(n) + '</label>';
    }).join('');
    paintExCount();
    syncKwState();
  }
  function paintExCount() { $('exCount').textContent = state.rules.exclude.length ? '· ' + state.rules.exclude.length + '명' : ''; }
  function syncKwState() {
    var need = /keyword/i.test(state.rules.require);
    $('rKw').disabled = !need;
    $('rKw').closest('.field').style.opacity = need ? 1 : .5;
  }
  function saveRules() {
    var r = state.rules, keep = {};
    ['require', 'keywords', 'windowStart', 'windowEnd', 'dayStartHour', 'activeDows', 'penaltyPerMiss', 'exclude', 'hideSilent'].forEach(function (k) { keep[k] = r[k]; });
    try { localStorage.setItem('tc.rules:' + state.parsed.title, JSON.stringify(keep)); } catch (e) { /* */ }
  }
  var form = $('rules');
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  form.addEventListener('input', onRule);
  form.addEventListener('change', onRule);
  function onRule(e) {
    var t = e.target, r = state.rules;
    if (!r) return;
    if (t.id === 'rStart') r.start = t.value || r.start;
    else if (t.id === 'rEnd') r.end = t.value || r.end;
    else if (t.name === 'req') { r.require = t.value; syncKwState(); }
    else if (t.id === 'rKw') r.keywords = t.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    else if (t.id === 'rWs') r.windowStart = t.value || '00:00';
    else if (t.id === 'rWe') r.windowEnd = t.value || '23:59';
    else if (t.id === 'rDay') r.dayStartHour = +t.value;
    else if (t.id === 'rPen') { r.penaltyPerMiss = Math.max(0, +t.value || 0); }
    else if (t.id === 'rHide') r.hideSilent = t.checked;
    else if (t.dataset.n !== undefined) {
      var n = state.names[+t.dataset.n];
      r.exclude = r.exclude.filter(function (x) { return x !== n; });
      if (t.checked) r.exclude.push(n);
      paintExCount();
    } else return;
    if (r.start > r.end) { var tmp = r.start; r.start = r.end; r.end = tmp; $('rStart').value = r.start; $('rEnd').value = r.end; }
    saveRules(); recompute();
  }
  $('rDows').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var d = +b.dataset.d, r = state.rules, i = r.activeDows.indexOf(d);
    if (i === -1) r.activeDows.push(d); else r.activeDows.splice(i, 1);
    b.setAttribute('aria-pressed', i === -1);
    saveRules(); recompute();
  });
  $('rPen').addEventListener('focus', function () { if (!pro()) { this.blur(); openLicense('벌금 정산은 Pro 기능이에요.'); } });

  // ---------- compute & render ----------
  function recompute() {
    if (!state.parsed) return;
    var r = Object.assign({}, state.rules);
    var lastKey = E.dayKeyFor(state.parsed.messages[state.parsed.messages.length - 1].ts, r.dayStartHour);
    var end = r.end < lastKey ? r.end : lastKey;
    state.hiddenDays = 0;
    if (!pro()) {
      var freeStart = E.addDays(end, -((cfg.freeDays || 7) - 1));
      if (r.start < freeStart) {
        state.hiddenDays = Math.round((new Date(freeStart) - new Date(r.start)) / 86400000);
        r.start = freeStart;
      }
      r.penaltyPerMiss = 0;
    }
    $('freeNote').hidden = pro();
    $('rPen').placeholder = pro() ? '0' : 'Pro에서 설정';
    state.result = E.evaluate(state.parsed, r);
    var days = state.result.days;
    if (state.noticeIdx === null || state.noticeIdx >= days.length) state.noticeIdx = state.result.summary.lastActiveIndex;
    renderStats(); renderNoticeOptions(); renderNotice(); renderMatrix();
  }

  function selectedMiss() {
    var i = state.noticeIdx, res = state.result;
    if (i === null || !res.days[i]) return [];
    return res.rows.filter(function (r) { return r.cells[i].state === 'miss'; }).map(function (r) { return r.name; });
  }

  function renderStats() {
    var res = state.result, s = res.summary, d = res.days[state.noticeIdx];
    var miss = selectedMiss();
    var leftN = res.rows.filter(function (r) { return r.left; }).length;
    var pct = Math.round(s.avgRate * 100);
    var h = '';
    h += '<div class="card stat"><div class="label">참여자</div><div class="value num">' + s.members + '<small>명</small></div><div class="foot2">' + (leftN ? '퇴장 ' + leftN + '명 포함' : '제외 ' + state.rules.exclude.length + '명') + '</div></div>';
    h += '<div class="card stat"><div class="label">평균 달성률</div><div class="value num">' + pct + '<small>%</small></div><div class="meter" role="img" aria-label="평균 달성률 ' + pct + '%"><span style="width:' + pct + '%"></span></div></div>';
    h += '<div class="card stat' + (miss.length ? ' bad' : '') + '"><div class="label">' + (d ? d.label + '(' + d.dowLabel + ') ' : '') + '미인증</div><div class="value num">' + miss.length + '<small>명</small></div><div class="foot2">' + (miss.length ? esc(miss.slice(0, 3).join(', ')) + (miss.length > 3 ? ' 외 ' + (miss.length - 3) + '명' : '') : '모두 인증 ✓') + '</div></div>';
    if (pro()) {
      h += '<div class="card stat"><div class="label">누적 벌금</div><div class="value num">' + s.totalPenalty.toLocaleString('ko-KR') + '<small>원</small></div><div class="foot2">' + (state.rules.penaltyPerMiss ? '미인증 1회 ' + E.won(state.rules.penaltyPerMiss) : '왼쪽에서 금액을 정하세요') + '</div></div>';
    } else {
      h += '<div class="card stat locked"><div class="blur" aria-hidden="true"><div class="label">누적 벌금</div><div class="value num">48,000<small>원</small></div><div class="foot2">미인증 1회 1,000원</div></div><div class="lockover"><button class="btn sm" type="button" data-pro="벌금 정산은 Pro 기능이에요.">🔒 벌금 정산 · Pro</button></div></div>';
    }
    $('stats').innerHTML = h;
  }

  function renderNoticeOptions() {
    var days = state.result.days, sel = $('noticeDay');
    var opts = '';
    for (var i = days.length - 1; i >= 0; i--) {
      if (!days[i].active) continue;
      opts += '<option value="' + i + '"' + (i === state.noticeIdx ? ' selected' : '') + '>' + (+days[i].key.slice(5, 7)) + '월 ' + (+days[i].key.slice(8, 10)) + '일 (' + days[i].dowLabel + ')</option>';
    }
    sel.innerHTML = opts || '<option>인증하는 날이 없어요</option>';
    $('noticePen').disabled = false;
  }

  function renderNotice() {
    var res = state.result;
    if (state.noticeIdx === null || !res.rows.length) { $('noticeText').textContent = '기간 안에 인증하는 날이 없어요. 기간이나 요일을 확인해 주세요.'; return; }
    $('noticeText').textContent = E.notice(res, state.noticeIdx, { footer: !pro(), url: cfg.siteUrl, withPenalty: pro() && $('noticePen').checked });
  }
  $('noticeDay').addEventListener('change', function () { state.noticeIdx = +this.value; renderStats(); renderNotice(); renderMatrix(); });
  $('noticePen').addEventListener('change', function () {
    if (this.checked && !pro()) { this.checked = false; openLicense('공지에 벌금 넣기는 Pro 기능이에요.'); return; }
    renderNotice();
  });
  $('copyBtn').addEventListener('click', function () {
    var text = $('noticeText').textContent;
    function done() { toast('복사했어요. 단톡방에 붙여넣으세요'); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('복사하지 못했어요. 직접 선택해 복사해 주세요'); }
      document.body.removeChild(ta);
    }
  });

  function renderMatrix() {
    var res = state.result, days = res.days, sel = state.noticeIdx;
    if (!res.rows.length) {
      $('matrix').innerHTML = '<tbody><tr><td class="empty"><b>표시할 사람이 없어요</b>기간, 제외 목록, “한 번도 인증 안 한 사람 숨기기”를 확인해 주세요.</td></tr></tbody>';
      return;
    }
    var anyOk = res.rows.some(function (r) { return r.ok > 0; });
    var h = '<thead><tr><th class="name" scope="col">이름</th>';
    if (state.hiddenDays) h += '<th scope="col">이전</th>';
    days.forEach(function (d, i) {
      h += '<th scope="col" class="' + (d.dow === 0 || d.dow === 6 ? 'we' : '') + (i === sel ? ' sel' : '') + '">' + d.label + '<br>' + d.dowLabel + '</th>';
    });
    h += '<th class="stat2" scope="col">인증</th><th class="stat2" scope="col">달성률</th>' + (pro() ? '<th class="stat2" scope="col">벌금</th>' : '') + '</tr></thead><tbody>';
    var sym = { ok: '✓', miss: '✕', off: '–', na: '·' };
    var lab = { ok: '인증', miss: '미인증', off: '쉬는 날', na: '해당 없음' };
    res.rows.forEach(function (r, ri) {
      h += '<tr><td class="name"><b title="' + esc(r.name) + '">' + esc(r.name) + '</b>' +
        ((r.left || r.joinedMid) ? '<span class="tags">' + (r.left ? '<span class="tag">퇴장</span>' : '') + (r.joinedMid ? '<span class="tag">중간 입장</span>' : '') + '</span>' : '') + '</td>';
      if (state.hiddenDays) {
        h += ri === 0 ? '<td class="lockcol" rowspan="' + res.rows.length + '"><button class="btn sm" type="button" data-pro="전체 기간 보기는 Pro 기능이에요.">🔒 이전 ' + state.hiddenDays + '일<br>Pro로 보기</button></td>' : '';
      }
      r.cells.forEach(function (c, i) {
        var title = days[i].label + ' ' + lab[c.state] + (c.time ? ' ' + hm(c.time) : '');
        h += '<td class="c ' + c.state + (i === sel ? ' sel' : '') + '" title="' + esc(r.name + ' · ' + title) + '"><i aria-label="' + title + '">' + sym[c.state] + '</i></td>';
      });
      var pct = Math.round(r.rate * 100);
      h += '<td class="stat2">' + r.ok + '/' + r.required + '</td><td class="stat2 rate">' + pct + '%<div class="bar"><span style="width:' + pct + '%"></span></div></td>' +
        (pro() ? '<td class="stat2">' + (r.penalty ? E.won(r.penalty) : '–') + '</td>' : '') + '</tr>';
    });
    h += '</tbody>';
    $('matrix').innerHTML = h;
    var wrap = $('matrix').parentNode; wrap.scrollLeft = wrap.scrollWidth;
    if (!anyOk) {
      toast('인증으로 잡힌 메시지가 없어요. 키워드를 확인해 보세요');
    }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pro]');
    if (b) openLicense(b.getAttribute('data-pro'));
  });

  $('csvBtn').addEventListener('click', function () {
    if (!pro()) { openLicense('엑셀 저장은 Pro 기능이에요.'); return; }
    var csv = E.toCSV(state.result);
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    var s = state.result.summary;
    a.href = URL.createObjectURL(blob);
    a.download = '톡출석_' + (state.parsed.title || '단톡방').replace(/[\\/:*?"<>|]/g, '') + '_' + s.start + '_' + s.end + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast('엑셀 파일을 저장했어요');
  });

  // deep link for screenshots / demos
  if (/[?&]sample=1\b/.test(location.search)) $('sampleBtn').click();
})();
