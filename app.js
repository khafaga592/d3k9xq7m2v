/* Avento December field review — interactive, data-driven. No build step. */
(function () {
  'use strict';

  var D = window.DATA;
  var P = D.people, DAYS = D.days, LINES = D.lines;
  var COLS = ['pi','di','v','am','ph','pm','dur','ndur','s2','s5','ip','ipn','abs','act','vac','first','pl','op','ms'];

  /* ---------- index the cells ---------- */
  var CELLS = D.cells.map(function (r) {
    var o = {};
    COLS.forEach(function (c, i) { o[c] = r[i]; });
    return o;
  });
  var byPerson = {}, byDay = {};
  CELLS.forEach(function (c) {
    (byPerson[c.pi] = byPerson[c.pi] || []).push(c);
    (byDay[c.di] = byDay[c.di] || []).push(c);
  });

  /* ---------- state ---------- */
  var state = {
    from: 0,
    to: DAYS.length - 1,
    line: 'all',
    preset: 'all',
    stack: [{ v: 'home' }]
  };

  /* ---------- helpers ---------- */
  function nf(n) { return Math.round(n).toLocaleString('en-US'); }
  function n1(n) { return (Math.round(n * 10) / 10).toFixed(1); }
  function pct(n) { return Math.round(n) + '%'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (m) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]; }); }
  function hhmm(m) {
    if (!m) return '—';
    var h = Math.floor(m / 60), mi = Math.round(m % 60);
    return (h < 10 ? '0' : '') + h + ':' + (mi < 10 ? '0' : '') + mi;
  }
  function adh(a) { return a.pl >= 25 ? pct(a.pl ? 100 * a.op / a.pl : 0) : '—'; }
  function shortDate(di) {
    var p = DAYS[di].d.split('-');
    return p[2].replace(/^0/, '') + ' Dec';
  }
  function lineName(id) {
    for (var i = 0; i < LINES.length; i++) if (LINES[i].id === id) return LINES[i].name;
    return '—';
  }
  function inRange(di) { return di >= state.from && di <= state.to; }
  function lineOk(pi) { return state.line === 'all' || P[pi].l === state.line; }
  function scopeCells() {
    return CELLS.filter(function (c) { return inRange(c.di) && lineOk(c.pi); });
  }
  function scopePeople() {
    var out = [];
    for (var i = 0; i < P.length; i++) if (lineOk(i)) out.push(i);
    return out;
  }

  /* ---------- aggregation ---------- */
  function agg(cells) {
    var a = { v: 0, am: 0, ph: 0, pm: 0, dur: 0, ndur: 0, s2: 0, s5: 0, ip: 0, ipn: 0, abs: 0, act: 0, vac: 0, pl: 0, op: 0, ms: 0, first: 0, nfirst: 0, activeDays: 0, people: 0 };
    var ppl = {}, days = {};
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i];
      for (var k in a) if (k !== 'people' && k !== 'activeDays' && k !== 'first' && k !== 'nfirst') a[k] += c[k] || 0;
      if (c.v > 0) { ppl[c.pi] = 1; days[c.di] = 1; }
      if (c.pl > 0) ppl[c.pi] = 1;
      if (c.first) { a.first += c.first; a.nfirst++; }
    }
    a.people = Object.keys(ppl).length;
    a.activeDays = Object.keys(days).length;
    return a;
  }
  function pAgg(pi) { return agg((byPerson[pi] || []).filter(function (c) { return inRange(c.di); })); }

  /* ---------- metric registry ---------- */
  var M = {
    visits:    { label: 'Visits',            unit: '',      get: function (a) { return a.v; },                 f: nf,  note: function (a) { return a.activeDays + ' working days with visits'; } },
    planned:   { label: 'Planned calls',     unit: '',      get: function (a) { return a.pl; },                f: nf,  note: function (a) { return nf(a.op) + ' made · ' + nf(a.ms) + ' missed'; } },
    adherence: { label: 'Plan adherence',    unit: '%',     get: function (a) { return a.pl ? 100 * a.op / a.pl : 0; }, f: function (n) { return Math.round(n); }, note: function (a) { return nf(a.op) + ' of ' + nf(a.pl) + ' planned calls made'; } },
    delivered: { label: 'Plan delivered',    unit: '%',     get: function (a) { return a.pl ? 100 * a.v / a.pl : 0; }, f: function (n) { return Math.round(n); }, note: function (a) { return nf(a.v) + ' visits against ' + nf(a.pl) + ' planned calls'; } },
    onplan:    { label: 'On-plan visits',    unit: '',      get: function (a) { return a.op; },                f: nf,  note: function (a) { return pct(a.pl ? 100 * a.op / a.pl : 0) + ' of the plan'; } },
    offplan:   { label: 'Visits off plan',   unit: '',      get: function (a) { return a.v - a.op; },          f: nf,  note: function (a) { return pct(a.v ? 100 * (a.v - a.op) / a.v : 0) + ' of all visits'; } },
    missed:    { label: 'Planned calls missed', unit: '',   get: function (a) { return a.ms; },                f: nf,  note: function (a) { return pct(a.pl ? 100 * a.ms / a.pl : 0) + ' of the plan'; } },
    hospital:  { label: 'Hospital visits (AM)', unit: '',   get: function (a) { return a.am; },                f: nf,  note: function (a) { return pct(a.v ? 100 * a.am / a.v : 0) + ' of visits'; } },
    pharmacy:  { label: 'Pharmacy visits (PH)', unit: '',   get: function (a) { return a.ph; },                f: nf,  note: function (a) { return pct(a.v ? 100 * a.ph / a.v : 0) + ' of visits'; } },
    clinic:    { label: 'Clinic visits (PM)', unit: '',     get: function (a) { return a.pm; },                f: nf,  note: function (a) { return pct(a.v ? 100 * a.pm / a.v : 0) + ' of visits'; } },
    avgdur:    { label: 'Average visit',     unit: ' min',  get: function (a) { return a.ndur ? a.dur / a.ndur : 0; }, f: n1, note: function (a) { return nf(a.ndur) + ' visits timed'; } },
    short2:    { label: 'Visits of 2 minutes or less', unit: '', get: function (a) { return a.s2; },          f: nf,  note: function (a) { return pct(a.v ? 100 * a.s2 / a.v : 0) + ' of visits'; } },
    inplace:   { label: 'Checked in at the place', unit: '%', get: function (a) { return (a.ip + a.ipn) ? 100 * a.ip / (a.ip + a.ipn) : 0; }, f: function (n) { return Math.round(n); }, note: function (a) { return nf(a.ip) + ' of ' + nf(a.ip + a.ipn) + ' checked calls'; } },
    absence:   { label: 'Absence days',      unit: '',      get: function (a) { return a.abs; },               f: n1,  note: function () { return 'no visit and no activity that day'; } },
    firstvisit:{ label: 'Average first visit', unit: '',    get: function (a) { return a.nfirst ? a.first / a.nfirst : 0; }, f: hhmm, note: function (a) { return 'across ' + a.nfirst + ' rep-days'; } },
    people:    { label: 'People in scope',   unit: '',      get: function (a) { return a.people; },            f: nf,  note: function () { return '5 people excluded'; } }
  };

  /* ---------- render: shell ---------- */
  var view = document.getElementById('view');

  function renderChips() {
    var presets = [
      { id: 'all', label: '1–26 Dec', from: 0, to: DAYS.length - 1 },
      { id: 'first', label: '1–12 Dec', from: 0, to: idxOf('2026-12-12') },
      { id: 'second', label: '13–26 Dec', from: idxOf('2026-12-13'), to: DAYS.length - 1 },
      { id: 'custom', label: 'Custom' }
    ];
    document.getElementById('dateChips').innerHTML = presets.map(function (p) {
      return '<button class="chip' + (state.preset === p.id ? ' on' : '') + '" data-preset="' + p.id + '">' + p.label + '</button>';
    }).join('');
    document.getElementById('lineChips').innerHTML = [{ id: 'all', name: 'All lines' }].concat(LINES).map(function (l) {
      return '<button class="chip' + (state.line === l.id ? ' on' : '') + '" data-line="' + l.id + '">' + esc(l.short || l.name) + '</button>';
    }).join('');
    var cr = document.getElementById('customRange');
    if (state.preset === 'custom') cr.classList.add('show'); else cr.classList.remove('show');
    document.getElementById('dFrom').value = DAYS[state.from].d;
    document.getElementById('dTo').value = DAYS[state.to].d;
    var sc = document.getElementById('scope');
    sc.textContent = 'AVENTO · ' + shortDate(state.from).toUpperCase() + ' – ' + shortDate(state.to).toUpperCase() +
      (state.line === 'all' ? ' · ALL LINES' : ' · ' + lineName(state.line).toUpperCase());
  }
  function idxOf(d) { for (var i = 0; i < DAYS.length; i++) if (DAYS[i].d === d) return i; return 0; }

  /* ---------- views ---------- */
  function render() {
    renderChips();
    var top = state.stack[state.stack.length - 1];
    var tabs = document.querySelectorAll('#tabs button');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('on', (top.v === 'home' && tabs[i].dataset.tab === 'home') ||
        (top.v === 'people' && tabs[i].dataset.tab === 'people') ||
        (top.v === 'decisions' && tabs[i].dataset.tab === 'decisions'));
    }
    window.scrollTo(0, 0);
    if (top.v === 'home') view.innerHTML = vHome();
    else if (top.v === 'metric') view.innerHTML = vMetric(top.m, top.line);
    else if (top.v === 'person') view.innerHTML = vPerson(top.pi);
    else if (top.v === 'people') view.innerHTML = vPeople();
    else if (top.v === 'decisions') view.innerHTML = vDecisions();
    else if (top.v === 'exceptions') view.innerHTML = vExceptions(top.kind);
    else if (top.v === 'day') view.innerHTML = vDay(top.di);
    bind();
  }

  function backBtn() { return state.stack.length > 1 ? '<button class="back" data-act="back">‹ Back</button>' : ''; }

  function tile(m, big, cls) {
    var a = agg(scopeCells());
    var mm = M[m];
    if (m === 'people') a.people = scopePeople().length;
    var act = m === 'people' ? 'data-act="roster"' : 'data-act="metric" data-m="' + m + '"';
    return '<button class="tile" ' + act + '>' +
      '<span class="arrow">›</span>' +
      '<span class="lbl">' + esc(mm.label) + '</span>' +
      '<span class="num' + (cls || '') + '">' + mm.f(mm.get(a)) + '<span style="font-size:.5em;font-weight:600">' + mm.unit + '</span></span>' +
      '<span class="note">' + esc(mm.note(a)) + '</span></button>';
  }

  function vHome() {
    var a = agg(scopeCells());
    var onp = a.op, off = a.v - a.op, miss = a.ms;
    var planW = onp + miss || 1, visitW = onp + off || 1;
    var chart = '';
    for (var di = state.from; di <= state.to; di++) {
      var d = DAYS[di], c = (byDay[di] || []).filter(function (x) { return lineOk(x.pi); });
      var v = c.reduce(function (s, x) { return s + x.v; }, 0);
      var pl = c.reduce(function (s, x) { return s + x.pl; }, 0);
      var hpx = pl ? Math.max(2, Math.round(60 * v / Math.max(pl, 1))) : 2;
      chart += '<button data-act="day" data-di="' + di + '" title="' + d.d + '"><i style="height:' + hpx + 'px"></i></button>';
    }
    return '' +
      '<p class="msg">We are not visiting too little. <em>We are visiting something other than what we planned.</em></p>' +
      '<p class="sub">' + esc(shortDate(state.from)) + ' to ' + esc(shortDate(state.to)) + ' · ' + scopePeople().length + ' people · ' + nf(a.v) + ' visits recorded in Live Rep</p>' +

      '<div class="tiles">' + tile('visits', 0, ' o') + tile('planned') + tile('delivered', 0, ' o') + tile('people') + '</div>' +

      '<div class="segwrap">' +
        '<div class="legend" style="margin:0 0 7px">The ' + nf(a.pl) + ' planned calls</div>' +
        '<div class="seg">' +
          '<button class="a" style="flex:' + onp + '" data-act="metric" data-m="onplan">' + nf(onp) + ' made</button>' +
          '<button class="b" style="flex:' + miss + '" data-act="metric" data-m="missed">' + nf(miss) + ' missed</button>' +
        '</div>' +
        '<div class="legend" style="margin:0 0 7px;margin-top:16px">The ' + nf(a.v) + ' visits made</div>' +
        '<div class="seg">' +
          '<button class="a" style="flex:' + onp + '" data-act="metric" data-m="onplan">' + nf(onp) + ' on plan</button>' +
          '<button class="c" style="flex:' + off + '" data-act="metric" data-m="offplan">' + nf(off) + ' outside</button>' +
        '</div>' +
      '</div>' +

      '<div class="sect">What sits behind the totals</div>' +
      '<div class="rows">' + row('hospital') + row('pharmacy') + row('clinic') + row('short2') + row('avgdur') + row('inplace') + row('absence') + row('firstvisit') + '</div>' +

      '<div class="sect">Visits by working day · tap a bar</div>' +
      '<div class="chart">' + chart + '</div>' +
      '<div class="chartx"><span>' + esc(shortDate(state.from)) + '</span><span>' + esc(shortDate(Math.round((state.from + state.to) / 2))) + '</span><span>' + esc(shortDate(state.to)) + '</span></div>' +

      '<p class="note">Source: Live Rep CRM, Visit List and Cycle Planning Details, 1–26 December 2026. ' +
      '22 people in scope; Tamer Afifi, Ibrahim Abdallah, Mohamed Abdallah, Abdullah Khafaga and Ahmed Samir excluded. ' +
      'Zero-visit days (3, 10 and 17 December) are not read as performance: they may be holidays or a records gap. ' +
      'Absence means no visit and no activity was entered, not an accusation.</p>';
  }

  function row(m) {
    var a = agg(scopeCells()), mm = M[m];
    var v = mm.get(a), max = 0;
    // bar relative to a sensible ceiling per metric
    var ceil = { hospital: a.v || 1, pharmacy: a.v || 1, clinic: a.v || 1, short2: a.v || 1, absence: 60, avgdur: 40, inplace: 100, firstvisit: 1440 }[m];
    var frac = Math.max(0.03, Math.min(1, v / (ceil || 1)));
    if (m === 'firstvisit') frac = Math.max(0.03, Math.min(1, v / 1440));
    return '<button class="row" data-act="metric" data-m="' + m + '">' +
      '<span class="rl"><span class="rn">' + esc(mm.label) + '</span><span class="rs">' + esc(mm.note(a)) + '</span>' +
      '<span class="minibar"><i class="' + (m === 'short2' || m === 'absence' ? 'o' : '') + '" style="width:' + (frac * 100).toFixed(1) + '%"></i></span></span>' +
      '<span class="rv">' + mm.f(v) + mm.unit + '</span><span class="chev">›</span></button>';
  }

  function vMetric(m, lineId) {
    var mm = M[m];
    var pool = CELLS.filter(function (c) { return inRange(c.di) && (lineId ? P[c.pi].l === lineId : lineOk(c.pi)); });
    var a = agg(pool);
    var head = '<h1 class="title">' + esc(mm.label) + '</h1>' +
      '<div class="big">' + mm.f(mm.get(a)) + '<span style="font-size:.42em;font-weight:600">' + mm.unit + '</span></div>' +
      '<p class="cap">' + esc(mm.note(a)) + (lineId ? ' · ' + esc(lineName(lineId)) + ' line' : '') + '</p>';
    var coverageNote = m === 'hospital' ?
      '<p class="cap">Whole month, all lines: the median first hospital (AM) visit is 10:57, and 216 of 258 timed AM visits start before noon. The team reaches hospitals in the morning; the gap is how many, not when.</p>' : '';

    // by line
    var lineRows = '';
    if (!lineId) {
      var totals = LINES.map(function (l) {
        return agg(pool.filter(function (c) { return P[c.pi].l === l.id; }));
      });
      var maxV = Math.max.apply(null, totals.map(function (t) { return mm.get(t) || 0; })) || 1;
      lineRows = LINES.map(function (l, i) {
        var t = totals[i], val = mm.get(t);
        return '<button class="row" data-act="linemetric" data-m="' + m + '" data-line="' + l.id + '">' +
          '<span class="rl"><span class="rn">' + esc(l.name) + '</span>' +
          '<span class="rs">' + nf(t.v) + ' visits · ' + nf(t.op) + ' of ' + nf(t.pl) + ' planned made · ' + pct(t.pl ? 100 * t.op / t.pl : 0) + '</span>' +
          '<span class="minibar"><i style="width:' + Math.max(2, 100 * val / maxV).toFixed(1) + '%"></i></span></span>' +
          '<span class="rv">' + mm.f(val) + mm.unit + '</span><span class="chev">›</span></button>';
      }).join('');
    }

    // by person
    var pool = lineId ? P.map(function (p, i) { return i; }).filter(function (i) { return P[i].l === lineId; }) : scopePeople();
    var rows = pool.map(function (pi) { return { pi: pi, a: pAgg(pi) }; })
      .filter(function (x) { return x.a.v > 0 || x.a.pl > 0 || x.a.abs > 0; })
      .sort(function (x, y) { return mm.get(y.a) - mm.get(x.a); });
    var maxP = rows.length ? Math.max.apply(null, rows.map(function (x) { return mm.get(x.a) || 0; })) || 1 : 1;
    var personRows = rows.map(function (x) {
      var val = mm.get(x.a);
      return '<button class="row" data-act="person" data-pi="' + x.pi + '">' +
        '<span class="rl"><span class="rn">' + esc(P[x.pi].n) + '</span>' +
        '<span class="rs">' + esc(lineName(P[x.pi].l)) + ' · ' + nf(x.a.v) + ' visits · ' + nf(x.a.op) + ' of ' + nf(x.a.pl) + ' planned made · ' + adh(x.a) + '</span>' +
        '<span class="minibar"><i style="width:' + Math.max(2, 100 * val / maxP).toFixed(1) + '%"></i></span></span>' +
        '<span class="rv">' + mm.f(val) + mm.unit + '</span><span class="chev">›</span></button>';
    }).join('');

    return backBtn() + head + coverageNote +
      (lineRows ? '<div class="sect">By line</div><div class="rows">' + lineRows + '</div>' : '') +
      '<div class="sect">By person · ' + rows.length + '</div><div class="rows">' + personRows + '</div>';
  }

  function vPerson(pi) {
    var p = P[pi], a = pAgg(pi);
    var days = (byPerson[pi] || []).filter(function (c) { return inRange(c.di); })
      .sort(function (x, y) { return x.di - y.di; });
    var dayRows = days.map(function (c) {
      var d = DAYS[c.di];
      return '<div class="day" data-day="' + c.di + '">' +
        '<button class="dayhead" data-act="toggle">' +
          '<span class="dd"><b>' + shortDate(c.di) + '</b><span>' + d.wd.slice(0, 3) + '</span></span>' +
          '<span class="nums"><span><b>' + c.v + '</b> visits</span><span><b>' + c.pl + '</b> planned</span>' +
          (c.abs ? '<span><b>' + n1(c.abs) + '</b> absent</span>' : '') + '</span>' +
          '<span class="chev">›</span>' +
        '</button>' +
        '<div class="daybody">' +
          '<b>' + c.v + '</b> visits · <b>' + c.op + '</b> on plan · <b>' + (c.v - c.op) + '</b> outside the plan · <b>' + c.ms + '</b> planned calls missed<br>' +
          (c.v ? 'Hospital <b>' + c.am + '</b> · Pharmacy <b>' + c.ph + '</b> · Clinic <b>' + c.pm + '</b><br>' +
                 'Visit of 2 min or less <b>' + c.s2 + '</b> · average <b>' + n1(c.ndur ? c.dur / c.ndur : 0) + ' min</b> · first visit <b>' + hhmm(c.first) + '</b>' : 'No visits recorded this day.') +
          (c.abs ? '<br>Absence recorded: <b>' + n1(c.abs) + '</b> day' + (c.abs === 1 ? '' : 's') : '') +
          (c.act ? '<br>Activity logged: <b>' + c.act + '</b>' : '') +
        '</div></div>';
    }).join('');

    return backBtn() +
      '<p class="kicker">' + esc(lineName(p.l)) + ' line' + (p.m ? ' · reports to ' + esc(p.m) : '') + '</p>' +
      '<h1 class="title">' + esc(p.n) + '</h1>' +
      '<div class="big small">' + (a.pl >= 25 ? pct(100 * a.op / a.pl) : '—') + '<span style="font-size:.42em;font-weight:600"> planned calls made</span></div>' +
      '<p class="cap">' + (a.pl >= 25 ? '' : 'Carries almost no plan this month, so adherence is not meaningful. ') + nf(a.v) + ' visits against ' + nf(a.pl) + ' planned calls (' + pct(a.pl ? 100 * a.v / a.pl : 0) + ' of the plan volume) · ' + nf(a.op) + ' on plan · ' + nf(a.ms) + ' missed · ' + nf(a.v - a.op) + ' outside the plan</p>' +
      '<div class="grid2">' +
        stat('Visits', nf(a.v)) + stat('Planned', nf(a.pl)) + stat('Missed', nf(a.ms), 'o') + stat('Outside plan', nf(a.v - a.op)) +
        stat('Hospital', nf(a.am)) + stat('2 min or less', nf(a.s2), 'o') + stat('Average visit', n1(a.ndur ? a.dur / a.ndur : 0) + ' min') +
        stat('Absence days', n1(a.abs), 'o') + stat('Active days', nf(a.activeDays)) +
      '</div>' +
      '<div class="sect">Their days · tap one</div><div class="days">' + (dayRows || '<p class="cap">No days in this range.</p>') + '</div>';
  }
  function stat(t, n, cls) { return '<div class="stat"><div class="n ' + (cls || '') + '">' + n + '</div><div class="t">' + esc(t) + '</div></div>'; }

  function vPeople() {
    var rows = scopePeople().map(function (pi) { return { pi: pi, a: pAgg(pi) }; })
      .sort(function (x, y) { return y.a.v - x.a.v; });
    var body = rows.map(function (x) {
      var adh = x.a.pl ? 100 * x.a.op / x.a.pl : 0;
      return '<button class="row" data-act="person" data-pi="' + x.pi + '">' +
        '<span class="rl"><span class="rn">' + esc(P[x.pi].n) + '</span>' +
        '<span class="rs">' + esc(lineName(P[x.pi].l)) + ' · ' + nf(x.a.v) + ' visits · ' + nf(x.a.pl) + ' planned · ' + (x.a.abs ? n1(x.a.abs) + ' absent' : 'no absence') + '</span>' +
        '<span class="minibar"><i class="' + (adh < 80 ? 'o' : '') + '" style="width:' + Math.max(1, Math.min(100, adh)).toFixed(1) + '%"></i></span></span>' +
        '<span class="rv">' + (x.a.pl >= 25 ? pct(adh) : '—') + '</span><span class="chev">›</span></button>';
    }).join('');
    return backBtn() + '<h1 class="title">The 22 people</h1>' +
      '<p class="cap">Sorted by visits. The bar is planned calls made against planned calls; orange is below 80%.</p>' +
      '<div class="rows">' + body + '</div>';
  }

  function vDecisions() {
    var a = agg(scopeCells());
    var overall = a.pl ? 100 * a.op / a.pl : 0;
    var lineRows = LINES.map(function (l) {
      var t = agg(scopeCells().filter(function (c) { return P[c.pi].l === l.id; }));
      var adh = t.pl ? 100 * t.op / t.pl : 0;
      var ok = adh >= 80;
      return '<div class="linebar">' +
        '<span class="ln">' + esc(l.name) + '</span>' +
        '<span class="track"><i class="' + (ok ? '' : 'low') + '" style="width:' + Math.min(100, adh).toFixed(1) + '%"></i><em></em></span>' +
        '<span class="lv">' + pct(adh) + '</span>' +
        '<span class="flag ' + (ok ? '' : 'bad') + '">' + (ok ? 'at 80' : 'below') + '</span></div>';
    }).join('');
    var okCount = LINES.filter(function (l) {
      var t = agg(scopeCells().filter(function (c) { return P[c.pi].l === l.id; }));
      return (t.pl ? 100 * t.op / t.pl : 0) >= 80;
    }).length;

    var exc = [
      { k: 'missed', n: a.ms, t: 'planned calls missed' },
      { k: 'offplan', n: a.v - a.op, t: 'visits outside the plan' },
      { k: 'short2', n: a.s2, t: 'visits of 2 minutes or less' }
    ];
    var excRows = exc.map(function (e) {
      var top = scopePeople().map(function (pi) { return { pi: pi, a: pAgg(pi) }; })
        .map(function (x) { return { n: P[x.pi].n, v: e.k === 'missed' ? x.a.ms : e.k === 'offplan' ? x.a.v - x.a.op : x.a.s2 }; })
        .sort(function (x, y) { return y.v - x.v; }).slice(0, 3);
      return '<button class="row" data-act="exceptions" data-kind="' + e.k + '">' +
        '<span class="rl"><span class="rn">' + nf(e.n) + ' ' + esc(e.t) + '</span>' +
        '<span class="rs">' + top.map(function (x) { return esc(x.n) + ' ' + x.v; }).join(' · ') + '</span></span>' +
        '<span class="chev">›</span></button>';
    }).join('');

    return '<h1 class="title">Two decisions</h1>' +
      '<p class="cap">The numbers below move with the date and line filters at the top.</p>' +
      '<div class="card"><div class="num">Decision 01</div>' +
        '<h3>Minimum 80% plan adherence</h3>' +
        '<div class="big small" style="margin-top:8px">' + pct(overall) + '</div>' +
        '<p>Planned calls made against planned calls, this filter: ' + nf(a.op) + ' of ' + nf(a.pl) + '. ' + okCount + ' of ' + LINES.length + ' lines are at or above 80%.</p>' +
        '<div style="margin-top:12px">' + lineRows + '</div>' +
        '<p style="font-size:11px;opacity:.8">The white line on each bar is the 80% target.</p>' +
      '</div>' +
      '<div class="card"><div class="num">Decision 02</div>' +
        '<h3>Review the exceptions, not the totals</h3>' +
        '<p>Every one of these has a name and a day behind it. Tap to open the list.</p>' +
        '<div class="rows" style="margin-top:10px;border-top:0">' + excRows + '</div>' +
      '</div>' +
      '<p class="note">Measured from Live Rep. Adherence is visits divided by planned calls. Exceptions are counted for the same filter as the headline.</p>';
  }

  function vExceptions(kind) {
    var label = kind === 'missed' ? 'Planned calls missed' : kind === 'offplan' ? 'Visits outside the plan' : 'Visits of 2 minutes or less';
    var rows = scopePeople().map(function (pi) {
      var a = pAgg(pi);
      return { pi: pi, v: kind === 'missed' ? a.ms : kind === 'offplan' ? a.v - a.op : a.s2, a: a };
    }).filter(function (x) { return x.v > 0; }).sort(function (x, y) { return y.v - x.v; });
    var total = rows.reduce(function (s, x) { return s + x.v; }, 0);
    var max = rows.length ? rows[0].v : 1;
    var body = rows.map(function (x) {
      return '<button class="row" data-act="person" data-pi="' + x.pi + '">' +
        '<span class="rl"><span class="rn">' + esc(P[x.pi].n) + '</span>' +
        '<span class="rs">' + esc(lineName(P[x.pi].l)) + ' · ' + nf(x.a.v) + ' visits · ' + nf(x.a.pl) + ' planned</span>' +
        '<span class="minibar"><i class="o" style="width:' + Math.max(2, 100 * x.v / max).toFixed(1) + '%"></i></span></span>' +
        '<span class="rv o">' + nf(x.v) + '</span><span class="chev">›</span></button>';
    }).join('');
    return backBtn() + '<h1 class="title">' + esc(label) + '</h1>' +
      '<div class="big small">' + nf(total) + '</div>' +
      '<p class="cap">By person, this filter. Tap a name for their month and their days.</p>' +
      '<div class="rows">' + body + '</div>';
  }

  function vDay(di) {
    var d = DAYS[di];
    var cells = (byDay[di] || []).filter(function (c) { return lineOk(c.pi); });
    var a = agg(cells);
    var rows = cells.filter(function (c) { return c.v > 0; }).sort(function (x, y) { return y.v - x.v; })
      .map(function (c) {
        return '<button class="row" data-act="person" data-pi="' + c.pi + '">' +
          '<span class="rl"><span class="rn">' + esc(P[c.pi].n) + '</span>' +
          '<span class="rs">' + esc(lineName(P[c.pi].l)) + ' · ' + c.op + ' on plan · ' + (c.v - c.op) + ' outside · ' + c.s2 + ' of 2 min or less</span></span>' +
          '<span class="rv">' + c.v + '</span><span class="chev">›</span></button>';
      }).join('');
    return backBtn() + '<p class="kicker">' + d.wd + '</p>' +
      '<h1 class="title">' + shortDate(di) + ' 2026</h1>' +
      '<div class="big">' + nf(a.v) + '<span style="font-size:.4em;font-weight:600"> visits</span></div>' +
      '<p class="cap">' + nf(a.pl) + ' planned · ' + nf(a.op) + ' on plan · ' + nf(a.ms) + ' missed · hospital ' + a.am + ' · pharmacy ' + a.ph + ' · clinic ' + a.pm + '</p>' +
      '<div class="grid2">' + stat('Visits', nf(a.v)) + stat('Planned', nf(a.pl)) + stat('2 min or less', nf(a.s2), 'o') + stat('Absent', n1(a.abs)) + '</div>' +
      '<div class="sect">Who visited</div><div class="rows">' + (rows || '<p class="cap">No visits recorded on this day.</p>') + '</div>';
  }

  /* ---------- events ---------- */
  function bind() {
    var acts = view.querySelectorAll('[data-act]');
    for (var i = 0; i < acts.length; i++) {
      acts[i].addEventListener('click', function (e) {
        var t = e.currentTarget, act = t.dataset.act;
        if (act === 'metric') { state.stack.push({ v: 'metric', m: t.dataset.m }); render(); }
        else if (act === 'roster') { state.stack.push({ v: 'people' }); render(); }
        else if (act === 'linemetric') { state.stack.push({ v: 'metric', m: t.dataset.m, line: t.dataset.line }); render(); }
        else if (act === 'person') { state.stack.push({ v: 'person', pi: +t.dataset.pi }); render(); }
        else if (act === 'exceptions') { state.stack.push({ v: 'exceptions', kind: t.dataset.kind }); render(); }
        else if (act === 'day') { state.stack.push({ v: 'day', di: +t.dataset.di }); render(); }
        else if (act === 'back') { if (state.stack.length > 1) state.stack.pop(); render(); }
        else if (act === 'toggle') {
          var day = t.parentNode; day.classList.toggle('open');
        }
      });
    }
  }

  document.getElementById('dateChips').addEventListener('click', function (e) {
    var b = e.target.closest('[data-preset]'); if (!b) return;
    var id = b.dataset.preset;
    state.preset = id;
    if (id === 'all') { state.from = 0; state.to = DAYS.length - 1; }
    else if (id === 'first') { state.from = 0; state.to = idxOf('2026-12-12'); }
    else if (id === 'second') { state.from = idxOf('2026-12-13'); state.to = DAYS.length - 1; }
    else {
      var f = idxOf(document.getElementById('dFrom').value || DAYS[0].d);
      var t2 = idxOf(document.getElementById('dTo').value || DAYS[DAYS.length - 1].d);
      state.from = Math.min(f, t2); state.to = Math.max(f, t2);
    }
    render();
  });
  document.getElementById('lineChips').addEventListener('click', function (e) {
    var b = e.target.closest('[data-line]'); if (!b) return;
    state.line = b.dataset.line; render();
  });
  ['dFrom', 'dTo'].forEach(function (id) {
    document.getElementById(id).addEventListener('change', function () {
      state.preset = 'custom';
      var f = idxOf(document.getElementById('dFrom').value);
      var t = idxOf(document.getElementById('dTo').value);
      state.from = Math.min(f, t); state.to = Math.max(f, t);
      render();
    });
  });
  document.getElementById('reset').addEventListener('click', function () {
    state.from = 0; state.to = DAYS.length - 1; state.line = 'all'; state.preset = 'all';
    state.stack = [{ v: 'home' }]; render();
  });
  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      var tab = b.dataset.tab;
      state.stack = [{ v: tab === 'home' ? 'home' : tab }];
      render();
    });
  });

  render();

  /* ---------- offline ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
