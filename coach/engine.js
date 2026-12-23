/* Coach-Engine: reine Funktionen, kein DOM, kein Speicher. Gleiches Profil ergibt den gleichen Plan.
   Konzept: docs/coach/konzept.md (Abschnitt 4 Planlogik, 5 Datenmodell). Tests: node tools/test_engine.js
   buildPlan(profile, EX, CATALOG) -> Plan in der Form von settings.plan
   standardPlan(PLANS, WARMUP)     -> heutiges A/B als Plan */
(function(root){
'use strict';

/* ---------- Vorlagen: Muster pro Tag. m = Grundübung, p = Priorität (1 bleibt, 3 fällt zuerst weg) ---------- */
const S = (pattern, m, p) => ({pattern, main:!!m, prio:p});
const DAYS = {
  ONE:  {name:'Ganzkörper', type:'fb', slots:[S('squat',1,1),S('hinge',1,1),S('hpush',0,1),S('hpull',0,1),S('vpull',0,2),S('antiext',0,2)]},
  FB_A: {name:'Ganzkörper', type:'fb', slots:[S('squat',1,1),S('hinge',1,1),S('hpull',0,1),S('hpush',0,1),S('single',0,2),S('rear',0,2),S('antiext',0,2)]},
  FB_B: {name:'Ganzkörper', type:'fb', slots:[S('glute',1,1),S('vpull',1,1),S('vpush',0,1),S('kneeflex',0,2),S('hpull',0,1),S('lateral',0,2),S('antirot',0,2)]},
  FB_C: {name:'Ganzkörper', type:'fb', slots:[S('single',1,1),S('hpush',1,1),S('vpull',0,1),S('hinge',0,1),S('deltiso',0,3),S('coreflex',0,2)]},
  U1:   {name:'Oberkörper', type:'upper', slots:[S('hpush',1,1),S('hpull',1,1),S('vpush',0,1),S('vpull',0,1),S('rear',0,2),S('triceps',0,3),S('biceps',0,3)]},
  U2:   {name:'Oberkörper', type:'upper', slots:[S('vpull',1,1),S('vpush',1,1),S('hpull',0,1),S('hpush',0,1),S('deltiso',0,2),S('rear',0,2),S('biceps',0,3),S('triceps',0,3)]},
  L1:   {name:'Unterkörper', type:'lower', slots:[S('squat',1,1),S('hinge',1,1),S('single',0,1),S('kneeflex',0,2),S('antiext',0,2),S('lateral',0,3)]},
  L2:   {name:'Unterkörper', type:'lower', slots:[S('glute',1,1),S('squat',0,1),S('kneeflex',0,1),S('kneeext',0,2),S('lateral',0,2),S('antirot',0,2)]},
  PUSH1:{name:'Drücken', type:'push', slots:[S('hpush',1,1),S('vpush',0,1),S('chestiso',0,2),S('deltiso',0,2),S('triceps',0,2)]},
  PUSH2:{name:'Drücken', type:'push', slots:[S('vpush',1,1),S('hpush',0,1),S('deltiso',0,2),S('chestiso',0,3),S('triceps',0,2)]},
  PULL1:{name:'Ziehen', type:'pull', slots:[S('vpull',1,1),S('hpull',0,1),S('rear',0,2),S('latiso',0,3),S('biceps',0,2)]},
  PULL2:{name:'Ziehen', type:'pull', slots:[S('hpull',1,1),S('vpull',0,1),S('rear',0,2),S('biceps',0,2),S('antirot',0,3)]}
};
const SPLITS = {1:['ONE'], 2:['FB_A','FB_B'], 3:['FB_A','FB_B','FB_C'], 4:['U1','L1','U2','L2'], 5:['U1','L1','PUSH1','PULL1','L2'], 6:['PUSH1','PULL1','L1','PUSH2','PULL2','L2']};
const SPLIT_WHY = {1:'1 Tag pro Woche: eine Ganzkörper-Einheit mit allen Grundmustern.', 2:'2 Tage pro Woche: zwei Ganzkörper-Einheiten, so wird jeder Muskel 2× pro Woche trainiert.',
  3:'3 Tage pro Woche: Ganzkörper mit wechselnden Schwerpunkten.', 4:'4 Tage pro Woche: je 2× Oberkörper und Unterkörper.',
  5:'5 Tage pro Woche: Oberkörper, Unterkörper, dann Drücken, Ziehen und Beine.', 6:'6 Tage pro Woche: 2× Drücken, Ziehen, Beine.'};
/* Ergänzungsmuster, mit denen ein Muskel unter Ziel aufgefüllt wird. */
const FILL = {biceps:['biceps'], triceps:['triceps'], calves:['calf'], chest:['chestiso','hpush'], shoulders:['deltiso','vpush'], lats:['latiso','vpull'], upback:['rear','hpull'], quads:['kneeext','single'], hams:['kneeflex'], glutes:['glute','abduct'], arms:['biceps','triceps']};
const LEG = ['squat','hinge','single','glute','kneeflex','kneeext','lateral','abduct'];
const UPPER_OK = {rear:['fb','upper','pull'], deltiso:['fb','upper','push'], chestiso:['fb','upper','push'], latiso:['fb','upper','pull'], biceps:['fb','upper','pull'], triceps:['fb','upper','push']};
const CORE = ['antiext','antirot','coreflex'];
const ISO = ['rear','deltiso','chestiso','latiso','biceps','triceps','kneeext','abduct','calf'];
/* Muster -> Tauschgruppe der App (GROUPS in index.html). Fehlende Gruppen ergänzt P5. */
const GROUP = {squat:'squat', hinge:'hinge', hpull:'hrow', hpush:'incline', single:'single', rear:'rear', antiext:'antiext', glute:'glute', vpull:'vpull', vpush:'press', kneeflex:'eccHam', lateral:'lateral', antirot:'antirot', biceps:'curl', triceps:'tri', calf:'calf'};
const LABEL = {squat:'Kniebeuge', hinge:'Hüftbeuge', single:'Einbeinig', hpush:'Drücken horizontal', vpush:'Drücken nach oben', hpull:'Rudern', vpull:'Ziehen von oben', glute:'Gesäss', kneeflex:'Beinbeuger', kneeext:'Beinstrecker', lateral:'Seitlich, Adduktoren', abduct:'Abduktoren', rear:'Hintere Schulter', latiso:'Latissimus', chestiso:'Brust isoliert', deltiso:'Schulter seitlich', biceps:'Bizeps', triceps:'Trizeps', calf:'Waden', antiext:'Rumpf gegen Hohlkreuz', antirot:'Rumpf gegen Drehung', coreflex:'Bauch'};

/* Übungsauswahl (seit 1.7, docs/coach/evidenz.md «Übungsauswahl»): keine selbst gesetzten Grundwerte mehr.
   Gerät und Übungsvariante ändern Kraft und Muskelaufbau für die meisten nicht verlässlich (ACSM 2026, Haugen 2023),
   Anpassungen sind spezifisch zur trainierten Übung (ACSM 2026, Haugen 2023), unter Gleichwertigen entscheidet die
   Vorliebe (ACSM 2026: Programme nach Zielen, Freude und Sicherheit individualisieren).
   HEAVY: Hauptübungen der Beine, die sich progressiv bis über 80 % des Maximums belasten lassen. In den Läuferstudien mit
   hoher Last (Llanos-Lagos 2024) waren das Kniebeuge, Halbkniebeuge, Beinpresse, Kreuzheben, Bulgarian Split Squat und
   Rumänisches Kreuzheben. Abgeleitet: Übungen mit Kurzhanteln oder einer Hantel vor der Brust sind durch das Halten begrenzt. */
const HEAVY = ['backsq','frontsq','legpress','rdl','bss'];
const LEGMAIN = ['squat','hinge','single'];
/* Spezielle Übungen (Aaron, 23.12.2026): im Gym unüblich oder vor Leuten unangenehm. Alltagstauglichkeit, keine Wissenschaft.
   Der Coach nimmt sie nur mit Mehrwert: wenn du sie als Vorliebe hast oder keine normale Übung den Platz gleich gut füllt. */
const SPECIAL = ['pallof','chop','deadbug','birddog','copenhagen','landmine','kneelpress','thomasstr','inchworm'];
const plain = (id, p) => !SPECIAL.includes(id) || (p.like||[]).includes(id) ? 1 : 0;
/* Zusätzliches Material neben dem Gerätetyp. gym hat alles. */
const NEEDS = {pullup:['bar'], chinup:['bar'], kneeraise:['bar'], invrow:['bar'], dips:['gym'], incline:['bench'], dbbench:['bench'], csrow:['bench'], bbbench:['bench'],
  skull:['bench'], inclinecurl:['bench'], dbfly:['bench'], dbpullover:['bench'], hipthrust:['bench'], seatedpress:['bench'], slhipthrust:['bench'], bss:['bench'], stepup:['bench'],
  backext:['gym'], rollout:['gym'], ballcurl:['gym'], tspineroll:['gym'], latstretch:['bench'], thomasstr:['bench'], pullapart:['bands'], landmine:['gym'], frontsq:['rack'], backsq:['rack'], goodmorning:['rack'], ohp:['rack']};
const REPS = {nordic:[3,5], deadbug:[8,8], birddog:[8,8], pallof:[10,10], copenhagen:[6,10], hamslide:[6,10], rollout:[6,10], latlunge:[8,8], cossack:[6,8]};
const TEST_NAME = {squat:'tiefe Hocke', overhead:'Arme über Kopf', toes:'Finger zum Boden', hipflex:'Hüftbeuger'};
const TRIG_NAME = {deepknee:'tiefes Kniebeugen', overhead:'Überkopf-Bewegungen', rotation:'Drehung', bend:'Vorbeugen unter Last', axial:'Last auf der Wirbelsäule', pull:'Hängen und Zug', pushdeep:'tiefe Schulterstreckung', kneel:'Knien', wrist:'Stütz auf dem Handgelenk'};
const REGION_NAME = {knee:'Knie', hip:'Hüfte', lowback:'unterer Rücken', shoulder:'Schulter', elbow:'Ellbogen', wrist:'Handgelenk', hams:'Hamstrings', adductors:'Adduktoren'};

/* ---------- Mobility: Bedarf aus Selbsttests, Haltung und Alltag ---------- */
const MOB = ['mob_tspine','mob_hipflex','mob_hip','mob_shoulder','mob_ankle','mob_chain','mob_neck'];
const MOB_LABEL = {mob_tspine:'Brustwirbelsäule', mob_shoulder:'Schulter', mob_neck:'Nacken', mob_hipflex:'Hüftbeuger', mob_hip:'Hüfte', mob_ankle:'Sprunggelenk', mob_chain:'hintere Kette'};
function mobNeeds(p){
  const n = {}, why = {}; MOB.forEach(k => { n[k] = 0; why[k] = []; });
  const add = (k, v, w) => { if(v>0){ n[k] += v; if(w && !why[k].includes(w)) why[k].push(w); } };
  const d = t => 2 - mob(p, t), tested = t => (p.mobility||{})[t] != null;
  const T = (t, k, f) => add(k, d(t)*f, tested(t) ? 'Test «'+TEST_NAME[t]+'»' : null);
  T('squat','mob_ankle',1); T('squat','mob_hip',1); T('overhead','mob_shoulder',1); T('overhead','mob_tspine',1);
  T('toes','mob_chain',1); T('hipflex','mob_hipflex',1);
  const po = p.posture||[];
  if(po.includes('head')){ add('mob_neck',2,'Kopf nach vorne'); add('mob_tspine',1,'Kopf nach vorne'); }
  return {n, why};
}
function pickMob(pattern, p, EX, CAT, gear, used, preferHold, week){
  const trig = [].concat(...(p.issues||[]).map(i => i.triggers||[])), c = [];
  for(const id in CAT){
    const k = CAT[id], ex = EX[id];
    if(!ex || k.pattern!==pattern || used[id] || (p.avoid||[]).includes(id) || !available(id, ex, gear)) continue;
    if(k.triggers.some(t => trig.includes(t))) continue;
    c.push({id, k:[plain(id,p), (p.like||[]).includes(id)?1:0, (p.current||[]).includes(id)?1:0, ex.hold ? (preferHold?1:0) : (preferHold?0:1), k.level>1?0:1, week && week[id]?0:1, -setSec(id, (ex.reps||[8,10]), EX), -Object.keys(CAT).indexOf(id)]});
  }
  /* Ohne Punkte: Vorliebe, bisheriger Plan, Halten oder Bewegen nach Bedarf, einfache Technik, Abwechslung in der Woche, weniger Zeit, Katalog-Reihenfolge */
  c.sort((a,b) => { for(let i=0;i<a.k.length;i++) if(a.k[i]!==b.k[i]) return b.k[i]-a.k[i]; return 0; });
  return c[0] ? c[0].id : null;
}
function mobBlock(prefix, order, need, count, sets, p, EX, CAT, gear, preferHold, week){
  const used = {}, items = [];
  for(const k of order){
    if(items.length>=count) break;
    const id = pickMob(k, p, EX, CAT, gear, used, preferHold, week); if(!id) continue;
    used[id] = true; if(week) week[id] = true;
    items.push({key:prefix+'.mob'+(items.length+1), group:k, pattern:k, ex:id, sets:typeof sets==='function' ? sets(k) : sets, reps:(EX[id].reps||[8,10]).slice(), mob:true, alts:[]});
  }
  return items.length ? {rest:'short', mob:true, name:'Mobility', items} : null;
}

/* Stufe = Technikstand aus den Antworten zu den Grundbewegungen (0–2), nicht Trainingsjahre:
   Laut ACSM 2026 ändert Trainingserfahrung die Empfehlungen kaum. Die Stufe steuert nur, wie anspruchsvoll die Übungsvarianten sind. */
function levelOf(p){ const v=Object.values(p.skill||{}).filter(x=>x!=null); if(!v.length) return 2; return 1+Math.round(v.reduce((a,b)=>a+b,0)/v.length); }
function gearOf(p){
  if(p.equip==='gym' || !p.equip) return null;                       // null = alles vorhanden
  const g = new Set(p.equip==='bw' ? [] : (p.gear||[])); if(g.has('bb')) g.add('rack'); return g;
}
function available(id, ex, gear){
  if(!gear) return true;
  const e = ex.equip, ok = e==='none' || e==='bw' || (e==='db' && gear.has('db')) || ((e==='bb'||e==='lm') && gear.has('bb')) || (e==='cable' && gear.has('cable'));
  return ok && (NEEDS[id]||[]).every(n => gear.has(n));
}
function mob(p, t){ const v = (p.mobility||{})[t]; return v==null ? 1 : v; }   // übersprungen = vorsichtig «knapp»

/* Ausschluss oder Vorsicht wegen Beweglichkeit und Beschwerden. Rückgabe: {out:'Grund'} | {caution:'Grund'} | {} */
function screen(id, c, p){
  for(const t in c.req) if(mob(p,t) < c.req[t]) return {out:'Test «'+TEST_NAME[t]+'» reicht dafür noch nicht'};
  let caution = null;
  for(const is of (p.issues||[])){
    if(!c.regions.includes(is.region)) continue;
    if(is.status==='acute') return {out:REGION_NAME[is.region]+' ist akut verletzt'};
    const hit = (is.triggers||[]).find(t => c.triggers.includes(t));
    if(hit) return {out:REGION_NAME[is.region]+': '+TRIG_NAME[hit]+' löst Beschwerden aus'};
    caution = REGION_NAME[is.region]+' empfindlich: vorsichtig einsteigen';
  }
  return caution ? {caution} : {};
}

/* Gewicht eines Ziels: Hauptziel 1, weitere Ziele 0.5, sonst 0. Alte Profile kennen nur p.goal. */
function gw(p, g){ const G = p.goals && p.goals.length ? p.goals : [p.goal]; const i = G.indexOf(g); return i<0 ? 0 : i===0 ? 1 : 0.5; }
/* Was der Platz verlangt. heavy: Laufen, Kraft oder Athletik bei den Hauptübungen der Beine (Llanos-Lagos 2024: hohe Last
   verbessert die Laufökonomie, ES −0.27). bb: Ziel Kraft «schwerer heben in den Grundübungen», Spezifität (Haugen 2023). */
function needs(slot, p){
  const r = [];
  if(!slot.main) return r;
  if(LEGMAIN.includes(slot.pattern) && ((p.sports||[]).some(s => s.kind==='run') || gw(p,'strength') || gw(p,'athletic'))) r.push('heavy');
  if(gw(p,'strength')) r.push('bb');
  return r;
}
const NEED_WHY = {heavy:'Für dein Ziel braucht die Hauptübung der Beine schwere Last über 80 % deines Maximums (Llanos-Lagos 2024)',
  bb:'Für dein Ziel Kraft in den Grundübungen zählt die Übung selbst: Kraft wächst vor allem in der trainierten Übung (Haugen 2023)'};
function meets(id, ex, req){ return req==='heavy' ? HEAVY.includes(id) : req==='bb' ? ex.equip==='bb' : true; }
const SKILL_FAM = {squat:'squat', single:'squat', hinge:'hinge', hpush:'push', vpush:'push', hpull:'pull', vpull:'pull'};
function techFits(c, p, lvl){
  const sk = SKILL_FAM[c.pattern];
  if(c.level > lvl) return false;
  if(sk && (p.skill||{})[sk]!=null && p.skill[sk]<2 && c.level>=2) return false;
  return true;
}
/* Gründe, warum eine Übung für diesen Platz nicht gleichwertig ist. Leer = gleichwertig, dann zählt nur die Vorliebe. */
function unequal(id, slot, p, EX, CAT, gear){
  const c = CAT[id], ex = EX[id], why = []; if(!c || !ex) return ['nicht im Katalog'];
  if(slot.pattern && c.pattern!==slot.pattern) why.push('Andere Bewegung ('+(LABEL[c.pattern]||c.pattern)+' statt '+(LABEL[slot.pattern]||slot.pattern)+'): Die Muskeln werden anders belastet, und Kraft wächst vor allem in der trainierten Bewegung (Haugen 2023)');
  if(!available(id, ex, gear)) why.push('Gerät fehlt laut deinem Profil');
  const sc = screen(id, c, p);
  if(sc.out) why.push(sc.out); else if(sc.caution) why.push(sc.caution);
  if(!techFits(c, p, levelOf(p))) why.push('Technisch anspruchsvoller als dein Stand bei den Grundbewegungen');
  needs(slot, p).forEach(r => { if(!meets(id, ex, r)) why.push(NEED_WHY[r]); });
  return why;
}
/* Auswahl ohne Punkte, als feste Reihenfolge:
   1. erfüllt, was der Platz fürs Ziel verlangt  2. passt zum Technikstand  3. ohne Vorsicht wegen Beschwerden
   dann: normale Übung vor spezieller (SPECIAL)  4. deine Vorliebe  5. schon in deinem Plan (Wechsel bringt nichts: ACSM 2026, Kassiano 2022)
   6. diese Woche noch nicht dran (etwas Abwechslung kann regional helfen, Kassiano 2022)  7. einfachere Technik
   8. braucht weniger Zeit (Zeitbudget)  9. Reihenfolge im Katalog. 7–9 sind Abwägungen unter Gleichwertigen, keine Studienwerte. */
function pick(slot, p, EX, CAT, ctx, dayUsed){
  const cands = [], rejected = [], req = needs(slot, p), order = Object.keys(CAT);
  for(const id of order){
    const c = CAT[id], ex = EX[id];
    if(!ex || c.pattern!==slot.pattern || dayUsed[id] || (p.avoid||[]).includes(id)) continue;
    if(!available(id, ex, ctx.gear)) continue;
    if(c.level - ctx.level >= 2) continue;
    const sc = screen(id, c, p);
    if(sc.out){ rejected.push({id, why:sc.out, need:req.every(r => meets(id, ex, r))}); continue; }
    const k = [req.filter(r => meets(id, ex, r)).length, techFits(c, p, ctx.level)?1:0, sc.caution?0:1, plain(id,p), (p.like||[]).includes(id)?1:0,
      (p.current||[]).includes(id)?1:0, ctx.usedWeek[id]?0:1, -c.level, -setSec(id, ex.hold ? ex.reps : null, EX), -order.indexOf(id)];
    cands.push({id, caution:sc.caution||null, k});
  }
  cands.sort((a,b) => { for(let i=0;i<a.k.length;i++) if(a.k[i]!==b.k[i]) return b.k[i]-a.k[i]; return 0; });
  const best = cands[0]||null;
  if(best){
    const same = cands.slice(1).filter(x => x.k.slice(0,4).join()===best.k.slice(0,4).join()).map(x => x.id);
    const r = [];
    req.forEach(q => { if(meets(best.id, EX[best.id], q)) r.push(q==='heavy' ? 'lässt sich schwer belasten, wichtig für dein Ziel' : 'Langhantel, Kraft wächst in der trainierten Übung'); });
    if(!best.k[3]) r.push('speziell, aber hier passt keine normale Übung gleich gut');
    r.push(best.k[4] ? 'deine Vorliebe' : best.k[5] ? 'schon in deinem Plan' : same.length ? 'gleichwertig mit '+same.slice(0,3).map(x => EX[x].name).join(', ')+', tauschen geht ohne Nachteil' : 'keine gleichwertige Alternative');
    best.reason = r.join(' · ');
    best.same = same;
  }
  return {best, alts:cands.slice(1,3).map(x=>x.id), rejected};
}

/* Ersatz für eine Übung, die du nicht mehr willst: gleiche Bewegung, nie eine andere spezielle Übung, sonst null. */
function alternative(pattern, main, p, EX, CAT, usedIds){
  p = Object.assign({}, p, {avoid:(p.avoid||[]).concat(SPECIAL.filter(id => !plain(id, p)))});
  const used = {}; (usedIds||[]).forEach(id => { used[id] = true; });
  if(/^mob_/.test(pattern)) return pickMob(pattern, p, EX, CAT, gearOf(p), used, true);
  const r = pick({pattern, main:!!main}, p, EX, CAT, {level:levelOf(p), gear:gearOf(p), usedWeek:{}}, used);
  return r.best ? r.best.id : null;
}

function repsFor(slot, id, p, EX){
  if(REPS[id]) return REPS[id].slice();
  if(EX[id].hold && EX[id].reps) return EX[id].reps.slice();      // Halteübungen: Sekunden
  const pat = slot.pattern;
  if(slot.main) return p.goal==='strength' ? [4,6] : (pat==='glute'||pat==='vpull'||p.goal==='muscle') ? [6,10] : [6,8];
  if(pat==='rear') return [12,15];
  if(ISO.includes(pat) || pat==='kneeflex') return [10,15];
  if(pat==='single') return [8,10];
  return [8,12];
}

/* ---------- Zeit und Volumen ----------
   Ein Zeitmodell für Coach und App (seit 1.7). Die Pausen sind die eingestellten des Nutzers, Standard 90 s
   (Singer 2024: über 60 s kleiner Vorteil für Muskelaufbau, über 90 s kein nachweisbarer Zusatznutzen).
   Die übrigen Zeiten sind Schätzungen, keine Studienwerte: 4 s pro Wiederholung (2 s ab, 2 s auf, wie in den
   Trainingsstudien Maeo 2023, Kinoshita 2023), 15 s zum Einrichten pro Satz, 75 s Übungswechsel,
   Aufwärmen 4 min plus 2 Aufwärmsätze der ersten Übung. Die App vergleicht später mit der gemessenen Dauer. */
let REST = {main:90, acc:90, ss:90, nordic:120, short:45};
const T = {rep:4, setup:15, hold:10, side:10, change:75, mobGap:15, mobChange:20, ssGap:15, warm:240, warmRest:45, warmReps:5, testReps:5};
function setSec(exId, reps, EX){
  const e = EX[exId]||{}, r = reps==null ? 8 : (Array.isArray(reps) ? (reps[1]!=null ? reps[1] : reps[0]) : reps);
  const one = e.hold ? r + T.hold : r*T.rep + T.setup;
  return e.side ? 2*one + T.side : one;
}
function restSec(key, rest){ const R = rest||REST; return +(R[key])>0 ? +R[key] : 90; }
/* blocks: [{ss, mob, rest, items:[{ex, sets (Zahl), reps, extra:'test'|'find'|null}]}] */
function blocksSec(blocks, EX, rest, warm){
  let s = 0, first = null;
  blocks.forEach(b => {
    const its = b.items.filter(it => it.sets>0); if(!its.length) return;
    if(b.mob){ its.forEach(it => { s += it.sets*setSec(it.ex, it.reps, EX) + (it.sets-1)*T.mobGap + T.mobChange; }); s += T.change; return; }
    const r = restSec(b.rest || (its[0].main ? 'main' : 'acc'), rest);
    if(b.ss && its.length>1){ const n = Math.max(...its.map(it => it.sets)); s += n*(its.reduce((a,it) => a+setSec(it.ex, it.reps, EX), 0) + T.ssGap*(its.length-1)) + (n-1)*r + T.change; }
    else its.forEach(it => { s += it.sets*setSec(it.ex, it.reps, EX) + (it.sets-1)*r + T.change; });
    its.forEach(it => {
      if(!first && !(EX[it.ex]||{}).noRir) first = it;
      const probe = setSec(it.ex, T.testReps, EX) + r;
      if(it.extra==='test') s += probe;          // Anlaufsatz, der Testsatz zählt als Satz 1
      if(it.extra==='find') s += 2*probe;        // Probesätze beim Gewicht finden
    });
  });
  if(warm) s += T.warm + (first ? 2*(setSec(first.ex, T.warmReps, EX) + T.warmRest) : 0);
  return s;
}
function slotSeconds(it, EX){ return blocksSec([{mob:!!it.mob, rest:it.main?'main':'acc', items:[it]}], EX, REST, false); }
function daySec(day, EX){ return blocksSec(day.blocks, EX, REST, true); }
function dayMinutes(day, EX){ return Math.round(daySec(day, EX)/60); }
function weeklyVolume(days, EX){
  const v = {};
  days.forEach(d => d.blocks.forEach(b => b.items.forEach(it => { const m = EX[it.ex].m||{}; for(const k in m) v[k] = (v[k]||0) + it.sets*(m[k]>=1 ? 1 : 0.5); })));
  return v;
}
/* Wochenumfang pro Muskel (Sätze, indirekte zählen halb). Quelle: ACSM 2026 (Currier et al.):
   Muskelaufbau ab 10 Sätzen pro Woche mit Dosis-Wirkung, Plateau bei rund 18–20. Für Kraft und Funktion
   mindestens 2 Einheiten pro Woche mit 2–3 Sätzen pro Übung, also 4–6 Sätze. Trainingserfahrung ändert daran wenig,
   darum hängt der Zielbereich nicht mehr von der Stufe ab. legMin = Beine nur auf Mindestumfang (Vorrang Sport). */
function targetFor(muscle, p, level, legMin){
  const LEGM = ['quads','glutes','hams','adductors'];
  /* Rumpf und Adduktoren: kein Aufbauziel, darum Mindestumfang. Schwerpunkt: obere Hälfte des belegten Bereichs (15–20). */
  if((p.focus||[]).includes(muscle) || (['biceps','triceps'].includes(muscle) && (p.focus||[]).includes('arms'))) return [15,20];
  const base = (gw(p,'muscle') && !(legMin && LEGM.includes(muscle)) && !['core','adductors'].includes(muscle)) ? [10,20] : [4,10];
  let f = 1;
  if((p.focus||[]).includes(muscle)) f *= 1.3;
  return [Math.round(base[0]*f), Math.round(base[1]*f)];
}

function primary(it, EX){ const m = EX[it.ex].m||{}; return Object.keys(m).filter(k => m[k]>=1); }
function canPair(a, b, EX){ return !a.main && !b.main && !primary(a,EX).some(m => primary(b,EX).includes(m)); }

/* ---------- Plan bauen ---------- */
function buildPlan(profile, EX, CAT){
  const p = profile||{}, why = [], level = levelOf(p), gear = gearOf(p);
  const nDays = Math.max(1, Math.min(6, p.days||2)), minutes = p.minutes||60;
  REST = Object.assign({main:90, acc:90, ss:90, nordic:120, short:45}, p.rest||{});
  const sports = p.sports||[], hours = sports.reduce((a,s)=>a+(s.hours||0),0);
  const kinds = sports.map(s=>s.kind);
  const enduranceFirst = p.priority==='endurance';
  const legFactor = enduranceFirst;
  why.push({topic:'split', text:SPLIT_WHY[nDays]});

  // 1) Tage aus Vorlagen
  const count = {};
  const days = SPLITS[nDays].map((k,i) => { const t = DAYS[k]; count[t.name] = (count[t.name]||0)+1;
    return {id:'P'+(i+1), kind:'gym', type:t.type, name:t.name, n:count[t.name], slots:t.slots.map(s => Object.assign({}, s))}; });
  days.forEach(d => { d.name = count[d.name]>1 ? d.name+' '+d.n : d.name; delete d.n; });

  // 2) Profilabhängige Plätze
  const ensure = (pattern, minDays, prio, text) => {
    const okType = d => LEG.includes(pattern) ? (d.type==='fb'||d.type==='lower') : UPPER_OK[pattern] ? UPPER_OK[pattern].includes(d.type) : CORE.includes(pattern) ? true : true;
    let have = days.filter(d => d.slots.some(s => s.pattern===pattern)).length, added = false;
    const pool = days.filter(d => okType(d) && !d.slots.some(s => s.pattern===pattern)).sort((a,b) => a.slots.length-b.slots.length);
    while(have < Math.min(minDays, days.filter(okType).length) && pool.length){ pool.shift().slots.push(S(pattern,0,prio)); have++; added = true; }
    days.forEach(d => d.slots.forEach(s => { if(s.pattern===pattern && s.prio>prio) s.prio = prio; }));
    if(text && (added || have)) why.push({topic:'profil', text});
  };
  const posture = p.posture||[];
  if(posture.includes('kyphosis')) ensure('rear', 2, 2, 'Rundrücken: Kräftigung des oberen Rückens verkleinert den Winkel der Brustwirbelsäule deutlich (González-Gálvez 2019). Darum ein fester Platz an zwei Tagen.');
  if(posture.includes('head')){ ensure('rear', 2, 2); why.push({topic:'haltung', text:'Kopf nach vorne: Übungsprogramme verbessern die Kopfhaltung um rund 3–4 Grad (Xing 2026, Sheikhhoseini 2018). In den Studien waren das 3–5 Einheiten pro Woche über mindestens 3–8 Wochen, meist kombiniert aus Nackenstabilisation, Schulterblatt-Kräftigung und Dehnen. Der Plan liefert Nackenübung und oberen Rücken an den Trainingstagen. Auf die Häufigkeit aus den Studien kommst du nur mit der Routine an freien Tagen.'}); }
  if(posture.includes('lordosis')) why.push({topic:'haltung', text:'Hohlkreuz: Für Übungsprogramme ist keine gesicherte Wirkung auf die Lendenlordose belegt (González-Gálvez 2019). Der Plan enthält deshalb keine Sonderregeln dafür.'});
  if(gw(p,'posture')){ ensure('rear', 2, 2, 'Ziel Haltung: hintere Schulter und oberer Rücken an zwei Tagen.'); ensure('antiext', 2, 2, 'Ziel Haltung: Rumpfkontrolle an zwei Tagen.'); }
  if(gw(p,'athletic')){ ensure('single', 1, 2, 'Ziel Athletik: einbeinige Kraft und Rumpf gegen Drehung sind fix dabei.'); ensure('antirot', 1, 2); }
  if(kinds.some(k => ['court','padel','tennis','football','team'].includes(k))){ ensure('lateral', 1, 2, 'Spielsport: seitliche Bewegungen und Rumpf gegen Drehung für Richtungswechsel.'); ensure('antirot', 1, 2); }
  if(kinds.includes('run')) ensure('kneeflex', 1, 2, 'Laufen: Beinbeuger für die Hamstrings. Wadenübungen folgen mit der Katalog-Erweiterung.');
  const FOCUS = {chest:'chestiso', shoulders:'deltiso', lats:'latiso', quads:'kneeext', hams:'kneeflex', glutes:'glute', upback:'rear'};
  (p.focus||[]).forEach(m => { if(m==='arms'){ ensure('biceps',2,2); ensure('triceps',2,2,'Schwerpunkt Arme: Bizeps und Trizeps an zwei Tagen.'); } else if(FOCUS[m]) ensure(FOCUS[m], 2, 2, 'Schwerpunkt '+m+': zusätzlicher Platz an zwei Tagen.'); });

  // 3) Übungen wählen
  const ctx = {level, gear, usedWeek:{}}, missing = [];
  /* ACSM 2026: mindestens 2 Sätze pro Übung, für Kraft 2–3. Start bei 3 (Grundübung) und 2, der Rest kommt über den Wochenumfang. */
  const baseSets = slot => slot.main ? 3 : 2;
  days.forEach(d => {
    const used = {}; d.items = [];
    d.slots.forEach(slot => {
      const r = pick(slot, p, EX, CAT, ctx, used);
      if(!r.best){ missing.push({day:d.name, pattern:slot.pattern, rejected:r.rejected}); return; }
      used[r.best.id] = ctx.usedWeek[r.best.id] = true;
      let sets = baseSets(slot); if(LEG.includes(slot.pattern) && enduranceFirst) sets = Math.max(2, sets-1);
      const n = d.items.filter(x => x.pattern===slot.pattern).length;
      const it = {key:d.id+'.'+slot.pattern+(n?n+1:''), group:GROUP[slot.pattern]||slot.pattern, pattern:slot.pattern, ex:r.best.id, sets, reps:repsFor(slot, r.best.id, p, EX), main:slot.main, prio:slot.prio, alts:r.alts, reason:r.best.reason};
      if(primary(it, EX).some(m => (p.focus||[]).includes(m))){ it.sets = Math.min(4, it.sets+1); it.prio = Math.min(it.prio, 2); }
      if(r.best.caution){ it.caution = r.best.caution; why.push({topic:'vorsicht', text:EX[it.ex].name+': '+r.best.caution+'.'}); }
      const first = slot.main ? r.rejected.find(x => x.need && !r.best.k[0]) : null;
      if(first) why.push({topic:'ersatz', text:EX[it.ex].name+' statt '+EX[first.id].name+': '+first.why+'.'});
      d.items.push(it);
    });
    delete d.slots;
  });
  missing.forEach(m => why.push({topic:'luecke', text:m.day+': für «'+LABEL[m.pattern]+'» gibt es mit deinem Material und deinen Angaben keine passende Übung.'}));

  // 4) Blöcke, Zeitbudget: erst paaren, dann streichen, dann Sätze kürzen
  const allowSS = p.supersets!==false, mn = mobNeeds(p); let trimmed = false, paired = false;
  days.forEach(d => {
    d.blocks = d.items.map(it => ({rest:it.ex==='nordic' ? 'nordic' : it.main ? 'main' : 'acc', items:[it]}));
    const over = () => daySec(d, EX) > minutes*60;
    if(allowSS){
      for(let i=0; i<d.blocks.length-1 && over(); i++){
        const a = d.blocks[i], b = d.blocks[i+1];
        if(!a.mob && !b.mob && a.items.length===1 && b.items.length===1 && canPair(a.items[0], b.items[0], EX)){ d.blocks.splice(i, 2, {rest:'ss', ss:true, items:[a.items[0], b.items[0]]}); paired = true; }
      }
    }
    for(let pr=3; pr>=2 && over(); pr--){
      for(let i=d.blocks.length-1; i>=0 && over(); i--){
        const b = d.blocks[i], k = b.items.map(x=>x.prio).lastIndexOf(pr);
        if(k<0) continue;
        b.items.splice(k,1); trimmed = true;
        if(!b.items.length) d.blocks.splice(i,1); else if(b.ss){ delete b.ss; b.rest = b.items[0].main ? 'main' : 'acc'; }
      }
    }
    for(let guard=0; guard<12 && over(); guard++){
      const its = [].concat(...d.blocks.map(b=>b.items)).filter(x => x.sets>2 && !x.mob).sort((a,b) => b.prio-a.prio || b.sets-a.sets);
      if(!its.length) break; its[0].sets--; trimmed = true;
    }
    // Letzter Ausweg bei sehr kurzen Einheiten: Ergänzungen von hinten streichen, mindestens 3 Übungen bleiben
    for(let i=d.blocks.length-1; i>=0 && over(); i--){
      const b = d.blocks[i]; if(b.mob || b.items.some(x=>x.main)) continue;
      if([].concat(...d.blocks.map(x=>x.items)).length - b.items.length < 3) break;
      d.blocks.splice(i,1); trimmed = true;
    }
    delete d.items;
  });
  if(paired) why.push({topic:'zeit', text:'Damit die Einheit in '+minutes+' Minuten passt, sind Übungen für verschiedene Muskeln als Supersatz gepaart.'});
  if(trimmed) why.push({topic:'zeit', text:'Zeitbudget '+minutes+' Minuten: Ergänzungen wurden gekürzt, die Grundmuster bleiben.'});

  // 5) Volumen auffüllen, wo Zeit bleibt und ein Muskel unter dem Ziel liegt
  const muscles = ['quads','glutes','hams','calves','upback','lats','chest','shoulders','biceps','triceps','core','adductors'];
  for(let guard=0; guard<80; guard++){
    const v = weeklyVolume(days, EX);
    const lack = muscles.map(m => ({m, d:targetFor(m,p,level,legFactor)[0]-(v[m]||0)})).filter(x => x.d>0).sort((a,b) => b.d-a.d);
    let done = false;
    for(const l of lack){
      const opts = [];
      days.forEach(d => d.blocks.forEach(b => b.items.forEach(it => { if(it.sets<4 && !it.mob && !EX[it.ex].noRir && primary(it,EX).includes(l.m) && !(enduranceFirst && LEG.includes(it.pattern))){
        it.sets++; const fits = daySec(d,EX) <= minutes*60; it.sets--; if(fits) opts.push({it, mins:daySec(d,EX)}); } })));
      if(opts.length){ opts.sort((a,b) => a.it.sets-b.it.sets || a.mins-b.mins); opts[0].it.sets++; done = true; break; }
      /* Kein Satz mehr möglich (alle Übungen dieses Muskels stehen bei 4 Sätzen): eine Ergänzungsübung an dem Tag mit der meisten freien Zeit. */
      if(l.d < 1 || (enduranceFirst && ['quads','glutes','hams','adductors'].includes(l.m))) continue;
      const pats = FILL[l.m]||[]; let added = false;
      for(const d of days.slice().sort((a,b) => daySec(a,EX)-daySec(b,EX))){
        const used = {}; d.blocks.forEach(b => b.items.forEach(it => { used[it.ex] = true; }));
        for(const pat of pats){
          if(d.blocks.some(b => b.items.some(it => it.pattern===pat))) continue;
          const slot = {pattern:pat, main:false, prio:3}, r = pick(slot, p, EX, CAT, ctx, used);
          if(!r.best || CAT[r.best.id].level > ctx.level || r.best.caution || !(EX[r.best.id].m||{})[l.m] || EX[r.best.id].m[l.m] < 1) continue;
          const it = {key:d.id+'.'+pat+'x', group:GROUP[pat]||pat, pattern:pat, ex:r.best.id, sets:2, reps:repsFor(slot, r.best.id, p, EX), main:false, prio:3, alts:r.alts, reason:r.best.reason};
          d.blocks.push({rest:'acc', items:[it]});
          if(daySec(d,EX) <= minutes*60){ ctx.usedWeek[r.best.id] = true; added = true; break; }
          d.blocks.pop();
        }
        if(added) break;
      }
      if(added){ done = true; break; }
    }
    if(!done) break;
  }
  const vol = weeklyVolume(days, EX), volume = {};
  muscles.forEach(m => { const t = targetFor(m,p,level,legFactor); volume[m] = {sets:vol[m]||0, target:t}; });
  const low = muscles.filter(m => Math.round(volume[m].sets) < volume[m].target[0] && !['core','adductors'].includes(m));
  if(low.length) why.push({topic:'volumen', text:'Mit '+nDays+' × '+minutes+' Minuten liegen einige Muskeln unter dem empfohlenen Wochenumfang (ACSM 2026). Mehr Tage oder längere Einheiten würden das ändern.', muscles:low});

  // 6) Ausdauer
  if(sports.length){
    why.push({topic:'ausdauer', text: enduranceFirst
      ? 'Dein Sport hat Vorrang: Die Beine bekommen den Mindestumfang für Kraft (2–3 Sätze pro Übung), nicht den Umfang für Muskelaufbau. Das ist deine Priorität, keine Notwendigkeit: Ausdauer bremst Muskelaufbau und Maximalkraft im Schnitt nicht (Schumann 2022).'
      : 'Ausdauer bremst Muskelaufbau und Maximalkraft im Schnitt nicht (Schumann 2022). Halte zwischen Ausdauer und Krafttraining mindestens 3 Stunden Abstand: Direkt hintereinander leidet die Schnellkraft, bei Trainierten auch die Beinkraft (Petré 2021).'});
  }

  // 7) Aufwärmen
  days.forEach(d => { d.warmup = warmupFor(d, p); d.focus = [].concat(...d.blocks.map(b=>b.items)).filter(x=>x.main).map(x=>LABEL[x.pattern]).join(', '); d.minutes = dayMinutes(d, EX);
    d.blocks.forEach(b => b.items.forEach(it => { delete it.prio; if(!it.main) delete it.main; if(!it.alts.length) delete it.alts; })); delete d.type; });
  // 8) Mobility: Begründung und Routine für freie Tage
  const top = MOB.filter(k => mn.n[k]>=2).sort((a,b) => mn.n[b]-mn.n[a]);
  if(top.length){ const reasons = [...new Set([].concat(...top.map(k => mn.why[k])))];
    why.push({topic:'mobility', text:'Mobility steht in der Routine für zuhause, nicht in der Gym-Einheit: Krafttraining verbessert die Beweglichkeit im Schnitt gleich gut wie Dehnen (Afonso 2021). Schwerpunkt der Routine: '+top.slice(0,3).map(k => MOB_LABEL[k]).join(', ')+(reasons.length?' ('+reasons.join(', ')+')':'')+'. Kräftigen und Mobilisieren verbessern Beweglichkeit und Kraft in diesen Positionen. Haltung verändert sich dadurch nur langsam und mässig.'}); }
  else why.push({topic:'mobility', text:'Mobility ist freiwillig und steht in der Routine für zuhause, nicht in der Gym-Einheit.'});
  const order = MOB.slice().sort((a,b) => mn.n[b]-mn.n[a]).filter(k => k!=='mob_neck' || mn.n.mob_neck>0);
  const rb = mobBlock('M', order, mn.n, Math.max(4, Math.min(6, order.filter(k => mn.n[k]>=1).length)), 2, p, EX, CAT, new Set(), true);   // Routine für zuhause: ohne Geräte
  const routine = rb ? {id:'M', kind:'mobility', name:'Mobility für freie Tage', blocks:[rb]} : null;
  if(routine) routine.minutes = Math.round(blocksSec([rb], EX, REST, false)/60);
  /* Dehn-Dosis (Ingram 2024): grösster Effekt bei rund 10 Minuten statischem Dehnen pro Woche und Muskelgruppe, höchstens 4 Minuten pro Einheit zählen. */
  if(routine){
    const st = rb.items.filter(it => EX[it.ex].hold);
    if(st.length){
      const per = st.map(it => it.sets*it.reps[1]*(EX[it.ex].side?2:1)/60), avg = per.reduce((a,b)=>a+b,0)/per.length, n = Math.min(7, Math.ceil(10/Math.min(4,avg)));
      routine.dose = {minPerRegion:Math.round(avg*10)/10, perWeek:n};
      why.push({topic:'mobility', text:'Dehnen wirkt am stärksten bei rund 10 Minuten pro Woche und Muskelgruppe, mehr bringt nicht mehr (Ingram 2024). Die Routine für freie Tage dehnt jede eingeschränkte Region rund '+String(routine.dose.minPerRegion).replace('.',',')+' Minuten pro Durchgang: Mit '+n+' Durchgängen pro Woche schöpfst du das aus. Weniger wirkt auch, nur schwächer. Krafttraining über den vollen Bewegungsweg verbessert die Beweglichkeit ebenfalls (Afonso 2021).'});
    }
  }
  return {v:1, source:'coach', level, days, routine, volume, why};
}

function warmupFor(d, p){
  return [['4 min locker auf Rudergerät, Velo oder Crosstrainer',''], ['Aufwärmsätze der ersten Übung','2 leichte Sätze mit steigendem Gewicht']];
}

/* Heutiges A/B als Plan. Die Tages-IDs bleiben «A» und «B», damit alte Einheiten und Auswertungen passen. */
function standardPlan(PLANS, WARMUP){
  const days = ['A','B'].filter(k => PLANS[k]).map(k => ({id:k, kind:'gym', name:PLANS[k].name, warmup:(WARMUP||[]).map(x=>x.slice()), blocks:JSON.parse(JSON.stringify(PLANS[k].blocks))}));
  return {v:1, source:'standard', name:'Ganzkörper A/B', days, why:[{topic:'split', text:'Dein bisheriger Plan: zwei Ganzkörper-Einheiten im Wechsel.'}]};
}

const api = {SPECIAL, alternative, unequal, needs, gearOf, buildPlan, standardPlan, dayMinutes, blocksSec, weeklyVolume, mobNeeds, LABEL, MOB_LABEL, GROUP};
if(typeof module !== 'undefined' && module.exports) module.exports = api; else root.COACH_ENGINE = api;
})(typeof self !== 'undefined' ? self : this);
