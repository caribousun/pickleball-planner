/* Pickleball Practice Planner — pure logic + content library.
   Loaded by the browser app and by the Node unit tests.
   Content (24 drills in six families, the 16-skill self-assessment,
   the 4-week program, the warm-up checklist) comes from the printed
   Pickleball Practice Planner (Tuckory), so the app and the planner
   teach the same system. No DOM, no storage, no network in here. */
(function (global) {
  'use strict';

  var PRODUCT_ID = 'pickleball-planner';
  var BACKUP_VERSION = 1;

  /* ---------------- content: drill library ---------------- */
  var FAMILIES = [
    { id: 'soft', name: 'The soft game', blurb: 'The kitchen wins more points than the baseline ever will. These four build soft hands and patience.' },
    { id: 'third', name: 'The third shot', blurb: 'The third shot decides whether you attack or defend the point. Drops when you can, drives when you should.' },
    { id: 'transition', name: 'The transition zone', blurb: 'More points are lost between the baseline and the kitchen than anywhere else on the court.' },
    { id: 'hands', name: 'Hands at the kitchen', blurb: 'Kitchen fights are won by the player who swings least. Punch, block, counter: small movements, early paddle.' },
    { id: 'serve', name: 'Serve & return', blurb: 'The two shots that start every rally. Depth beats pace on both of them, every time.' },
    { id: 'power', name: 'Power & finishing', blurb: 'Attacking is a decision before it is a shot. Balls above the net get finished; balls below it get respected.' }
  ];

  var DRILLS = [
    // The soft game (drills 1-4)
    { id: 'd1', family: 'soft', name: 'Cross-court dink rally', how: 'Both players at the kitchen line. Dink diagonally only, low over the net, bouncing in the kitchen. A ball that can be attacked does not count. Play rounds to 30 clean dinks.', target: '30 in a row' },
    { id: 'd2', family: 'soft', name: 'Straight-on dink ladder', how: 'Face your partner across the net and rally straight-on dinks. Every 20 in a row, switch: forehand side only, then backhand side only. Soft hands, feet still.', target: '50 total' },
    { id: 'd3', family: 'soft', name: 'Dink to a target', how: 'Lay a towel in the far kitchen corner. Dink cross-court and try to land the ball on it. Count your hits in 20 balls, then move the towel to the other corner.', target: '12 of 20' },
    { id: 'd4', family: 'soft', name: 'Block the kitchen attack', how: 'Partner at the kitchen line attacks medium-pace balls at you. Block each one soft so it drops into the kitchen. Loose grip, paddle out front, no swing.', target: '8 of 10 in' },
    // The third shot (drills 5-8)
    { id: 'd5', family: 'third', name: 'Baseline drop', how: 'You at the baseline, partner at the kitchen feeding or catching. Drop the ball so it arcs over the net and lands in the kitchen. Three sets of ten, rest between sets.', target: '7 of 10 in' },
    { id: 'd6', family: 'third', name: 'Mid-court drop & advance', how: 'Drop from the transition zone, take two steps in behind it, split-step, and reset the next feed. The feet are the drill; the drop is the excuse.', target: '15 straight' },
    { id: 'd7', family: 'third', name: 'Drop or drive: the read', how: 'Partner returns vary: short returns get dropped, deep or high returns get driven. Call "drop" or "drive" out loud before you hit. The call is scored, then the shot.', target: '8 of 10 reads' },
    { id: 'd8', family: 'third', name: 'Drive it, then drop it', how: 'Drive the third ball low at the returner, then drop the fifth ball soft into the kitchen. Two shots, one plan. Three sets of eight pairs.', target: '6 of 8 fifths in' },
    // The transition zone (drills 9-12)
    { id: 'd9', family: 'transition', name: 'Transition resets', how: 'Partner feeds medium balls at your feet while you stand mid-court. Reset every one into the kitchen, stepping forward after each clean reset.', target: '12 in a row' },
    { id: 'd10', family: 'transition', name: 'Block & advance', how: 'Start mid-court. Block a firm feed soft into the kitchen, advance behind it to the line, then finish with a five-ball dink rally. Walk the whole journey.', target: '10 straight' },
    { id: 'd11', family: 'transition', name: 'Survive the middle', how: 'Live drill: you start in the transition zone, partner at the kitchen feeds with pace. Survive five balls, then play the point out. Losing slowly is progress.', target: 'Win 4 of 10' },
    { id: 'd12', family: 'transition', name: 'The reset ladder', how: 'Feeds climb every five balls: dink pace, then medium drives, then hard drives. Count the highest level you clear without a miss. Note the level in My Best.', target: 'Clear level 3' },
    // Hands at the kitchen (drills 13-16)
    { id: 'd13', family: 'hands', name: 'Volley to volley', how: 'Both players at the kitchen line. Punch volleys back and forth, no swings, no backswing. When it gets wild, catch, breathe, restart. Build the rally count.', target: '40 in a row' },
    { id: 'd14', family: 'hands', name: 'Fast-hands feeds', how: 'Partner at the kitchen feeds rapid balls, alternating forehand and backhand sides without warning. You block or punch each one back. Thirty feeds per round.', target: '25 of 30 clean' },
    { id: 'd15', family: 'hands', name: 'Block the speed-up', how: 'Partner speeds the ball up at you from the dink rally. Block it soft into the kitchen, or counter only when it sits above the net. Reading which is the skill.', target: '8 of 10 handled' },
    { id: 'd16', family: 'hands', name: 'Counter at the feet', how: 'Partner attacks a loose ball; you counter cross-court at their feet, low and dipping. Aim small: the far hip and the sideline are your targets.', target: '7 of 10 in' },
    // Serve & return (drills 17-20)
    { id: 'd17', family: 'serve', name: 'Serve deep to the towel', how: 'Towel across the back third of the service box. Ten serves each side; count the ones that land beyond it. Vary your target corner every five serves.', target: '16 of 20' },
    { id: 'd18', family: 'serve', name: 'Serve + the plan', how: 'Serve, then your partner returns at random. Play the third shot the return asks for: drop the deep ones, drive the short ones. Call your plan before the serve.', target: '8 of 10 thirds in' },
    { id: 'd19', family: 'serve', name: 'Return deep & come in', how: 'Partner serves. Return deep to the middle third, then move in behind it and split-step at the transition zone. The return buys your feet time.', target: '16 of 20 deep' },
    { id: 'd20', family: 'serve', name: 'Return their best', how: 'Partner serves their hardest and best-placed serves. Your only job: high, deep, in. Margin is the whole drill. Count returns that land in play.', target: '15 of 20 in' },
    // Power & finishing (drills 21-24)
    { id: 'd21', family: 'power', name: 'Drive at the feet', how: 'From the baseline or mid-court, drive low at a cone set at the kitchen line: the returner\u2019s feet. Low and dipping beats hard and high. Twenty balls.', target: '12 of 20 at feet' },
    { id: 'd22', family: 'power', name: 'Speed-up off the dink', how: 'Dink rally with a rule: when a ball bounces above net height, speed it up at your partner\u2019s hip. Partner calls the go-balls you missed. Learn the height by eye.', target: '7 of 10 clean' },
    { id: 'd23', family: 'power', name: 'The put-away ladder', how: 'Partner feeds balls at rising heights, low to high. Put away only the ones above the tape; reset everything below it. The choices are scored, not the winners.', target: '9 of 10 choices' },
    { id: 'd24', family: 'power', name: 'Overhead finish', how: 'Partner lobs from the kitchen. Turn sideways, track the ball with your free hand, and finish overhead to the open court. Footwork first, power second.', target: '8 of 10 in' }
  ];

  var DRILL_BY_ID = {};
  DRILLS.forEach(function (d) { DRILL_BY_ID[d.id] = d; });
  var FAMILY_BY_ID = {};
  FAMILIES.forEach(function (f) { FAMILY_BY_ID[f.id] = f; });

  function drillById(id) { return DRILL_BY_ID[id] || null; }
  function familyById(id) { return FAMILY_BY_ID[id] || null; }
  function drillsInFamily(famId) { return DRILLS.filter(function (d) { return d.family === famId; }); }

  /* ---------------- content: 16-skill self-assessment ---------------- */
  var SKILLS = [
    { name: 'Serve', standard: 'Deep, placed, and in: 8 of 10 land in the back third', drills: ['d17', 'd18'] },
    { name: 'Return of serve', standard: 'Deep to the middle or a backhand; moving in behind it', drills: ['d19', 'd20'] },
    { name: 'Forehand drive', standard: 'Topspin, controlled, aimed at feet or an open lane', drills: ['d21', 'd8'] },
    { name: 'Backhand drive', standard: 'One or two hands, reliable cross-court under pressure', drills: ['d21', 'd14'] },
    { name: 'Dinks', standard: 'Patient, low, cross-court; rallies 20 calmly', drills: ['d1', 'd2', 'd3'] },
    { name: 'Third-shot drop', standard: 'Lands soft in the kitchen from anywhere, most times', drills: ['d5', 'd6', 'd8'] },
    { name: 'Third-shot drive', standard: 'Low and dipping at the returner\u2019s feet', drills: ['d7', 'd8', 'd21'] },
    { name: 'Transition resets', standard: 'Blocks mid-court balls soft into the kitchen', drills: ['d9', 'd12', 'd10'] },
    { name: 'Volleys', standard: 'Punch volleys placed, not swatted; hands stay out front', drills: ['d13', 'd14'] },
    { name: 'Blocks & counters', standard: 'Blocks the speed-up, counters the loose one', drills: ['d15', 'd16', 'd4'] },
    { name: 'Speed-ups & put-aways', standard: 'Attacks balls above the net and finishes them', drills: ['d22', 'd23'] },
    { name: 'Overheads & lobs', standard: 'Overheads put away; lobs used as a reset tool', drills: ['d24'] },
    { name: 'Footwork & split-step', standard: 'Split-steps on every opponent contact', drills: ['d10', 'd6', 'd24'] },
    { name: 'Court positioning', standard: 'Moves as one with partner; middle never donated', drills: ['d11', 'd10'] },
    { name: 'Shot selection', standard: 'Green attacked, yellow waited on, red reset', drills: ['d7', 'd23'] },
    { name: 'Mental game', standard: 'Reset routine between points; calm at 9-9', drills: ['d2', 'd1'] }
  ];
  var SKILL_BY_NAME = {};
  SKILLS.forEach(function (s) { SKILL_BY_NAME[s.name] = s; });

  /* ---------------- content: warm-ups + 4-week program ---------------- */
  var WARMUPS = ['Joint circles', 'Jog & side shuffles', 'Shadow swings', 'Wall volleys',
    'Dink warm-up rally', '10 practice serves', '10 practice drops', 'Split-steps'];

  var PROGRAM = [
    { week: 'Week 1', title: 'Groove the soft game', theme: 'Patience. If your dink rally count doubles this week, the week worked.', days: [
      { day: 'Day 1', plan: 'Benchmarks first, then drills 1 and 2, easy pace', minutes: 45 },
      { day: 'Day 2', plan: 'Drills 3 and 4, then skinny singles to 7', minutes: 40 },
      { day: 'Day 3', plan: 'Light or rest. Solo option: drill 2 against a wall', minutes: 15 },
      { day: 'Day 4', plan: 'Drills 1 and 3, then games with one rule: no speed-ups', minutes: 45 },
      { day: 'Day 5', plan: 'Match day: three games, then log a match', minutes: 60 },
      { day: 'Day 6', plan: 'Beat your My Best: drills 1-4, chase the numbers', minutes: 30 } ] },
    { week: 'Week 2', title: 'Own the third shot', theme: 'The drop becomes the default. Drives are for short and high returns only.', days: [
      { day: 'Day 1', plan: 'Drills 5 and 6, slow and grooved, video if you can', minutes: 45 },
      { day: 'Day 2', plan: 'Drill 7 (the read) and drill 8, pairs of shots', minutes: 40 },
      { day: 'Day 3', plan: 'Light or rest. Solo option: drill 5 off a wall feed', minutes: 15 },
      { day: 'Day 4', plan: 'Drills 6 and 7, then games: every third shot called out loud', minutes: 45 },
      { day: 'Day 5', plan: 'Match day: three games, log a match with tallies', minutes: 60 },
      { day: 'Day 6', plan: 'Beat your My Best: drills 5-8, re-test drill 5 target', minutes: 30 } ] },
    { week: 'Week 3', title: 'Hands & the middle', theme: 'Survive the transition zone, then win the kitchen fight without swinging.', days: [
      { day: 'Day 1', plan: 'Drills 9 and 10, the whole journey forward', minutes: 45 },
      { day: 'Day 2', plan: 'Drills 13 and 14, hands only, no backswings allowed', minutes: 40 },
      { day: 'Day 3', plan: 'Light or rest. Solo option: drill 13 volleys off a wall', minutes: 15 },
      { day: 'Day 4', plan: 'Drills 11, 12, 15: survival, then blocking attacks', minutes: 45 },
      { day: 'Day 5', plan: 'Match day: three games, log a match with tallies', minutes: 60 },
      { day: 'Day 6', plan: 'Beat your My Best: drills 9-16, chase the numbers', minutes: 30 } ] },
    { week: 'Week 4', title: 'Play it in', theme: 'Transfer. Everything points at real games, then the benchmarks tell the truth.', days: [
      { day: 'Day 1', plan: 'Serve & return day: drills 17-20 as a circuit', minutes: 45 },
      { day: 'Day 2', plan: 'Power with a leash: drills 21-24, choices scored', minutes: 40 },
      { day: 'Day 3', plan: 'Light or rest. Solo option: drill 17, serve to the towel', minutes: 15 },
      { day: 'Day 4', plan: 'Your three leaks only: the drills your assessment names', minutes: 45 },
      { day: 'Day 5', plan: 'Match day: best of three, full match log', minutes: 60 },
      { day: 'Day 6', plan: 'Benchmarks re-tested, then a game to celebrate', minutes: 45 } ] }
  ];

  /* ---------------- session math ---------------- */
  function coerceMinutes(m) {
    var n = Math.round(+m);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function sessionMinutes(blocks) {
    if (!Array.isArray(blocks)) return 0;
    return blocks.reduce(function (s, b) { return s + coerceMinutes(b && b.minutes); }, 0);
  }

  /* blocks: [{drillId, minutes}] — returns {ok, errors:[strings]} */
  function validateBlocks(blocks) {
    var errors = [];
    if (!Array.isArray(blocks) || blocks.length === 0) {
      return { ok: false, errors: ['Add at least one drill block.'] };
    }
    blocks.forEach(function (b, i) {
      if (!b || !DRILL_BY_ID[b.drillId]) errors.push('Block ' + (i + 1) + ': unknown drill.');
      else if (coerceMinutes(b.minutes) < 1 || coerceMinutes(b.minutes) > 240) {
        errors.push('Block ' + (i + 1) + ': minutes must be between 1 and 240.');
      }
    });
    return { ok: errors.length === 0, errors: errors };
  }

  /* ---------------- session log aggregation ---------------- */
  /* sessions: [{date, blocks:[{drillId, minutes, score}]}] */
  function aggregateLog(sessions) {
    var out = {
      count: 0, totalMinutes: 0, byFamily: {}, drillCounts: {},
      scoredBlocks: 0, lastDate: null
    };
    if (!Array.isArray(sessions)) return out;
    FAMILIES.forEach(function (f) { out.byFamily[f.id] = 0; });
    sessions.forEach(function (s) {
      if (!s || !Array.isArray(s.blocks)) return;
      out.count++;
      out.totalMinutes += sessionMinutes(s.blocks);
      if (typeof s.date === 'string' && (!out.lastDate || s.date > out.lastDate)) out.lastDate = s.date;
      s.blocks.forEach(function (b) {
        var d = b && DRILL_BY_ID[b.drillId];
        if (!d) return;
        var mins = coerceMinutes(b.minutes);
        out.byFamily[d.family] += mins;
        if (!out.drillCounts[d.id]) out.drillCounts[d.id] = { sessions: 0, minutes: 0 };
        out.drillCounts[d.id].sessions++;
        out.drillCounts[d.id].minutes += mins;
        if (typeof b.score === 'string' && b.score.trim() !== '') out.scoredBlocks++;
      });
    });
    return out;
  }

  /* Minutes logged in the ISO week containing dateISO ('YYYY-MM-DD'). */
  function weekMinutes(sessions, dateISO) {
    if (!Array.isArray(sessions) || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO || '')) return 0;
    var d = new Date(dateISO + 'T12:00:00');
    var dow = (d.getDay() + 6) % 7; // Monday = 0
    var monday = new Date(d); monday.setDate(d.getDate() - dow);
    var sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
    function key(x) {
      return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2);
    }
    var lo = key(monday), hi = key(sunday);
    return sessions.reduce(function (sum, s) {
      if (s && typeof s.date === 'string' && s.date >= lo && s.date <= hi) {
        return sum + sessionMinutes(s.blocks);
      }
      return sum;
    }, 0);
  }

  /* ---------------- assessment analytics ---------------- */
  /* scores: {skillName: 1..5} */
  function assessmentSummary(scores) {
    var vals = [], rated = [];
    SKILLS.forEach(function (s) {
      var v = scores ? +scores[s.name] : NaN;
      if (isFinite(v) && v >= 1 && v <= 5) { vals.push(v); rated.push({ skill: s.name, score: v }); }
    });
    var average = vals.length ? Math.round((vals.reduce(function (a, b) { return a + b; }, 0) / vals.length) * 10) / 10 : null;
    var lowest = rated.slice().sort(function (a, b) {
      if (a.score !== b.score) return a.score - b.score;
      return a.skill < b.skill ? -1 : 1;
    }).slice(0, 3);
    var highest = rated.slice().sort(function (a, b) {
      if (a.score !== b.score) return b.score - a.score;
      return a.skill < b.skill ? -1 : 1;
    }).slice(0, 3);
    return { average: average, ratedCount: vals.length, lowest: lowest, highest: highest };
  }

  /* Skill names -> deduped drill list that answers them, library order. */
  function suggestDrills(skillNames) {
    var wanted = {};
    (skillNames || []).forEach(function (name) {
      var s = SKILL_BY_NAME[name];
      if (s) s.drills.forEach(function (id) { wanted[id] = true; });
    });
    return DRILLS.filter(function (d) { return wanted[d.id]; });
  }

  /* Compare two assessment score maps: {skill: {before, after, delta}}. */
  function assessmentDelta(before, after) {
    var out = {};
    SKILLS.forEach(function (s) {
      var b = before ? +before[s.name] : NaN;
      var a = after ? +after[s.name] : NaN;
      if (isFinite(b) && isFinite(a)) out[s.name] = { before: b, after: a, delta: a - b };
    });
    return out;
  }

  /* ---------------- match math ---------------- */
  /* games: [{us, them}] — a game counts when either side has a score. */
  function matchResult(games) {
    if (!Array.isArray(games)) return null;
    var won = 0, lost = 0;
    games.forEach(function (g) {
      if (!g) return;
      var us = +g.us, them = +g.them;
      if (!isFinite(us) || !isFinite(them)) return;
      if (us > them) won++; else if (them > us) lost++;
    });
    if (won === 0 && lost === 0) return null;
    return won > lost ? 'W' : (lost > won ? 'L' : 'D');
  }

  function matchStats(matches) {
    var out = { played: 0, wins: 0, losses: 0, draws: 0, winPct: null, pointsFor: 0, pointsAgainst: 0 };
    if (!Array.isArray(matches)) return out;
    matches.forEach(function (m) {
      if (!m) return;
      var r = matchResult(m.games);
      if (!r) return;
      out.played++;
      if (r === 'W') out.wins++; else if (r === 'L') out.losses++; else out.draws++;
      (m.games || []).forEach(function (g) {
        if (!g) return;
        var us = +g.us, them = +g.them;
        if (isFinite(us)) out.pointsFor += us;
        if (isFinite(them)) out.pointsAgainst += them;
      });
    });
    if (out.played > 0) out.winPct = Math.round((out.wins / out.played) * 100);
    return out;
  }

  /* ---------------- escaping ---------------- */
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ---------------- record shape / backup hardening ---------------- */
  function blankRecord() {
    return {
      version: 1,
      profile: { name: '', hand: 'right', homeCourt: '', rating: '', paddle: '', style: '', why: '' },
      bests: {},
      planned: null,
      sessions: [],
      assessments: [],
      goals: [],
      matches: [],
      sampleMode: false,
      lastBackupAt: null
    };
  }

  function isPlainObject(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function str(x, max) {
    var s = typeof x === 'string' ? x : (x == null ? '' : String(x));
    return typeof max === 'number' ? s.slice(0, max) : s;
  }
  function score15(x) {
    var n = Math.round(+x);
    return isFinite(n) ? Math.min(5, Math.max(1, n)) : null;
  }
  function score110(x) {
    if (x === '' || x == null) return null;
    var n = Math.round(+x);
    return isFinite(n) ? Math.min(10, Math.max(1, n)) : null;
  }

  function normalizeBlocks(blocks) {
    if (!Array.isArray(blocks)) return [];
    var out = [];
    blocks.forEach(function (b) {
      if (!b || !DRILL_BY_ID[b.drillId]) return;
      out.push({
        drillId: b.drillId,
        minutes: Math.min(240, Math.max(0, coerceMinutes(b.minutes))),
        score: str(b.score, 60)
      });
    });
    return out;
  }

  function normalizeRecord(r) {
    var out = blankRecord();
    if (!isPlainObject(r)) return out;
    if (isPlainObject(r.profile)) {
      out.profile.name = str(r.profile.name, 80);
      out.profile.hand = r.profile.hand === 'left' ? 'left' : 'right';
      out.profile.homeCourt = str(r.profile.homeCourt, 80);
      out.profile.rating = str(r.profile.rating, 20);
      out.profile.paddle = str(r.profile.paddle, 80);
      out.profile.style = str(r.profile.style, 60);
      out.profile.why = str(r.profile.why, 500);
    }
    if (isPlainObject(r.bests)) {
      Object.keys(r.bests).forEach(function (id) {
        if (!DRILL_BY_ID[id] || !isPlainObject(r.bests[id])) return;
        out.bests[id] = { value: str(r.bests[id].value, 60), date: str(r.bests[id].date, 10) };
      });
    }
    if (isPlainObject(r.planned)) {
      out.planned = {
        date: str(r.planned.date, 10),
        focus: str(r.planned.focus, 120),
        warmups: WARMUPS.map(function (_, i) {
          return Array.isArray(r.planned.warmups) ? r.planned.warmups[i] === true : false;
        }),
        blocks: normalizeBlocks(r.planned.blocks).map(function (b) { return { drillId: b.drillId, minutes: b.minutes }; })
      };
    }
    if (Array.isArray(r.sessions)) {
      out.sessions = r.sessions.filter(isPlainObject).map(function (s) {
        return {
          id: str(s.id, 40) || 's',
          date: str(s.date, 10),
          focus: str(s.focus, 120),
          withWhom: str(s.withWhom, 80),
          blocks: normalizeBlocks(s.blocks),
          energy: score110(s.energy),
          effort: score110(s.effort),
          clicked: str(s.clicked, 300),
          fix: str(s.fix, 200)
        };
      });
    }
    if (Array.isArray(r.assessments)) {
      out.assessments = r.assessments.filter(isPlainObject).map(function (a) {
        var scores = {};
        if (isPlainObject(a.scores)) {
          SKILLS.forEach(function (sk) {
            var v = score15(a.scores[sk.name]);
            if (v !== null) scores[sk.name] = v;
          });
        }
        return { id: str(a.id, 40) || 'a', date: str(a.date, 10), scores: scores, note: str(a.note, 300) };
      });
    }
    if (Array.isArray(r.goals)) {
      out.goals = r.goals.filter(isPlainObject).map(function (g) {
        return {
          id: str(g.id, 40) || 'g',
          text: str(g.text, 200),
          target: str(g.target, 120),
          by: str(g.by, 10),
          done: g.done === true
        };
      });
    }
    if (Array.isArray(r.matches)) {
      out.matches = r.matches.filter(isPlainObject).map(function (m) {
        var games = [];
        if (Array.isArray(m.games)) {
          m.games.slice(0, 5).forEach(function (g) {
            if (!isPlainObject(g)) return;
            var us = Math.round(+g.us), them = Math.round(+g.them);
            games.push({
              us: isFinite(us) ? Math.min(99, Math.max(0, us)) : 0,
              them: isFinite(them) ? Math.min(99, Math.max(0, them)) : 0
            });
          });
        }
        return {
          id: str(m.id, 40) || 'm',
          date: str(m.date, 10),
          partner: str(m.partner, 80),
          opponents: str(m.opponents, 80),
          event: str(m.event, 80),
          games: games,
          fix: str(m.fix, 200)
        };
      });
    }
    out.sampleMode = r.sampleMode === true;
    out.lastBackupAt = (typeof r.lastBackupAt === 'string' && r.lastBackupAt) ? r.lastBackupAt : null;
    return out;
  }

  function validateRecordShape(r) {
    if (!isPlainObject(r)) return false;
    if (!isPlainObject(r.profile)) return false;
    if (!isPlainObject(r.bests)) return false;
    if (!(r.planned === null || isPlainObject(r.planned))) return false;
    if (!Array.isArray(r.sessions) || !Array.isArray(r.assessments) ||
        !Array.isArray(r.goals) || !Array.isArray(r.matches)) return false;
    if (r.sampleMode !== undefined && typeof r.sampleMode !== 'boolean') return false;
    var arrays = ['sessions', 'assessments', 'goals', 'matches'];
    for (var i = 0; i < arrays.length; i++) {
      for (var j = 0; j < r[arrays[i]].length; j++) {
        if (!isPlainObject(r[arrays[i]][j])) return false;
      }
    }
    if (r.sessions.some(function (s) { return s.blocks !== undefined && !Array.isArray(s.blocks); })) return false;
    if (r.planned && r.planned.blocks !== undefined && !Array.isArray(r.planned.blocks)) return false;
    return true;
  }

  function buildBackup(record, exportedAt) {
    return {
      app: PRODUCT_ID,
      version: BACKUP_VERSION,
      exportedAt: exportedAt,
      data: record
    };
  }

  /* Returns a normalized record, or null when the envelope is not a
     valid backup for this app. Accepts the parsed object. */
  function parseBackup(obj) {
    if (!isPlainObject(obj)) return null;
    if (obj.app !== PRODUCT_ID) return null;
    if (obj.version !== BACKUP_VERSION) return null;
    if (!validateRecordShape(obj.data)) return null;
    return normalizeRecord(obj.data);
  }

  /* ---------------- fictional sample data ---------------- */
  /* Deterministic given a base date ('YYYY-MM-DD'); clearly fictional. */
  function sampleRecord(baseDate) {
    function shift(days) {
      var d = new Date(baseDate + 'T12:00:00');
      d.setDate(d.getDate() + days);
      return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    }
    var rec = blankRecord();
    rec.sampleMode = true;
    rec.profile = {
      name: 'Sam Volley (sample)', hand: 'right', homeCourt: 'Riverside Rec Center, Court 3',
      rating: '3.5', paddle: 'Sample 16mm carbon', style: 'Patient at the kitchen, still learning to attack',
      why: 'Sample data: Sam wants a 4.0 rating by the end of the season and fewer unforced errors on the third shot.'
    };
    rec.bests = {
      d1: { value: '24 in a row', date: shift(-9) },
      d5: { value: '6 of 10 in', date: shift(-7) },
      d13: { value: '31 in a row', date: shift(-4) },
      d17: { value: '13 of 20', date: shift(-2) }
    };
    rec.planned = {
      date: shift(1), focus: 'Third shot week — grooving the drop',
      warmups: [true, true, false, false, false, false, false, false],
      blocks: [
        { drillId: 'd5', minutes: 15 },
        { drillId: 'd6', minutes: 15 },
        { drillId: 'd7', minutes: 10 }
      ]
    };
    rec.sessions = [
      { id: 'sample-s1', date: shift(-9), focus: 'Soft game basics', withWhom: 'Pat (sample partner)',
        blocks: [
          { drillId: 'd1', minutes: 15, score: '24 in a row' },
          { drillId: 'd2', minutes: 10, score: '38 total' },
          { drillId: 'd4', minutes: 10, score: '6 of 10 in' }
        ], energy: 7, effort: 8, clicked: 'Keeping the paddle out front stopped the pops.', fix: 'Dinks were floating when tired — shorten the session.' },
      { id: 'sample-s2', date: shift(-4), focus: 'Hands and serves', withWhom: 'Solo + Pat',
        blocks: [
          { drillId: 'd13', minutes: 12, score: '31 in a row' },
          { drillId: 'd17', minutes: 15, score: '13 of 20' },
          { drillId: 'd19', minutes: 10, score: '11 of 20 deep' }
        ], energy: 8, effort: 7, clicked: 'Returns bought me time to get to the line.', fix: 'Split-step earlier on the way in.' }
    ];
    var scores = {};
    SKILLS.forEach(function (s, i) { scores[s.name] = [3, 3, 3, 2, 4, 2, 3, 2, 3, 3, 2, 3, 3, 3, 3, 4][i]; });
    rec.assessments = [{ id: 'sample-a1', date: shift(-12), scores: scores, note: 'Sample season-start assessment.' }];
    rec.goals = [
      { id: 'sample-g1', text: 'Third-shot drop lands in the kitchen 7 of 10', target: 'Drill 5 target', by: shift(30), done: false },
      { id: 'sample-g2', text: 'Play three sessions a week for a month', target: '12 sessions logged', by: shift(21), done: false },
      { id: 'sample-g3', text: 'Enter the spring ladder night', target: 'Sign-up done', by: shift(45), done: false }
    ];
    rec.matches = [
      { id: 'sample-m1', date: shift(-6), partner: 'Pat (sample)', opponents: 'Lee & Jordan (sample)', event: 'Open play',
        games: [{ us: 11, them: 7 }, { us: 9, them: 11 }, { us: 11, them: 5 }],
        fix: 'Third shot floated in game 2 — drop it or drive it low, nothing in between.' }
    ];
    return rec;
  }

  var api = {
    PRODUCT_ID: PRODUCT_ID,
    BACKUP_VERSION: BACKUP_VERSION,
    FAMILIES: FAMILIES,
    DRILLS: DRILLS,
    SKILLS: SKILLS,
    WARMUPS: WARMUPS,
    PROGRAM: PROGRAM,
    drillById: drillById,
    familyById: familyById,
    drillsInFamily: drillsInFamily,
    coerceMinutes: coerceMinutes,
    sessionMinutes: sessionMinutes,
    validateBlocks: validateBlocks,
    aggregateLog: aggregateLog,
    weekMinutes: weekMinutes,
    assessmentSummary: assessmentSummary,
    suggestDrills: suggestDrills,
    assessmentDelta: assessmentDelta,
    matchResult: matchResult,
    matchStats: matchStats,
    escapeHtml: escapeHtml,
    blankRecord: blankRecord,
    validateRecordShape: validateRecordShape,
    normalizeRecord: normalizeRecord,
    buildBackup: buildBackup,
    parseBackup: parseBackup,
    sampleRecord: sampleRecord
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.Pickleball = api;
})(typeof window !== 'undefined' ? window : globalThis);
