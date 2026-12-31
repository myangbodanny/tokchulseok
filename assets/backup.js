/*
 * 톡출석 — 브라우저 저장 설정 백업·이전 (주소 이전용).
 * 저장 항목: tc.theme, tc.rules:<방 이름>, tc.license.v1 (대화 내용은 원래 저장하지 않는다).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TCBackup = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var KEY_OK = /^tc\.(rules:.{1,300}|license\.v1|theme)$/;
  var MAX = 64 * 1024;

  function store(ls) { return ls || (typeof localStorage !== 'undefined' ? localStorage : null); }

  /** Keys worth migrating (theme alone does not count as "saved records"). */
  function collect(ls) {
    ls = store(ls); var items = {}, n = 0;
    if (!ls) return { items: items, count: 0 };
    for (var i = 0; i < ls.length; i++) {
      var k = ls.key(i);
      if (!KEY_OK.test(k)) continue;
      var v = ls.getItem(k);
      if (v == null || v.length > MAX) continue;
      items[k] = v;
      if (k !== 'tc.theme') n++;
    }
    return { items: items, count: n };
  }

  function summary(items) {
    var rules = 0, lic = false;
    Object.keys(items).forEach(function (k) { if (k.indexOf('tc.rules:') === 0) rules++; if (k === 'tc.license.v1') lic = true; });
    return { rules: rules, license: lic };
  }

  function make(items, from) {
    return { tcBackup: 1, from: from || '', savedAt: new Date().toISOString(), items: items };
  }

  function parse(text) {
    try {
      var o = typeof text === 'string' ? JSON.parse(text) : text;
      if (!o || o.tcBackup !== 1 || typeof o.items !== 'object') return null;
      var clean = {};
      Object.keys(o.items).forEach(function (k) {
        var v = o.items[k];
        if (KEY_OK.test(k) && typeof v === 'string' && v.length <= MAX) clean[k] = v;
      });
      return Object.keys(clean).length ? clean : null;
    } catch (e) { return null; }
  }

  /** Writes items; existing rules for the same room are kept unless overwrite=true. Returns count written. */
  function apply(items, ls, overwrite) {
    ls = store(ls); var n = 0;
    Object.keys(items).forEach(function (k) {
      if (!overwrite && ls.getItem(k) != null && k !== 'tc.license.v1') return;
      try { ls.setItem(k, items[k]); n++; } catch (e) { /* quota */ }
    });
    return n;
  }

  function b64url(str) {
    var bytes = new TextEncoder().encode(str), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    var bin = atob(s), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  var HASH = 'tc-import=';
  function toHash(items) { return HASH + b64url(JSON.stringify(make(items))); }
  /** Returns { items, rest } where rest is the remaining hash (without '#'), or null. */
  function fromHash(hash) {
    var h = String(hash || '').replace(/^#/, '');
    var i = h.indexOf(HASH);
    if (i === -1) return null;
    var end = h.indexOf('&', i);
    var token = h.slice(i + HASH.length, end === -1 ? undefined : end);
    var rest = (h.slice(0, i) + (end === -1 ? '' : h.slice(end + 1))).replace(/^&|&$/g, '');
    var items = null;
    try { items = parse(unb64url(token)); } catch (e) { items = null; }
    return { items: items, rest: rest };
  }

  return { collect: collect, summary: summary, make: make, parse: parse, apply: apply, toHash: toHash, fromHash: fromHash };
});
