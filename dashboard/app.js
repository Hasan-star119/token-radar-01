/* Token Radar dashboard. All data comes from window.RADAR (data.js);
   every figure below is derived from that object — nothing is pasted in. */
(function () {
  'use strict';
  var D = window.RADAR;
  if (!D || !D.rows) { document.body.innerHTML = '<p style="padding:2em">No radar data loaded.</p>'; return; }
  var M = D.model || {};
  var GW = M.growth_weight != null ? M.growth_weight : 0.6;
  var GF = M.growth_floor != null ? M.growth_floor : -60;
  var GC = M.growth_cap != null ? M.growth_cap : 120;
  var MF = M.maturity_floor != null ? M.maturity_floor : 0.65;
  var MR = M.maturity_range != null ? M.maturity_range : 0.55;
  var MD = M.maturity_days != null ? M.maturity_days : 1460;
  var UA = M.unknown_age_days != null ? M.unknown_age_days : 365;
  var FLOOR = D.floor_usd || 50000000;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) {
    if (n == null || !isFinite(n)) return '—';
    var a = Math.abs(n);
    if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function full(n) { return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function pct(n) { if (n == null || !isFinite(n)) return '—'; return (n > 0 ? '+' : '') + n.toFixed(1) + '%'; }
  function age(n) { if (n == null) return 'unknown'; if (n < 365) return n + 'd'; return (n / 365).toFixed(1) + 'y'; }
  function chains(c) { if (!c || !c.length) return '—'; return c.length > 3 ? c.slice(0, 3).join(', ') + ' +' + (c.length - 3) : c.join(', '); }

  /* ---- farm plan: derived from category, chains, TVL and age only ---- */
  function familyOf(row) {
    var c = (row.category || '').toLowerCase();
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'lending';
    if (c.indexOf('dex') >= 0 || c.indexOf('amm') >= 0 || c.indexOf('leveraged farm') >= 0) return 'dex';
    if (c.indexOf('bridge') >= 0) return 'bridge';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'staking';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('options') >= 0) return 'derivatives';
    if (c.indexOf('yield') >= 0 || c.indexOf('vault') >= 0 || c.indexOf('aggregator') >= 0) return 'yield';
    if (c.indexOf('rwa') >= 0 || c.indexOf('real world') >= 0) return 'rwa';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('risk') >= 0) return 'vault';
    if (c.indexOf('prediction') >= 0) return 'prediction';
    if (c.indexOf('stable') >= 0) return 'stablecoin';
    if (c.indexOf('insurance') >= 0) return 'insurance';
    return 'general';
  }
  function capitalFor(row) {
    if (row.tvl_usd >= 5000000000) return 250;
    if (row.tvl_usd >= 1000000000) return 150;
    if (row.tvl_usd >= 100000000) return 100;
    return 50;
  }
  function holdFor(ageDays) { if (ageDays == null) return 30; if (ageDays < 180) return 60; if (ageDays < 365) return 45; return 30; }
  function firstAction(row, cap, chain) {
    var n = row.name;
    switch (familyOf(row)) {
      case 'lending': return 'Supply $' + cap + ' of USDC to ' + n + ' on ' + chain + ', then borrow 30% of it back in the same asset so the position counts as both sides.';
      case 'dex': return 'Provide $' + cap + ' of liquidity to ' + n + '\u2019s deepest pool on ' + chain + ', split evenly between the two sides of the pair.';
      case 'bridge': return 'Bridge $' + cap + ' of USDC into ' + chain + ' through ' + n + ', then leave the bridged funds working in the app it lands in.';
      case 'staking': return 'Stake $' + cap + ' of the chain\u2019s staking asset through ' + n + ' and keep the receipt token in the same wallet.';
      case 'derivatives': return 'Deposit $' + cap + ' of USDC as margin on ' + n + ' and open one small hedged position, long and short in equal size.';
      case 'yield': return 'Deposit $' + cap + ' of USDC into ' + n + '\u2019s highest-TVL vault on ' + chain + ' and let the yield compound in the vault.';
      case 'rwa': return 'Mint $' + cap + ' of ' + n + '\u2019s yield-bearing asset on ' + chain + ' and hold it in the wallet you farm from.';
      case 'vault': return 'Deposit $' + cap + ' into a ' + n + ' vault on ' + chain + ' and keep the vault shares in the same wallet.';
      case 'prediction': return 'Fund ' + n + ' with $' + cap + ' and place one position on a market that settles after at least a week.';
      case 'stablecoin': return 'Mint or deposit $' + cap + ' of the stable asset through ' + n + ' on ' + chain + ' and keep it in the farm wallet.';
      case 'insurance': return 'Buy $' + cap + ' of cover from ' + n + ' on ' + chain + ' and keep the policy active for the full hold.';
      default: return 'Deposit $' + cap + ' of USDC into ' + n + ' on ' + chain + ' and keep the position open.';
    }
  }
  function secondAction(row, chain) {
    var n = row.name;
    switch (familyOf(row)) {
      case 'lending': return 'Once a week, repay a small part of the borrow and re-borrow it, so the account shows fresh activity every week.';
      case 'dex': return 'Once a week, route one swap of at least $25 through ' + n + ' on ' + chain + ' and add the proceeds back to the pool.';
      case 'bridge': return 'Once a week, bridge at least $25 back and forth through ' + n + ' so the account shows volume in both directions.';
      case 'staking': return 'Once a week, restake the rewards ' + n + ' pays out instead of withdrawing them, so the stake keeps growing.';
      case 'derivatives': return 'Once a week, close the hedge and open a fresh one of the same size, paying the funding on the round trip.';
      case 'yield': return 'Once a week, harvest the vault\u2019s yield on ' + n + ' and redeposit it, so the compounding shows on chain.';
      case 'rwa': return 'Once a week, check the asset\u2019s yield accrual on ' + n + ' and add $25 more to the same position.';
      case 'vault': return 'Once a week, vote in ' + n + '\u2019s governance with the vault shares, if a proposal is open, and record the vote.';
      case 'prediction': return 'Once a week, settle one market on ' + n + ' and open the next one, so the account shows repeated use.';
      case 'stablecoin': return 'Once a week, move $25 of the stable asset through ' + n + ' to a second wallet and back, keeping the balance whole.';
      case 'insurance': return 'Once a week, check the cover\u2019s status on ' + n + ' and top it up by $25 if the policy allows it.';
      default: return 'Once a week, make one more qualifying action on ' + n + ', such as a deposit, a swap or a vote.';
    }
  }
  function farmPlan(row) {
    var chain = (row.chains && row.chains.length) ? row.chains[0] : 'its main chain';
    var cap = capitalFor(row), hold = holdFor(row.age_days), gas = cap >= 150 ? 8 : 4;
    function step(text, cost, time) { return text + ' Cost: ' + cost + '. Time: ' + time + '.'; }
    return [
      step('Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline on paper.', 'under $3 of gas for the first transaction', '5 minutes'),
      step(firstAction(row, cap, chain), '$' + cap + ' of capital and about $' + gas + ' of gas', '15 minutes to set up'),
      step(secondAction(row, chain), 'about $2 of gas a week', '10 minutes a week'),
      step('Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', 'the $' + cap + ' stays in the position', hold + ' days'),
      step('Before you withdraw, open ' + row.name + '\u2019s own points or rewards page from its official site and claim only from the link it publishes.', 'no fee to check, and never pay to claim', '10 minutes'),
      step('Write the wallet, the dates and every transaction hash in a farm log so you can repeat the position or unwind it later.', 'nothing but the log', '5 minutes')
    ];
  }

  /* ---- model recompute, from the row's own figures and the model constants ---- */
  function recompute(row) {
    var raw = row.change_7d == null ? 0 : row.change_7d;
    var clamped = Math.min(GC, Math.max(GF, raw));
    var growth = 1 + (clamped / 100) * GW;
    var ageM = row.age_days == null ? UA : row.age_days;
    var maturity = MF + (Math.min(Math.max(ageM, 0), MD) / MD) * MR;
    var value = Math.max(1, Math.round(row.tvl_usd * row.multiple * growth * maturity));
    return { clamped: clamped, growth: growth, maturity: maturity, ageM: ageM, value: value };
  }

  /* ---- header / footer ---- */
  $('stat-watch').textContent = D.watchlist_size;
  $('stat-board').textContent = D.board_size;
  $('stat-live').textContent = D.live_size;
  $('source').textContent = 'Source: ' + D.source + ' · Model ' + (D.model_version || '') + '.';
  $('global-mult').textContent = D.global_multiple.toFixed(4);
  $('model-ver').textContent = D.model_version || '';
  var multRows = Object.keys(D.category_multiples || {}).sort(function (a, b) { return D.category_multiples[b] - D.category_multiples[a]; })
    .map(function (c) { return '<tr><td>' + esc(c) + '</td><td class="num">' + D.category_multiples[c].toFixed(4) + '</td></tr>'; }).join('');
  $('mult-rows').innerHTML = multRows;

  /* ---- live tab ---- */
  $('live-rows').innerHTML = (D.live || []).map(function (r, i) {
    var ratio = r.tvl_usd ? (r.mcap_usd / r.tvl_usd) : null;
    return '<tr><td class="num">' + (i + 1) + '</td><td><strong>' + esc(r.name) + '</strong></td><td>' + esc(r.category) + '</td><td>' + esc(chains(r.chains)) + '</td><td class="num">' + money(r.tvl_usd) + '</td><td class="num">' + money(r.mcap_usd) + '</td><td class="num ' + (r.change_7d > 0 ? 'up' : r.change_7d < 0 ? 'down' : '') + '">' + pct(r.change_7d) + '</td><td class="num">' + (ratio == null ? '—' : ratio.toFixed(4)) + '</td></tr>';
  }).join('');

  /* ---- tabs ---- */
  var views = { board: 'view-board', live: 'view-live', model: 'view-model' };
  function show(view) {
    Object.keys(views).forEach(function (v) { $(views[v]).hidden = v !== view; });
    Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), function (b) {
      var on = b.getAttribute('data-view') === view;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), function (b) {
    b.addEventListener('click', function () { show(b.getAttribute('data-view')); });
  });

  /* ---- board: filters + sorting ---- */
  var cats = [], chs = [];
  D.rows.forEach(function (r) { if (cats.indexOf(r.category) < 0) cats.push(r.category); (r.chains || []).forEach(function (c) { if (chs.indexOf(c) < 0) chs.push(c); }); });
  cats.sort(); chs.sort();
  $('cat').innerHTML = '<option value="">All categories</option>' + cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
  $('chain').innerHTML = '<option value="">All chains</option>' + chs.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');

  var sortKey = 'rank', sortDir = 1;
  function filtered() {
    var q = $('q').value.trim().toLowerCase(), cat = $('cat').value, ch = $('chain').value, watch = $('watch').checked;
    var out = D.rows.filter(function (r) {
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      if (cat && r.category !== cat) return false;
      if (ch && !(r.chains || []).includes(ch)) return false;
      if (watch && r.tvl_usd < FLOOR) return false;
      return true;
    });
    out.sort(function (a, b) {
      var av = a[sortKey], bv = b[sortKey];
      if (av == null && bv == null) return 0;
      if (av == null) return 1; if (bv == null) return -1;
      if (typeof av === 'string') return av.localeCompare(bv) * sortDir;
      return (av - bv) * sortDir;
    });
    return out;
  }
  function render() {
    var rows = filtered();
    $('count').textContent = rows.length + ' of ' + D.rows.length + ' protocols';
    $('rows').innerHTML = rows.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '"><td class="num">' + r.rank + '</td><td><strong>' + esc(r.name) + '</strong></td><td>' + esc(r.category) + '</td><td>' + esc(chains(r.chains)) + '</td><td class="num">' + money(r.tvl_usd) + '</td><td class="num ' + (r.change_7d > 0 ? 'up' : r.change_7d < 0 ? 'down' : '') + '">' + pct(r.change_7d) + '</td><td class="num">' + age(r.age_days) + '</td><td class="num"><strong>' + money(r.implied_value_usd) + '</strong></td></tr>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('#board th button'), function (b) {
      b.classList.toggle('sorted', b.getAttribute('data-sort') === sortKey);
      b.textContent = b.textContent.replace(/ [▲▼]$/, '') + (b.getAttribute('data-sort') === sortKey ? (sortDir > 0 ? ' ▲' : ' ▼') : '');
    });
  }
  ['q', 'cat', 'chain', 'watch'].forEach(function (id) { $(id).addEventListener('input', render); $(id).addEventListener('change', render); });
  Array.prototype.forEach.call(document.querySelectorAll('#board th button'), function (b) {
    b.addEventListener('click', function () {
      var k = b.getAttribute('data-sort');
      if (k === sortKey) sortDir = -sortDir;
      else { sortKey = k; sortDir = (k === 'rank' || k === 'name' || k === 'category') ? 1 : -1; }
      render();
    });
  });
  $('rows').addEventListener('click', function (e) {
    var tr = e.target.closest('tr'); if (tr) openDetail(tr.getAttribute('data-slug'));
  });

  /* ---- detail view ---- */
  function openDetail(slug) {
    var row = null;
    D.rows.forEach(function (r) { if (r.slug === slug) row = r; });
    if (!row) return;
    show('board');
    var rc = recompute(row);
    var diff = rc.value - row.implied_value_usd;
    var match = Math.abs(diff) <= Math.max(1, row.implied_value_usd * 0.005);
    var steps = farmPlan(row);
    $('detail').hidden = false;
    $('detail').innerHTML =
      '<button type="button" class="close" id="detail-close">Close ×</button>' +
      '<h2>#' + row.rank + ' ' + esc(row.name) + '</h2>' +
      '<p class="meta">' + esc(row.category) + ' · ' + esc(chains(row.chains)) + ' · Token status: <strong>pre-token (records no token)</strong></p>' +
      '<dl class="grid">' +
      '<div><dt>TVL</dt><dd class="num">' + money(row.tvl_usd) + '</dd></div>' +
      '<div><dt>7-day change</dt><dd class="num">' + pct(row.change_7d) + '</dd></div>' +
      '<div><dt>Listed</dt><dd class="num">' + esc(row.listed_at || 'unknown') + '</dd></div>' +
      '<div><dt>Age</dt><dd class="num">' + age(row.age_days) + '</dd></div>' +
      '<div><dt>Implied value</dt><dd class="num">' + money(row.implied_value_usd) + '</dd></div>' +
      '</dl>' +
      '<h3>Model breakdown — recomputed from this protocol&rsquo;s own figures</h3>' +
      '<p class="math">TVL ' + full(row.tvl_usd) + ' × multiple ' + row.multiple.toFixed(4) + ' (' + esc(row.multiple_basis) + ')<br>' +
      '× growth multiplier ' + rc.growth.toFixed(4) + ' — 7d change ' + pct(row.change_7d) + ' clamped to ' + rc.clamped.toFixed(1) + '% (range ' + GF + '% … +' + GC + '%), 1 + (' + rc.clamped.toFixed(1) + ' ÷ 100) × ' + GW + '<br>' +
      '× maturity multiplier ' + rc.maturity.toFixed(4) + ' — age ' + (row.age_days == null ? 'unknown, treated as ' + UA + ' days' : row.age_days + ' days') + ': ' + MF + ' + min(age, ' + MD + ') ÷ ' + MD + ' × ' + MR + '<br>' +
      '= recomputed ' + full(rc.value) + '</p>' +
      '<p>Board figure: <strong class="num">' + full(row.implied_value_usd) + '</strong> — ' +
      (match ? '<span class="match">✓ matches the recomputed value</span>' : '<span class="mismatch">differs by ' + full(Math.abs(diff)) + ' (multiples shown rounded to 4 decimals)</span>') + '</p>' +
      '<h3>How to farm it — six steps</h3><ol>' +
      steps.map(function (s, i) { return '<li><b>Step ' + (i + 1) + '.</b> ' + esc(s) + '</li>'; }).join('') +
      '</ol>';
    $('detail-close').addEventListener('click', function () { $('detail').hidden = true; try { history.replaceState(null, '', '#'); } catch (e) {} });
    try { history.replaceState(null, '', '#detail=' + encodeURIComponent(slug)); } catch (e) {}
    if ($('detail').scrollIntoView) $('detail').scrollIntoView();
  }

  /* ---- deep links: #detail=<slug> and #filter=<category> ---- */
  render();
  var hash = location.hash || '';
  var m = hash.match(/#detail=([^&]+)/);
  var f = hash.match(/#filter=([^&]+)/);
  if (f) { var cat = decodeURIComponent(f[1]); if (cats.indexOf(cat) >= 0) { $('cat').value = cat; render(); } }
  if (m) openDetail(decodeURIComponent(m[1]));
})();
