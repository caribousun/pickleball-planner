/* Pickleball Practice Planner — app logic.
   All content and pure logic live in planner.js (window.Pickleball).
   This file owns storage, rendering, and events. Every string that
   came from the user (typed, or imported from a backup file) is
   rendered through Pickleball.escapeHtml — imported markup is inert. */
(function () {
  'use strict';
  var P = window.Pickleball;
  var LS_KEY = 'pickleball-planner-v1';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return P.escapeHtml(s); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  var record = load();

  function load() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return P.blankRecord();
      var parsed = JSON.parse(raw);
      if (!P.validateRecordShape(parsed)) return P.blankRecord();
      return P.normalizeRecord(parsed);
    } catch (e) { return P.blankRecord(); }
  }

  function save() {
    var el = $('save-status');
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(record));
      if (el) { el.textContent = 'Saved on this device'; el.classList.remove('warn'); }
    } catch (e) {
      if (el) {
        el.textContent = 'Could not save — browser storage is full or blocked. Export a backup now.';
        el.classList.add('warn');
      }
    }
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  }

  function hasData() {
    return record.sessions.length > 0 || record.matches.length > 0 ||
      record.assessments.length > 0 || record.goals.length > 0 ||
      record.planned !== null || record.profile.name !== '';
  }

  /* ---------------- tiers ---------------- */
  function currentTier() { return P.normalizeTier(record.profile && record.profile.tier); }

  var tierOptionsHtml = P.TIERS.map(function (t) {
    return '<option value="' + t.id + '">' + esc(t.name) + '</option>';
  }).join('');

  function syncTierUI() {
    var tier = currentTier();
    var t = P.tierById(tier);
    ['pr-tier', 'a-tier'].forEach(function (id) {
      var sel = $(id);
      if (sel) sel.value = tier;
    });
    ['pr-tier-blurb', 'a-tier-blurb'].forEach(function (id) {
      var el = $(id);
      if (el && t) el.textContent = t.blurb;
    });
  }

  function setTier(tierId) {
    record.profile.tier = P.normalizeTier(tierId);
    save(); render();
    toast('Standards tier set to ' + P.tierById(record.profile.tier).name + '.');
  }

  /* ---------------- drill block editor (shared) ---------------- */
  var drillOptionsHtml = (function () {
    var html = '';
    P.FAMILIES.forEach(function (f) {
      html += '<optgroup label="' + esc(f.name) + '">';
      P.drillsInFamily(f.id).forEach(function (d) {
        html += '<option value="' + d.id + '">' + esc(d.id.slice(1) + '. ' + d.name) + '</option>';
      });
      html += '</optgroup>';
    });
    return html;
  })();

  function makeBlockEditor(container, opts) {
    var withScore = !!(opts && opts.withScore);
    var onChange = (opts && opts.onChange) || function () {};

    function addRow(block) {
      var row = document.createElement('div');
      row.className = 'block-row' + (withScore ? '' : ' no-score');
      row.innerHTML =
        '<label>Drill <select class="b-drill">' + drillOptionsHtml + '</select></label>' +
        '<label>Minutes <input class="b-minutes" type="number" min="1" max="240" step="1" inputmode="numeric" value="10"></label>' +
        (withScore ? '<label class="score-wrap">Score / result <input class="b-score" type="text" placeholder="e.g. 24 in a row" autocomplete="off"></label>' : '') +
        '<button type="button" class="btn btn-ghost btn-sm b-remove" aria-label="Remove block">&times;</button>';
      if (block) {
        row.querySelector('.b-drill').value = block.drillId || 'd1';
        row.querySelector('.b-minutes').value = block.minutes || 10;
        if (withScore) row.querySelector('.b-score').value = block.score || '';
      }
      row.querySelector('.b-remove').addEventListener('click', function () { row.remove(); onChange(); });
      row.addEventListener('input', onChange);
      row.addEventListener('change', onChange);
      container.appendChild(row);
      onChange();
    }

    function getBlocks() {
      var out = [];
      container.querySelectorAll('.block-row').forEach(function (row) {
        var b = {
          drillId: row.querySelector('.b-drill').value,
          minutes: P.coerceMinutes(row.querySelector('.b-minutes').value)
        };
        if (withScore) b.score = row.querySelector('.b-score').value.trim();
        out.push(b);
      });
      return out;
    }

    function setBlocks(blocks) {
      container.innerHTML = '';
      (blocks && blocks.length ? blocks : [null]).forEach(addRow);
    }

    return { addRow: addRow, getBlocks: getBlocks, setBlocks: setBlocks };
  }

  /* ---------------- dashboard ---------------- */
  function fmtDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso || '';
    var names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var p = iso.split('-');
    return names[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0];
  }

  function renderDashboard() {
    var empty = !hasData();
    $('dash-empty').hidden = !empty;
    $('dash-body').hidden = empty;
    renderBackupLine();
    if (empty) return;
    var agg = P.aggregateLog(record.sessions);
    $('dash-sessions').textContent = agg.count;
    $('dash-minutes').textContent = agg.totalMinutes;
    $('dash-week').textContent = P.weekMinutes(record.sessions, todayISO());
    var ms = P.matchStats(record.matches);
    $('dash-matches').textContent = ms.played ? ms.wins + 'W – ' + ms.losses + 'L' : '—';
    var latest = record.assessments[record.assessments.length - 1];
    if (latest) {
      var sum = P.assessmentSummary(latest.scores);
      $('dash-skill').textContent = sum.average !== null ? sum.average.toFixed(1) : '—';
      $('dash-weak').textContent = sum.lowest.length ? sum.lowest[0].skill + ' (' + sum.lowest[0].score + ')' : '—';
    } else {
      $('dash-skill').textContent = '—';
      $('dash-weak').textContent = '—';
    }
    var topFam = null, topMin = 0;
    P.FAMILIES.forEach(function (f) {
      if (agg.byFamily[f.id] > topMin) { topMin = agg.byFamily[f.id]; topFam = f; }
    });
    $('dash-family').textContent = topFam
      ? 'Most practiced family: ' + topFam.name + ' (' + topMin + ' minutes).'
      : '';
    $('dash-next').textContent = record.planned
      ? 'Next planned session: ' + fmtDate(record.planned.date) +
        (record.planned.focus ? ' — ' + record.planned.focus : '') +
        ' (' + P.sessionMinutes(record.planned.blocks) + ' minutes).'
      : 'No session planned. Build one below — future you says thanks.';
  }

  function renderBackupLine() {
    var el = $('dash-backup-line');
    if (!el) return;
    el.textContent = record.lastBackupAt
      ? 'Last backup: ' + fmtDate(record.lastBackupAt.slice(0, 10)) + '.'
      : 'No backup yet — your planner lives only in this browser.';
  }

  /* ---------------- trends ----------------
     Inline SVG charts built from planner.js series. Axes are honest:
     the skill line is pinned to the real 1–5 scale, bars start at 0,
     and every point/bar is labelled with its value. */
  function shortDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso || '';
    var names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var p = iso.split('-');
    return names[+p[1] - 1] + ' ' + (+p[2]);
  }

  function lineChartSVG(points, yMin, yMax, color) {
    var W = 340, H = 190, L = 30, R = 10, T = 14, B = 26;
    var iw = W - L - R, ih = H - T - B;
    function X(i) { return L + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw); }
    function Y(v) { return T + (1 - (v - yMin) / (yMax - yMin)) * ih; }
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Line chart">';
    for (var gv = yMin; gv <= yMax; gv += 1) {
      s += '<line x1="' + L + '" y1="' + Y(gv) + '" x2="' + (W - R) + '" y2="' + Y(gv) + '" class="chart-grid"/>' +
        '<text x="' + (L - 5) + '" y="' + (Y(gv) + 3) + '" class="chart-axis" text-anchor="end">' + gv + '</text>';
    }
    s += '<polyline fill="none" stroke="' + color + '" stroke-width="2.5" points="' +
      points.map(function (p, i) { return X(i).toFixed(1) + ',' + Y(p.y).toFixed(1); }).join(' ') + '"/>';
    points.forEach(function (p, i) {
      var lx = Math.max(26, Math.min(W - 26, X(i))); // keep date labels inside the viewBox
      var vx = Math.max(L + 12, Math.min(W - 12, X(i))); // keep value labels clear of the y-axis labels
      s += '<circle cx="' + X(i) + '" cy="' + Y(p.y) + '" r="4" fill="' + color + '"/>' +
        '<text x="' + vx + '" y="' + (Y(p.y) - 8) + '" class="chart-val" text-anchor="middle">' + p.label + '</text>' +
        '<text x="' + lx + '" y="' + (H - 8) + '" class="chart-axis" text-anchor="middle">' + esc(shortDate(p.x)) + '</text>';
    });
    return s + '</svg>';
  }

  function barChartSVG(bars, color) {
    var W = 340, H = 190, L = 30, R = 10, T = 16, B = 26;
    var iw = W - L - R, ih = H - T - B;
    var max = Math.max.apply(null, bars.map(function (b) { return b.y; }).concat([1]));
    var slot = iw / bars.length, bw = Math.min(44, slot * 0.58);
    function Y(v) { return T + (1 - v / max) * ih; }
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Bar chart">';
    [0, 0.5, 1].forEach(function (f) {
      var v = Math.round(max * f);
      s += '<line x1="' + L + '" y1="' + Y(v) + '" x2="' + (W - R) + '" y2="' + Y(v) + '" class="chart-grid"/>' +
        '<text x="' + (L - 5) + '" y="' + (Y(v) + 3) + '" class="chart-axis" text-anchor="end">' + v + '</text>';
    });
    bars.forEach(function (b, i) {
      var cx = L + slot * i + slot / 2;
      s += '<rect x="' + (cx - bw / 2) + '" y="' + Y(b.y) + '" width="' + bw + '" height="' + (T + ih - Y(b.y)) + '" rx="3" fill="' + color + '"/>' +
        '<text x="' + cx + '" y="' + (Y(b.y) - 5) + '" class="chart-val" text-anchor="middle">' + b.y + '</text>' +
        '<text x="' + Math.max(26, Math.min(W - 26, cx)) + '" y="' + (H - 8) + '" class="chart-axis" text-anchor="middle">' + esc(b.xlabel) + '</text>';
    });
    return s + '</svg>';
  }

  function groupedBarSVG(groups) {
    var W = 340, H = 190, L = 30, R = 10, T = 22, B = 26;
    var iw = W - L - R, ih = H - T - B;
    var max = 1;
    groups.forEach(function (g) { max = Math.max(max, g.a, g.b); });
    var slot = iw / groups.length, bw = Math.min(20, slot * 0.3);
    function Y(v) { return T + (1 - v / max) * ih; }
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grouped bar chart">' +
      '<rect x="' + L + '" y="2" width="10" height="10" fill="#1e7a4f"/><text x="' + (L + 14) + '" y="11" class="chart-axis">For</text>' +
      '<rect x="' + (L + 52) + '" y="2" width="10" height="10" fill="#e63b2e"/><text x="' + (L + 66) + '" y="11" class="chart-axis">Against</text>';
    [0, 1].forEach(function (f) {
      var v = Math.round(max * f);
      s += '<line x1="' + L + '" y1="' + Y(v) + '" x2="' + (W - R) + '" y2="' + Y(v) + '" class="chart-grid"/>' +
        '<text x="' + (L - 5) + '" y="' + (Y(v) + 3) + '" class="chart-axis" text-anchor="end">' + v + '</text>';
    });
    groups.forEach(function (g, i) {
      var cx = L + slot * i + slot / 2;
      s += '<rect x="' + (cx - bw - 1) + '" y="' + Y(g.a) + '" width="' + bw + '" height="' + (T + ih - Y(g.a)) + '" fill="#1e7a4f"/>' +
        '<rect x="' + (cx + 1) + '" y="' + Y(g.b) + '" width="' + bw + '" height="' + (T + ih - Y(g.b)) + '" fill="#e63b2e"/>' +
        '<text x="' + (cx - bw / 2 - 1) + '" y="' + (Y(g.a) - 4) + '" class="chart-val" text-anchor="middle">' + g.a + '</text>' +
        '<text x="' + (cx + bw / 2 + 1) + '" y="' + (Y(g.b) - 4) + '" class="chart-val" text-anchor="middle">' + g.b + '</text>' +
        '<text x="' + Math.max(26, Math.min(W - 26, cx)) + '" y="' + (H - 8) + '" class="chart-axis" text-anchor="middle">' + esc(g.xlabel) + '</text>';
    });
    return s + '</svg>';
  }

  function trendEmpty(msg) { return '<p class="empty-state trend-empty">' + esc(msg) + '</p>'; }

  function renderTrends() {
    var sk = P.skillTrend(record.assessments);
    $('trend-skill').innerHTML = sk.length >= 2
      ? lineChartSVG(sk.map(function (p) { return { x: p.date, y: p.average, label: p.average.toFixed(1) }; }), 1, 5, '#c22a20')
      : trendEmpty('Save two assessments and your skill average becomes a line you can read at a glance.');
    var wm = P.weeklyMinutesTrend(record.sessions, todayISO());
    $('trend-minutes').innerHTML = wm.length >= 2
      ? barChartSVG(wm.map(function (w) { return { y: w.minutes, xlabel: shortDate(w.weekStart) }; }), '#12263f')
      : trendEmpty('Log practice sessions in two different weeks and your weekly minutes chart appears here.');
    var mp = P.matchPointsTrend(record.matches);
    $('trend-matches').innerHTML = mp.length >= 2
      ? groupedBarSVG(mp.map(function (m) { return { a: m.pointsFor, b: m.pointsAgainst, xlabel: shortDate(m.date) }; }))
      : trendEmpty('Log two matches and your points for and against appear here, side by side.');
  }

  /* ---------------- session planner ---------------- */
  var planBlocks = makeBlockEditor($('p-blocks'), {
    withScore: false,
    onChange: function () { $('p-total').textContent = P.sessionMinutes(planBlocks.getBlocks()); }
  });

  function renderPlanWarmups(checked) {
    var wrap = $('p-warmups');
    wrap.innerHTML = '';
    P.WARMUPS.forEach(function (w, i) {
      var lab = document.createElement('label');
      lab.className = 'check-item';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!(checked && checked[i]);
      cb.dataset.idx = i;
      lab.appendChild(cb);
      lab.appendChild(document.createTextNode(w));
      wrap.appendChild(lab);
    });
  }

  function planWarmupState() {
    var out = P.WARMUPS.map(function () { return false; });
    $('p-warmups').querySelectorAll('input[type=checkbox]').forEach(function (cb) {
      out[+cb.dataset.idx] = cb.checked;
    });
    return out;
  }

  function renderPlanner() {
    var pl = record.planned;
    $('p-date').value = pl ? pl.date : todayISO();
    $('p-focus').value = pl ? pl.focus : '';
    renderPlanWarmups(pl ? pl.warmups : null);
    planBlocks.setBlocks(pl ? pl.blocks : [{ drillId: 'd1', minutes: 15 }]);
    var has = !!pl;
    $('p-log-done').hidden = !has;
    $('p-print').hidden = !has;
    $('p-clear').hidden = !has;
  }

  $('plan-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var blocks = planBlocks.getBlocks();
    var v = P.validateBlocks(blocks);
    if (!v.ok) { toast(v.errors[0]); return; }
    record.planned = {
      date: $('p-date').value || todayISO(),
      focus: $('p-focus').value.trim(),
      warmups: planWarmupState(),
      blocks: blocks.map(function (b) { return { drillId: b.drillId, minutes: b.minutes }; })
    };
    save(); render();
    toast('Session planned. See you on the court.');
  });

  $('p-add-block').addEventListener('click', function () { planBlocks.addRow(null); });

  $('p-clear').addEventListener('click', function () {
    if (!window.confirm('Clear the planned session?')) return;
    record.planned = null;
    save(); render();
    toast('Plan cleared.');
  });

  $('p-log-done').addEventListener('click', function () {
    var pl = record.planned;
    if (!pl) return;
    record.sessions.push({
      id: uid(), date: pl.date || todayISO(), focus: pl.focus, withWhom: '',
      blocks: pl.blocks.map(function (b) { return { drillId: b.drillId, minutes: b.minutes, score: '' }; }),
      energy: null, effort: null, clicked: '', fix: ''
    });
    record.planned = null;
    save(); render();
    toast('Logged. Add scores and notes in the Session Log.');
    document.getElementById('log').scrollIntoView();
  });

  $('p-print').addEventListener('click', function () {
    if (!record.planned) return;
    fillPrintSheet(record.planned);
    window.print();
  });

  function fillPrintSheet(pl) {
    var rows = pl.blocks.map(function (b) {
      var d = P.drillById(b.drillId);
      return '<tr><td>' + esc(d ? d.name : b.drillId) + '</td><td>' + esc(d ? d.target : '') + '</td><td>' + b.minutes + '</td><td></td></tr>';
    }).join('');
    var checks = P.WARMUPS.map(function (w, i) {
      return '<p class="checkline">' + (pl.warmups && pl.warmups[i] ? '&#9746;' : '&#9744;') + ' ' + esc(w) + '</p>';
    }).join('');
    $('print-sheet').innerHTML =
      '<h1>Practice Session Plan</h1>' +
      '<p class="muted">' + esc(fmtDate(pl.date)) + (pl.focus ? ' — ' + esc(pl.focus) : '') +
      (record.profile.name ? ' — ' + esc(record.profile.name) : '') + '</p>' +
      '<h2>Warm-up</h2>' + checks +
      '<h2>Drill blocks (' + P.sessionMinutes(pl.blocks) + ' minutes)</h2>' +
      '<table><tr><th>Drill</th><th>Target</th><th>Minutes</th><th>Score / notes</th></tr>' + rows + '</table>' +
      '<h2>After the session</h2><p>What clicked: _______________________________________________</p>' +
      '<p>The one fix: _______________________________________________</p>';
  }

  /* ---------------- 4-week program viewer ---------------- */
  var programWeek = 0;
  function renderProgram() {
    var wrap = $('program-weeks');
    wrap.innerHTML = '';
    P.PROGRAM.forEach(function (w, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'seg' + (i === programWeek ? ' active' : '');
      b.textContent = w.week;
      b.addEventListener('click', function () { programWeek = i; renderProgram(); });
      wrap.appendChild(b);
    });
    var w = P.PROGRAM[programWeek];
    var rows = w.days.map(function (d) {
      return '<tr><td><strong>' + esc(d.day) + '</strong></td><td>' + esc(d.plan) + '</td><td>' + d.minutes + '</td></tr>';
    }).join('');
    $('program-days').innerHTML =
      '<h4>' + esc(w.week + ' · ' + w.title) + '</h4><p class="muted">' + esc(w.theme) + '</p>' +
      '<table class="days"><tr><th>Day</th><th>The plan</th><th>Min</th></tr>' + rows + '</table>';
  }

  /* ---------------- session log ---------------- */
  var logBlocks = makeBlockEditor($('l-blocks'), { withScore: true });

  function renderLog() {
    var agg = P.aggregateLog(record.sessions);
    $('log-summary').textContent = agg.count
      ? agg.count + ' session' + (agg.count === 1 ? '' : 's') + ' · ' + agg.totalMinutes + ' total minutes · last on ' + fmtDate(agg.lastDate) + '.'
      : 'No sessions logged yet. Ten honest minutes logged beat an hour forgotten.';
    var list = $('session-list');
    list.innerHTML = record.sessions.slice().reverse().map(function (s) {
      var blocks = s.blocks.map(function (b) {
        var d = P.drillById(b.drillId);
        return '<li>' + esc(d ? d.name : b.drillId) + ' — ' + b.minutes + ' min' +
          (b.score ? ' · <strong>' + esc(b.score) + '</strong>' : '') + '</li>';
      }).join('');
      return '<article class="entry"><div class="entry-head"><strong>' + esc(fmtDate(s.date)) + '</strong>' +
        '<span class="meta">' + P.sessionMinutes(s.blocks) + ' min' + (s.withWhom ? ' · with ' + esc(s.withWhom) : '') + '</span></div>' +
        (s.focus ? '<p><strong>Focus:</strong> ' + esc(s.focus) + '</p>' : '') +
        '<ul>' + blocks + '</ul>' +
        (s.energy || s.effort ? '<p class="meta">Energy ' + (s.energy || '—') + '/10 · Effort ' + (s.effort || '—') + '/10</p>' : '') +
        (s.clicked ? '<p><strong>What clicked:</strong> ' + esc(s.clicked) + '</p>' : '') +
        (s.fix ? '<p><strong>The one fix:</strong> ' + esc(s.fix) + '</p>' : '') +
        '<button type="button" class="btn btn-danger-ghost btn-sm" data-del-session="' + esc(s.id) + '">Delete entry</button></article>';
    }).join('');
    list.querySelectorAll('[data-del-session]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!window.confirm('Delete this session entry?')) return;
        record.sessions = record.sessions.filter(function (s) { return s.id !== btn.dataset.delSession; });
        save(); render();
        toast('Session deleted.');
      });
    });
  }

  $('l-add-block').addEventListener('click', function () { logBlocks.addRow(null); });

  $('log-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var blocks = logBlocks.getBlocks();
    var v = P.validateBlocks(blocks);
    if (!v.ok) { toast(v.errors[0]); return; }
    record.sessions.push({
      id: uid(),
      date: $('l-date').value || todayISO(),
      focus: $('l-focus').value.trim(),
      withWhom: $('l-with').value.trim(),
      blocks: blocks,
      energy: $('l-energy').value === '' ? null : Math.min(10, Math.max(1, Math.round(+$('l-energy').value) || 1)),
      effort: $('l-effort').value === '' ? null : Math.min(10, Math.max(1, Math.round(+$('l-effort').value) || 1)),
      clicked: $('l-clicked').value.trim(),
      fix: $('l-fix').value.trim()
    });
    save(); render();
    $('log-form').reset();
    $('l-date').value = todayISO();
    logBlocks.setBlocks(null);
    toast('Session logged.');
  });

  /* ---------------- drill library ---------------- */
  var familyFilter = 'all';
  function renderLibrary() {
    var fw = $('family-filter');
    fw.innerHTML = '';
    var all = [{ id: 'all', name: 'All families' }].concat(P.FAMILIES);
    all.forEach(function (f) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'seg' + (familyFilter === f.id ? ' active' : '');
      b.textContent = f.name;
      b.addEventListener('click', function () { familyFilter = f.id; renderLibrary(); });
      fw.appendChild(b);
    });
    var html = '';
    P.FAMILIES.forEach(function (f) {
      if (familyFilter !== 'all' && familyFilter !== f.id) return;
      html += '<h3 class="family-head">' + esc(f.name) + '</h3><p class="family-blurb">' + esc(f.blurb) + '</p>';
      P.drillsInFamily(f.id).forEach(function (d) {
        var best = record.bests[d.id];
        html += '<article class="drill-card">' +
          '<span class="fam">Drill ' + d.id.slice(1) + ' · ' + esc(f.name) + '</span>' +
          '<h4>' + esc(d.name) + '</h4>' +
          '<p>' + esc(d.how) + '</p>' +
          '<p>Target: <span class="target">' + esc(d.target) + '</span>' +
          (best && best.value ? ' · My best: <strong>' + esc(best.value) + '</strong>' + (best.date ? ' (' + esc(fmtDate(best.date)) + ')' : '') : '') + '</p>' +
          '<div class="best-row"><label>My best <input type="text" data-best-input="' + d.id + '" value="' + esc(best ? best.value : '') + '" placeholder="e.g. ' + esc(d.target) + '" autocomplete="off"></label>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-best-save="' + d.id + '">Save best</button>' +
          '<button type="button" class="btn btn-primary btn-sm" data-add-plan="' + d.id + '">Add to session plan</button></div></article>';
      });
      if (currentTier() === 'pro') {
        html += '<h4 class="prog-head">Pro progressions · ' + esc(f.name) + '</h4>';
        P.progressionsInFamily(f.id).forEach(function (p) {
          html += '<article class="drill-card prog-card">' +
            '<span class="fam">Pro progression · ' + esc(f.name) + '</span>' +
            '<h4>' + esc(p.name) + '</h4>' +
            '<p>' + esc(p.how) + '</p>' +
            '<p>Target: <span class="target">' + esc(p.target) + '</span></p></article>';
        });
      }
    });
    $('drill-list').innerHTML = html;
    $('drill-list').querySelectorAll('[data-best-save]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.dataset.bestSave;
        var val = $('drill-list').querySelector('[data-best-input="' + id + '"]').value.trim();
        if (val) record.bests[id] = { value: val, date: todayISO() };
        else delete record.bests[id];
        save(); render();
        toast(val ? 'New best saved. Chase it again next session.' : 'Best cleared.');
      });
    });
    $('drill-list').querySelectorAll('[data-add-plan]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var blocks = record.planned ? record.planned.blocks.slice() : [];
        blocks.push({ drillId: btn.dataset.addPlan, minutes: 10 });
        record.planned = {
          date: record.planned ? record.planned.date : todayISO(),
          focus: record.planned ? record.planned.focus : '',
          warmups: record.planned ? record.planned.warmups : P.WARMUPS.map(function () { return false; }),
          blocks: blocks
        };
        save(); render();
        toast('Added to your session plan.');
        document.getElementById('planner').scrollIntoView();
      });
    });
  }

  /* ---------------- matches ---------------- */
  function renderMatchForm() {
    var wrap = $('m-games');
    wrap.innerHTML = '';
    for (var i = 0; i < 3; i++) {
      var row = document.createElement('div');
      row.className = 'game-row';
      row.innerHTML = '<span>Game ' + (i + 1) + '</span>' +
        '<label>Us <input type="number" min="0" max="99" step="1" inputmode="numeric" class="g-us"></label>' +
        '<label>Them <input type="number" min="0" max="99" step="1" inputmode="numeric" class="g-them"></label>';
      wrap.appendChild(row);
    }
  }

  function renderMatches() {
    var st = P.matchStats(record.matches);
    $('match-summary').textContent = st.played
      ? st.played + ' matches · ' + st.wins + 'W – ' + st.losses + 'L' + (st.draws ? ' – ' + st.draws + 'D' : '') +
        ' · win rate ' + st.winPct + '% · points ' + st.pointsFor + ' for, ' + st.pointsAgainst + ' against.'
      : 'No matches logged yet. One fix per match, not five — pick the leak that cost the most points.';
    $('match-list').innerHTML = record.matches.slice().reverse().map(function (m) {
      var r = P.matchResult(m.games);
      var scores = m.games.map(function (g) { return g.us + '–' + g.them; }).join(', ');
      return '<article class="entry"><div class="entry-head"><strong>' + esc(fmtDate(m.date)) + '</strong>' +
        (r ? '<span class="result-chip result-' + r + '">' + r + '</span>' : '') + '</div>' +
        '<p class="meta">' + esc([m.event, m.partner ? 'with ' + m.partner : '', m.opponents ? 'vs ' + m.opponents : ''].filter(Boolean).join(' · ')) + '</p>' +
        '<p>Games: ' + esc(scores) + '</p>' +
        (m.fix ? '<p><strong>The one fix:</strong> ' + esc(m.fix) + '</p>' : '') +
        '<button type="button" class="btn btn-danger-ghost btn-sm" data-del-match="' + esc(m.id) + '">Delete entry</button></article>';
    }).join('');
    $('match-list').querySelectorAll('[data-del-match]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!window.confirm('Delete this match entry?')) return;
        record.matches = record.matches.filter(function (m) { return m.id !== btn.dataset.delMatch; });
        save(); render();
        toast('Match deleted.');
      });
    });
  }

  $('match-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var games = [];
    $('m-games').querySelectorAll('.game-row').forEach(function (row) {
      var us = row.querySelector('.g-us').value, them = row.querySelector('.g-them').value;
      if (us !== '' || them !== '') games.push({ us: Math.max(0, Math.round(+us) || 0), them: Math.max(0, Math.round(+them) || 0) });
    });
    if (!games.length) { toast('Enter at least one game score.'); return; }
    record.matches.push({
      id: uid(), date: $('m-date').value || todayISO(),
      partner: $('m-partner').value.trim(), opponents: $('m-opponents').value.trim(),
      event: $('m-event').value.trim(), games: games, fix: $('m-fix').value.trim()
    });
    save(); render();
    $('match-form').reset();
    $('m-date').value = todayISO();
    toast('Match logged.');
  });

  /* ---------------- skills assessment ---------------- */
  function renderSkillForm() {
    var latest = record.assessments[record.assessments.length - 1];
    var tier = P.tierById(currentTier());
    var html = '';
    P.SKILLS.forEach(function (s) {
      var cur = latest ? latest.scores[s.name] : null;
      var opts = '<option value="">—</option>';
      for (var v = 1; v <= 5; v++) {
        opts += '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + v + '</option>';
      }
      html += '<div class="skill-row"><span class="sname">' + esc(s.name) + '</span>' +
        '<span class="sstd">' + esc(tier.anchor.charAt(0).toUpperCase() + tier.anchor.slice(1)) + ' looks like: ' + esc(P.standardFor(s, currentTier())) + '</span>' +
        '<select data-skill="' + esc(s.name) + '" aria-label="' + esc(s.name) + ' score">' + opts + '</select></div>';
    });
    $('skill-rows').innerHTML = html;
  }

  $('a-tier').addEventListener('change', function () { setTier(this.value); });

  function renderSkills() {
    renderSkillForm();
    var latest = record.assessments[record.assessments.length - 1];
    var sug = $('skill-suggest');
    if (latest) {
      var sum = P.assessmentSummary(latest.scores);
      var drills = P.suggestDrills(sum.lowest.map(function (x) { return x.skill; }));
      sug.hidden = false;
      $('skill-suggest-list').innerHTML =
        '<p>Lowest right now: <strong>' + sum.lowest.map(function (x) { return esc(x.skill) + ' (' + x.score + ')'; }).join(', ') + '</strong>.</p>' +
        drills.map(function (d) {
          return '<article class="drill-card"><h4>' + esc(d.name) + '</h4><p>' + esc(d.how) + '</p>' +
            '<p>Target: <span class="target">' + esc(d.target) + '</span></p></article>';
        }).join('');
    } else {
      sug.hidden = true;
    }
    var hist = $('assessment-history');
    if (record.assessments.length) {
      hist.innerHTML = '<h3>History</h3>' + record.assessments.slice().reverse().map(function (a, ri) {
        var idx = record.assessments.length - 1 - ri;
        var s2 = P.assessmentSummary(a.scores);
        var prevLine = '';
        if (idx > 0) {
          var prev = P.assessmentSummary(record.assessments[idx - 1].scores);
          if (s2.average !== null && prev.average !== null) {
            var d = Math.round((s2.average - prev.average) * 10) / 10;
            prevLine = ' · average ' + (d > 0 ? '+' : '') + d + ' vs previous';
          }
        }
        return '<article class="entry"><div class="entry-head"><strong>' + esc(fmtDate(a.date)) + '</strong>' +
          '<span class="meta">average ' + (s2.average !== null ? s2.average.toFixed(1) : '—') + prevLine + '</span></div>' +
          (a.note ? '<p>' + esc(a.note) + '</p>' : '') +
          '<p class="meta">Lowest: ' + s2.lowest.map(function (x) { return esc(x.skill) + ' ' + x.score; }).join(', ') + '</p></article>';
      }).join('');
    } else {
      hist.innerHTML = '';
    }
  }

  $('skill-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var scores = {};
    $('skill-rows').querySelectorAll('[data-skill]').forEach(function (sel) {
      if (sel.value !== '') scores[sel.dataset.skill] = +sel.value;
    });
    if (Object.keys(scores).length < 4) { toast('Rate at least four skills so the summary means something.'); return; }
    record.assessments.push({ id: uid(), date: todayISO(), scores: scores, note: $('a-note').value.trim() });
    save(); render();
    toast('Assessment saved. Your leaks picked their drills.');
  });

  /* ---------------- goals ---------------- */
  function renderGoals() {
    var wrap = $('goal-list');
    if (!record.goals.length) {
      wrap.innerHTML = '<p class="muted">No goals yet. A goal with a number in it beats a wish: give it a target and a date.</p>';
      return;
    }
    wrap.innerHTML = record.goals.map(function (g) {
      return '<div class="goal-row"><label class="goal-check"><input type="checkbox" data-goal-done="' + esc(g.id) + '"' + (g.done ? ' checked' : '') + ' aria-label="Mark goal done"></label>' +
        '<div class="grow"><span class="gtext' + (g.done ? ' done' : '') + '">' + esc(g.text) + '</span>' +
        '<div class="meta muted">' + esc([g.target, g.by ? 'by ' + fmtDate(g.by) : ''].filter(Boolean).join(' · ')) + '</div></div>' +
        '<button type="button" class="btn btn-danger-ghost btn-sm" data-goal-del="' + esc(g.id) + '">Delete</button></div>';
    }).join('');
    wrap.querySelectorAll('[data-goal-done]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        record.goals.forEach(function (g) { if (g.id === cb.dataset.goalDone) g.done = cb.checked; });
        save(); render();
        if (cb.checked) toast('Goal done. Set the next one a little higher.');
      });
    });
    wrap.querySelectorAll('[data-goal-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!window.confirm('Delete this goal?')) return;
        record.goals = record.goals.filter(function (g) { return g.id !== btn.dataset.goalDel; });
        save(); render();
      });
    });
  }

  $('goal-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var text = $('g-text').value.trim();
    if (!text) return;
    record.goals.push({
      id: uid(), text: text,
      target: $('g-target').value.trim(), by: $('g-by').value || '', done: false
    });
    save(); render();
    $('goal-form').reset();
    toast('Goal set.');
  });

  /* ---------------- profile ---------------- */
  function renderProfile() {
    var p = record.profile;
    $('pr-name').value = p.name;
    $('pr-hand').value = p.hand;
    $('pr-court').value = p.homeCourt;
    $('pr-rating').value = p.rating;
    $('pr-paddle').value = p.paddle;
    $('pr-style').value = p.style;
    $('pr-why').value = p.why;
    syncTierUI();
  }

  $('profile-form').addEventListener('submit', function (e) {
    e.preventDefault();
    record.profile = {
      name: $('pr-name').value.trim(),
      hand: $('pr-hand').value === 'left' ? 'left' : 'right',
      homeCourt: $('pr-court').value.trim(),
      rating: $('pr-rating').value.trim(),
      paddle: $('pr-paddle').value.trim(),
      style: $('pr-style').value.trim(),
      why: $('pr-why').value.trim(),
      tier: P.normalizeTier($('pr-tier').value)
    };
    save(); render();
    toast('Profile saved.');
  });

  /* ---------------- backup / sample / clear ---------------- */
  function download(filename, blob) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  function renderBackup() {
    var when = record.lastBackupAt ? fmtDate(record.lastBackupAt.slice(0, 10)) : '';
    $('backup-status-title').textContent = when ? 'Last backup: ' + when : 'No backup yet';
    $('backup-status-text').textContent = when
      ? 'Good habit. Export a fresh one after any week you would hate to lose.'
      : 'Your planner lives only in this browser. Export a backup file so a cleared browser or a new phone can\u2019t take it with it.';
    renderBackupLine();
  }

  function doExport() {
    // Stamp the backup time BEFORE building the envelope, so the file
    // itself and the stored record agree.
    record.lastBackupAt = new Date().toISOString();
    save();
    var envelope = P.buildBackup(record, record.lastBackupAt);
    download('pickleball-planner-backup.json',
      new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' }));
    render();
    toast('Backup downloaded. Keep it somewhere safe.');
  }
  $('btn-export').addEventListener('click', doExport);

  $('btn-import').addEventListener('click', function () { $('file-import').click(); });
  $('file-import').addEventListener('change', function () {
    var file = this.files && this.files[0];
    this.value = '';
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var data;
      try { data = JSON.parse(String(reader.result)); }
      catch (e) { toast('That file is not a readable backup. Nothing was changed.'); return; }
      if (!data || typeof data !== 'object' || data.app !== P.PRODUCT_ID) {
        toast('That backup belongs to a different app. Nothing was changed.');
        return;
      }
      var restored = P.parseBackup(data);
      if (!restored) {
        toast('That backup is not compatible with this app version. Nothing was changed.');
        return;
      }
      if (window.confirm('Replace everything in this app with the backup? Your current data will be overwritten.')) {
        record = restored;
        save(); render();
        toast('Backup restored.');
      }
    };
    reader.readAsText(file);
  });

  $('btn-sample').addEventListener('click', function () {
    if (hasData() && !window.confirm('Load the sample data? It replaces what is currently in the app.')) return;
    record = P.sampleRecord(todayISO());
    save(); render();
    toast('Sample loaded — meet Sam Volley. Explore, then clear and start your own.');
  });

  $('btn-clear').addEventListener('click', function () {
    if (!window.confirm('Clear EVERYTHING — profile, plan, sessions, matches, assessments, and goals?')) return;
    if (!window.confirm('Really clear it all? Export a backup first if there is anything you want to keep.')) return;
    record = P.blankRecord();
    save(); render();
    toast('Cleared. A blank planner, ready when you are.');
  });

  /* ---------------- render all ---------------- */
  function render() {
    renderDashboard();
    renderTrends();
    renderPlanner();
    renderProgram();
    renderLog();
    renderLibrary();
    renderMatches();
    renderSkills();
    renderGoals();
    renderProfile();
    renderBackup();
  }

  $('pr-tier').innerHTML = tierOptionsHtml;
  $('a-tier').innerHTML = tierOptionsHtml;
  $('l-date').value = todayISO();
  $('m-date').value = todayISO();
  logBlocks.setBlocks(null);
  renderMatchForm();
  render();
})();
