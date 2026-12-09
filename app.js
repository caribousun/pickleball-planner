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

  /* Reduced motion: animated numbers and fills land instantly. */
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* Count-up for dashboard numbers: a fast 350ms ease-out tick that
     always lands exactly on the target (and snaps instantly when
     reduced motion is requested or a re-render interrupts). */
  var countTimers = {};
  function countUp(el, target, decimals) {
    if (!el) return;
    var key = el.id || '';
    if (countTimers[key]) { cancelAnimationFrame(countTimers[key]); delete countTimers[key]; }
    if (REDUCED || typeof target !== 'number' || !isFinite(target)) {
      el.textContent = decimals ? target.toFixed(decimals) : String(target);
      return;
    }
    var t0 = null, DUR = 350;
    function frame(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / DUR);
      var eased = 1 - Math.pow(1 - p, 3);
      var v = target * eased;
      el.textContent = decimals ? v.toFixed(decimals) : String(Math.round(v));
      if (p < 1) { countTimers[key] = requestAnimationFrame(frame); }
      else { el.textContent = decimals ? target.toFixed(decimals) : String(target); delete countTimers[key]; }
    }
    countTimers[key] = requestAnimationFrame(frame);
  }

  /* Animated fill: width/offset set in a rAF so the CSS transition
     actually plays from the resting 0 state after each render. */
  function animateFill(el, pct) {
    if (!el) return;
    el.style.width = '0%';
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { el.style.width = Math.max(0, Math.min(100, pct)) + '%'; });
    });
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
      record.ratings.length > 0 ||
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
    html += '<optgroup label="Pro progressions">';
    P.PROGRESSIONS.forEach(function (d) {
      html += '<option value="' + d.id + '">' + esc(d.name) + ' (Pro)</option>';
    });
    html += '</optgroup>';
    return html;
  })();

  function makeBlockEditor(container, opts) {
    var withScore = !!(opts && opts.withScore);
    var onChange = (opts && opts.onChange) || function () {};

    function syncUnit(row) {
      if (!withScore) return;
      var d = P.drillById(row.querySelector('.b-drill').value);
      var unitEl = row.querySelector('.b-unit');
      if (unitEl) unitEl.textContent = d && d.measure ? P.formatCount(d.measure.count, d.measure) + ' is the bar' : '';
      var inp = row.querySelector('.b-result');
      if (inp && d && d.measure) inp.placeholder = d.measure.of ? 'of ' + d.measure.of : 'count';
    }

    function addRow(block) {
      var row = document.createElement('div');
      row.className = 'block-row' + (withScore ? '' : ' no-score');
      row.innerHTML =
        '<label>Drill <select class="b-drill">' + drillOptionsHtml + '</select></label>' +
        '<label>Minutes <input class="b-minutes" type="number" min="1" max="240" step="1" inputmode="numeric" value="10"></label>' +
        (withScore ?
          '<span class="score-wrap">' +
          '<label>Result (count) <input class="b-result" type="number" min="0" max="9999" step="any" inputmode="decimal" autocomplete="off"></label>' +
          '<span class="b-unit muted"></span>' +
          '<label>Note <input class="b-score" type="text" placeholder="optional note" autocomplete="off"></label>' +
          '</span>' : '') +
        '<button type="button" class="btn btn-ghost btn-sm b-remove" aria-label="Remove block">&times;</button>';
      if (block) {
        row.querySelector('.b-drill').value = block.drillId || 'd1';
        row.querySelector('.b-minutes').value = block.minutes || 10;
        if (withScore) {
          row.querySelector('.b-score').value = block.score || '';
          if (block.result) row.querySelector('.b-result').value = block.result.count;
        }
      }
      syncUnit(row);
      row.querySelector('.b-drill').addEventListener('change', function () { syncUnit(row); });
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
        if (withScore) {
          b.score = row.querySelector('.b-score').value.trim();
          var rv = row.querySelector('.b-result').value;
          var d = P.drillById(b.drillId);
          b.result = (rv !== '' && d && d.measure && isFinite(+rv))
            ? { count: +rv, unit: d.measure.unit } : null;
        }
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
    var weekMin = P.weekMinutes(record.sessions, todayISO());
    countUp($('dash-sessions'), agg.count, 0);
    countUp($('dash-minutes'), agg.totalMinutes, 0);
    countUp($('dash-week'), weekMin, 0);
    animateFill($('dash-week-bar'), agg.totalMinutes > 0 ? (weekMin / agg.totalMinutes) * 100 : 0);
    var wkNote = $('dash-week-note');
    if (wkNote) wkNote.textContent = agg.totalMinutes > 0
      ? Math.round((weekMin / agg.totalMinutes) * 100) + '% of all your practice minutes'
      : '';
    var ms = P.matchStats(record.matches);
    $('dash-matches').textContent = ms.played ? ms.wins + 'W – ' + ms.losses + 'L' : '—';
    var latest = record.assessments[record.assessments.length - 1];
    var ring = $('dash-ring-fg'), RING_C = 188.5;
    if (latest) {
      var sum = P.assessmentSummary(latest.scores);
      if (sum.average !== null) {
        countUp($('dash-skill'), sum.average, 1);
        if (ring) {
          ring.style.strokeDashoffset = RING_C;
          requestAnimationFrame(function () {
            requestAnimationFrame(function () {
              ring.style.strokeDashoffset = String(RING_C * (1 - sum.average / 5));
            });
          });
        }
      } else {
        $('dash-skill').textContent = '—';
        if (ring) ring.style.strokeDashoffset = RING_C;
      }
      $('dash-weak').textContent = sum.lowest.length ? sum.lowest[0].skill + ' (' + sum.lowest[0].score + ')' : '—';
      animateFill($('dash-weak-bar'), sum.lowest.length ? (sum.lowest[0].score / 5) * 100 : 0);
    } else {
      $('dash-skill').textContent = '—';
      if (ring) ring.style.strokeDashoffset = RING_C;
      $('dash-weak').textContent = '—';
      animateFill($('dash-weak-bar'), 0);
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

  /* Value-label placement, shared by every chart: .chart-val is 10.5px
     bold, so a label's glyph box runs ~0.82em above and ~0.24em below its
     baseline. Clamp every value label so the whole glyph box stays inside
     the viewBox — top ≥ 2, bottom ≤ H−2, and horizontally clear of the
     y-axis labels. topBound lets the grouped chart keep its labels below
     the legend band. (Newton V3-F1/V3-N1: labels used to sit at a fixed
     offset above the point, so a series riding the axis maximum drew
     them outside the SVG and clipped their tops.) */
  var VAL_FS = 10.5;
  function valX(cx, label, W, L) {
    var hw = String(label).length * VAL_FS * 0.36 + 1; // est. half glyph width + slack
    var lo = Math.max(L + 12, hw + 2), hi = Math.min(W - 12, W - hw - 2);
    return lo > hi ? W / 2 : Math.max(lo, Math.min(hi, cx));
  }
  function valY(baseY, H, topBound) {
    var top = (topBound || 2) + VAL_FS * 0.82;
    var bot = H - 2 - VAL_FS * 0.24;
    return Math.max(top, Math.min(bot, baseY));
  }

  var chartUid = 0;
  function lineChartSVG(points, yMin, yMax, color, step) {
    step = step || 1;
    chartUid += 1;
    var gid = 'lg' + chartUid;
    var W = 340, H = 190, L = 30, R = 10, T = 14, B = 26;
    var iw = W - L - R, ih = H - T - B;
    function X(i) { return L + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw); }
    function Y(v) { return T + (1 - (v - yMin) / (yMax - yMin)) * ih; }
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Line chart">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + color + '" stop-opacity=".30"/>' +
      '<stop offset="1" stop-color="' + color + '" stop-opacity=".02"/></linearGradient></defs>';
    for (var gv = yMin; gv <= yMax + 1e-9; gv += step) {
      gv = Math.round(gv * 100) / 100;
      s += '<line x1="' + L + '" y1="' + Y(gv) + '" x2="' + (W - R) + '" y2="' + Y(gv) + '" class="chart-grid"/>' +
        '<text x="' + (L - 5) + '" y="' + (Y(gv) + 3) + '" class="chart-axis" text-anchor="end">' + gv + '</text>';
    }
    var ptsStr = points.map(function (p, i) { return X(i).toFixed(1) + ',' + Y(p.y).toFixed(1); }).join(' ');
    /* Gradient area under the line: a <path> (the smoke suite counts
       exactly one <polyline> per line chart — that stays the line). */
    s += '<path class="area-fill" fill="url(#' + gid + ')" d="M' +
      points.map(function (p, i) { return X(i).toFixed(1) + ' ' + Y(p.y).toFixed(1); }).join(' L') +
      ' L' + X(points.length - 1).toFixed(1) + ' ' + (T + ih) + ' L' + X(0).toFixed(1) + ' ' + (T + ih) + ' Z"/>';
    s += '<polyline class="draw-line" pathLength="1" fill="none" stroke="' + color + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="' + ptsStr + '"/>';
    points.forEach(function (p, i) {
      var lx = Math.max(26, Math.min(W - 26, X(i))); // keep date labels inside the viewBox
      s += '<circle class="dot" style="animation-delay:' + (0.35 + i * 0.12) + 's" cx="' + X(i) + '" cy="' + Y(p.y) + '" r="4.5" fill="' + color + '" stroke="#fff" stroke-width="1.6"/>' +
        '<text x="' + valX(X(i), p.label, W, L) + '" y="' + valY(Y(p.y) - 8, H) + '" class="chart-val" text-anchor="middle">' + p.label + '</text>' +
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
      s += '<rect class="bar-anim" style="animation-delay:' + (i * 0.09) + 's" x="' + (cx - bw / 2) + '" y="' + Y(b.y) + '" width="' + bw + '" height="' + (T + ih - Y(b.y)) + '" rx="3" fill="' + color + '"/>' +
        '<text x="' + valX(cx, b.y, W, L) + '" y="' + valY(Y(b.y) - 5, H) + '" class="chart-val" text-anchor="middle">' + b.y + '</text>' +
        '<text x="' + Math.max(26, Math.min(W - 26, cx)) + '" y="' + (H - 8) + '" class="chart-axis" text-anchor="middle">' + esc(b.xlabel) + '</text>';
    });
    return s + '</svg>';
  }

  function groupedBarSVG(groups) {
    var W = 340, H = 190, L = 30, R = 10, T = 30, B = 26; // T leaves a clear band under the legend (legend glyphs end ~y=13) so a max-height bar's value label never strikes it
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
      s += '<rect class="bar-anim" style="animation-delay:' + (i * 0.09) + 's" x="' + (cx - bw - 1) + '" y="' + Y(g.a) + '" width="' + bw + '" height="' + (T + ih - Y(g.a)) + '" rx="2" fill="#1e7a4f"/>' +
        '<rect class="bar-anim" style="animation-delay:' + (i * 0.09 + 0.05) + 's" x="' + (cx + 1) + '" y="' + Y(g.b) + '" width="' + bw + '" height="' + (T + ih - Y(g.b)) + '" rx="2" fill="#e63b2e"/>' +
        '<text x="' + valX(cx - bw / 2 - 1, g.a, W, L) + '" y="' + valY(Y(g.a) - 4, H, 15) + '" class="chart-val" text-anchor="middle">' + g.a + '</text>' +
        '<text x="' + valX(cx + bw / 2 + 1, g.b, W, L) + '" y="' + valY(Y(g.b) - 4, H, 15) + '" class="chart-val" text-anchor="middle">' + g.b + '</text>' +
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
    var rt = P.ratingTrend(record.ratings);
    if (rt.length >= 2) {
      var lo = Math.min.apply(null, rt.map(function (p) { return p.value; }));
      var hi = Math.max.apply(null, rt.map(function (p) { return p.value; }));
      var yMin = Math.max(0, Math.floor((lo - 0.25) * 2) / 2);
      var yMax = Math.min(6, Math.ceil((hi + 0.25) * 2) / 2);
      if (yMax - yMin < 1) { yMax = yMin + 1; }
      $('trend-rating').innerHTML = lineChartSVG(
        rt.map(function (p) { return { x: p.date, y: p.value, label: String(p.value) }; }),
        yMin, yMax, '#1e7a4f', 0.5);
    } else {
      $('trend-rating').innerHTML = trendEmpty('Add two dated rating entries in your Profile and your rating becomes a line — the climb, dated and real.');
    }
    var wm = P.weeklyMinutesTrend(record.sessions, todayISO());
    $('trend-minutes').innerHTML = wm.length >= 2
      ? barChartSVG(wm.map(function (w) { return { y: w.minutes, xlabel: shortDate(w.weekStart) }; }), '#12263f')
      : trendEmpty('Log practice sessions in two different weeks and your weekly minutes chart appears here.');
    var mp = P.matchPointsTrend(record.matches);
    $('trend-matches').innerHTML = mp.length >= 2
      ? groupedBarSVG(mp.map(function (m) { return { a: m.pointsFor, b: m.pointsAgainst, xlabel: shortDate(m.date) }; }))
      : trendEmpty('Log two matches and your points for and against appear here, side by side.');
    var season = P.matchSeasonTrend(record.matches);
    $('trend-winrate').innerHTML = season.length >= 2
      ? lineChartSVG(season.map(function (p) { return { x: p.date, y: p.winPct, label: p.winPct + '%' }; }), 0, 100, '#1e7a4f', 25)
      : trendEmpty('Log two matches and your running win rate appears here.');
    if (season.length >= 2) {
      var dMin = Math.min(0, Math.min.apply(null, season.map(function (p) { return p.cumDiff; })));
      var dMax = Math.max(0, Math.max.apply(null, season.map(function (p) { return p.cumDiff; })));
      var span = Math.max(10, dMax - dMin);
      var dStep = span > 60 ? 20 : (span > 25 ? 10 : 5);
      dMin = Math.floor(dMin / dStep) * dStep;
      dMax = Math.ceil(dMax / dStep) * dStep;
      if (dMax === dMin) dMax = dMin + dStep;
      $('trend-diff').innerHTML = lineChartSVG(
        season.map(function (p) { return { x: p.date, y: p.cumDiff, label: (p.cumDiff > 0 ? '+' : '') + p.cumDiff }; }),
        dMin, dMax, '#12263f', dStep);
    } else {
      $('trend-diff').innerHTML = trendEmpty('Log two matches and your cumulative point differential appears here.');
    }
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

  function activePlan() {
    var found = null;
    record.plans.forEach(function (p) { if (p.id === record.activePlanId) found = p; });
    return found || (record.plans.length ? record.plans[record.plans.length - 1] : null);
  }

  /* Keep `planned` as a mirror of the active plan. */
  function syncPlannedMirror() {
    var pl = activePlan();
    record.planned = pl ? {
      date: pl.date, focus: pl.focus, warmups: pl.warmups,
      blocks: pl.blocks, name: pl.name
    } : null;
    record.activePlanId = pl ? pl.id : null;
  }

  function renderPlanner() {
    var pl = activePlan();
    var sel = $('p-plan-select');
    sel.innerHTML = record.plans.map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (pl && p.id === pl.id ? ' selected' : '') + '>' + esc(p.name) + '</option>';
    }).join('') || '<option value="">No plans yet</option>';
    $('p-name').value = pl ? pl.name : '';
    $('p-date').value = pl ? pl.date : todayISO();
    $('p-focus').value = pl ? pl.focus : '';
    renderPlanWarmups(pl ? pl.warmups : null);
    planBlocks.setBlocks(pl ? pl.blocks : [{ drillId: 'd1', minutes: 15 }]);
    var has = !!pl;
    $('p-log-done').hidden = !has;
    $('p-print').hidden = !has;
    $('p-print-full').hidden = !has;
    $('p-clear').hidden = !has;
    $('p-plan-delete').hidden = !has;
  }

  $('p-plan-select').addEventListener('change', function () {
    record.activePlanId = this.value;
    syncPlannedMirror();
    save(); render();
  });

  $('p-plan-new').addEventListener('click', function () {
    var name = window.prompt('Name the new plan:', 'Plan ' + (record.plans.length + 1));
    if (name === null) return;
    var pl = {
      id: uid(), name: name.trim() || ('Plan ' + (record.plans.length + 1)),
      date: todayISO(), focus: '',
      warmups: P.WARMUPS.map(function () { return false; }),
      blocks: [{ drillId: 'd1', minutes: 15 }]
    };
    record.plans.push(pl);
    record.activePlanId = pl.id;
    syncPlannedMirror();
    save(); render();
    toast('New plan started: ' + pl.name + '.');
  });

  $('p-plan-delete').addEventListener('click', function () {
    var pl = activePlan();
    if (!pl) return;
    if (!window.confirm('Delete the plan "' + pl.name + '"?')) return;
    record.plans = record.plans.filter(function (p) { return p.id !== pl.id; });
    syncPlannedMirror();
    save(); render();
    toast('Plan deleted.');
  });

  $('plan-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var blocks = planBlocks.getBlocks();
    var v = P.validateBlocks(blocks);
    if (!v.ok) { toast(v.errors[0]); return; }
    var data = {
      date: $('p-date').value || todayISO(),
      focus: $('p-focus').value.trim(),
      warmups: planWarmupState(),
      blocks: blocks.map(function (b) { return { drillId: b.drillId, minutes: b.minutes }; })
    };
    var pl = activePlan();
    if (pl) {
      pl.name = $('p-name').value.trim() || pl.name;
      pl.date = data.date; pl.focus = data.focus;
      pl.warmups = data.warmups; pl.blocks = data.blocks;
    } else {
      pl = {
        id: uid(), name: $('p-name').value.trim() || 'Plan 1',
        date: data.date, focus: data.focus, warmups: data.warmups, blocks: data.blocks
      };
      record.plans.push(pl);
      record.activePlanId = pl.id;
    }
    syncPlannedMirror();
    save(); render();
    toast('Session planned. See you on the court.');
  });

  $('p-add-block').addEventListener('click', function () { planBlocks.addRow(null); });

  $('p-clear').addEventListener('click', function () {
    var pl = activePlan();
    if (!pl) return;
    if (!window.confirm('Delete the plan "' + pl.name + '"?')) return;
    record.plans = record.plans.filter(function (p) { return p.id !== pl.id; });
    syncPlannedMirror();
    save(); render();
    toast('Plan deleted.');
  });

  $('p-log-done').addEventListener('click', function () {
    var pl = activePlan();
    if (!pl) return;
    record.sessions.push({
      id: uid(), date: pl.date || todayISO(), focus: pl.focus, withWhom: '',
      blocks: pl.blocks.map(function (b) { return { drillId: b.drillId, minutes: b.minutes, score: '', result: null }; }),
      energy: null, effort: null, clicked: '', fix: ''
    });
    save(); render();
    toast('Logged. The plan stays saved — add scores and notes in the Session Log.');
    document.getElementById('log').scrollIntoView();
  });

  $('p-print').addEventListener('click', function () {
    var pl = activePlan();
    if (!pl) return;
    fillPrintSheet(pl, false);
    window.print();
  });

  $('p-print-full').addEventListener('click', function () {
    var pl = activePlan();
    if (!pl) return;
    fillPrintSheet(pl, true);
    window.print();
  });

  /* full=true is the coach handout: every drill's complete
     how-it-works text prints, so a student can run the session
     from the sheet alone. Targets print at the player's tier. */
  function fillPrintSheet(pl, full) {
    var tier = currentTier();
    var rows = pl.blocks.map(function (b) {
      var d = P.drillById(b.drillId);
      return '<tr><td>' + esc(d ? d.name : b.drillId) + '</td><td>' + esc(d ? P.targetFor(d, tier) : '') + '</td><td>' + b.minutes + '</td><td></td></tr>';
    }).join('');
    var checks = P.WARMUPS.map(function (w, i) {
      return '<p class="checkline">' + (pl.warmups && pl.warmups[i] ? '&#9746;' : '&#9744;') + ' ' + esc(w) + '</p>';
    }).join('');
    var instructions = '';
    if (full) {
      instructions = '<h2>Drill instructions</h2>' + pl.blocks.map(function (b) {
        var d = P.drillById(b.drillId);
        if (!d) return '';
        return '<h3>' + esc(d.name) + '</h3><p>' + esc(d.how) + '</p>' +
          '<p><strong>Target:</strong> ' + esc(P.targetFor(d, tier)) + '</p>';
      }).join('');
    }
    $('print-sheet').innerHTML =
      '<h1>Practice Session Plan' + (full ? ' — Full Instructions' : '') + '</h1>' +
      '<p class="muted">' + esc(pl.name ? pl.name + ' · ' : '') + esc(fmtDate(pl.date)) + (pl.focus ? ' — ' + esc(pl.focus) : '') +
      (record.profile.name ? ' — ' + esc(record.profile.name) : '') + '</p>' +
      '<h2>Warm-up</h2>' + checks +
      '<h2>Drill blocks (' + P.sessionMinutes(pl.blocks) + ' minutes)</h2>' +
      '<table><tr><th>Drill</th><th>Target</th><th>Minutes</th><th>Score / notes</th></tr>' + rows + '</table>' +
      instructions +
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
      return '<tr><td><span class="day-chip">' + esc(d.day) + '</span></td><td>' + esc(d.plan) + '</td><td><span class="min-chip">' + d.minutes + ' min</span></td></tr>';
    }).join('');
    $('program-days').innerHTML =
      '<h4>' + esc(w.week + ' · ' + w.title) + '</h4><p class="muted">' + esc(w.theme) + '</p>' +
      '<div class="program-days-wrap"><table class="days"><tr><th>Day</th><th>The plan</th><th>Min</th></tr>' + rows + '</table></div>';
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
        var resultText = b.result && d && d.measure ? P.formatCount(b.result.count, d.measure) : '';
        return '<li>' + esc(d ? d.name : b.drillId) + ' — ' + b.minutes + ' min' +
          (resultText ? ' · <strong>' + esc(resultText) + '</strong>' : '') +
          (b.score ? ' · ' + esc(b.score) : '') + '</li>';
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

  /* Family spot motifs: one small inline-SVG scene per drill family,
     drawn on every library card — dink arcs for the soft game, a high
     drop trajectory for the third shot, advancing chevrons for the
     transition zone, speed lines for hands, target rings for serve &
     return, a burst for power. Pure SVG, zero requests. */
  function ballSvg(cx, cy, r) {
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#cde053"/>' +
      '<circle cx="' + (cx - r * 0.35) + '" cy="' + (cy - r * 0.35) + '" r="' + (r * 0.16) + '" fill="#0d1b2e" fill-opacity=".4"/>' +
      '<circle cx="' + (cx + r * 0.35) + '" cy="' + (cy - r * 0.3) + '" r="' + (r * 0.16) + '" fill="#0d1b2e" fill-opacity=".4"/>' +
      '<circle cx="' + cx + '" cy="' + (cy + r * 0.35) + '" r="' + (r * 0.16) + '" fill="#0d1b2e" fill-opacity=".4"/>';
  }
  function paddleSvg(x, y, rot, scale) {
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + scale + ')">' +
      '<rect x="-13" y="-20" width="26" height="34" rx="12" fill="#e63b2e"/>' +
      '<rect x="-4.5" y="12" width="9" height="16" rx="4" fill="#0d1b2e"/></g>';
  }
  var FAMILY_ART = {
    soft: '<svg viewBox="0 0 300 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><line x1="150" y1="6" x2="150" y2="58" stroke="#0d1b2e" stroke-opacity=".25" stroke-width="3"/><path d="M60 50 Q110 8 150 40" stroke="#9db32e" stroke-width="2.5" stroke-dasharray="4 5" fill="none"/><path d="M150 40 Q195 10 240 48" stroke="#9db32e" stroke-width="2.5" stroke-dasharray="4 5" fill="none"/>' + ballSvg(150, 40, 7) + paddleSvg(52, 40, -14, 0.9) + paddleSvg(248, 42, 14, 0.9) + '</svg>',
    third: '<svg viewBox="0 0 300 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M34 56 Q150 -6 262 44" stroke="#38618f" stroke-width="2.5" stroke-dasharray="4 5" fill="none"/><rect x="216" y="46" width="72" height="12" rx="3" fill="#38618f" fill-opacity=".22"/><line x1="252" y1="4" x2="252" y2="60" stroke="#0d1b2e" stroke-opacity=".2" stroke-width="3"/>' + ballSvg(262, 44, 7) + ballSvg(120, 16, 5) + paddleSvg(30, 44, -10, 0.9) + '</svg>',
    transition: '<svg viewBox="0 0 300 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="#d98a2b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M52 20 l16 12 -16 12" opacity=".45"/><path d="M116 20 l16 12 -16 12" opacity=".7"/><path d="M180 20 l16 12 -16 12"/></g><path d="M28 56 h244" stroke="#0d1b2e" stroke-opacity=".18" stroke-width="3" stroke-dasharray="8 7"/>' + ballSvg(238, 30, 8) + paddleSvg(262, 34, 12, 0.85) + '</svg>',
    hands: '<svg viewBox="0 0 300 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g stroke="#e63b2e" stroke-width="4" stroke-linecap="round" opacity=".65"><line x1="96" y1="18" x2="140" y2="18"/><line x1="88" y1="32" x2="140" y2="32"/><line x1="96" y1="46" x2="140" y2="46"/></g>' + ballSvg(168, 32, 9) + ballSvg(216, 20, 6) + ballSvg(228, 44, 6) + paddleSvg(262, 34, 16, 0.95) + '</svg>',
    serve: '<svg viewBox="0 0 300 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="#6a54b8"><circle cx="238" cy="34" r="20" stroke-opacity=".35" stroke-width="3"/><circle cx="238" cy="34" r="12" stroke-opacity=".6" stroke-width="3"/><circle cx="238" cy="34" r="4.5" fill="#6a54b8" stroke="none"/></g><path d="M52 50 Q140 2 224 28" stroke="#6a54b8" stroke-width="2.5" stroke-dasharray="4 5" fill="none"/>' + ballSvg(120, 22, 6) + paddleSvg(40, 38, -16, 0.9) + '</svg>',
    power: '<svg viewBox="0 0 300 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g stroke="#e63b2e" stroke-width="4" stroke-linecap="round"><line x1="196" y1="10" x2="206" y2="22"/><line x1="228" y1="6" x2="230" y2="20"/><line x1="258" y1="12" x2="250" y2="24"/><line x1="188" y1="34" x2="202" y2="34"/><line x1="252" y1="46" x2="240" y2="38"/></g><g stroke="#e63b2e" stroke-width="4" stroke-linecap="round" opacity=".55"><line x1="86" y1="24" x2="128" y2="28"/><line x1="80" y1="38" x2="126" y2="38"/></g>' + ballSvg(222, 33, 11) + paddleSvg(52, 36, -18, 0.95) + '</svg>'
  };
  var FAMILY_ICON = {
    soft: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15 Q12 5 20 15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="9" r="2.4" fill="#cde053" stroke="currentColor" stroke-width="1.4"/></svg>',
    third: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 19 Q12 2 21 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="21" cy="14" r="2.2" fill="#cde053" stroke="currentColor" stroke-width="1.3"/></svg>',
    transition: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7l5 5-5 5M11 7l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    hands: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h9M2 12h10M3 16h9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="17" cy="12" r="3.4" fill="#cde053" stroke="currentColor" stroke-width="1.5"/></svg>',
    serve: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="15" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="15" cy="10" r="2" fill="currentColor"/><path d="M3 20 Q8 8 12 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    power: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.2 6.2L21 9l-5 4.4L17.5 21 12 17.3 6.5 21 8 13.4 3 9l6.8-.8z" fill="#cde053" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>'
  };

  function bestCardHtml(d, famName, badge) {
    var best = record.bests[d.id];
    var target = P.targetFor(d, currentTier());
    var historyHtml = '';
    if (best && best.history && best.history.length) {
      historyHtml = '<ul class="best-history">' + best.history.slice().reverse().slice(0, 5).map(function (h) {
        return '<li>' + esc(h.value) + (h.date ? ' · ' + esc(fmtDate(h.date)) : '') + '</li>';
      }).join('') + '</ul>';
    }
    return '<article class="drill-card' + (d.progression ? ' prog-card' : '') + '">' +
      '<span class="fam">' + esc(badge) + ' · ' + esc(famName) + '</span>' +
      '<div class="drill-art art-' + d.family + '">' + (FAMILY_ART[d.family] || '') + '</div>' +
      '<h4>' + esc(d.name) + '</h4>' +
      '<p>' + esc(d.how) + '</p>' +
      '<p>Target (' + esc(P.tierById(currentTier()).name) + '): <span class="target">' + esc(target) + '</span>' +
      (best && best.value ? ' · My best: <strong>' + esc(best.value) + '</strong>' + (best.date ? ' (' + esc(fmtDate(best.date)) + ')' : '') : '') + '</p>' +
      historyHtml +
      '<div class="best-row"><label>My best (count) <input type="number" min="0" max="9999" step="any" inputmode="decimal" data-best-input="' + d.id + '" value="' + (best && best.count !== null && best.count !== undefined ? best.count : '') + '" placeholder="' + (d.measure ? esc(String(d.measure.count)) : '') + '" autocomplete="off"></label>' +
      '<span class="best-unit muted">' + (d.measure ? esc(d.measure.of ? 'of ' + d.measure.of + ' ' + d.measure.unit : d.measure.unit) : '') + '</span>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-best-save="' + d.id + '">Save best</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-add-plan="' + d.id + '">Add to session plan</button></div></article>';
  }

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
      html += '<h3 class="family-head"><span class="family-ico">' + (FAMILY_ICON[f.id] || '') + '</span>' + esc(f.name) + '</h3><p class="family-blurb">' + esc(f.blurb) + '</p>';
      P.drillsInFamily(f.id).forEach(function (d) {
        html += bestCardHtml(d, f.name, 'Drill ' + d.id.slice(1));
      });
      html += '<h4 class="prog-head">Pro progressions · ' + esc(f.name) + '</h4>';
      P.progressionsInFamily(f.id).forEach(function (d) {
        html += bestCardHtml(d, f.name, 'Pro progression');
      });
    });
    $('drill-list').innerHTML = html;
    $('drill-list').querySelectorAll('[data-best-save]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.dataset.bestSave;
        var d = P.drillById(id);
        var raw = $('drill-list').querySelector('[data-best-input="' + id + '"]').value;
        if (raw === '' || !isFinite(+raw)) {
          delete record.bests[id];
          save(); render();
          toast('Best cleared.');
          return;
        }
        var count = Math.min(9999, Math.max(0, Math.round((+raw) * 10) / 10));
        var prev = record.bests[id];
        var history = prev && prev.history ? prev.history.slice() : [];
        var lastEntry = history[history.length - 1];
        var entry = { value: P.formatCount(count, d.measure), count: count, unit: d.measure.unit, date: todayISO() };
        if (!lastEntry || lastEntry.count !== count || lastEntry.date !== entry.date) history.push(entry);
        record.bests[id] = { value: entry.value, count: count, unit: d.measure.unit, date: entry.date, history: history };
        save(); render();
        toast('New best saved. Chase it again next session.');
      });
    });
    $('drill-list').querySelectorAll('[data-add-plan]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pl = activePlan();
        if (!pl) {
          pl = {
            id: uid(), name: 'Plan 1', date: todayISO(), focus: '',
            warmups: P.WARMUPS.map(function () { return false; }), blocks: []
          };
          record.plans.push(pl);
          record.activePlanId = pl.id;
        }
        pl.blocks.push({ drillId: btn.dataset.addPlan, minutes: 10 });
        syncPlannedMirror();
        save(); render();
        toast('Added to ' + pl.name + '.');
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
        ' · win rate ' + st.winPct + '% · points ' + st.pointsFor + ' for, ' + st.pointsAgainst + ' against.' +
        (st.uePerGame !== null ? ' Unforced errors: ' + st.uePerGame + ' per game across ' + st.ueMatches + ' tallied match' + (st.ueMatches === 1 ? '' : 'es') + '.' : '')
      : 'No matches logged yet. One fix per match, not five — pick the leak that cost the most points.';
    $('match-list').innerHTML = record.matches.slice().reverse().map(function (m) {
      var r = P.matchResult(m.games);
      var scores = m.games.map(function (g) { return g.us + '–' + g.them; }).join(', ');
      /* Per-game score bars: us (green) over them (red), widths against
         the biggest game total in the match — the shape of the match at
         a glance, with the exact scores kept as text. */
      var gMax = Math.max.apply(null, m.games.map(function (g) { return Math.max(g.us, g.them, 1); }));
      var bars = '<div class="game-bars">' + m.games.map(function (g, gi) {
        return '<div class="game-bar"><span>Game ' + (gi + 1) + '</span>' +
          '<span class="gb-track"><span class="gb-us" data-gpct="' + (g.us / gMax) * 100 + '"></span>' +
          '<span class="gb-them" data-gpct="' + (g.them / gMax) * 100 + '"></span></span>' +
          '<span class="gb-score">' + g.us + '–' + g.them + '</span></div>';
      }).join('') + '</div>';
      return '<article class="entry"><div class="entry-head"><strong>' + esc(fmtDate(m.date)) + '</strong>' +
        (r ? '<span class="result-chip result-' + r + '">' + r + '</span>' : '') + '</div>' +
        '<p class="meta">' + esc([m.event, m.partner ? 'with ' + m.partner : '', m.opponents ? 'vs ' + m.opponents : '', m.oppRating ? 'opp. rating ' + m.oppRating : ''].filter(Boolean).join(' · ')) + '</p>' +
        '<p>Games: ' + esc(scores) + '</p>' + bars +
        (m.ue !== null && m.ue !== undefined ? '<p class="meta">Unforced errors: ' + m.ue + ' (' + (Math.round((m.ue / m.games.length) * 10) / 10) + ' per game)</p>' : '') +
        (m.fix ? '<p><strong>The one fix:</strong> ' + esc(m.fix) + '</p>' : '') +
        '<button type="button" class="btn btn-danger-ghost btn-sm" data-del-match="' + esc(m.id) + '">Delete entry</button></article>';
    }).join('');
    $('match-list').querySelectorAll('.gb-us, .gb-them').forEach(function (b) {
      var pct = parseFloat(b.dataset.gpct);
      if (isFinite(pct)) animateFill(b, pct);
    });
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
    var ueRaw = $('m-ue').value;
    record.matches.push({
      id: uid(), date: $('m-date').value || todayISO(),
      partner: $('m-partner').value.trim(), opponents: $('m-opponents').value.trim(),
      event: $('m-event').value.trim(),
      oppRating: $('m-opprating').value.trim(),
      ue: ueRaw === '' ? null : Math.min(999, Math.max(0, Math.round(+ueRaw) || 0)),
      games: games, fix: $('m-fix').value.trim()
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
      var curM = latest && latest.measured ? latest.measured[s.name] : null;
      var opts = '<option value="">—</option>';
      for (var v = 1; v <= 5; v++) {
        opts += '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + v + '</option>';
      }
      var measureHtml = '';
      if (s.measure) {
        var st = curM !== null && curM !== undefined ? P.measuredStatus(s, curM, currentTier()) : null;
        var barVal = s.measure.bars[currentTier()];
        /* Count-vs-bar meter: for lower-is-better measures (error
           counts) a full bar means "at or beyond the ceiling", so the
           fill is capped at the bar and turns green only when met. */
        var mPct = st ? Math.min(100, (curM / barVal) * 100) : 0;
        measureHtml = '<span class="smeasure"><label>Measured: ' + esc(s.measure.prompt) +
          ' <input type="number" min="0" max="9999" step="any" inputmode="decimal" data-measured="' + esc(s.name) + '" value="' + (curM !== null && curM !== undefined ? curM : '') + '" aria-label="' + esc(s.name) + ' measured count"></label>' +
          '<span class="muted">Bar: ' + barVal + ' ' + esc(s.measure.unit) + '</span>' +
          (st ? '<span class="mbar" aria-hidden="true"><span class="mbar-fill' + (st.met ? ' met' : '') + '" data-mpct="' + mPct + '"></span></span><strong class="' + (st.met ? 'met' : 'short') + '">' + (st.met ? 'bar met' : 'short by ' + st.shortBy) + '</strong>' : '') +
          '</span>';
      }
      var meterHtml = '<span class="seg-meter" data-meter-for="' + esc(s.name) + '" aria-hidden="true">' +
        [1, 2, 3, 4, 5].map(function (n) { return '<i class="' + (cur !== null && cur !== undefined && n <= cur ? 'on' : '') + '"></i>'; }).join('') + '</span>';
      html += '<div class="skill-row"><span class="sname">' + esc(s.name) + meterHtml + '</span>' +
        '<span class="sstd">' + esc(tier.anchor.charAt(0).toUpperCase() + tier.anchor.slice(1)) + ' looks like: ' + esc(P.standardFor(s, currentTier())) + measureHtml + '</span>' +
        '<select data-skill="' + esc(s.name) + '" aria-label="' + esc(s.name) + ' score">' + opts + '</select></div>';
    });
    $('skill-rows').innerHTML = html;
    /* Measured-vs-bar fills animate in from 0 after paint. */
    $('skill-rows').querySelectorAll('.mbar-fill').forEach(function (f) {
      var pct = parseFloat(f.dataset.mpct);
      if (isFinite(pct)) animateFill(f, pct);
    });
    /* Score selects light their segment meter live, before saving. */
    $('skill-rows').querySelectorAll('[data-skill]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        var meter = $('skill-rows').querySelector('[data-meter-for="' + CSS.escape(sel.dataset.skill) + '"]');
        if (!meter) return;
        var v = sel.value === '' ? 0 : +sel.value;
        meter.querySelectorAll('i').forEach(function (seg, i) {
          seg.classList.toggle('on', i < v);
        });
      });
    });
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
          return '<article class="drill-card"><div class="drill-art art-' + d.family + '">' + (FAMILY_ART[d.family] || '') + '</div><h4>' + esc(d.name) + '</h4><p>' + esc(d.how) + '</p>' +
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
        var ms = P.measuredSummary(a, currentTier());
        var mNames = Object.keys(ms);
        var measuredLine = mNames.length
          ? '<p class="meta">Measured: ' + mNames.map(function (name) {
              var st = ms[name];
              var sk = P.SKILLS.filter(function (x) { return x.name === name; })[0];
              return esc(name) + ' ' + st.count + ' ' + esc(sk.measure.unit) + ' (bar ' + st.bar + ' — ' + (st.met ? 'met' : 'short by ' + st.shortBy) + ')';
            }).join(' · ') + '</p>'
          : '';
        return '<article class="entry"><div class="entry-head"><strong>' + esc(fmtDate(a.date)) + '</strong>' +
          '<span class="meta">average ' + (s2.average !== null ? s2.average.toFixed(1) : '—') + prevLine + '</span></div>' +
          (a.note ? '<p>' + esc(a.note) + '</p>' : '') +
          '<p class="meta">Lowest: ' + s2.lowest.map(function (x) { return esc(x.skill) + ' ' + x.score; }).join(', ') + '</p>' +
          measuredLine + '</article>';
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
    var measured = {};
    $('skill-rows').querySelectorAll('[data-measured]').forEach(function (inp) {
      if (inp.value !== '' && isFinite(+inp.value)) measured[inp.dataset.measured] = Math.min(9999, Math.max(0, +inp.value));
    });
    record.assessments.push({ id: uid(), date: todayISO(), scores: scores, measured: measured, note: $('a-note').value.trim() });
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
  function renderRatings() {
    var wrap = $('rating-list');
    if (!record.ratings.length) {
      wrap.innerHTML = '<p class="muted">No dated rating entries yet. Add one each time your rating or DUPR moves — Trends turns them into your rating line.</p>';
      return;
    }
    wrap.innerHTML = record.ratings.slice().reverse().map(function (r) {
      return '<div class="rating-row"><span><strong>' + esc(r.value) + '</strong> · ' + esc(fmtDate(r.date)) + '</span>' +
        '<button type="button" class="btn btn-danger-ghost btn-sm" data-rating-del="' + esc(r.date) + '|' + esc(r.value) + '">Delete</button></div>';
    }).join('');
    wrap.querySelectorAll('[data-rating-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var parts = btn.dataset.ratingDel.split('|');
        var idx = record.ratings.findIndex(function (r) { return r.date === parts[0] && r.value === parts[1]; });
        if (idx >= 0) record.ratings.splice(idx, 1);
        var latest = record.ratings[record.ratings.length - 1];
        record.profile.rating = latest ? latest.value : record.profile.rating;
        save(); render();
        toast('Rating entry deleted.');
      });
    });
  }

  $('rating-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var date = $('rt-date').value;
    var value = $('rt-value').value.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !isFinite(parseFloat(value))) {
      toast('Enter a date and a numeric rating, e.g. 3.75.');
      return;
    }
    record.ratings.push({ date: date, value: value });
    record.ratings.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    record.profile.rating = record.ratings[record.ratings.length - 1].value;
    save(); render();
    toast('Rating logged: ' + value + ' on ' + fmtDate(date) + '.');
  });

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
    renderRatings();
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

  /* ---------------- CSV export / import ---------------- */
  $('btn-csv-sessions').addEventListener('click', function () {
    download('pickleball-sessions.csv',
      new Blob([P.sessionsToCSV(record)], { type: 'text/csv' }));
    toast('Session log downloaded as CSV — flat rows, drill names included.');
  });

  $('btn-csv-matches').addEventListener('click', function () {
    download('pickleball-matches.csv',
      new Blob([P.matchesToCSV(record.matches)], { type: 'text/csv' }));
    toast('Match log downloaded as CSV.');
  });

  $('btn-csv-import').addEventListener('click', function () { $('file-csv-import').click(); });
  $('file-csv-import').addEventListener('change', function () {
    var file = this.files && this.files[0];
    this.value = '';
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var result = P.matchesFromCSV(String(reader.result));
      if (!result.matches.length) {
        toast('No matches imported. ' + (result.errors[0] || 'Check the file format.'));
        return;
      }
      var msg = 'Import ' + result.matches.length + ' match' + (result.matches.length === 1 ? '' : 'es') + ' from this CSV? They are ADDED to your match log — nothing is overwritten.' +
        (result.errors.length ? '\n\nSkipped rows:\n' + result.errors.join('\n') : '');
      if (!window.confirm(msg)) return;
      result.matches.forEach(function (m) { m.id = uid(); record.matches.push(m); });
      record.matches.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
      save(); render();
      toast(result.matches.length + ' matches imported.');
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
  $('rt-date').value = todayISO();
  logBlocks.setBlocks(null);
  renderMatchForm();
  render();
})();
