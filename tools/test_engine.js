// Tests für coach/engine.js. Aufruf: node tools/test_engine.js
const {grab} = require('./extract.js');
const {CATALOG} = require('../coach/catalog.js');
const E = require('../coach/engine.js');
const EX = grab('EX'), PLANS = grab('STD_PLANS'), WARMUP = grab('WARMUP');
let fail = 0; const ok = (name, cond, info) => { console.log((cond?'OK   ':'FEHLER ')+name+(cond||!info?'':' → '+info)); if(!cond) fail++; };
const items = pl => [].concat(...pl.days.map(d => [].concat(...d.blocks.map(b => b.items.map(it => Object.assign({day:d.name}, it))))));
const ids = pl => items(pl).map(i => i.ex);
const full = {squat:2, overhead:2, toes:2, hipflex:2}, sure = {squat:2, hinge:2, push:2, pull:2};

const P = {
  aaron:   {goal:'fitness', years:4, days:2, minutes:60, equip:'gym', sports:[{kind:'run',perWeek:2,hours:1.5},{kind:'padel',perWeek:1,hours:1.5}], priority:'both', work:'sit', posture:['kyphosis','lordosis'], mobility:full, skill:sure},
  starter: {goal:'fitness', years:0, days:2, minutes:45, equip:'home', gear:['db','bench'], mobility:{squat:1, overhead:1, toes:1, hipflex:1, wall:1}, skill:{squat:0, hinge:0, push:1, pull:0}},
  bw:      {goal:'fitness', years:0, days:3, minutes:30, equip:'bw'},
  muscle4: {goal:'muscle', years:3, days:4, minutes:75, equip:'gym', focus:['chest','arms'], mobility:full, skill:sure},
  strength:{goal:'strength', years:5, days:3, minutes:90, equip:'gym', mobility:full, skill:sure},
  runner:  {goal:'fitness', years:2, days:2, minutes:45, equip:'gym', sports:[{kind:'run',perWeek:5,hours:6,hard:2,race:'2027-04-11'}], priority:'endurance', mobility:full, skill:sure},
  shoulder:{goal:'muscle', years:3, days:3, minutes:60, equip:'gym', issues:[{region:'shoulder', status:'sensitive', triggers:['overhead','pushdeep']}], mobility:{squat:2, overhead:0, toes:2, hipflex:2, wall:1}, skill:sure},
  kneeAcute:{goal:'fitness', years:2, days:2, minutes:60, equip:'gym', issues:[{region:'knee', status:'acute', triggers:[]}], mobility:full, skill:sure},
  six:     {goal:'muscle', years:6, days:6, minutes:60, equip:'gym', mobility:full, skill:sure},
  short:   {goal:'fitness', years:3, days:2, minutes:30, equip:'gym', mobility:full, skill:sure},
  empty:   {}
};

// Allgemeine Regeln für jedes Profil
for(const name in P){
  const p = P[name], pl = E.buildPlan(p, EX, CATALOG), its = items(pl);
  const again = JSON.stringify(E.buildPlan(p, EX, CATALOG)) === JSON.stringify(pl);
  const dupes = pl.days.some(d => { const a = [].concat(...d.blocks.map(b => b.items.map(i => i.ex))); return new Set(a).size !== a.length; });
  const over = pl.days.filter(d => d.minutes > (p.minutes||60));
  const keys = its.map(i => i.key);
  const bad = its.filter(i => !EX[i.ex] || !CATALOG[i.ex] || i.sets<(i.mob?1:2) || i.sets>4 || !(i.reps[0]<=i.reps[1]) || !!i.mob !== !!EX[i.ex].mob);
  const mobOk = pl.days.every(d => !d.blocks.some(b => b.mob)) && pl.routine && pl.routine.blocks[0].items.length>=4;
  ok(name+': '+pl.days.length+' Tage, '+its.length+' Übungen, '+pl.days.map(d=>d.minutes).join('/')+' min',
     again && !dupes && !over.length && !bad.length && mobOk && new Set(keys).size===keys.length && pl.days.length===Math.max(1,Math.min(6,p.days||2)) && (name==='bw' ? pl.why.some(w => w.topic==='luecke') : pl.days.every(d => d.blocks.length>=4)),   // bw: Katalog hat noch zu wenig Körpergewichtsübungen (P6)
     JSON.stringify({again, dupes, over:over.map(d=>d.name+' '+d.minutes), bad:bad.map(i=>i.ex)}));
}

// Aaron: nahe am heutigen A/B
{ const ab = ['goblet','rdl','csrow','incline','bss','facepull','deadbug','hipthrust','pullup','landmine','nordic','latlunge','pallof'];
  const pl = E.buildPlan(Object.assign({}, P.aaron, {current:ab}), EX, CATALOG), got = ids(pl);
  const miss = ab.filter(x => x!=='goblet' && !E.SPECIAL.includes(x) && !got.includes(x));
  ok('Aaron mit bisherigem Plan: Übungen bleiben (Wechsel bringt nichts)', miss.length===0, 'fehlen: '+miss.join(', '));
  const sq = items(pl).find(i => i.pattern==='squat' && i.main);
  ok('Aaron läuft: Kniebeuge-Hauptübung schwer belastbar statt Goblet ('+(sq&&sq.ex)+')', sq && ['backsq','frontsq','legpress'].includes(sq.ex));
  ok('Jede Hauptübung hat eine Begründung', items(pl).filter(i => i.main).every(i => i.reason)); }
{ const pl = E.buildPlan(Object.assign({}, P.aaron, {like:['nordic','backsq']}), EX, CATALOG), got = ids(pl);
  ok('Vorliebe entscheidet unter Gleichwertigen (Nordic, Back Squat)', got.includes('nordic') && got.includes('backsq'), got.join(',')); }
{ const slot = {pattern:'squat', main:true};
  const g = E.unequal('goblet', slot, P.aaron, EX, CATALOG, null), b = E.unequal('backsq', slot, P.aaron, EX, CATALOG, null), h = E.unequal('rdl', slot, P.aaron, EX, CATALOG, null);
  ok('Tausch: Back Squat gleichwertig, Goblet und RDL nicht (Gründe: '+g.length+', '+h.length+')', b.length===0 && g.length>0 && h.length>0, JSON.stringify({g,b,h})); }

// Material
{ const g = ids(E.buildPlan(P.starter, EX, CATALOG)), wrong = g.filter(id => !['db','none','bw'].includes(EX[id].equip));
  ok('Einsteiger zuhause: nur Kurzhanteln, Bank, Körpergewicht', wrong.length===0, wrong.join(', '));
  ok('Einsteiger: keine anspruchsvollen Übungen', g.every(id => CATALOG[id].level<=2) && g.filter(id => CATALOG[id].level===2).length<=2, g.filter(id=>CATALOG[id].level>1).join(', '));
  const b = ids(E.buildPlan(P.bw, EX, CATALOG)), wb = b.filter(id => !['none','bw'].includes(EX[id].equip) || ['pullup','chinup','kneeraise','invrow','dips'].includes(id));
  ok('Nur Körpergewicht: keine Geräte nötig', wb.length===0, wb.join(', ')); }

// Beschwerden und Beweglichkeit
{ const pl = E.buildPlan(P.shoulder, EX, CATALOG), g = ids(pl);
  const bad = g.filter(id => CATALOG[id].triggers.includes('overhead') || CATALOG[id].triggers.includes('pushdeep') || CATALOG[id].req.overhead);
  ok('Schulter empfindlich und Überkopf-Test «geht nicht»: keine Überkopf-Übungen', bad.length===0, bad.join(', '));
  ok('Schulter: Vorsicht-Hinweis bei Schulterübungen', items(pl).some(i => i.caution));
  ok('Schulter: Begründung für Ersatz vorhanden', pl.why.some(w => w.topic==='ersatz' || w.topic==='luecke'));
  const k = E.buildPlan(P.kneeAcute, EX, CATALOG), kb = ids(k).filter(id => CATALOG[id].regions.includes('knee'));
  ok('Knie akut: keine Übung belastet das Knie', kb.length===0, kb.join(', '));
  ok('Knie akut: Lücken werden begründet', k.why.some(w => w.topic==='luecke')); }

// Ziel und Ausdauer
{ const s = E.buildPlan(P.strength, EX, CATALOG), mains = items(s).filter(i => i.main);
  ok('Kraft: Grundübungen mit 4–6 Wdh. und Langhantel', mains.every(i => i.reps[0]===4) && mains.filter(i => EX[i.ex].equip==='bb').length>=3, mains.map(i=>i.ex+' '+i.reps).join(' | '));
  const r = E.buildPlan(P.runner, EX, CATALOG), a = E.buildPlan(Object.assign({}, P.runner, {sports:[], priority:'both'}), EX, CATALOG);
  ok('Läufer mit Vorrang Ausdauer: weniger Beinvolumen', r.volume.quads.sets < a.volume.quads.sets && r.why.some(w => w.topic==='ausdauer'), r.volume.quads.sets+' vs '+a.volume.quads.sets);
  const m = E.buildPlan(P.muscle4, EX, CATALOG), base = E.buildPlan(Object.assign({}, P.muscle4, {focus:[]}), EX, CATALOG);
  ok('Schwerpunkt Brust und Arme: mehr Volumen dort', m.volume.chest.sets > base.volume.chest.sets && m.volume.biceps.sets > base.volume.biceps.sets, JSON.stringify([m.volume.chest.sets, base.volume.chest.sets, m.volume.biceps.sets, base.volume.biceps.sets]));
  const sh = E.buildPlan(P.short, EX, CATALOG);
  ok('30 Minuten: Grundübungen bleiben, Hinweis auf Zeit', sh.days.every(d => d.blocks.some(b => b.items.some(i => i.main))) && sh.why.some(w => w.topic==='zeit')); }

// Mobility
{ const pl = E.buildPlan(P.aaron, EX, CATALOG);
  ok('Aaron: Routine für freie Tage mit Brustwirbelsäule, Hüftbeuger, Schulter', ['mob_tspine','mob_hipflex','mob_shoulder'].every(k => pl.routine.blocks[0].items.some(i => CATALOG[i.ex].pattern===k)) && pl.routine.minutes>=5 && pl.routine.minutes<=14, pl.routine.minutes+' min');
  ok('Haltung: Rundrücken bekommt Kräftigung mit Quelle, Hohlkreuz keine Sonderregel', pl.why.some(w => /González-Gálvez/.test(w.text) && /Rundrücken/.test(w.text)) && pl.why.some(w => w.topic==='haltung' && /Hohlkreuz/.test(w.text)));
  const tight = E.buildPlan({days:4, minutes:60, years:3, mobility:{squat:0, overhead:2, toes:0, hipflex:2}}, EX, CATALOG);
  const rt = tight.routine.blocks[0].items.map(i => CATALOG[i.ex].pattern);
  ok('Hocke und Zehen «geht nicht»: Routine mit Sprunggelenk, Hüfte, hinterer Kette', ['mob_ankle','mob_hip','mob_chain'].every(k => rt.includes(k)), rt.join(','));
  const head = E.buildPlan({days:2, posture:['head']}, EX, CATALOG);
  ok('Kopf nach vorne: Nackenübung in der Routine', head.routine.blocks[0].items.some(i => i.ex==='neckflex'));
  const knee = E.buildPlan({days:2, issues:[{region:'knee', status:'sensitive', triggers:['kneel','deepknee']}]}, EX, CATALOG);
  const kn = [].concat(knee.routine.blocks[0].items).filter(i => CATALOG[i.ex].triggers.some(t => ['kneel','deepknee'].includes(t)));
  ok('Knie empfindlich beim Knien: keine knienden Mobility-Übungen', kn.length===0, kn.map(i=>i.ex).join(',')); }

// Spezielle Übungen nur mit Mehrwert (Aaron, 23.12.2026)
{ const sp = pl => ids(pl).concat(pl.routine ? pl.routine.blocks[0].items.map(i => i.ex) : []).filter(x => E.SPECIAL.includes(x));
  const cur = E.SPECIAL.concat(['rdl','nordic','latlunge']);
  for(const n of ['aaron','muscle4','strength','runner','six','short']){ const x = sp(E.buildPlan(Object.assign({}, P[n], {current:cur}), EX, CATALOG)); ok(n+': keine speziellen Übungen, auch wenn sie im alten Plan waren', !x.length, x.join(',')); }
  const l = E.buildPlan(Object.assign({}, P.aaron, {like:['pallof']}), EX, CATALOG); ok('Vorliebe Pallof Press bleibt möglich', ids(l).includes('pallof'));
  const all = Object.keys(P).map(n => E.buildPlan(P[n], EX, CATALOG)), un = [].concat(...all.map(pl => items(pl).filter(i => E.SPECIAL.includes(i.ex) && !/keine normale Übung/.test(i.reason||'')).map(i => i.ex)));
  ok('Spezielle Übung steht nie ohne Grund im Plan', !un.length, un.join(','));
  const av = E.buildPlan(Object.assign({}, P.aaron, {avoid:['sideplank','plank']}), EX, CATALOG); ok('Nicht mehr vorschlagen: Übung kommt nicht', !ids(av).some(x => ['sideplank','plank'].includes(x)));
  const hold = items(E.buildPlan(P.aaron, EX, CATALOG)).filter(i => EX[i.ex].hold); ok('Halteübungen mit Sekunden aus dem Katalog', hold.every(i => i.reps[0]>=15), hold.map(i => i.ex+' '+i.reps).join(',')); }

// Standardplan
{ const st = E.standardPlan(PLANS, WARMUP);
  ok('Standardplan: A und B unverändert', st.days.length===2 && st.days[0].id==='A' && st.days[1].id==='B' && JSON.stringify(st.days[0].blocks)===JSON.stringify(PLANS.A.blocks) && st.source==='standard'); }

// Zeitbudget (1.7): Jeder Tag passt ins gewählte Budget, gerechnet mit demselben Modell wie die App
for(const name of Object.keys(P)) for(const min of [30,45,60,75]){
  const pp = Object.assign({}, P[name], {minutes:min}), pl = E.buildPlan(pp, EX, CATALOG);
  const worst = Math.max(...pl.days.map(d => E.blocksSec(d.blocks, EX, pp.rest||{}, true)/60));
  if(worst > min) ok('Zeitbudget '+name+' '+min+' min', false, worst.toFixed(1)+' min');
}
ok('Zeitbudget: alle Profile passen in 30/45/60/75 min', true);
{ const pl = E.buildPlan(Object.assign({}, P.aaron, {minutes:60}), EX, CATALOG);
  ok('Aaron 60 min: Tage ' + pl.days.map(d => (E.blocksSec(d.blocks, EX, {}, true)/60).toFixed(1)).join(', ') + ' min', pl.days.every(d => E.blocksSec(d.blocks, EX, {}, true) <= 3600)); }
console.log(fail ? fail+' Fehler' : 'Alle Engine-Tests OK'); process.exit(fail?1:0);
