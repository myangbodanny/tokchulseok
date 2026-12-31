/* 톡출석 — 샘플 단톡방(가상 인물) 생성. 안드로이드 내보내기 형식으로 만들어 실제 파서를 그대로 통과시킨다. */
(function () {
  'use strict';
  function rng(seed) { return function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }; }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function stamp(d, h, m) {
    var ap = h < 12 ? '오전' : '오후', hh = h % 12 === 0 ? 12 : h % 12;
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + ap + ' ' + hh + ':' + p2(m);
  }
  window.TCSample = function () {
    var r = rng(20261227);
    var people = [
      ['김하늘', .97], ['이준호', .9], ['박서연', .85], ['최민재', .72], ['정유나', .93],
      ['한도윤', .55], ['윤서아', .8], ['강지호', .65]
    ];
    var end = new Date(); end.setHours(0, 0, 0, 0); end.setDate(end.getDate() - 1);
    var start = new Date(end); start.setDate(start.getDate() - 20);
    var out = ['새벽 6시 기상 챌린지 님과 카카오톡 대화', '저장한 날짜 : ' + stamp(new Date(), 9, 12), ''];
    var cheers = ['다들 화이팅!', '오늘 좀 힘들었네요 ㅎㅎ', '물 한 잔 마시고 시작합니다', '어제 늦게 잤는데 성공', '주말에도 지켜봅시다'];
    for (var d = new Date(start), day = 0; d <= end; d.setDate(d.getDate() + 1), day++) {
      out.push(stamp(d, 0, 0).replace(/ 오전 12:00$/, '') + ' ' + '일월화수목금토'[d.getDay()] + '요일');
      if (day === 0) out.push(stamp(d, 5, 1) + ', 김하늘님이 이준호님과 박서연님을 초대했습니다.');
      if (day === 6) out.push(stamp(d, 21, 10) + ', 윤서아님이 들어왔습니다.');
      if (day === 15) out.push(stamp(d, 22, 40) + ', 강지호님이 나갔습니다.');
      if (d.getDay() === 0) { // 일요일은 쉬는 날 — 잡담만
        out.push(stamp(d, 10, 12) + ', 정유나 : 일요일은 푹 쉬어요 ☕');
        continue;
      }
      people.forEach(function (p, i) {
        if (p[0] === '윤서아' && day < 7) return;
        if (p[0] === '강지호' && day > 15) return;
        if (r() > (d.getTime() === end.getTime() ? Math.min(.98, p[1] + .25) : p[1])) { if (r() < .3) out.push(stamp(d, 9 + i, Math.floor(r() * 59)) + ', ' + p[0] + ' : ' + cheers[Math.floor(r() * cheers.length)]); return; }
        var late = r() < .12;
        var h = late ? 7 : 5, m = late ? 5 + Math.floor(r() * 40) : 20 + Math.floor(r() * 39);
        if (r() < .55) {
          out.push(stamp(d, h, m) + ', ' + p[0] + ' : 사진');
          out.push(stamp(d, h, Math.min(59, m + 1)) + ', ' + p[0] + ' : #기상인증 ' + (r() < .5 ? '오늘도 완료!' : '굿모닝입니다'));
        } else if (r() < .5) {
          out.push(stamp(d, h, m) + ', ' + p[0] + ' : #기상인증\n창밖이 아직 깜깜해요');
        } else {
          out.push(stamp(d, h, m) + ', ' + p[0] + ' : 사진');
        }
      });
    }
    return {
      text: out.join('\n'),
      rules: { keywords: ['기상인증'], require: 'keywordOrPhoto', windowStart: '05:00', windowEnd: '06:59', activeDows: [1, 2, 3, 4, 5, 6], penaltyPerMiss: 1000 }
    };
  };
})();
