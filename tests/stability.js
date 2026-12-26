// Run from the project root with Playwright and Edge installed: node tests/stability.js
const {chromium}=require("playwright");
const {pathToFileURL}=require("node:url");
const assert=require("node:assert/strict");

async function displayText(page){
 const failures=await page.evaluate(()=>{
  // Only the squad and regular rival come from the save. Other text is test data.
  const text='A&"\'<u>ФК</u>',bad=[];
  const check=(name,element,attr)=>{
   const actual=attr?element.getAttribute(attr):element.textContent;
   if(!actual?.includes(text) || element.querySelector("u"))bad.push(name);
  };
  const old=fresh();
  old.next={n:text,r:61};
  old.squads[0].name=text;
  S=sanitizeSave(old);
  go("match");
  check("rival",$(".side:last-child b"));
  play();
  addMatchEvent(text);
  check("event",$("#matchEvents div"));
  stopMatch2d();
  $("#view").innerHTML=matchBoard({mode:text,detail:text,rival:text,home:70,away:71},text);
  check("mode/detail",$(".mode"));
  check("score",$("#score"));
  go("cup");
  startDraft();
  const c=DB[S.lineup[0]];
  c.n=text;
  DB[S.draft.lineup[0]].n=text;
  DB[S.draft.offers[0][0]].n=text;
  cup("draft");
  check("draft option",$(".draft-choice b"));
  check("draft player",$(".draft-player span"));
  for(let i=0;i<3;i++)chooseDraftCard(i,S.draft.offers[i][0]);
  S.draft.opponent={...S.draft.opponent,n:text};
  S.draft.modifiers=["atk_boost"];
  S.draft.pendingModifierChoices=["def_boost","coins_boost"];
  TOURNAMENT_MODIFIERS.atk_boost.effect=TOURNAMENT_MODIFIERS.def_boost.name=text;
  cup("draft");
  check("draft rival",$(".draft-panel > h3"));
  check("modifier tooltip",$(".mod-badges span"),"title");
  check("modifier choice",$(".mod-pick button b"));
  for(const player of DB.slice(0,21))S.own[player.id]=1;
  startGauntlet();
  S.gauntlet.opponent.n=text;
  setGauntletLineup(S.gauntlet,[c.id,null,null,null,null,null,null]);
  check("relay rival",$(".relay-rival b"));
  check("relay label",$(".relay-slot"),"aria-label");
  startFatal();
  check("duel",$(".duel-hand b"));
  go("squad");
  check("squad",$(".presets b"));
  check("slot",$(".slot"),"aria-label");
  check("card",$(".nm"));
  check("card title",$(".nm"),"title");
  openCardProfile(c.id);
  check("profile",$(".card-profile h2"));
  closeM();
  go("train");
  check("training",$(".train .card-action"),"aria-label");
  return bad;
 });
 assert.deepEqual(failures,[]);
}

async function packTimers(page){
 assert.deepEqual(await page.evaluate(()=>[KEY,localStorage.getItem(KEY),S.rev,S.coins,tab]),["fut_mini_v1",null,0,300,"home"]);
 await page.evaluate(()=>{
  go("shop");
  $(".bronze .buy").click();
  // Observe only callbacks created by revealAll, excluding achievement and toast timers.
  window.openAll=()=>{
   const schedule=window.setTimeout;
   window.lateFlips=0;
   window.setTimeout=(fn,delay)=>schedule(()=>{window.lateFlips++;fn()},delay);
   try{$(".reveal-actions button").click()}finally{window.setTimeout=schedule}
  };
  window.openAll();
 });
 const raw=await page.evaluate(()=>localStorage.getItem(KEY));
 const saved=JSON.parse(raw);
 assert.equal(saved.stats.packs,1);
 assert.equal(saved.rev,1);
 await page.clock.runFor(50);
 assert.equal(await page.locator("#reveal .open").count(),1);
 await page.evaluate(()=>{go("home");go("shop")});
 await page.clock.runFor(3000);
 assert.equal(await page.evaluate(()=>window.lateFlips),1,"old reveal callbacks ran after navigation");
 assert.equal(await page.locator("#reveal .restored").count(),1);
 await page.evaluate(()=>{window.openAll();$(".back-store").click()});
 await page.clock.runFor(3000);
 assert.deepEqual(await page.evaluate(()=>[window.lateFlips,pulled,lastPackKey,localStorage.getItem(KEY)]),[0,null,null,raw]);
}

async function duelSave(page){
 await page.evaluate(async()=>{
  go("cup");
  cup("duel");
  startFatal();
  for(let i=0;i<6;i++){
   const button=$(".duel-stats button")||$(".duel > button");
   button.click();button.click();
   if(fatalRun.rounds.length!==i+1)throw Error("round played twice");
   nextFatal();
  }
  // Hold a real Web Lock while the last stat button is pressed twice.
  await new Promise(ready=>navigator.locks.request(KEY+"-duel",()=>new Promise(release=>{
   window.releaseDuel=release;ready();
  })));
  const last=$(".duel-stats button");
  last.click();last.click();
  settleFatal(fatalRun);nextFatal();playFatal(2);startFatal();
 });
 assert.equal(await page.evaluate(()=>fatalRun.rounds.length),7);
 assert.match(await page.locator(".duel").innerText(),/Сохраняем результат…/);
 assert.equal(await page.locator(".duel button:enabled").count(),0);
 await page.evaluate(()=>{go("home");cup("draft");startFatal();window.releaseDuel()});
 await page.waitForFunction(()=>!!fatalRun?.reward,null,{polling:25,timeout:4000});
 await page.evaluate(async()=>{await settleFatal(fatalRun);await playFatal(1)});
 const result=await page.evaluate(()=>[S.rev,S.coins-300,fatalRun.reward.coins,load().coins]);
 assert.deepEqual(result,[1,result[2],result[2],300+result[2]]);
}

async function retryDuel(page){
 const result=await page.evaluate(async()=>{
  go("cup");cup("duel");startFatal();
  for(let i=0;i<6;i++){playFatal(0);nextFatal()}
  // Reject the browser lock once. Retrying must use the same seven comparisons.
  Object.defineProperty(navigator,"locks",{configurable:true,value:{
   request:()=>Promise.reject(new Error("Lock unavailable"))
  }});
  try{await playFatal(2)}finally{delete navigator.locks}
  const d=fatalRun,rounds=JSON.stringify(d.rounds);
  const failed=[S.rev,S.coins,!!d.reward,d.saving,$(".duel > button")?.disabled];
  await Promise.all([settleFatal(d),settleFatal(d)]);
  return {failed,ok:!!d.reward,unchanged:JSON.stringify(d.rounds)===rounds,rev:load().rev,paid:load().coins===300+d.reward?.coins};
 });
 assert.deepEqual(result,{failed:[0,300,false,false,false],ok:true,unchanged:true,rev:1,paid:true});
}

async function delayedPrize(page){
 const result=await page.evaluate(async()=>{
  go("cup");startDraft();
  for(let i=0;i<3;i++)chooseDraftCard(i,S.draft.offers[i][0]);
  for(let i=0;i<3;i++)S.draft=nextDraftRound(S.draft,true,false);
  save(S);
  const before=S.rev;
  const hold=key=>new Promise(ready=>navigator.locks.request(KEY+key,()=>new Promise(release=>ready(release))));
  const releasePack=await hold("-draft-pack"),releaseDuel=await hold("-duel");
  const pack=claimDraftPack();
  cup("duel");startFatal();
  for(let i=0;i<6;i++){playFatal(1);nextFatal()}
  const duel=playFatal(0);
  releasePack();
  await pack;
  releaseDuel();
  await duel;
  const after=[!!fatalRun?.reward,!!S.draft?.prize,S.stats.packs,S.rev-before];
  await claimDraftPack();
  return [after,!!$("#reveal .flip"),S.stats.packs,S.rev-before];
 });
 assert.deepEqual(result,[[true,true,0,1],true,1,2]);
}

async function sessionReset(page){
 const result=await page.evaluate(async()=>{
  go("cup");
  startDraft();
  for(let i=0;i<3;i++)chooseDraftCard(i,S.draft.offers[i][0]);
  for(let i=0;i<3;i++)S.draft=nextDraftRound(S.draft,true,false);
  for(const c of DB.slice(0,14))S.own[c.id]=1;
  S.gauntlet={stage:2,totalStages:2,lineup:[],usedIds:DB.slice(0,14).map(c=>c.id),prize:true,opponent:null};
  save(S);
  const backup=JSON.stringify({format:BACKUP_FORMAT,state:S});
  const holdBoth=()=>Promise.all(["draft","gauntlet"].map(mode=>new Promise(ready=>
   navigator.locks.request(KEY+"-"+mode+"-pack",()=>new Promise(release=>ready(release))))));
  const releases=await holdBoth();
  const old=[claimDraftPack(),claimGauntletPack()];
  cup("challenge");
  const flags=()=>[claimingDraftPack,claimingGauntletPack,challengeRefresh!==null,!!cancelPenaltyShootout,penaltyOpen,busy];
  const waiting=flags(),before=S.rev;
  importBackup(backup);
  const imported=flags();
  // Line up a second lock before the new claims. The old finally handlers
  // will now run while both new claims are still waiting.
  const nextLocks=holdBoth();
  const pending=[claimDraftPack(),claimGauntletPack()];
  releases.forEach(fn=>fn());
  const unlock=await nextLocks;
  await Promise.all(old);
  const freshRequests=flags();
  resetAll();
  const reset=flags();
  unlock.forEach(fn=>fn());
  await Promise.all(pending);
  return {waiting,imported,freshRequests,reset,final:[S.rev-before,S.coins,S.stats.packs,load().stats.packs,tab]};
 });
 const clean=[false,false,false,false,false,false];
 assert.deepEqual(result,{
  waiting:[true,true,true,false,false,false],imported:clean,
  freshRequests:[true,true,false,false,false,false],reset:clean,final:[2,300,0,0,"home"]
 });
}

async function newClub(page){
 const result=await page.evaluate(async()=>{
  go("coll");
  setCollectionFilter("query","Нет такого имени");
  showCollection("hall");
  resetAll();
  go("coll");
  const album=$("#collection .card")!==null && !$(".collection-tools").hidden;
  for(const c of DB.slice(0,14))S.own[c.id]=1;
  S.div=7;
  S.gauntlet={stage:2,totalStages:2,lineup:[],usedIds:DB.slice(0,14).map(c=>c.id),prize:true,opponent:null};
  save(S);
  const release=await new Promise(ready=>navigator.locks.request(KEY+"-gauntlet-pack",()=>new Promise(resolve=>ready(resolve))));
  const old=claimGauntletPack();
  go("ach");
  startPrestige();
  const locked=claimingGauntletPack;
  release();
  await old;
  return [album,locked,S.prestige,S.coins,S.stats.packs,S.clubStars];
 });
 assert.deepEqual(result,[true,false,1,700,0,25]);
}

async function resetTraining(page){
 await page.evaluate(()=>{
  go("train");
  selectTrainCard(S.lineup[0]);
  selectTrainStat(0);
  startTrain("pen");
  if(!trainingOpen || !$(".mg .target"))throw Error("training did not start");
  resetAll();
 });
 await page.clock.runFor(9000);
 assert.deepEqual(await page.evaluate(()=>[tab,trainingOpen,$("#modal").style.display,$("#view").inert,S.trainUsed]),["home",false,"none",false,0]);
}

async function rejectedReset(page){
 await page.evaluate(()=>{
  go("match");play();
  save({...S,coins:900});
  resetAll();
 });
 await page.clock.runFor(150);
 assert.deepEqual(await page.evaluate(()=>[!!match2dState?.timer,busy,load().coins]),[true,true,900]);
}

async function renderClock(page){
 await page.evaluate(()=>{
  window.pitchPaints=0;
  const draw=drawPitch;
  drawPitch=()=>{window.pitchPaints++;draw()};
  go("match");play();
  showKeyMoment(match2dState.players[6]);
 });
 assert.equal(await page.evaluate(()=>window.pitchPaints),0,"synchronous pitch draws");
 await page.clock.runFor(20);
 assert.equal(await page.evaluate(()=>window.pitchPaints),1,"duplicate frame");
 await page.evaluate(()=>{
  const request=window.requestAnimationFrame;
  window.lateFrames=0;
  window.requestAnimationFrame=callback=>request(t=>{window.lateFrames++;callback(t)});
  try{keyShot(1)}finally{window.requestAnimationFrame=request}
  stopMatch2d();
  go("home");
 });
 await page.clock.runFor(100);
 assert.deepEqual(await page.evaluate(()=>[window.pitchPaints,window.lateFrames,busy,match2dState,$(".key-pass")]),[1,0,false,null,null]);
}

async function detachedPitch(page){
 await page.evaluate(()=>{
  go("match");play();
  window.oldMatch=match2dState;
  showKeyMoment(oldMatch.players[6]);
  // A view replacement outside go() must not keep an invisible game running.
  home();
 });
 await page.clock.runFor(100);
 assert.deepEqual(await page.evaluate(()=>[!!match2dState,busy,oldMatch.timer,oldMatch.keyMoment==null,S.stats.matches]),[false,false,null,true,0]);
}

async function hiddenMatch(page){
 await page.evaluate(()=>{
  window.visible=visible=>{
   Object.defineProperty(document,"hidden",{configurable:true,value:!visible});
   Object.defineProperty(document,"visibilityState",{configurable:true,value:visible?"visible":"hidden"});
   document.dispatchEvent(new Event("visibilitychange"));
  };
  go("match");play();
  showKeyMoment(match2dState.players[6]);
  window.visible(false);
 });
 await page.clock.runFor(5000);
 assert.deepEqual(await page.evaluate(()=>[match2dState.sec,match2dState.shots,match2dState.timer,S.stats.matches]),[0,0,null,0]);
 await page.evaluate(()=>{window.visible(true);window.visible(true)});
 await page.clock.runFor(81);
 assert.deepEqual(await page.evaluate(()=>[match2dState.sec,match2dState.shots,!!match2dState.keyMoment]),[.07,0,true]);
 await page.clock.runFor(3500);
 assert.equal(await page.evaluate(()=>match2dState.shots),1,"auto shot after resuming");
 await page.evaluate(()=>{toggleMatchSpeed();window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true}))});
 const minute=await page.evaluate(()=>match2dState.sec);
 await page.clock.runFor(2000);
 assert.equal(await page.evaluate(()=>match2dState.sec),minute);
 await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));
 await page.clock.runFor(24000);
 await completePenalties(page);
 assert.deepEqual(await page.evaluate(()=>[S.stats.matches,match2dState.sec,busy,match2dState.timer,match2dState.keyMoment,!!$(".result")]),[1,90,false,null,null,true]);
}

async function completePenalties(page){
 await page.evaluate(()=>{
  for(let i=0;i<40 && penaltyOpen;i++)$(".pen .dirs button").click();
  if(penaltyOpen)throw Error("penalties did not finish");
 });
}

async function matchEnd(page){
 await page.evaluate(()=>{
  go("match");play();
  match2dState.sec=89.99;
  match2dState.a=match2dState.b=1;
 });
 await page.clock.runFor(45);
 assert.equal(await page.locator(".pen .dirs button").count(),3);
 await completePenalties(page);
 assert.deepEqual(await page.evaluate(()=>[busy,penaltyOpen,cancelPenaltyShootout,!!$(".series"),S.stats.matches]),[false,false,null,true,1]);
 await page.evaluate(()=>{
  go("match");play();
  showKeyMoment(match2dState.players[6]);
  $("#skipMatch").click();skipMatch();
 });
 await completePenalties(page);
 assert.deepEqual(await page.evaluate(()=>[S.stats.matches,S.seasonStats.totals.m,busy,match2dState.keyMoment,match2dState.result.xp]),[2,1,false,null,null]);
 await page.evaluate(()=>{
  go("match");play();endMatch2d();
  if(!penaltyOpen)throw Error("expected penalties");
  resetAll();
 });
 await page.clock.runFor(500);
 assert.deepEqual(await page.evaluate(()=>[S.stats.matches,S.coins,busy,penaltyOpen,cancelPenaltyShootout,typeof window.__pen,tab]),[0,300,false,false,null,"undefined","home"]);
}

async function twoTabs(browser){
 const context=await browser.newContext({reducedMotion:"reduce"});
 try{
  const tabs=await Promise.all([context.newPage(),context.newPage()]);
  const errors=[];
  for(const tab of tabs){
   tab.on("pageerror",error=>errors.push(error.message));
   tab.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
   await tab.goto(pathToFileURL("index.html").href);
   await tab.evaluate(()=>{
    go("cup");cup("duel");startFatal();
    for(let i=0;i<6;i++){playFatal(1);nextFatal()}
    fatalRun.home=6;fatalRun.away=0;
   });
  }
  // Both tabs can briefly see the previous rev even after a Web Lock is released.
  // Reproduce this delay for the second tab without overwriting the actual save.
  await tabs[0].evaluate(()=>playFatal(0));
  const stale=await tabs[1].evaluate(async()=>{
   const read=Storage.prototype.getItem;
   Storage.prototype.getItem=function(key){return key===KEY?null:read.call(this,key)};
   try{await playFatal(0)}finally{Storage.prototype.getItem=read}
   return [!!fatalRun.reward,S.rev,S.coins];
  });
  assert.deepEqual(stale,[false,0,300]);
  assert.deepEqual(await tabs[0].evaluate(()=>[load().rev,load().coins,load().iconPath.tokens]),[1,480,1]);
  assert.deepEqual(errors,[]);
  console.log("twoTabs OK");
 }finally{await context.close()}
}

(async()=>{
 const browser=await chromium.launch({channel:"msedge",headless:true});
 const failures=[];
 try{
  for(const test of [displayText,packTimers,duelSave,retryDuel,delayedPrize,sessionReset,newClub,resetTraining,rejectedReset,renderClock,detachedPitch,hiddenMatch,matchEnd]){
   const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:"no-preference"});
   const errors=[];
   page.on("pageerror",error=>errors.push(error.message));
   page.on("console",message=>{if(message.type()==="error")errors.push(message.text())});
   page.on("dialog",dialog=>dialog.accept());
   try{
    await page.clock.install({time:new Date("2026-03-22T12:00:00")});
    await page.clock.pauseAt(new Date("2026-03-22T12:00:10"));
    await page.goto(pathToFileURL("index.html").href);
    await test(page);
    assert.deepEqual(errors,[]);
    console.log(test.name,"OK");
   }catch(error){
    failures.push(test.name);
    console.error(test.name,error.message,errors);
   }finally{await page.close()}
  }
  await twoTabs(browser);
 }finally{await browser.close()}
 if(failures.length)throw Error(failures.join(", "));
})().catch(error=>{console.error(error);process.exitCode=1});
