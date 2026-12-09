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

  /* ---------------- content: Pro progressions ----------------
     Advanced variations of the base families, two per family. Shown
     in the library when the player's tier is Pro (see TIERS below):
     harder feeds, tighter targets, and scoring that punishes the
     mistakes 4.0+ opponents punish. */
  var PROGRESSIONS = [
    // The soft game
    { family: 'soft', name: 'Figure-eight dinks', how: 'One player dinks straight-on, the other cross-court, so the ball traces a figure eight and one of you is always moving it corner to corner. Any ball that pops up high enough to attack restarts the count.', target: '3 minutes, 2 pop-ups max' },
    { family: 'soft', name: 'Dink rally, speed-up trigger', how: 'Rally dinks while your partner speeds up roughly one ball in five without warning. Block the soft ones back into the kitchen; counter only the ones that sit above the net. Switch roles every 20 balls.', target: '8 of 10 speed-ups handled' },
    // The third shot
    { family: 'third', name: 'Drop against the stack', how: 'Both opponents wait at the kitchen line and the middle player poaches anything central. Your drop has to land in the kitchen, wide of the poacher, against a team that is already set. Ten balls, then rotate.', target: '7 of 10 in, wide of the poacher' },
    { family: 'third', name: 'Shake-and-bake', how: 'Drive the third ball low at the returner while your partner crashes the middle for the fifth. The drive is not the winner; it buys the pop-up. Score the pair of shots, not the drive alone.', target: 'Win 6 of 10 by shot five' },
    // The transition zone
    { family: 'transition', name: 'Reset off the full-pace drive', how: 'Partner at the kitchen drives at your feet at full match pace while you stand mid-court. Reset into the kitchen and advance behind every clean one until you reach the line. No soft feeds at this tier.', target: '8 of 10 reset, reach the line' },
    { family: 'transition', name: 'Reset ladder: levels 4 and 5', how: 'The reset ladder (drill 12) extended: level 4 is full-pace drives, level 5 is drives aimed at the body and the chicken wing. Count the highest level you clear three balls in a row. Note it in My Best.', target: 'Clear level 5' },
    // Hands at the kitchen
    { family: 'hands', name: 'Hands battle to 11', how: 'Volley-to-volley game at the kitchen line: no bounces, no swings, win by two. A swing or a pop-up loses the rally on the spot. This is tournament hands speed, scored like a match.', target: 'Win a game to 11, no swings' },
    { family: 'hands', name: 'Counter the body shot', how: 'Partner speeds the ball up at your hip and chicken wing — the shots 4.0 players actually hit. Counter cross-court at their feet. Blocking is allowed; popping it up is a lost rep. Thirty feeds.', target: '7 of 10 counters in' },
    // Serve & return
    { family: 'serve', name: 'Serve the called corner', how: 'Call the corner and the depth out loud before every serve: backhand corner, deep. Twenty serves, scored only when the ball matches the call. Placement you can announce is placement you own.', target: '14 of 20 match the call' },
    { family: 'serve', name: 'Return under pressure', how: 'Partner serves their best serve, and their partner drives the third ball at you as you come in. Your return has one job: deep and high enough that the drive cannot be hit at your feet. Ten returns, then swap.', target: '8 of 10 returns unattackable' },
    // Power & finishing
    { family: 'power', name: 'Speed-up, then finish the exchange', how: 'Dink rally; when you speed one up, play the exchange out against a partner who counters everything. The speed-up starts the fight — the next two balls decide whether it was a good idea.', target: 'Win 6 of 10 exchanges' },
    { family: 'power', name: 'Overhead on the move', how: 'Start at the kitchen line; partner lobs over you. Retreat with crossover steps, track the ball with your free hand, and finish cross-court while still moving. Footwork at full stretch, not from a standstill.', target: '8 of 10 in, cross-court' }
  ];

  function progressionsInFamily(famId) { return PROGRESSIONS.filter(function (p) { return p.family === famId; }); }

  /* ---------------- content: 16-skill self-assessment ----------------
     Every skill carries three bars, one per tier: `dev` (Developing),
     `standard` (Competitive — the club-play bar the printed planner
     teaches), and `pro` (the 4.0–5.0 tournament bar: consistency
     counts, unforced-error ceilings, shot-quality criteria). The
     assessment shows the bar for the player's chosen tier. */
  var TIERS = [
    { id: 'developing', name: 'Developing', anchor: 'the Developing bar', blurb: 'Building the basics (roughly 2.5–3.0). Standards are about getting the shot in and grooving the habit.' },
    { id: 'competitive', name: 'Competitive', anchor: 'a 3', blurb: 'Club and league play (roughly 3.0–4.0). Standards are the reliable-in-play bars from the printed planner.' },
    { id: 'pro', name: 'Pro', anchor: 'the Pro bar (4.0–5.0)', blurb: 'Tournament play at 4.0–5.0. Standards add consistency counts, unforced-error ceilings, and the Pro drill progressions.' }
  ];
  var TIER_BY_ID = {};
  TIERS.forEach(function (t) { TIER_BY_ID[t.id] = t; });

  function tierById(id) { return TIER_BY_ID[id] || null; }
  function normalizeTier(x) { return TIER_BY_ID[x] ? x : 'competitive'; }
  function standardFor(skill, tierId) {
    if (!skill) return '';
    if (tierId === 'developing') return skill.dev;
    if (tierId === 'pro') return skill.pro;
    return skill.standard;
  }

  var SKILLS = [
    { name: 'Serve', dev: 'In and toward the back half: 7 of 10 land in, most of them deep', standard: 'Deep, placed, and in: 8 of 10 land in the back third', pro: '9 of 10 land in the back third with varied, announced placement; fewer than 1 attackable serve per game', drills: ['d17', 'd18'] },
    { name: 'Return of serve', dev: 'High and deep enough to walk in behind it, most times', standard: 'Deep to the middle or a backhand; moving in behind it', pro: '9 of 10 deep and neutralizing against pace; the return sets up the kitchen line instead of donating it', drills: ['d19', 'd20'] },
    { name: 'Forehand drive', dev: 'In play and roughly aimed at an open lane; more in than out', standard: 'Topspin, controlled, aimed at feet or an open lane', pro: 'Topspin drive dips at the feet at full pace; unforced errors under 1 in 10, aimed at the backhand hip', drills: ['d21', 'd8'] },
    { name: 'Backhand drive', dev: 'Gets it back cross-court without popping it up, most times', standard: 'One or two hands, reliable cross-court under pressure', pro: 'Holds up under pace from either wing style: 8 of 10 cross-court at the feet, no pop-ups across a full match', drills: ['d21', 'd14'] },
    { name: 'Dinks', dev: 'Rallies 10 calm dinks in a row without rushing or reaching', standard: 'Patient, low, cross-court; rallies 20 calmly', pro: 'Rallies 50+ without a pop-up; moves the ball to the backhand corner and waits out the speed-up', drills: ['d1', 'd2', 'd3'] },
    { name: 'Third-shot drop', dev: 'Drops from mid-court land in the kitchen half the time, and climbing', standard: 'Lands soft in the kitchen from anywhere, most times', pro: '8 of 10 from the baseline land in the kitchen against a set return team; the misses miss long, never into the net', drills: ['d5', 'd6', 'd8'] },
    { name: 'Third-shot drive', dev: 'Low over the net and in play, 7 of 10, aimed at the returner', standard: 'Low and dipping at the returner\u2019s feet', pro: 'Dips below the tape at the returner\u2019s feet 8 of 10; sets up a shake-and-bake or an easy fifth ball', drills: ['d7', 'd8', 'd21'] },
    { name: 'Transition resets', dev: 'Blocks a medium feed soft into the kitchen sometimes, and steps in after it', standard: 'Blocks mid-court balls soft into the kitchen', pro: 'Resets full-pace drives 8 of 10 into the kitchen while advancing; no free points donated in the middle', drills: ['d9', 'd12', 'd10'] },
    { name: 'Volleys', dev: 'Punch volleys land in play; paddle stays out front, no wind-up', standard: 'Punch volleys placed, not swatted; hands stay out front', pro: 'Punch volleys stay below the tape and at the feet; full-speed hands battles without a swing, 9 of 10 exchanges controlled', drills: ['d13', 'd14'] },
    { name: 'Blocks & counters', dev: 'Blocks a gentle speed-up back into the kitchen about half the time', standard: 'Blocks the speed-up, counters the loose one', pro: 'Blocks 4.0-pace speed-ups soft 8 of 10; counters at the feet with pace — the counter ends the hands battle', drills: ['d15', 'd16', 'd4'] },
    { name: 'Speed-ups & put-aways', dev: 'Recognizes a ball sitting above the net and takes a swing at it', standard: 'Attacks balls above the net and finishes them', pro: 'Attacks only balls above the tape and finishes 9 of 10; zero attacks launched from below the net in a match', drills: ['d22', 'd23'] },
    { name: 'Overheads & lobs', dev: 'Gets a paddle on lobs and puts some away; lobs go up when in trouble', standard: 'Overheads put away; lobs used as a reset tool', pro: 'Overheads finished to a corner 9 of 10, including on the move; the defensive lob lands deep 8 of 10 and resets the point', drills: ['d24'] },
    { name: 'Footwork & split-step', dev: 'Split-steps when reminded; remembers to move in after the return', standard: 'Split-steps on every opponent contact', pro: 'Split-steps on every opponent contact for a full match; never caught flat-footed in transition — recovery is automatic', drills: ['d10', 'd6', 'd24'] },
    { name: 'Court positioning', dev: 'Reaches the kitchen line with a partner; the middle is covered most of the time', standard: 'Moves as one with partner; middle never donated', pro: 'Shades the middle and the partner\u2019s backhand correctly; stacking and switching are called, clean, and rehearsed', drills: ['d11', 'd10'] },
    { name: 'Shot selection', dev: 'Resets the low balls more often than attacking them', standard: 'Green attacked, yellow waited on, red reset', pro: 'Attacks green balls only for a full match: unforced errors under 5 per game, and no hero shots at 9-9', drills: ['d7', 'd23'] },
    { name: 'Mental game', dev: 'Shakes off an error within a point or two and gets back to the plan', standard: 'Reset routine between points; calm at 9-9', pro: 'Same routine at 0-0 and at 10-10; the point after an error is played clean — no error hangover, ever', drills: ['d2', 'd1'] }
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

  /* ---------------- trends ----------------
     Series builders for the Trends view. All return points sorted
     oldest first, with honest date labels; the view layer decides
     what "not enough data yet" looks like. */
  function isISODate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
  function dateKey(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function mondayKeyOf(dateISO) {
    var d = new Date(dateISO + 'T12:00:00');
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return dateKey(d);
  }

  /* [{date, average}] — one point per assessment with a real average. */
  function skillTrend(assessments) {
    if (!Array.isArray(assessments)) return [];
    var out = [];
    assessments.forEach(function (a) {
      if (!a || !isISODate(a.date)) return;
      var avg = assessmentSummary(a.scores).average;
      if (avg !== null) out.push({ date: a.date, average: avg });
    });
    out.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    return out;
  }

  /* [{weekStart, minutes}] — consecutive Mon–Sun weeks from the first
     logged session's week through the later of the last session's
     week and the week containing throughISO. Zero weeks in between
     are real data points and are kept. */
  function weeklyMinutesTrend(sessions, throughISO) {
    if (!Array.isArray(sessions)) return [];
    var dated = sessions.filter(function (s) { return s && isISODate(s.date); });
    if (!dated.length) return [];
    var start = mondayKeyOf(dated.reduce(function (m, s) { return s.date < m ? s.date : m; }, dated[0].date));
    var end = mondayKeyOf(dated.reduce(function (m, s) { return s.date > m ? s.date : m; }, dated[0].date));
    if (isISODate(throughISO)) {
      var t = mondayKeyOf(throughISO);
      if (t > end) end = t;
    }
    var out = [];
    var d = new Date(start + 'T12:00:00');
    while (dateKey(d) <= end) {
      var wk = dateKey(d);
      out.push({ weekStart: wk, minutes: weekMinutes(dated, wk) });
      d.setDate(d.getDate() + 7);
    }
    return out;
  }

  /* [{date, pointsFor, pointsAgainst}] — one point per decided match. */
  function matchPointsTrend(matches) {
    if (!Array.isArray(matches)) return [];
    var out = [];
    matches.forEach(function (m) {
      if (!m || !isISODate(m.date)) return;
      if (!matchResult(m.games)) return;
      var pf = 0, pa = 0;
      (m.games || []).forEach(function (g) {
        if (!g) return;
        var us = +g.us, them = +g.them;
        if (isFinite(us)) pf += us;
        if (isFinite(them)) pa += them;
      });
      out.push({ date: m.date, pointsFor: pf, pointsAgainst: pa });
    });
    out.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    return out;
  }

  /* ---------------- record shape / backup hardening ---------------- */
  function blankRecord() {
    return {
      version: 1,
      profile: { name: '', hand: 'right', homeCourt: '', rating: '', paddle: '', style: '', why: '', tier: 'competitive' },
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
      out.profile.tier = normalizeTier(r.profile.tier);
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
    var earlyScores = {};
    SKILLS.forEach(function (s, i) { earlyScores[s.name] = [2, 3, 2, 2, 4, 2, 2, 2, 2, 3, 2, 2, 3, 2, 3, 3][i]; });
    rec.assessments = [
      { id: 'sample-a0', date: shift(-40), scores: earlyScores, note: 'Sample early-season assessment — the starting line for the trend.' },
      { id: 'sample-a1', date: shift(-12), scores: scores, note: 'Sample season-start assessment.' }
    ];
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
    PROGRESSIONS: PROGRESSIONS,
    SKILLS: SKILLS,
    TIERS: TIERS,
    WARMUPS: WARMUPS,
    PROGRAM: PROGRAM,
    drillById: drillById,
    familyById: familyById,
    drillsInFamily: drillsInFamily,
    progressionsInFamily: progressionsInFamily,
    tierById: tierById,
    normalizeTier: normalizeTier,
    standardFor: standardFor,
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
    skillTrend: skillTrend,
    weeklyMinutesTrend: weeklyMinutesTrend,
    matchPointsTrend: matchPointsTrend,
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
