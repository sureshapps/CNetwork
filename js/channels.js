(function () {
  var all = [], shown = 0, PAGE = 48;
  var grid = document.getElementById('channel-grid'), q = document.getElementById('channel-q'),
      sort = document.getElementById('channel-sort'), more = document.getElementById('channel-more'),
      status = document.getElementById('channel-status'), list = [];
  var num = new Intl.NumberFormat('en', { notation: 'compact' });

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function card(c) {
    var url = 'https://www.youtube.com/channel/' + encodeURIComponent(c.id);
    var col = el('div', 'col-xl-3 col-sm-6 mb-3'), box = el('div', 'channels-card h-100'),
        top = el('div', 'channels-card-image'), img = el('img', 'img-fluid'),
        btnWrap = el('div', 'channels-card-image-btn'), btn = el('a', 'btn btn-outline-danger btn-sm', 'View channel'),
        body = el('div', 'channels-card-body'), title = el('div', 'channels-title'), link = el('a', '', c.title);
    img.src = c.thumb; img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
    link.href = btn.href = url;
    link.target = btn.target = '_blank';
    link.rel = btn.rel = 'noopener';
    btnWrap.appendChild(btn); top.append(img, btnWrap); title.appendChild(link);
    body.append(title, el('div', 'channels-view',
      (c.subscribers === null ? 'Subscribers hidden' : num.format(c.subscribers) + ' subscribers') +
      ', ' + num.format(c.videos) + ' videos'));
    box.append(top, body); col.appendChild(box);
    return col;
  }
  function next() {
    list.slice(shown, shown + PAGE).forEach(function (c) { grid.appendChild(card(c)); });
    shown = Math.min(shown + PAGE, list.length);
    more.hidden = shown >= list.length;
  }
  function apply() {
    var term = q.value.trim().toLowerCase(), key = sort.value;
    list = all.filter(function (c) {
      return (c.title + ' ' + c.handle + ' ' + c.country).toLowerCase().indexOf(term) > -1;
    }).sort(function (a, b) {
      return key === 'title' ? a.title.localeCompare(b.title) : (b[key] || 0) - (a[key] || 0);
    });
    grid.textContent = ''; shown = 0; next();
    status.textContent = list.length ? list.length.toLocaleString() + ' channels' : 'No channels match that search.';
  }
  function load(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error();
      return r.json();
    });
  }
  load('/api/channels').catch(function () {
    return load('data/channels.json');
  }).then(function (d) {
    all = d.channels; apply();
    status.textContent += ', updated ' + d.updated;
    q.addEventListener('input', apply);
    sort.addEventListener('change', apply);
    more.addEventListener('click', next);
  }).catch(function () {
    status.textContent = 'Channels could not be loaded. Check YOUTUBE_API_KEY in Vercel, or try again after the daily quota resets.';
  });
})();
