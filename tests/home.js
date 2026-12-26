// Run from the project root with Playwright and Microsoft Edge installed.
const {chromium}=require("playwright");
const {pathToFileURL}=require("node:url");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");

async function exercise(browser,width){
 const page=await browser.newPage({viewport:{width,height:width===390?844:900},reducedMotion:"reduce"});
 page.setDefaultTimeout(5000);
 const errors=[];
 page.on("pageerror",error=>errors.push(error.message));
 page.on("console",message=>{if(message.type()==="error")errors.push(message.text())});
 await page.addInitScript(()=>{
  window.writes=0;
  const original=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
   if(key==="fut_mini_v1")window.writes++;
   return original.call(this,key,value);
  };
 });
 const hero=page.locator(".home-hero button");
 const link=page.getByRole("button",{name:"Дом клуба",exact:true});
 const state=()=>page.evaluate(()=>S);
 const check=async(key,shot)=>{
  assert.deepEqual(errors,[]);
  assert.equal(await page.evaluate(()=>tab),"home");
  assert.equal(await link.getAttribute("aria-current"),"page");
  assert.equal(await hero.count(),1);
  assert.equal(await hero.getAttribute("data-action"),key);
  assert.equal(await page.locator(".home-goal").count(),2);
  assert.equal(await page.locator("#nav button:visible").count(),7);
  const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll("header,nav,#view,.club-home,.home-copy,.home-row,.home-goal,button")].filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+1).map(e=>[e.className,e.scrollWidth,e.clientWidth]));
  assert.deepEqual(overflow,[],key+" overflow "+JSON.stringify(overflow));
  if(shot)await page.screenshot({path:"screenshots/home-"+shot+"-"+width+".png",fullPage:true});
 };
 const reload=async key=>{
  const raw=await page.evaluate(()=>localStorage.getItem(KEY));
  await page.reload();
  await check(key);
  assert.equal(await page.evaluate(()=>localStorage.getItem(KEY)),raw);
  assert.equal(await page.evaluate(()=>window.writes),0);
 };
 const passive=async()=>{
  const before=await page.evaluate(()=>[JSON.stringify(S),localStorage.getItem(KEY),window.writes]);
  await page.evaluate(()=>{home();go("home");home()});
  await link.click();
  assert.deepEqual(await page.evaluate(()=>[JSON.stringify(S),localStorage.getItem(KEY),window.writes]),before);
 };
 await page.goto(pathToFileURL("index.html").href);
 await check("daily","new");
 assert.deepEqual(await page.evaluate(()=>[validLineup(S.lineup,S.own),S.rev,S.next,localStorage.getItem(KEY),window.writes]),[true,0,null,null,0]);
 assert.match(await page.locator(".home-hero").innerText(),/200/);
 await passive();
 // Start a real draft, pick just one player and restore the saved offers.
 await page.evaluate(()=>{go("cup");startDraft();chooseDraftCard(0,S.draft.offers[0][0])});
 const partial=await state();
 await reload("draft");
 assert.deepEqual((await state()).draft,partial.draft);
 assert.match(await page.locator(".home-hero").innerText(),/2 из 3/i);
 await hero.click();
 assert.deepEqual((await state()).draft,partial.draft);
 await page.locator(".draft-choice").first().click();
 await page.locator(".draft-choice").first().click();
 await page.evaluate(()=>{
  const draft=nextDraftRound(S.draft,true,false);
  draft.pendingModifierChoices=["def_boost","coins_boost"];
  S={...S,draft};save(S);
 });
 await reload("draft");
 await hero.click();
 assert.equal(await page.locator(".mod-pick button").count(),2);
 await page.locator(".mod-pick button").first().click();
 await page.evaluate(()=>{
  S.iconPath.tokens=4;S.coins=1280;
  for(const c of seasonCards().slice(0,3))S.own[c.id]=1;
  save(S);
 });
 const semifinal=await state();
 await reload("draft");
 await check("draft","active");
 await passive();
 await hero.click();
 assert.match(await page.locator(".fixture .mode").innerText(),/Драфт · Полуфинал/i);
 assert.deepEqual((await state()).draft,semifinal.draft);
 assert.equal((await state()).rev,semifinal.rev);
 await link.click();
 await page.evaluate(()=>{
  S.cup={active:true,stage:2,trophies:1,matchPending:false,freePacks:1};
  save(S);
 });
 await reload("prize-classic");
 await check("prize-classic","priority");
 assert.deepEqual(await page.locator(".home-list button").evaluateAll(nodes=>nodes.map(b=>b.dataset.action)),["draft","classic","daily"]);
 assert.match(await page.locator(".home-list [data-action=draft]").innerText(),/Полуфинал.*Состав выбран/i);
 assert.match(await page.locator(".home-list [data-action=classic]").innerText(),/Финал/i);
 await passive();
 const claimPack=async(kind,count)=>{
  const before=await state();
  // Two activations of the same (possibly async) button cannot grant two packs.
  await hero.evaluate(b=>{b.click();b.click()});
  await page.locator("#reveal:visible").waitFor();
  assert.equal(await page.locator("#reveal .flip").count(),count);
  const after=await state();
  assert.equal(after.rev,before.rev+1);
  assert.equal(after.stats.packs,before.stats.packs+1);
  assert.equal(after.iconPath.tokens,before.iconPath.tokens);
  assert.equal(after.cup.trophies,before.cup.trophies);
  if(kind==="classic")assert.equal(after.cup.freePacks,0);
  else if(kind!=="daily")assert.equal(after[kind],null);
  else assert.equal(after.dailyDays,0);
  await link.click();
  await passive();
  assert.deepEqual(await state(),after);
 };
 await claimPack("classic",4);
 await check("draft");
 assert.equal((await state()).cup.active,true);
 await page.locator(".home-list [data-action=daily]").click();
 assert.equal((await state()).dailyDays,1);
 await check("draft");
 assert.equal(await page.locator("[data-action=daily]").count(),0);
 await page.locator(".home-list [data-action=classic]").click();
 assert.match(await page.locator(".fixture .mode").innerText(),/Кубок · Финал/i);
 const pending=await state();
 assert.equal(pending.cup.matchPending,true);
 await reload("draft");
 await page.locator(".home-play").click();
 assert.match(await page.locator(".fixture .mode").innerText(),/Кубок · Финал/i);
 assert.deepEqual(await state(),pending);
 await link.click();
 // An active cup coexists with its previous unclaimed prize, including after reload.
 await page.evaluate(()=>{S.draft=null;save(S)});
 await reload("classic");
 assert.match(await page.locator(".home-hero").innerText(),/Финальные Легенды/);
 await hero.click();
 assert.deepEqual((await state()).next,pending.next);
 assert.equal((await state()).rev,pending.rev+1);
 await link.click();
 // Both types of relay prize and a draft prize use the existing reveal flow.
 for(const stages of [2,3]){
  await page.evaluate(({draft,stages})=>{
   const s=fresh();
   const ids=DB.slice(0,7*stages).map(c=>c.id);
   for(const id of ids)s.own[id]=1;
   s.gauntlet={stage:stages,totalStages:stages,lineup:[],usedIds:ids,prize:true,opponent:null};
   if(stages===2)s.draft={...draft,stage:CUP_ROUNDS.length,prize:true,opponent:null};
   localStorage.setItem(KEY,JSON.stringify(s));
  },{draft:semifinal.draft,stages});
  if(stages===2){
   await reload("prize-draft");
   assert.match(await page.locator("[data-action=prize-gauntlet]").innerText(),/Бронзовый пак/i);
   await claimPack("draft",4);
  }
  await reload("prize-gauntlet");
  assert.match(await page.locator(".home-hero h3").innerText(),stages===2?/бронзовый пак/i:/золотой пак/i);
  await claimPack("gauntlet",stages===2?3:4);
  await check("daily");
 }
 // Restore a partial relay within a session and a complete seven on disk.
 await page.evaluate(()=>{go("cup");startGauntlet();setGauntletLineup(S.gauntlet,[0,null,null,null,null,null,null]);go("home")});
 await check("gauntlet");
 assert.match(await page.locator(".home-copy p").innerText(),/1 из 7/);
 await hero.click();
 assert.equal(await page.locator(".relay-slot .card").count(),1);
 await page.locator(".relay-auto").click();
 const relay=await state();
 await reload("gauntlet");
 await hero.click();
 assert.match(await page.locator(".fixture .mode").innerText(),/Эстафета/i);
 assert.deepEqual((await state()).gauntlet,relay.gauntlet);
 await page.evaluate(()=>{S.gauntlet=nextGauntletRound(S.gauntlet,true,false);save(S)});
 await reload("gauntlet");
 assert.match(await page.locator(".home-copy p").innerText(),/усиление/);
 const waiting=await state();
 await hero.click();
 assert.deepEqual((await state()).gauntlet,waiting.gauntlet);
 await page.locator(".mod-pick button").first().click();
 await link.click();
 await check("gauntlet");
 assert.match(await page.locator(".home-copy p").innerText(),/0 из 7/);
 // An earned seventh-day pack opens normally. No extra reward for returning home.
 await page.evaluate(()=>{const s=fresh();s.dailyDays=6;localStorage.setItem(KEY,JSON.stringify(s))});
 await reload("daily");
 assert.match(await page.locator(".home-copy p").innerText(),/золотой пак/i);
 await claimPack("daily",4);
 await check("match");
 await reload("match");
 assert.equal((await state()).next,null);
 await hero.click();
 assert.equal(await page.locator("#matchStart").count(),1);
 const withOpponent=await state();
 assert.ok(withOpponent.next);
 await link.click();
 await passive();
 assert.deepEqual(await state(),withOpponent);
 // No valid seven: no opponents are created, and the next step opens the squad.
 await page.evaluate(()=>{S.next=null;S.lineup[1]=null;save(S)});
 await reload("squad");
 await hero.click();
 assert.equal(await page.locator(".field .slot .empty").count(),1);
 assert.equal((await state()).next,null);
 await link.click();
 // Daily first, squad second, and old saves with no stage 8/9 additions.
 await page.evaluate(()=>{
  const s=fresh();s.lineup[3]=null;
  for(const key of ["clubStars","metaDone","cosmetics","metaCounters","fatal"])delete s[key];
  localStorage.setItem(KEY,JSON.stringify(s));
 });
 await reload("daily");
 await page.locator(".home-play").click();
 assert.equal(await page.locator(".field").count(),1);
 await link.click();
 assert.equal((await state()).next,null);
 await hero.click();
 await check("squad");
 await passive();
 // Navigation and keyboard. Start on a new document so browser focus is reproducible.
 await page.evaluate(()=>localStorage.removeItem(KEY));
 await reload("daily");
 const press=key=>page.keyboard.press(key);
 const focused=selector=>page.evaluate(sel=>document.activeElement.matches(sel),selector);
 const tabTo=async selector=>{
  for(let i=0;i<24;i++){
   if(await focused(selector))return;
   await press("Tab");
  }
  throw Error("Unreachable from keyboard: "+selector);
 };
 await tabTo("#homeLink");
 assert.ok(await focused("#homeLink:focus-visible"));
 await press("Enter");
 await check("daily");
 await tabTo(".home-hero button");
 assert.ok(await focused(".home-hero button:focus-visible"));
 await press("Tab");
 assert.ok(await focused(".home-play"));
 await press("Tab");
 assert.ok(await focused("[data-goal=icons]"));
 await press("Tab");
 assert.ok(await focused("[data-goal=season]"));
 await press("Shift+Tab");
 await press("Enter");
 assert.equal(await page.locator(".icon-path").count(),1);
 assert.equal((await state()).rev,0);
 // A real pointer press on the crest, not just its text, must also return home.
 const crest=await page.locator(".brand .crest").boundingBox();
 await page.mouse.click(crest.x+crest.width/2,crest.y+crest.height/2);
 await check("daily");
 await tabTo("[data-goal=season]");
 await press("Space");
 assert.equal(await page.locator(".icon-path").count(),0);
 assert.equal(await page.locator("#collection .card").count(),await page.evaluate(()=>seasonCards().length));
 await page.locator(".album-tabs button").first().click();
 assert.equal(await page.locator("#collection .card").count(),await page.evaluate(()=>DB.length));
 await link.click();
 await tabTo(".home-hero button");
 await press("Space");
 await check("match");
 const dailyState=await state();
 assert.equal(dailyState.coins,500);
 assert.equal(dailyState.rev,1);
 assert.ok(await focused(".home-hero button"));
 await passive();
 await tabTo(".home-hero button");
 await press("Enter");
 assert.ok(await focused("#matchStart"));
 await link.click();
 for(const [i,section] of ["shop","squad","match","cup","train","coll","ach"].entries()){
  const button=page.locator("#nav button").nth(i);
  await button.press(i%2?"Space":"Enter");
  assert.equal(await page.evaluate(()=>tab),section);
  assert.equal(await button.getAttribute("aria-current"),"page");
  assert.equal(await link.getAttribute("aria-current"),null);
  const current=await state();
  await link.press("Enter");
  await check("match");
  assert.deepEqual(await state(),current);
 }
 // The goals follow the current icon circle and season, including completed circles.
 await page.evaluate(()=>{
  S.iconPath={...S.iconPath,claimed:true,cycle:2,coinsClaimed:true};
  for(const card of seasonCards().slice(0,2))S.own[card.id]=1;
  save(S);
 });
 await reload("match");
 assert.match(await page.locator("[data-goal=icons]").innerText(),/Круг 2 завершён/);
 assert.match(await page.locator("[data-goal=season]").innerText(),/2 \/ /);
 await page.locator("[data-goal=icons]").click();
 assert.match(await page.locator(".icon-path").innerText(),/Приз получен/i);
 await link.click();
 await page.locator("[data-goal=season]").click();
 assert.equal(await page.locator("#collection [data-profile]").count(),2);
 await link.click();
 // Export the actual file, cancel and confirm its import, then verify the restored hero.
 const backupState=await state();
 const download=page.waitForEvent("download");
 await page.getByText("Скачать бэкап").click();
 const file=await (await download).path();
 const data=JSON.parse(await fs.readFile(file,"utf8"));
 assert.equal(data.format,"fut_mini_backup_v1");
 assert.deepEqual(data.state,backupState);
 const confirmAction=async(action,confirm)=>{
  const dialog=page.waitForEvent("dialog");
  const pendingAction=action();
  const prompt=await dialog;
  assert.equal(prompt.type(),"confirm");
  if(confirm)await prompt.accept();else await prompt.dismiss();
  await pendingAction;
 };
 const reset=()=>page.getByText("Начать игру заново").click();
 const upload=()=>page.locator("#backupFile").setInputFiles(file);
 await confirmAction(reset,false);
 assert.deepEqual(await state(),backupState);
 await confirmAction(reset,true);
 await check("daily");
 const afterReset=await state();
 assert.equal(afterReset.rev,backupState.rev+1);
 await confirmAction(upload,false);
 assert.deepEqual(await state(),afterReset);
 await confirmAction(upload,true);
 await page.waitForFunction(()=>tab==="home" && !canDaily());
 await check("match");
 const restored=await state();
 assert.equal(restored.rev,afterReset.rev+1);
 assert.equal(restored.coins,backupState.coins);
 assert.deepEqual(restored.iconPath,backupState.iconPath);
 assert.deepEqual(restored.own,backupState.own);
 // A newer save in another tab must survive both a render and a failed claim.
 await page.evaluate(()=>{
  const s=fresh();
  s.cup.freePacks=1;
  localStorage.setItem(KEY,JSON.stringify(s));
 });
 await reload("prize-classic");
 const stale=await state();
 const raw=await page.evaluate(()=>{
  const newer={...S,rev:S.rev+1,coins:900};
  localStorage.setItem(KEY,JSON.stringify(newer));
  return JSON.stringify(newer);
 });
 await passive();
 await hero.click();
 assert.deepEqual(await state(),stale);
 assert.equal(await page.evaluate(()=>localStorage.getItem(KEY)),raw);
 await check("prize-classic");
 // The midnight refresh must not spend the new reward or move the keyboard focus.
 await page.clock.install({time:new Date("2026-12-31T23:59:00")});
 await page.evaluate(()=>{
  const s=fresh();
  s.daily=new Date().toDateString();
  s.dailyDays=1;
  s.rev=12;
  s.own[seasonCards()[0].id]=1;
  localStorage.setItem(KEY,JSON.stringify(s));
 });
 await reload("match");
 await tabTo("[data-goal=season]");
 const old=await state();
 assert.match(await page.locator("[data-goal=season]").innerText(),/Карты 1 \/ 12/);
 await page.clock.fastForward(75000);
 await check("daily");
 assert.match(await page.locator(".home-hero").innerText(),/300/);
 assert.match(await page.locator("[data-goal=season]").innerText(),/Карты 0 \/ 20/);
 assert.ok(await focused("[data-goal=season]"));
 assert.deepEqual(await state(),old);
 assert.equal(await page.evaluate(()=>window.writes),0);
 assert.deepEqual(errors,[]);
 await page.close();
 console.log("Home",width,"OK");
}

(async()=>{
 const browser=await chromium.launch({channel:"msedge",headless:true});
 try{
  for(const width of [390,1280])await exercise(browser,width);
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
