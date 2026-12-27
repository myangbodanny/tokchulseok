/* 톡출석 — 판매 설정. Gumroad 상품을 만든 뒤 productId 만 채우면 결제·키 검증이 켜진다. */
window.TC_CONFIG = {
  // Gumroad 상품 편집 화면 > Content 탭 > "License key" 켜기 후 표시되는 product_id
  gumroadProductId: 'ziP-IBID81l0eC1HIkkyVg==',
  // 구매 페이지 (Gumroad 상품 URL). 오너가 만든 슬러그로 바꾼다.
  gumroadUrl: 'https://codehanjan.gumroad.com/l/gvids',   // 슬러그를 tokchulseok로 바꾸면 여기도 수정
  priceLabel: '$14',
  priceNote: '약 2만원 · 한 번 결제, 평생 사용',
  // 무료판 공지 끝에 붙는 링크 (배포 주소가 정해지면 바꾼다)
  siteUrl: 'https://myangbodanny.github.io/tokchulseok/',
  freeDays: 7,
  reverifyDays: 7,   // 이 기간마다 조용히 재검증
  graceDays: 30      // 오프라인일 때 마지막 검증 후 허용 기간
};
