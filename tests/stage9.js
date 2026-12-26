// Run from the project root with Playwright and Edge installed.
const {chromium}=require("playwright");
const {pathToFileURL}=require("node:url");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"msedge",headless:true});
 try{
 for(const width of [360,1280]){
  const page=await browser.newPage({viewport:{width,height:width===360?900:1024}});
  page.setDefaultTimeout(4000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
  page.on("dialog",d=>d.accept());
  await page.goto(pathToFileURL("index.html").href);
  const check=async(name,shot=false)=>{
   const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(".cup-filter,.mod-pick,.duel,.duel-arena,.draft-panel,.relay")].filter(e=>e.scrollWidth>e.clientWidth).map(e=>[e.className,e.scrollWidth,e.clientWidth]));
   assert.deepEqual(overflow,[],name+" "+JSON.stringify(overflow));
   if(shot)await page.waitForFunction(()=>!document.querySelector(".cf,.toast"),null,{timeout:15000});
   if(shot)await page.screenshot({path:"screenshots/stage9-"+name+"-"+width+".png",fullPage:true});
  };
  await page.evaluate(()=>{
   window.ok=(v,msg)=>{if(!v)throw Error(msg)};
   const old=fresh();
   delete old.fatal;
   old.coins=5500;
   for(const c of DB.slice(0,22))old.own[c.id]=1;
   S=sanitizeSave(old);
   ok(!S.fatal.today && !S.fatal.winsToday,"migration");
   save(S);setCoins();go("cup");startDraft();
   S.draft.pendingModifierChoices=["atk_boost","rating_boost"];
   chooseModifier("draft","atk_boost");
   for(let i=0;i<3;i++)chooseDraftCard(i,S.draft.offers[i][0]);
   startGauntlet();autoGauntlet();
   const legacy=structuredClone(S);
   delete legacy.draft.loanId;
   for(const mode of ["draft","gauntlet"]){
    delete legacy[mode].modifiers;
    delete legacy[mode].pendingModifierChoices;
    const run=sanitizeSave(legacy)[mode];
    ok(run && !run.modifiers.length && run.pendingModifierChoices===null,"old "+mode);
   }
   window.runMatch=mode=>{
    const draft=mode==="draft"?S.draft:null,g=mode==="gauntlet"?S.gauntlet:null;
    const run=draft||g;
    if(g && !g.lineup.length)throw Error("missing lineup");
    match(draft,null,g);
    play(draft,null,g);
    const m=match2dState;
    ok(m && m[mode]===run && m.fixture.home===Math.round(teamRate(run.lineup)+tournamentRating(run)),"rating");
    clearMatch2dTimers(m);
    m.done=true;m.a=2;m.b=0;
    finish(2,0,0);
    const rev=S.rev;
    finish(2,0,0);
    ok(S.rev===rev,"double finish");
    const result=m.result;
    stopMatch2d();
    return result;
   };
   const plain={tactic:"balance",diff:0,atkBonus:0,defBonus:0};
   const mod={...plain,draft:{modifiers:["atk_boost","def_boost"]}};
   ok(shotChance(plain,true,0,0)===.25 && shotChance(mod,true,0,0)===.25*1.1 &&
      shotChance(mod,false,0,0)===.25*.85 && shotChance(plain,false,0,0)===.25,"chances");
  });
  for(const mode of ["draft","gauntlet"]){
   await page.evaluate(mode=>{
    runMatch(mode);
    const run=S[mode],pair=run.pendingModifierChoices;
    ok(new Set(pair).size===2 && JSON.stringify(load()[mode].pendingModifierChoices)===JSON.stringify(pair),"pending");
    const broken=sanitizeSave({...S,[mode]:{...run,modifiers:["bad"],pendingModifierChoices:["x","x"]}})[mode];
    ok(!broken.modifiers.length && !broken.pendingModifierChoices,"malformed");
    if(mode==="gauntlet")autoGauntlet();
    play(mode==="draft"?S.draft:null,null,mode==="gauntlet"?S.gauntlet:null);
    ok(!busy && !match2dState,"blocked");
    S[mode].pendingModifierChoices=mode==="draft"?["coins_boost","def_boost"]:["rating_boost","atk_boost"];
    save(S);S=load();cup(mode);
   },mode);
   await check(mode);
   await page.locator(".mod-pick button").first().click();
   await page.evaluate(mode=>{
    const run=S[mode],rev=S.rev;
    chooseModifier(mode,"atk_boost");
    ok(S.rev===rev && !run.pendingModifierChoices && run.modifiers.length===(mode==="draft"?2:1),"choice once");
    const result=runMatch(mode);
    ok(mode==="draft"?result.premium===60:tournamentRating(run)===3,"effect");
    const next=S[mode];
    ok(next.pendingModifierChoices.every(id=>!run.modifiers.includes(id)),"unique");
    next.pendingModifierChoices=mode==="draft"?["xp_boost","extra_booster"]:["extra_booster","def_boost"];
    save(S);S=load();cup(mode);
    window.scrollTo(0,0);
   },mode);
   await check(mode,true);
   await page.locator(".mod-pick button").first().click();
   await page.evaluate(mode=>{
    if(mode==="gauntlet")autoGauntlet();
    const run=S[mode],advance=mode==="draft"?nextDraftRound:nextGauntletRound;
    ok(!advance(run,true,true) && !advance(run,false,false),"lost or skipped");
    const boosters=()=>Object.values(S.boosters).reduce((a,b)=>a+b,0);
    const before=boosters(),r=runMatch(mode);
    ok(mode==="draft"?r.xp.amount===30 && r.premium===60:r.ticket && boosters()===before+2,"final reward");
    const done=load()[mode];
    ok(done.prize && !done.modifiers.length && !done.pendingModifierChoices,"final reset");
   },mode);
  }
  await page.evaluate(()=>{
   S.prestige=2;
   S.lineup[6]=byName("Пеле");
   const id=S.lineup[0];
   S.lvl[id]=2;S.trainBonus[id]={0:2};S.evolution.completed[id]="attack";
   save(S);setCoins();cup("duel");
  });
  await check("intro");
  await page.getByText("Начать дуэль").click();
  await check("start");
  await page.locator(".duel-stats button").first().click();
  await check("round");
  await page.evaluate(()=>{
   const r=fatalRun.rounds[0];
   ok(r.left===effectiveCard(DB[r.mine]).stats[0] && r.left>DB[r.mine].st[0],"upgrades");
  });
  await page.getByText("Следующий раунд →").click();
  await page.locator(".duel-hand button").nth(2).click();
  await check("duel",true);
  await page.getByText("Ответить",{exact:true}).click();
  await page.evaluate(async()=>{
   const d=fatalRun;
   ok(d.rounds[1].right===Math.max(...cardStats(DB[d.rounds[1].rival])),"best response");
   const before=S.coins;
   while(d.mine.length){nextFatal();await playFatal(2)}
   ok(d.reward && S.coins===before+d.reward.coins && new Set(d.rounds.map(r=>r.mine)).size===7 &&
      new Set(d.rounds.map(r=>r.rival)).size===7,"seven rounds");
   const rev=S.rev;
   await settleFatal(d);await playFatal(0);
   ok(S.rev===rev,"double settlement");
  });
  await check("result");
  await page.evaluate(async()=>{
   const tokens=S.iconPath.tokens;
   S.fatal={today:"yesterday",winsToday:8};
   save(S);
   ok(load().fatal.winsToday===0,"rollover");
   // Control the score before the last turn to test payout boundaries.
   async function cycle(outcome,conflict=false){
    startFatal();
    const d=fatalRun,before=S.coins;
    for(let i=0;i<6;i++){await playFatal(1);nextFatal()}
    d.home=outcome>0?6:0;d.away=outcome<0?6:0;
    if(!outcome){
     d.theirs=[d.selected];
     for(const r of d.rounds)r.awayOvr=r.homeOvr;
    }
    if(conflict)save({...S});
    await playFatal(0);
    if(conflict)ok(!d.reward && S.coins===before && load().coins===before,"stale revision");
    else ok(d.reward && S.coins-before===(outcome>0?216:outcome<0?40:90),"payout");
   }
   for(let n=1;n<=4;n++){
    await cycle(1);
    ok(load().iconPath.tokens===tokens+Math.min(n,3) && load().fatal.winsToday===n,"daily limit");
   }
   await cycle(-1);await cycle(0);
   startFatal();
   const tied=fatalRun;
   for(let i=0;i<6;i++){await playFatal(2);nextFatal()}
   tied.home=tied.away=3;
   tied.theirs=[tied.selected];
   for(const r of tied.rounds)r.awayOvr=r.homeOvr+1;
   await playFatal(1);
   ok(tied.reward.result===-1 && tied.reward.coins===40,"OVR tie breaker");
   S.iconPath.claimed=true;S.fatal.today="previous";
   await cycle(1);
   ok(S.iconPath.tokens===tokens+3,"claimed path");
   await cycle(1,true);
  });
  assert.deepEqual(errors,[]);
  console.log(width,"OK");
  await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

