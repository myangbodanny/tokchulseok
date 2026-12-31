/* 톡출석 옛 주소(GitHub Pages) → 새 주소(Netlify) 이전 안내.
 * - 이 브라우저(옛 주소)에 저장된 방 규칙·Pro 키가 없으면: 같은 경로·쿼리·해시로 새 주소로 바로 보낸다.
 * - 있으면: 자동으로 보내지 않고, 설정을 들고 가는 링크·백업 파일 받기·이 주소에서 계속 쓰기를 보여 준다.
 *   (localStorage는 주소마다 따로라서 그냥 보내면 새 주소에서 설정이 안 보인다)
 * backup.js(window.TCBackup)를 먼저 불러야 한다. head에서 동기로 실행된다. */
(function () {
  'use strict';
  var NEW = 'https://tokchulseok.netlify.app';
  var path = location.pathname.replace(/^\/tokchulseok(?=\/|$)/, '') || '/';
  var target = NEW + path + location.search + location.hash;
  var B = window.TCBackup, got = { items: {}, count: 0 };
  try { if (B) got = B.collect(window.localStorage); } catch (e) { got = { items: {}, count: 0 }; }

  if (!got.count) { location.replace(target); return; }

  var items = got.items, ks = Object.keys(items);
  var rules = ks.filter(function (k) { return k.indexOf('tc.rules:') === 0; }).length;
  var hasKey = ks.indexOf('tc.license.v1') !== -1;
  var what = [rules ? '방 규칙 ' + rules + '개' : '', hasKey ? 'Pro 라이선스 키' : ''].filter(Boolean).join('·');

  function withSettings() {
    var h = location.hash.replace(/^#/, ''), imp = B.toHash(items);
    return NEW + path + location.search + '#' + (h ? h + '&' : '') + imp;
  }
  function download() {
    var text = JSON.stringify(B.make(items, location.origin + '/tokchulseok/'), null, 2);
    var a = document.createElement('a'), d = new Date();
    var ymd = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = 'tokchulseok-backup-' + ymd + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  function show() {
    if (document.getElementById('tc-move')) return;
    var css = '#tc-move{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;max-height:70vh;overflow:auto;box-shadow:0 -6px 24px rgba(0,0,0,.18);background:#fff7d6;color:#3d2e00;border-top:1px solid #e9d48a;font:15px/1.55 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif}' +
      '#tc-move .in{max-width:1072px;margin:0 auto;padding:14px 20px calc(14px + env(safe-area-inset-bottom))}' +
      '#tc-move b{font-weight:700}#tc-move p{margin:4px 0}' +
      '#tc-move .row{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}' +
      '#tc-move a.bt,#tc-move button{font:inherit;font-size:14px;font-weight:600;border-radius:10px;padding:9px 14px;cursor:pointer;text-decoration:none;border:1px solid #c9b45e;background:#fff;color:#3d2e00}' +
      '#tc-move a.go{background:#2f6bff;border-color:#2f6bff;color:#fff}' +
      '#tc-move small{display:block;margin-top:8px;color:#6b5a1f;font-size:13px}' +
      '@media (prefers-color-scheme:dark){#tc-move{background:#2b2410;color:#f5ead0;border-color:#5a4a1a}#tc-move a.bt,#tc-move button{background:#1b1708;color:#f5ead0;border-color:#6d5b22}#tc-move a.go{background:#2f6bff;color:#fff;border-color:#2f6bff}#tc-move small{color:#cdbb86}}' +
      '@media print{#tc-move{display:none}}';
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var box = document.createElement('div'); box.id = 'tc-move'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', '주소 이전 안내');
    box.innerHTML = '<div class="in">' +
      '<p><b>톡출석 주소가 바뀌었어요 → tokchulseok.netlify.app</b></p>' +
      '<p>이 브라우저에 이 주소로 저장된 설정(<span data-w></span>)이 있어서 자동으로 옮기지 않았어요. 브라우저 저장 공간은 주소마다 따로라, 새 주소에서는 아래 방법으로 한 번만 옮겨 주세요.</p>' +
      '<div class="row"><a class="bt go" data-go>설정 들고 새 주소로 가기</a><button type="button" data-dl>백업 파일 받기 (.json)</button><button type="button" data-stay>이 주소에서 계속 쓰기</button></div>' +
      '<small>백업 파일은 새 주소의 “카톡 대화 파일 올리기”로 올리면 설정이 들어가요. 대화 내용은 원래 저장하지 않으니 대화 파일만 다시 올리면 돼요. 이 주소도 당분간 그대로 열리고, 출석표 보기·엑셀 저장도 여기서 할 수 있어요.</small>' +
      '</div>';
    box.querySelector('[data-w]').textContent = what;
    var go = box.querySelector('[data-go]');
    go.href = NEW + path + location.search + location.hash;
    go.addEventListener('click', function () { go.href = withSettings(); });
    box.querySelector('[data-dl]').addEventListener('click', download);
    box.querySelector('[data-stay]').addEventListener('click', function () { box.remove(); document.body.style.paddingBottom = ''; try { sessionStorage.setItem('tc.move.stay', '1'); } catch (e) {} });
    document.body.appendChild(box);
    var pad = function () { document.body.style.paddingBottom = box.isConnected ? box.offsetHeight + 'px' : ''; };
    pad(); window.addEventListener('resize', pad);
  }
  var stay = false;
  try { stay = sessionStorage.getItem('tc.move.stay') === '1'; } catch (e) {}
  if (stay) return;
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
