// Run from the project root with Playwright and Microsoft Edge installed.
const {chromium}=require("playwright");
const {pathToFileURL}=require("node:url");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"msedge",headless:true});
 try{
 for(const width of [360,1280]){
  const page=await browser.newPage({viewport:{width,height:width===360?900:1080}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
  page.on("dialog",d=>d.accept());
  await page.goto(pathToFileURL("index.html").href);
  const check=async(name,shot=false)=>{
   const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll("#mbox,.club-page,.card-profile,.field")].filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth).map(e=>[e.className,e.scrollWidth,e.clientWidth]));
   assert.deepEqual(overflow,[],name+" "+JSON.stringify(overflow));
   if(shot)await page.screenshot({path:"screenshots/stage8-"+name+"-"+width+".png",fullPage:name!=="frame"});
  };
  await check("packs");
  await page.evaluate(()=>{
   const ok=(v,msg)=>{if(!v)throw Error(msg)};
   const old=fresh(),id=old.lineup[6],keeper=old.lineup[0];
   for(const k of ["clubStars","metaDone","metaCounters","cosmetics"])delete old[k];
   old.evolution.completed[id]="attack";
   old.seasonStats.totals.trophies=1;
   old.stats.matches=150;
   old.playerStats[id]={g:50,s:50};
   old.playerStats[keeper]={s:22};
   old.coins=15000;
   localStorage.setItem(KEY,JSON.stringify(old));
   S=load();
   ok(!S.clubStars && !Object.keys(S.metaDone).length && S.cosmetics.activeField==="default" && !S.cosmetics.owned.length,"migration");
   ok(S.metaCounters.evoCompletedTotal===1 && S.metaCounters.cupWinsNoSkip===1,"legacy stats");
   const bad=sanitizeSave({...old,clubStars:-7,metaDone:{wall:1},cosmetics:{activeField:"night",owned:["invalid"],cardFrames:{[id]:"gold"}}});
   ok(!bad.clubStars && !bad.metaDone.wall && !bad.cosmetics.cardFrames[id] && bad.cosmetics.activeField==="default","bad fields");
   const sim=fresh();
   sim.cup={active:true,stage:0,matchPending:true};
   for(const skipped of [true,false]){
    sim.cup.matchPending=true;
    const m={done:true,skipped,cupStage:sim.cup.stage,lineup:[id],matchStats:{[id]:{g:2}}};
    recordCupResult(true,m,sim);
    recordCupResult(true,m,sim);
    recordClubMatch(sim,m,null,true,false,2,false);
    sim.evolution.active={id,branch:"attack",matches:1,wins:1,actions:0,clean:0};
    progressEvolution(sim,m,true,1);
   }
   ok(sim.metaCounters.cupWinsNoSkip===1 && playedMatches(sim)===1 && sim.metaCounters.evoCompletedTotal===1,"skip and settlement");
   claimGoal("wall");claimGoal("veteran");
   ok(S.rev===0,"locked goals");
   claimGoal("scorer");claimGoal("scorer");
   ok(S.clubStars===15 && S.rev===1,"claim once");
   exchangeCoins();
   buyStyle("frame-neon");
   ok(S.clubStars===20 && S.coins===10000,"exchange and insufficient stars");
   buyStyle("field-night");equipStyle("field-night");
   S.div=7;
   startPrestige();
   S=load();
   ok(S.prestige===1 && S.clubStars===25 && S.cosmetics.activeField==="night" && S.metaDone.scorer && S.metaCounters.evoCompletedTotal===1 && S.metaCounters.cupWinsNoSkip===1,"prestige");
   buyStyle("frame-neon");buyStyle("frame-neon");equipStyle("frame-neon",id);
   S=load();
   ok(!S.clubStars && S.cosmetics.cardFrames[id]==="neon","purchase");
   equipStyle("frame-neon",id);
   ok(!S.cosmetics.cardFrames[id],"remove");
   S.immortalBest=5;
   save({...S});
   claimGoal("immortal");
   ok(!S.metaDone.immortal && !S.clubStars && !load().metaDone.immortal,"revision conflict");
  });
  await page.reload();
  await page.evaluate(()=>{
   S.coins=27850;S.clubStars=45;
   S.evolution.completed[S.lineup[6]]="attack";
   S.seasonStats.totals.m=64;
   S.playerStats[S.lineup[6]]={m:64,g:50,a:12,t:6,mvp:14};
   S.seasonStats[S.lineup[6]]={m:48,g:36,a:7,t:4,mvp:9};
   S.metaCounters.cupWinsNoSkip=2;
   save(S);setCoins();go("shop");
  });
  await page.locator(".club-tabs button").last().click();
  await check("shop",true);
  await page.evaluate(()=>go("ach"));
  await check("ach");
  await page.locator(".club-tabs button").last().click();
  await check("goals",true);
  await page.evaluate(()=>{go("shop");styleShop()});
  await page.getByText("Выбрать карту",{exact:true}).click({timeout:3000});
  await page.locator('[data-profile="'+await page.evaluate(()=>S.lineup[6])+'"]').click({timeout:3000});
  await page.getByText("Надеть · Неоновая рамка").click({timeout:3000});
  assert.equal(await page.locator(".card-profile .frame-neon .evo-mark").count(),1);
  await check("frame",true);
  await page.locator(".frame-controls summary").click();
  await page.locator(".frame-controls details button").click();
  await page.getByText("Надеть · Золотая рамка").click({timeout:3000});
  await check("both-frames");
  await page.evaluate(()=>{
   if(S.clubStars!==30 || load().cosmetics.cardFrames[S.lineup[6]]!=="gold")throw Error("profile purchase");
   closeM();go("squad");
  });
  assert.equal(await page.locator(".field-night").count(),1);
  await check("squad");
  assert.deepEqual(errors,[]);
  console.log(width,"OK");
  await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
