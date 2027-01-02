// 初めて来た人を、端末の言語のページへ送る。言語を選んだことがあれば、それを優先する
(function () {
  if (/bot|crawl|spider|preview|facebookexternalhit/i.test(navigator.userAgent)) return;
  var all = LANGS, to;
  try { to = localStorage.getItem('nanakusa.lang'); } catch (e) {}
  if (!to) {
    var want = navigator.languages || [navigator.language || 'en'];
    for (var i = 0; i < want.length && !to; i++) {
      var l = want[i].toLowerCase(), b = l.split('-')[0];
      to = b === 'zh' ? 'zh-Hant' : b === 'in' ? 'id' : all.indexOf(b) >= 0 ? b : '';
    }
    to = to || 'en';
  }
  if (to !== 'ja' && all.indexOf(to) >= 0) location.replace(to + '/' + location.hash /*page*/);
})();
