/*
 * 톡출석 — KakaoTalk export parser.
 * Formats (see tests/fixtures/README.md for sources):
 *   Windows PC  "--------------- 2021년 12월 29일 수요일 ---------------" / "[이름] [오후 8:36] 내용" (12h·24h, ko·en separators)
 *   macOS CSV   "Date,User,Message" / 2021-12-29 20:36:00,"이름","내용"
 *   Android     "2021년 12월 29일 오후 8:36, 이름 : 내용" (ko) / "December 29, 2021, 8:36 PM, Name : text" (en)
 *   iOS         "2019. 7. 30. 오전 10:22, 이름 : 내용" or date header + "오후 8:36, 이름 : 내용" (ko)
 *               "Dec 31, 2014 at 19:12, Name : text" (en)
 * Runs entirely in the browser (also loadable from Node for tests).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TCParser = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function month(name) { return MON[String(name || '').slice(0, 3).toLowerCase()] || 0; }

  function to24(h, ampm) {
    h = +h;
    if (!ampm) return h;
    var pm = ampm === '오후' || /^pm$/i.test(ampm);
    if (pm && h < 12) return h + 12;
    if (!pm && h === 12) return 0;
    return h;
  }
  function mk(y, mo, d, h, mi) {
    y = +y; if (y < 100) y += 2000;
    return new Date(y, +mo - 1, +d, +h, +mi, 0, 0);
  }

  // ---------- patterns ----------
  var AMPM = '(오전|오후|AM|PM|am|pm)';
  // Windows PC
  var PC_DATE_KO = /^-{3,}\s*(\d{4})년 (\d{1,2})월 (\d{1,2})일\s*\S*요일\s*-{3,}\s*$/;
  var PC_DATE_EN = /^-{3,}\s*(?:[A-Za-z]+,\s*)?([A-Za-z]+) (\d{1,2}),? (\d{4})\s*-{3,}\s*$/;
  var PC_MSG = /^\[(.*?)\] \[(?:(오전|오후|AM|PM) )?(\d{1,2}):(\d{2})(?: ?(AM|PM))?\] ?([\s\S]*)$/;
  // Korean full datetime: "2021년 12월 29일 오후 8:36" | "2019. 7. 30. 오전 10:22" | "2019. 7. 30. 22:10"
  var KO_DT = '(?:(\\d{4})년 (\\d{1,2})월 (\\d{1,2})일|(\\d{4})\\. ?(\\d{1,2})\\. ?(\\d{1,2})\\.?)\\s*(?:\\S+요일\\s*)?(오전|오후)?\\s*(\\d{1,2}):(\\d{2})(?::\\d{2})?';
  var KO_MSG = new RegExp('^' + KO_DT + ',\\s*(.*?) : ([\\s\\S]*)$');
  var KO_SYS = new RegExp('^' + KO_DT + '\\s*[,:]\\s*([\\s\\S]*)$');
  var KO_SYS_BARE = new RegExp('^' + KO_DT + '\\s*$');                 // Android date marker line
  // iOS date header + time-only lines
  var KO_DATE_HDR = /^(\d{4})년 (\d{1,2})월 (\d{1,2})일(?:\s*\S+요일)?\s*$/;
  var EN_DATE_HDR = /^(?:[A-Za-z]+,\s*)?([A-Za-z]+) (\d{1,2}),? (\d{4})\s*$/;
  var T_MSG = new RegExp('^(?:' + AMPM + ' )?(\\d{1,2}):(\\d{2})(?: ?' + AMPM + ')?,\\s*(.*?) : ([\\s\\S]*)$');
  var T_SYS = new RegExp('^(?:' + AMPM + ' )?(\\d{1,2}):(\\d{2})(?: ?' + AMPM + ')?\\s*[,:]\\s*([\\s\\S]*)$');
  // English datetime: "December 29, 2021, 8:36 PM" | "Dec 31, 2014 at 19:12"
  var EN_DT = '([A-Za-z]+) (\\d{1,2}),? (\\d{4}),?\\s*(?:at )?(\\d{1,2}):(\\d{2})(?::\\d{2})?(?: ?(AM|PM|am|pm))?';
  var EN_MSG = new RegExp('^' + EN_DT + ',\\s*(.*?) : ([\\s\\S]*)$');
  var EN_SYS = new RegExp('^' + EN_DT + '\\s*[,:]\\s*([\\s\\S]*)$');
  var SLASH_MSG = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4}),? (\d{1,2}):(\d{2})(?::\d{2})? ?(AM|PM|am|pm)?, (.*?) : ([\s\S]*)$/;

  var HEADER = /카카오톡 대화\s*$|^Talk_|KakaoTalk Chats with|^저장한 날짜|^Date Saved/;

  var MEDIA = /^(?:사진(?: \d+장)?|<사진 읽지 않음>|동영상|<동영상 읽지 않음>|Photo|Photos?|\d+ photos?|Video|사진\s*\.(?:jpg|jpeg|png|heic))$/i;
  var FILE_IMG = /\.(?:jpe?g|png|heic|gif|webp)$/i;

  function mediaKind(text) {
    var t = (text || '').trim();
    if (MEDIA.test(t)) return /동영상|video/i.test(t) ? 'video' : 'photo';
    if (/^이모티콘$|^Emoticons?$/i.test(t)) return 'emoticon';
    if (/^파일: /.test(t) || /^File: /i.test(t)) return FILE_IMG.test(t) ? 'photo' : 'file';
    if (/^\S+\.(?:jpe?g|png|heic)$/i.test(t)) return 'photo';
    return 'text';
  }

  function splitNames(s) {
    return String(s).split(/님과 |님, |, | and /).map(function (n) { return n.replace(/\.$/, '').replace(/\s+and$/i, '').replace(/님$/, '').trim(); }).filter(Boolean);
  }

  /** Returns [] for ordinary text, or join/leave events (or [{type:'other'}]) for system notices. */
  function systemEvents(text, ts) {
    var out = [];
    var t = (text || '').trim();
    var m;
    function add(type, names) { splitNames(names).forEach(function (n) { out.push({ type: type, name: n, ts: ts }); }); }
    if ((m = t.match(/^(.+?)님이 들어왔습니다/))) add('join', m[1]);
    else if ((m = t.match(/^(.+?)님이 나갔습니다/))) add('leave', m[1]);
    else if ((m = t.match(/^(.+?)님을 내보냈습니다/))) add('leave', m[1]);
    else if ((m = t.match(/^(?:(.+?)님이 )?(.+)님을 초대(?:하였|했)습니다/))) add('join', m[2]);
    else if ((m = t.match(/^(.+?) joined this chatroom/i))) add('join', m[1]);
    else if ((m = t.match(/^(.+?) left this chatroom/i))) add('leave', m[1]);
    else if ((m = t.match(/^(.+?) has been removed from this chatroom/i))) add('leave', m[1]);
    else if ((m = t.match(/^\S.*? invited (.+?)\s*\.?$/i))) add('join', m[1]);
    return out;
  }

  function koDate(m) {
    var y = m[1] || m[4], mo = m[2] || m[5], d = m[3] || m[6];
    return mk(y, mo, d, to24(m[8], m[7]), m[9]);
  }
  function enDate(m) { return mk(m[3], month(m[1]), m[2], to24(m[4], m[6]), m[5]); }
  function tDate(cur, m) { return mk(cur[0], cur[1], cur[2], to24(m[2], m[1] || m[4]), m[3]); }

  function detect(lines) {
    if (/^\uFEFF?"?Date"?,"?User"?,"?Message"?/i.test(lines[0] || '')) return 'csv';
    var pc = 0, mob = 0;
    lines.slice(0, 500).forEach(function (l) {
      if (PC_DATE_KO.test(l) || PC_DATE_EN.test(l) || PC_MSG.test(l)) pc++;
      else if (KO_MSG.test(l) || EN_MSG.test(l) || SLASH_MSG.test(l) || T_MSG.test(l) || KO_SYS.test(l)) mob++;
    });
    if (!pc && !mob) return null;
    return pc >= mob ? 'pc' : 'mobile';
  }

  // ---------- CSV (macOS) ----------
  function parseCSV(text) {
    var rows = [], row = [], field = '', i = 0, q = false;
    while (i < text.length) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
        else field += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (c !== '\r') field += c;
      i++;
    }
    if (field || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function parse(raw) {
    var text = String(raw || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    var lines = text.split('\n');
    var fmt = detect(lines);
    var messages = [], events = [], title = '';
    var first = (lines[0] || '').trim();
    var tm = first.match(/^(.+?)\s*(?:님과 )?카카오톡 대화$/) || first.match(/^KakaoTalk Chats with (.+)$/i);
    if (tm) title = tm[1].trim();

    if (!fmt) return { format: null, title: title, messages: [], events: [] };

    if (fmt === 'csv') {
      var rows = parseCSV(text), lastTs = null;
      for (var r = 1; r < rows.length; r++) {
        var row = rows[r];
        if (!row || row.length < 3) continue;
        var dm = (row[0] || '').match(/(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})/);
        var ts = dm ? mk(dm[1], dm[2], dm[3], dm[4], dm[5]) : lastTs;
        if (!ts) continue;
        lastTs = ts;
        var name = (row[1] || '').trim(), msg = row.slice(2).join(',');
        var evs = systemEvents(msg, ts);
        var isSys = evs.length && (msg.indexOf(name) === 0 || /has been removed|님을 내보냈습니다/.test(msg));
        if (isSys || !name || !dm) { events = events.concat(evs); continue; }
        messages.push({ ts: ts, name: name, text: msg });
      }
      return finish('mac-csv', title, messages, events);
    }

    var cur = null, last = null, m, i, line;
    function push(ts, name, body) {
      if (!String(name).trim()) { last = null; return; }        // "[] [20:35] ..." / ",  : ..." = system notice
      last = { ts: ts, name: name, text: body };
      messages.push(last);
    }
    function sys(ts, body) { events = events.concat(systemEvents(body, ts)); last = null; }

    for (i = 0; i < lines.length; i++) {
      line = lines[i];
      if (i < 3 && HEADER.test(line.trim())) continue;

      if (fmt === 'pc') {
        if ((m = line.match(PC_DATE_KO))) { cur = [m[1], m[2], m[3]]; last = null; continue; }
        if ((m = line.match(PC_DATE_EN)) && month(m[1])) { cur = [m[3], month(m[1]), m[2]]; last = null; continue; }
        if (cur && (m = line.match(PC_MSG))) { push(mk(cur[0], cur[1], cur[2], to24(m[3], m[2] || m[5]), m[4]), m[1], m[6]); continue; }
        if (cur) {
          var t0 = last ? last.ts : mk(cur[0], cur[1], cur[2], 0, 0);
          var e0 = systemEvents(line, t0);
          if (e0.length) { events = events.concat(e0); last = null; continue; }
        }
        if (last) last.text += '\n' + line;
        continue;
      }

      // ---- mobile (Android / iOS, ko / en) ----
      if ((m = line.match(KO_MSG))) { push(koDate(m), m[10], m[11]); continue; }
      if ((m = line.match(EN_MSG)) && month(m[1])) { push(enDate(m), m[7], m[8]); continue; }
      if ((m = line.match(SLASH_MSG))) { push(mk(m[3], m[1], m[2], to24(m[4], m[6]), m[5]), m[7], m[8]); continue; }
      if ((m = line.match(KO_DATE_HDR))) { cur = [m[1], m[2], m[3]]; last = null; continue; }
      if ((m = line.match(EN_DATE_HDR)) && month(m[1])) { cur = [m[3], month(m[1]), m[2]]; last = null; continue; }
      if (KO_SYS_BARE.test(line)) { last = null; continue; }
      if ((m = line.match(KO_SYS))) { sys(koDate(m), m[10]); continue; }
      if ((m = line.match(EN_SYS)) && month(m[1])) { sys(enDate(m), m[7]); continue; }
      if (cur && (m = line.match(T_MSG))) { push(tDate(cur, m), m[5], m[6]); continue; }
      if (cur && (m = line.match(T_SYS))) { sys(tDate(cur, m), m[5]); continue; }
      if (last) last.text += '\n' + line;
    }
    return finish(fmt === 'pc' ? 'pc' : 'mobile', title, messages, events);
  }

  function finish(format, title, messages, events) {
    messages.forEach(function (msg) {
      msg.text = msg.text.replace(/\n+$/, '');
      msg.name = msg.name.trim();
      msg.kind = mediaKind(msg.text);
    });
    messages = messages.filter(function (msg) { return !isNaN(msg.ts) && msg.name; });
    messages.sort(function (a, b) { return a.ts - b.ts; });
    events.sort(function (a, b) { return a.ts - b.ts; });
    return { format: format, title: title, messages: messages, events: events };
  }

  /** Decode a file buffer: UTF-8 first, fall back to EUC-KR if it looks broken. */
  function decode(buffer) {
    var u8 = new Uint8Array(buffer);
    var utf = new TextDecoder('utf-8').decode(u8);
    var bad = (utf.match(/\uFFFD/g) || []).length;
    if (bad > 5 && bad / utf.length > 0.001) {
      try { return new TextDecoder('euc-kr').decode(u8); } catch (e) { /* keep utf */ }
    }
    return utf;
  }

  return { parse: parse, decode: decode, mediaKind: mediaKind, systemEvents: systemEvents, _detect: detect };
});
