// Run from the project root with Playwright and Edge installed.
const {chromium}=require("playwright");
const {pathToFileURL}=require("node:url");
const assert=require("node:assert/strict");

async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
 await page.goto(pathToFileURL("index.html").href);
 const layout=async()=>{
  assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(".pack,.pack-copy,.draft-panel,.draft-player,.mod-pick")].filter(e=>e.scrollWidth>e.clientWidth).map(e=>e.className)),[]);
 };
 await page.evaluate(()=>{
  const ok=(v,msg)=>{if(!v)throw Error(msg)};
  const old=fresh();
  delete old.pity;
  old.quiz.chips=37;
  const offers=draftOffers(old.lineup);
  old.draft={base:old.lineup,offers,picks:[offers[0][0],null,null],stage:0,prize:false,opponent:DRAFT_RIVALS[0]};
  const restored=sanitizeSave(old);
  ok(restored.pity.goldMiss===0 && restored.pity.epicMiss===0 && restored.quiz.chips===37,"legacy save");
  ok(restored.draft.loanId===null && restored.draft.lineup[2]===offers[0][0] && !restored.draft.pendingModifierChoices,"legacy draft");
  const bad=sanitizeSave({...old,pity:{goldMiss:-1,epicMiss:"9"},draft:{...old.draft,loanId:SON.id}});
  ok(!bad.pity.goldMiss && !bad.pity.epicMiss && bad.draft.loanId===null,"bad fields");
  const random=Math.random;
  try{
   Math.random=()=>.2; // Only bronze or silver with the ordinary weights.
   const s=fresh();
   for(let i=1;i<=10;i++){
    const {cards}=grantPack(i%2?"mega":"gold",s);
    const top=Math.max(...cards.map(x=>DB[x.id].o));
    ok(i===10?top>=85:i%4===0?top>=80:top<80,"rarity "+i);
    ok(s.pity.goldMiss===(i===10?0:i%4) && s.pity.epicMiss===i%10,"counter "+i);
   }
   s.pity={goldMiss:2,epicMiss:9};
   grantPack("bronze",s);
   ok(s.pity.goldMiss===3 && s.pity.epicMiss===9,"bronze");
   S.pity={...s.pity};S.cup.freePacks=1;save(S);
   claimCupPack();
   ok(pulled.some(x=>DB[x.id].o>=85) && !load().pity.epicMiss && !S.pity.goldMiss,"prize pack");
   go("shop",true);
   Math.random=()=>.99;
   const natural=fresh();natural.pity={goldMiss:2,epicMiss:5};
   grantPack("gold",natural);
   ok(!natural.pity.goldMiss && !natural.pity.epicMiss,"natural reset");
  }finally{Math.random=random}
  S.coins=2000;save(S);go("shop");
 });
 await layout();
 assert.equal(await page.locator(".pack .pity").count(),2);
 await page.evaluate(()=>{go("cup");startDraft()});
 const draft=await page.evaluate(()=>S.draft);
 assert.equal(new Set(draft.pendingModifierChoices).size,2);
 await page.reload();
 await page.evaluate(()=>{go("cup");cup("draft")});
 assert.deepEqual(await page.evaluate(()=>S.draft),draft);
 await layout();
 assert.equal(await page.locator(".draft-loan").count(),1);
 const entry=await page.evaluate(()=>localStorage.getItem(KEY));
 await page.locator(".mod-pick button").first().click();
 const starter=await page.evaluate(()=>S.draft.modifiers[0]);
 for(let i=0;i<3;i++)await page.locator(".draft-choice").first().click();
 const lineup=await page.evaluate(()=>S.draft.lineup);
 for(const [stage,rating] of [64,76,89].entries()){
  await page.reload();
  await page.evaluate(()=>go("cup"));
  const run=await page.evaluate(()=>S.draft);
  assert.equal(run?.stage,stage);
  assert.equal(run.opponent.r,rating);
  assert.equal(run.loanId,draft.loanId);
  assert.deepEqual(run.lineup,lineup);
  assert.equal(run.modifiers[0],starter);
  assert.equal(run.modifiers.length,stage+1);
  assert.equal(run.pendingModifierChoices,null);
  assert.match(await page.locator(".draft-panel h2").innerText(),[/1\/4/,/Полуфинал/i,/Финал/i][stage]);
  await page.locator('[onclick="continueDraft()"]').click();
  await page.locator("#matchStart").click();
  await page.evaluate(skip=>{
   const m=match2dState;
   m.a=2;m.b=1;
   if(skip){
    m.shots=m.chanceCount;
    $("#skipMatch").click();
   }else endMatch2d();
  },width===360 && stage<2);
  const saved=await page.evaluate(()=>{
   const raw=JSON.parse(localStorage.getItem(KEY)).draft;
   return {raw,restored:load().draft,live:S.draft};
  });
  assert.equal(saved.raw?.stage,stage+1);
  assert.deepEqual(saved.restored,saved.live);
  if(stage<2){
   await page.locator("#resultAction").click();
   assert.match(await page.locator(".draft-panel h2").innerText(),stage===0?/Полуфинал/i:/Финал/i);
   assert.equal(await page.locator('[onclick="continueDraft()"]:disabled').count(),1);
   await page.reload();
   await page.evaluate(()=>go("cup"));
   assert.deepEqual(await page.evaluate(()=>S.draft),saved.live);
   await page.locator(".mod-pick button").first().click();
  }else{
   assert.deepEqual(await page.evaluate(()=>{
    const r=match2dState.result;
    return [r.draftCoins,r.draftTokens,S.iconPath.tokens,S.draft.prize];
   }),[650,2,2,true]);
   await page.reload();
   await page.evaluate(()=>go("cup"));
   const packs=await page.evaluate(()=>S.stats.packs);
   await page.locator('[onclick="claimDraftPack()"]').click();
   await page.waitForFunction(()=>!S.draft);
   assert.equal(await page.locator("#reveal .flip").count(),4);
   assert.equal(await page.evaluate(()=>lastPackKey),"gold");
   assert.deepEqual(await page.evaluate(()=>[load().draft,load().stats.packs,load().iconPath.tokens]),[null,packs+1,2]);
  }
 }
 await page.evaluate(raw=>localStorage.setItem(KEY,raw),entry);
 await page.reload();
 await page.evaluate(()=>go("cup"));
 for(let i=0;i<3;i++)await page.locator(".draft-choice").first().click();
 await layout();
 assert.equal(await page.locator('[onclick="continueDraft()"]:disabled').count(),1);
 await page.evaluate(()=>{
  continueDraft();play(S.draft);
  if(busy || match2dState)throw Error("kickoff before modifier");
 });
 await page.locator(".mod-pick button").first().click();
 await page.reload();
 await page.evaluate(()=>{
  const ok=(v,msg)=>{if(!v)throw Error(msg)};
  const id=S.draft.loanId,c=DB[id];
  ok(!S.own[id] && c.o>=90 && !c.s && S.coins===1750,"loan or fee");
  const first=structuredClone(S);
  for(const win of [true,false]){
   S={...structuredClone(first),rev:S.rev};
   go("cup");
   for(let i=0;i<(win?3:1);i++){
    const d=S.draft;
    ok(d.modifiers.length===i+1 && new Set(d.lineup).size===7,"modifier / lineup");
    continueDraft();$("#matchStart").click();
    const m=match2dState;
    ok(m.players.some(p=>p.team===0 && p.id===id),"loan absent");
    m.a=win?2:0;m.b=1;endMatch2d();
    ok(!S.own[id] && !S.cardXp[id],"loan persisted");
    if(win && i<2){
     const pair=S.draft.pendingModifierChoices;
     ok(pair.every(k=>!d.modifiers.includes(k)),"duplicate modifier");
     chooseModifier("draft",pair[0]);S=load();
    }else if(win){
     ok(m.result.draftCoins===650 && m.result.draftTokens===2 && S.draft.prize && !S.draft.lineup.includes(id) && S.draft.loanId===null,"final");
    }else ok(!load().draft,"knockout");
   }
  }
  go("shop",true);
  S.pity={goldMiss:3,epicMiss:9};
  const before=JSON.stringify(S);
  save({...S});openPack("gold");
  ok(JSON.stringify(S)===before,"revision conflict");
 });
 assert.deepEqual(errors,[]);
 await page.close();
 console.log("Pity and draft",width,"OK");
}
(async()=>{
 const browser=await chromium.launch({channel:"msedge",headless:true});
 try{for(const width of [360,1280])await check(browser,width)}
 finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
