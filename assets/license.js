/*
 * 톡출석 — Gumroad license (no server). api.gumroad.com allows CORS, so we verify from the browser.
 */
(function () {
  'use strict';
  var KEY = 'tc.license.v1';
  var cfg = window.TC_CONFIG || {};
  var DAY = 86400000;

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* private mode */ } }

  function demoPro() {
    // Only for local screenshots before a product exists. Disabled once a productId is configured.
    return !cfg.gumroadProductId && /[?&]demo=pro\b/.test(location.search);
  }

  function badPurchase(p) {
    return !p || p.refunded || p.chargebacked || p.disputed ||
      (p.subscription_ended_at) || (p.subscription_cancelled_at && new Date(p.subscription_cancelled_at) < new Date()) ||
      (p.subscription_failed_at);
  }

  function call(licenseKey, increment) {
    var body = new URLSearchParams();
    body.set('product_id', cfg.gumroadProductId);
    body.set('license_key', licenseKey.trim());
    body.set('increment_uses_count', increment ? 'true' : 'false');
    return fetch('https://api.gumroad.com/v2/licenses/verify', { method: 'POST', body: body })
      .then(function (r) { return r.json().catch(function () { return { success: false, message: 'bad response' }; }); });
  }

  function maskEmail(e) {
    if (!e) return '';
    var p = String(e).split('@');
    return p[0].slice(0, 2) + '•••@' + (p[1] || '');
  }

  var TCLicense = {
    ready: function () { return !!cfg.gumroadProductId; },
    isPro: function () {
      if (cfg.offlinePro || demoPro()) return true;
      var s = load();
      if (!s || !s.ok) return false;
      return Date.now() - s.checkedAt < (cfg.graceDays || 30) * DAY;
    },
    info: function () {
      if (cfg.offlinePro) return { key: '', email: '오프라인 Pro판' };
      return demoPro() ? { key: 'DEMO', email: '데모 모드' } : load();
    },
    activate: function (licenseKey) {
      if (!cfg.gumroadProductId) return Promise.reject(new Error('판매 준비 중이에요. 잠시 후 다시 시도해 주세요.'));
      if (!licenseKey || licenseKey.trim().length < 8) return Promise.reject(new Error('라이선스 키를 확인해 주세요. 구매 확인 메일에 있어요.'));
      return call(licenseKey, true).then(function (res) {
        if (!res.success) throw new Error('키를 찾지 못했어요. 구매 메일의 키를 그대로 붙여넣어 주세요.');
        if (badPurchase(res.purchase)) throw new Error('환불되었거나 사용할 수 없는 구매예요.');
        var s = { ok: true, key: licenseKey.trim(), email: maskEmail(res.purchase && res.purchase.email), checkedAt: Date.now(), activatedAt: Date.now(), uses: res.uses };
        save(s);
        return s;
      }, function () { throw new Error('인터넷 연결을 확인해 주세요. 키 확인에만 인터넷이 필요해요.'); });
    },
    /** Quiet periodic re-check. Network failure keeps Pro until grace ends; explicit invalid revokes. */
    refresh: function () {
      var s = load();
      if (!s || !s.ok || !cfg.gumroadProductId) return Promise.resolve(false);
      if (Date.now() - s.checkedAt < (cfg.reverifyDays || 7) * DAY) return Promise.resolve(true);
      return call(s.key, false).then(function (res) {
        if (!res.success || badPurchase(res.purchase)) { save(null); return false; }
        s.checkedAt = Date.now(); save(s); return true;
      }, function () { return TCLicense.isPro(); });
    },
    deactivate: function () { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }
  };
  window.TCLicense = TCLicense;
})();
