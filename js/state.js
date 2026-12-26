function seasonCollected(s){return DB.filter(c=>c.season===currentSeason()&&!c.s&&s.own[c.id]).length}
const KEY="fut_mini_v1";
let S=null, tab="shop", pulled=null, lastPackKey=null, busy=false;
let tactic="balance", finished=false, matchTimers=[], penaltyOpen=false, trainingOpen=false;
const SQUAD_NAMES=["Основа","Клуб","Резерв"];
const PLAYER_FIELDS=["m","g","a","t","s","mvp"];
function counters(source,keys){
 return Object.fromEntries(keys.map(k=>[k,nonnegativeInteger(source?.[k])]));
}
function readPlayerStats(source,own){
 const stats={};
 if(source && typeof source==="object" && !Array.isArray(source)){
  for(const {id} of DB){
   const row=source[id];
   if((!own || own[id]) && row && typeof row==="object" && !Array.isArray(row))stats[id]=counters(row,PLAYER_FIELDS);
  }
 }
 return stats;
}
function readSeasonStats(source,own){
 return {...readPlayerStats(source,own),totals:counters(source?.totals,["m","w","d","l","g","trophies"])};
}
function readHall(hall){
 const seasons=[];
 const leader=(row,key)=>Number.isInteger(row?.id) && DB[row.id] && nonnegativeInteger(row[key])?
  {id:row.id,[key]:row[key]}:null;
 if(Array.isArray(hall?.seasons))for(const entry of hall.seasons){
  if(!Number.isSafeInteger(entry?.prestige) || entry.prestige<0 ||
     !Number.isSafeInteger(entry.endedAt) || entry.endedAt<0 || entry.endedAt>8640000000000000)continue;
  seasons.push({...counters(entry,["prestige","endedAt","matches","wins","goals","trophies","clubRating"]),
   topScorer:leader(entry.topScorer,"g"),topKeeper:leader(entry.topKeeper,"s"),mvp:leader(entry.mvp,"mvp")});
 }
 return {seasons:seasons.slice(-30)};
}
function readLineup(ids,own){
 const seen=new Set();
 return POS.map((pos,i)=>{
  const id=Array.isArray(ids)?ids[i]:null;
  if(!Number.isInteger(id) || !own[id] || DB[id]?.p!==pos || seen.has(id))return null;
  seen.add(id);
  return id;
 });
}
function squadName(name,index){
 return typeof name==="string" && name.trim()?Array.from(name.trim()).slice(0,20).join(""):SQUAD_NAMES[index];
}
function readSquads(source,lineup,own,active){
 return SQUAD_NAMES.map((_,i)=>({
  name:squadName(source?.[i]?.name,i),
  lineup:i===active?lineup.slice():readLineup(source?.[i]?.lineup,own)
 }));
}
const STYLE_ITEMS=[
 {id:"field-night",name:"Ночной стадион",cost:20,field:"night"},
 {id:"field-gold",name:"Золотая арена",cost:35,field:"gold"},
 {id:"frame-gold",name:"Золотая рамка",cost:15,frame:"gold"},
 {id:"frame-neon",name:"Неоновая рамка",cost:25,frame:"neon"}
];
function readCosmetics(raw){
 const ids=Array.isArray(raw?.owned)?raw.owned:[];
 const owned=[...STYLE_ITEMS.map(item=>item.id),"frame-legend"].filter(id=>ids.includes(id));
 const activeField=STYLE_ITEMS.find(item=>item.field && item.field===raw?.activeField && owned.includes(item.id))?.field||"default";
 const cardFrames={};
 for(const {id} of DB){
  const frame=raw?.cardFrames?.[id];
  if(typeof frame==="string" && owned.includes("frame-"+frame))cardFrames[id]=frame;
 }
 return {owned,activeField,cardFrames};
}
function bestStat(s,key,keeper=false){
 return DB.reduce((best,c)=>keeper && c.p!=="ВРТ"?best:Math.max(best,s.playerStats[c.id]?.[key]||0),0);
}
function playedMatches(s){
 return s.seasonStats.totals.m+s.hallOfFame.seasons.reduce((sum,row)=>sum+row.matches,0);
}
const CLUB_GOALS=[
 ["scorer","Бомбардир-легенда","Голы одного игрока",50,15,s=>bestStat(s,"g")],
 ["wall","Стена","Сейвы одного вратаря",30,15,s=>bestStat(s,"s",true)],
 ["cup","Кубковый боец","Победы в Кубке без пропуска",3,20,s=>s.metaCounters.cupWinsNoSkip],
 ["evo","Мастер эволюций","Завершённые эволюции за всё время",3,20,s=>s.metaCounters.evoCompletedTotal],
 ["veteran","Ветеран клуба","Матчи без пропуска",100,20,playedMatches],
 ["history","Летопись","Сезоны в Зале славы",3,25,s=>s.hallOfFame.seasons.length],
 ["immortal","Непобедимый","Победы подряд в «Бессмертном»",5,15,s=>s.immortalBest]
];
function readPity(raw){
 return {
  goldMiss:Math.min(PITY_LIMIT.gold-1,nonnegativeInteger(raw?.goldMiss)),
  epicMiss:Math.min(PITY_LIMIT.epic-1,nonnegativeInteger(raw?.epicMiss))
 };
}
function fresh(){
 const st=[
  byName("Дворовый Вратарь"),byName("Дворовый Защитник"),byName("Литвинов"),byName("Стена из 5Б"),
  byName("Дворовый Полузащитник"),byName("Сосед Вася"),byName("Дворовый Нападающий")
 ];
 const own={};st.forEach(i=>own[i]=1);
 return{
  clubStars:0,metaDone:{},cosmetics:readCosmetics(),metaCounters:{cupWinsNoSkip:0,evoCompletedTotal:0},
  playerStats:{},seasonStats:readSeasonStats(),hallOfFame:{seasons:[]},
  squads:readSquads(null,st,own,0),activeSquad:0,
  coins:300,own,lineup:st,wins:0,next:null,lvl:{},div:0,divPoints:0,daily:"",dailyDays:0,dailyCycleCompleted:false,rev:0,cup:{active:false,stage:0,trophies:0,freePacks:0,matchPending:false},
  cardXp:{},challengesDone:{},immortalStreak:0,immortalBest:0,prestige:0,
  iconPath:readIconPath(null,own),evolution:readEvolution(null,own),
  fatal:{today:"",winsToday:0},draft:null,pity:readPity(),
  gauntlet:null,
  quiz:{chips:0,best:0,day:"",earnedToday:0,buys:{},pendingPick:null},
  season:0,
  stats:{goals:0,wins:0,penWins:0,collected:0,packs:0,matches:0,trainOk:0},
  achDone:{},bestStreak:0,
  trainToday:"",trainUsed:0,trainBonus:{},
  boosters:{}
 };
}
function nonnegativeInteger(value){
 return Number.isSafeInteger(value) && value>=0 ? value : 0;
}

function validLineup(lineup,own){
 return Array.isArray(lineup) && lineup.length===POS.length && new Set(lineup).size===POS.length &&
  lineup.every((id,i)=>Number.isInteger(id) && own[id] && DB[id]?.p===POS[i]);
}

function validGauntletLineup(lineup,own,usedIds){
 const used=new Set(usedIds);
 return Array.isArray(lineup) && lineup.length===7 && new Set(lineup).size===7 &&
  [...lineup].every(id=>Number.isInteger(id) && DB[id] && own[id] && !used.has(id));
}
function readGauntlet(g,own){
 if(!g || typeof g!=="object")return null;
 const {totalStages,stage,prize,usedIds,lineup,opponent}=g;
 if(![2,3].includes(totalStages) || !Number.isInteger(stage) || stage<0 || stage>totalStages ||
    prize!==(stage===totalStages))return null;
 if(!Array.isArray(usedIds) || usedIds.length!==stage*7 || new Set(usedIds).size!==usedIds.length ||
    ![...usedIds].every(id=>Number.isInteger(id) && DB[id] && own[id]))return null;
 if(!Array.isArray(lineup) || (lineup.length && !validGauntletLineup(lineup,own,usedIds)))return null;
 const rival=GAUNTLET_RIVALS[stage];
 if(prize?opponent!==null:opponent?.n!==rival.n || opponent.e!==rival.e || opponent.r!==rival.r)return null;
 return {...readModifiers(g),totalStages,stage,prize,usedIds:usedIds.slice(),lineup:lineup.slice(),opponent:prize?null:{...rival}};
}
function validCardXp(values,own,lvl){
 const result={};
 if(!values || typeof values!=="object" || Array.isArray(values))return result;
 for(const id of Object.keys(own)){
  const xp=values[id];
  const maxed=lvl[id]>=maxLvlOf(DB[id]);
  if(Number.isSafeInteger(xp) && xp>=0 && (xp<XP_PER_LEVEL || maxed))result[id]=xp;
 }
 return result;
}

function validChallengesDone(values,today){
 const result={};
 for(const {id} of CHALLENGES){
  if(values?.[id]===today)result[id]=today;
 }
 return result;
}

function validBoosters(values){
 return Object.fromEntries(Object.keys(BOOSTERS)
  .filter(key=>Number.isSafeInteger(values?.[key]) && values[key]>=0)
  .map(key=>[key,values[key]]));
}

function validTrainingBonuses(values){
 const bonuses={};
 for(const card of DB){
  const old=values?.[card.id];
  if(!old || typeof old!=="object")continue;
  const points={};
  let remaining=5;
  for(let stat=0;stat<4 && remaining>0;stat++){
   const raw=old[stat];
   if(!Number.isFinite(raw) || raw<1)continue;
   points[stat]=Math.min(remaining,Math.floor(raw));
   remaining-=points[stat];
  }
  if(remaining<5)bonuses[card.id]=points;
 }
 return bonuses;
}

function isTopIcon(c){return !!c && !c.s && c.o>=94 && rar(c.o)==="icon"}
function readIconPath(path,own){
 const claimed=path?.claimed===true;
 const cycle=Math.max(1,Math.min(1e9,nonnegativeInteger(path?.cycle)));
 const valid=id=>Number.isInteger(id) && own[id] && isTopIcon(DB[id]);
 const claimedId=claimed && valid(path.claimedId)?path.claimedId:null;
 const ids=Array.isArray(path?.history)?path.history.filter(id=>valid(id) && id!==claimedId):[];
 const history=[...new Set(ids)].slice(0,cycle-1);
 if(claimedId!==null)history.push(claimedId);
 return {cycle,claimed,claimedId,tokens:Math.min(1e9,nonnegativeInteger(path?.tokens)),
  history,
  coinsClaimed:claimed && claimedId===null && path.coinsClaimed===true};
}
const EVO_BRANCHES=["attack","support"];
function canEvolve(c,own){
 return !!c && !!own[c.id] && !c.s && rar(c.o)!=="icon";
}
function evolutionBranch(c,branch){
 if(branch==="support")return {name:"Опора клуба",bonus:[3,3,6,6],icon:"shield",effect:"Точнее передачи, надёжнее защита"};
 return c.p==="ВРТ"?
  {name:"Начало атаки",bonus:[6,3,6,3],icon:"bolt",effect:"Быстрый выход и первый пас"}:
  {name:"Бомбардир",bonus:[6,6,3,3],icon:"bolt",effect:"Быстрее рывок, сильнее удар"};
}
function evolutionGoals(a){
 const attack=a.branch==="attack";
 return [
  {text:"Матчи с картой",value:a.matches,target:2},
  {text:"Победы с картой",value:a.wins,target:2},
  {text:attack?"Голы и передачи":"Перехваты и сейвы",value:a.actions,target:2},
  ...(attack?[]:[{text:"Победы на ноль",value:a.clean,target:1}]),
  {text:"Победы с картой",value:a.wins,target:3}
 ];
}
function evolutionComplete(a){
 const [matches,wins,...options]=evolutionGoals(a);
 const met=g=>g.value>=g.target;
 return met(matches) && met(wins) && options.some(met);
}
function readEvolution(value,own){
 const completed={};
 if(value?.completed && typeof value.completed==="object" && !Array.isArray(value.completed)){
  for(const c of DB){
   const branch=value.completed[c.id];
   if(canEvolve(c,own) && EVO_BRANCHES.includes(branch))completed[c.id]=branch;
  }
 }
 const a=value?.active;
 let active=null;
 if(Number.isInteger(a?.id) && canEvolve(DB[a.id],own) && !completed[a.id] && EVO_BRANCHES.includes(a.branch)){
  const matches=Math.min(1e9,nonnegativeInteger(a.matches)),wins=Math.min(matches,nonnegativeInteger(a.wins));
  active={id:a.id,branch:a.branch,matches,wins,clean:Math.min(wins,nonnegativeInteger(a.clean)),
   actions:matches?Math.min(1e9,nonnegativeInteger(a.actions)):0};
  if(evolutionComplete(active)){
   completed[a.id]=a.branch;
   active=null;
  }
 }
 return {completed,active};
}
function progressEvolution(next,m,win,against){
 const a=next.evolution.active;
 if(!a || m.skipped || m.draft?.loanId===a.id || !m.lineup?.includes(a.id) || !next.own[a.id])return null;
 const row=m.matchStats?.[a.id]||{};
 const actions=a.branch==="attack"?(row.g||0)+(row.a||0):(row.t||0)+(row.s||0);
 const updated={...a,matches:a.matches+1,wins:a.wins+Number(win),
  clean:a.clean+Number(win && against===0),actions:a.actions+actions};
 const done=evolutionComplete(updated);
 next.evolution=done?{active:null,completed:{...next.evolution.completed,[a.id]:a.branch}}:
  {...next.evolution,active:updated};
 if(done)next.metaCounters={...next.metaCounters,evoCompletedTotal:next.metaCounters.evoCompletedTotal+1};
 return {...updated,done};
}
function quizToday(quiz=S.quiz,day=new Date().toDateString()){
 const sameDay=quiz.day===day;
 return {...quiz,day,earnedToday:sameDay?quiz.earnedToday:0,buys:sameDay?{...quiz.buys}:{}};
}
function sanitizeQuiz(value,today){
 const buys={};
 for(const {id} of QUIZ_SHOP){
  const count=value?.buys?.[id];
  if(Number.isSafeInteger(count) && count>=0)buys[id]=count;
 }
 const pick=value?.pendingPick;
 let pendingPick=null;
 if(QUIZ_SHOP.some(item=>item.kind==="pick" && item.id===pick?.itemId) &&
    Array.isArray(pick.ids) && pick.ids.length===3 && new Set(pick.ids).size===3 &&
    pick.ids.every(id=>Number.isInteger(id) && DB[id] && !DB[id].s)){
  pendingPick={itemId:pick.itemId,ids:pick.ids.slice()};
 }
 return quizToday({
  chips:nonnegativeInteger(value?.chips),best:nonnegativeInteger(value?.best),day:value?.day,
  earnedToday:Math.min(QUIZ_DAILY_CAP,nonnegativeInteger(value?.earnedToday)),buys,pendingPick
 },today);
}
function sanitizeSave(x){
  const d=fresh();
  if(!x || typeof x!=="object" || Array.isArray(x) || !x.own || typeof x.own!=="object")throw Error("bad save");
  const n=(v,f,min=0,max=1e9)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):f;
  const own={};
  for(const k of Object.keys(x.own)){
   const id=+k;
   if(String(id)===k && Number.isInteger(id) && id>=0 && id<DB.length && x.own[k])own[id]=1;
  }
  if(!Object.keys(own).length)throw Error("no cards");
  const stats={...d.stats,...(x.stats||{})};
  for(const k of Object.keys(d.stats))stats[k]=n(stats[k],0);
  const lvl={};
  if(x.lvl && typeof x.lvl==="object"){
   for(const [k,v] of Object.entries(x.lvl)){
    const id=+k;
    if(Number.isInteger(id) && id>=0 && id<DB.length)lvl[id]=Math.floor(n(v,1,1,20));
   }
  }
  const today=new Date().toDateString();
  const presets=Array.isArray(x.squads)?x.squads:null;
  const activeSquad=presets && [0,1,2].includes(x.activeSquad)?x.activeSquad:0;
  const lineup=readLineup(Array.isArray(x.lineup)?x.lineup:presets?.[activeSquad]?.lineup??d.lineup,own);
  const squads=readSquads(presets,lineup,own,activeSquad);
  const c=x.cup;
  const cup=c && typeof c==="object"?{
   active:!!c.active,stage:Math.floor(n(c.stage,0,0,c.active?2:3)),trophies:n(c.trophies,0),
   freePacks:n(c.freePacks,0,0,1),matchPending:!!c.matchPending,...(c.eliminated===true?{eliminated:true}:{})
  }:d.cup;
  const z={
   ...d,...x,own,lineup,squads,activeSquad,lvl,stats,cup,
   // Career records may refer to a card lost at prestige.
   playerStats:readPlayerStats(x.playerStats,nonnegativeInteger(x.prestige)?null:own),seasonStats:readSeasonStats(x.seasonStats,own),
   hallOfFame:readHall(x.hallOfFame),
   coins:n(x.coins,d.coins),wins:n(x.wins,0),rev:nonnegativeInteger(x.rev),
   div:Math.floor(n(x.div,0,0,DIVISIONS.length-1)),divPoints:Math.floor(n(x.divPoints,n(x.divWins,0)*3)),
   cardXp:validCardXp(x.cardXp,own,lvl),challengesDone:validChallengesDone(x.challengesDone,today),
   immortalStreak:nonnegativeInteger(x.immortalStreak),immortalBest:Math.max(nonnegativeInteger(x.immortalBest),nonnegativeInteger(x.immortalStreak)),
   prestige:nonnegativeInteger(x.prestige),
   iconPath:readIconPath(x.iconPath,own),evolution:readEvolution(x.evolution,own),
   quiz:sanitizeQuiz(x.quiz,today),pity:readPity(x.pity),
   fatal:x.fatal?.today===today?{today,winsToday:nonnegativeInteger(x.fatal.winsToday)}:d.fatal,
   draft:x.draft?readDraft(x.draft,own):null,
   gauntlet:x.gauntlet?readGauntlet(x.gauntlet,own):null,
   dailyDays:Math.floor(n(x.dailyDays,n(x.streak,0,0,7),0,7)),
   dailyCycleCompleted:x.dailyCycleCompleted===true || !!x.achDone?.daily_7,
   bestStreak:Math.floor(n(Object.hasOwn(x,"dailyDays")?x.bestStreak:x._winStreak,0)),
   _winStreak:Math.floor(n(x._winStreak,0)),daily:typeof x.daily==="string"?x.daily:"",
   achDone:x.achDone && typeof x.achDone==="object"?{...x.achDone}:{},
   trainToday:today,trainUsed:x.trainToday===today?n(x.trainUsed,0,0,3):0,
   trainBonus:validTrainingBonuses(x.trainBonus),boosters:validBoosters(x.boosters),
   next:typeof x.next?.n==="string"?{...x.next}:null
  };
  z.clubStars=nonnegativeInteger(x.clubStars);
  z.metaDone=Object.fromEntries(CLUB_GOALS.filter(([id])=>x.metaDone?.[id]===true).map(([id])=>[id,true]));
  z.cosmetics=readCosmetics(x.cosmetics);
  z.metaCounters=counters(x.metaCounters,["cupWinsNoSkip","evoCompletedTotal"]);
  // Earlier saves only prove unskipped cup finals and current-season evolutions.
  const finals=z.seasonStats.totals.trophies+z.hallOfFame.seasons.reduce((n,r)=>n+r.trophies,0);
  z.metaCounters.cupWinsNoSkip=Math.max(z.metaCounters.cupWinsNoSkip,nonnegativeInteger(finals));
  z.metaCounters.evoCompletedTotal=Math.max(z.metaCounters.evoCompletedTotal,Object.keys(z.evolution.completed).length);
  delete z.streak;
  if(z.next)z.next.r=n(z.next.r,60,0,120);
  return z;
}
function load(){
 try{
  const raw=localStorage.getItem(KEY);
  return raw?sanitizeSave(JSON.parse(raw)):fresh();
 }catch(error){
  try{
   const raw=localStorage.getItem(KEY);
   if(raw)localStorage.setItem(KEY+"_corrupt_"+Date.now(),raw);
  }catch(_){}
  window.__badSave=true;
  return fresh();
 }
}
function save(state=S,expectedRev=state.rev){
 try{
  const raw=localStorage.getItem(KEY);
  let storedRev=0;
  try{storedRev=nonnegativeInteger(JSON.parse(raw)?.rev)}catch(_){/* load() backs up corrupt saves. */}
  if(storedRev>expectedRev){
   if(!window.__saveConflictWarned){
    window.__saveConflictWarned=true;
    toast("⚠️ В другой вкладке есть более свежий прогресс. Обнови эту страницу.");
   }
   return false;
  }
  const rev=state.rev+1;
  if(!Number.isSafeInteger(rev))throw Error("Invalid revision");
  localStorage.setItem(KEY,JSON.stringify({...state,rev}));
  state.rev=rev;
  window.__saveConflictWarned=false;
  return true;
 }catch(error){
  if(!window.__saveWarned){
   window.__saveWarned=true;
   setTimeout(()=>toast("⚠️ Не удалось сохранить прогресс"),0);
  }
  return false;
 }
}
const $=s=>document.querySelector(s), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), pick1=a=>a[Math.floor(Math.random()*a.length)];
const lvlOf=id=>S.lvl[id]||1;
function trainBonusOf(c){const b=S.trainBonus[c.id]||{};return Math.min(5,Object.values(b).reduce((s,v)=>s+v,0))}
// Preview and play use identical caps. Only the effective increase contributes to OVR.
function effectiveCard(c,branch=S.evolution.completed[c.id]){
 if(!S.own[c.id])return {stats:c.st,ovr:c.o};
 const level=lvlOf(c.id)-1,training=S.trainBonus[c.id];
 const bonus=branch?evolutionBranch(c,branch).bonus:null;
 let gain=0;
 const stats=c.st.map((v,i)=>{
  const before=Math.min(99,v+level+(training?.[i]||0));
  const after=Math.min(99,before+(bonus?.[i]||0));
  gain+=after-before;
  return after;
 });
 return {stats,ovr:c.o+level+trainBonusOf(c)+Math.floor(gain/stats.length)};
}
const ovrOf=c=>effectiveCard(c).ovr;
function cardStats(c){return effectiveCard(c).stats}
function collectedCount(state){
 return Math.max(state.stats.collected||0,Object.keys(state.own).length);
}
function skillValue(key,count){
 const {type,value}=SKILLS[key];
 if(type==="rating")return value+(count>=2?1:0);
 if(type==="luck")return value+(count>=2?25:0);
 return value*(count>=3?1.75:count===2?1.5:1);
}
function skillCounts(keys){
 const counts={};
 for(const key of keys)counts[key]=(counts[key]||0)+1;
 return counts;
}
function teamBonuses(counts){
 const totals={atk:0,def:0,rating:0,luck:0};
 for(const [key,count] of Object.entries(counts)){
  totals[SKILLS[key].type]+=skillValue(key,count);
 }
 return totals;
}
function doUp(c){
 const ml=maxLvlOf(c);
 if(lvlOf(c.id)>=ml){toast(`Максимум для ${RN[rar(c.o)]}! ⭐`);return}
 if(S.coins<upCost(c)){toast(`Не хватает монет! Нужно ${upCost(c)}💰`);return}
 const next={...S,coins:S.coins-upCost(c),lvl:{...S.lvl,[c.id]:lvlOf(c.id)+1},achDone:{...S.achDone}};
 const earned=earnAchievements(next);
 if(!save(next))return;
 S=next;
 setCoins(true);
 sfx("levelUp");
 confetti(20);toast(`${c.n} → уровень ${lvlOf(c.id)}! ⬆️`);
 checkAch(earned);
 if(tab==="coll"){
  if($("#mbox .card-profile")){
   const key=modalOpener?.dataset?.stat;
   showCollection(iconsOnly);
   modalOpener=$('[data-profile="'+c.id+'"]'+(key?'[data-stat="'+key+'"]':''));
   openCardProfile(c.id);
  }else coll();
 }
 else if(tab==="squad"){closeM();squad();}
 else if(tab==="match"){closeM();match();}
}
function skillsOf(c){
 const out=[BASE_SKILL[c.p]];
 if(lvlOf(c.id)>=3 && UNIQUE_SKILL[c.n]) out.push(UNIQUE_SKILL[c.n]);
 if(lvlOf(c.id)>=5) out.push("captain");
 return [...new Set(out)];
}

function chemInfo(lineup=S.lineup){
 const cards=[...new Set(lineup)].filter(Number.isInteger).map(id=>DB[id]).filter(Boolean);
 const season=currentSeason();
 const lines=[];
 let bonus=0,hasPair=false;
 for(const [club,{name}] of Object.entries(CLUBS)){
  const count=cards.filter(card=>clubOf(card)===club).length;
  if(count>=2)hasPair=true;
  if(count<3)continue;
  const points=count>=5?4:2;
  bonus+=points;
  lines.push(`${name} (${count>=5?5:3}+): +${points} OVR`);
 }
 if(cards.filter(card=>card.season===season).length>=3){
  bonus+=2;
  lines.push("Сыгранность сезона (3+): +2 OVR");
 }
 if(hasPair && cards.some(card=>card.s===1)){
  bonus+=2;
  lines.push("Лидер атаки: +2 OVR");
 }
 return {bonus:Math.min(8,bonus),lines};
}
