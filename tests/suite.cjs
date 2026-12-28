const fs=require('node:fs');
module.exports=async({pg,errors,log,assert})=>{
  const day=async day=>pg.clock.setFixedTime(new Date('2026-12-25T12:00:00+08:00').getTime()+day*86400000);
  const init=async()=>pg.evaluate(()=>{
    const check=(cond,msg)=>{if(!cond)throw Error(msg+' in '+page+' '+document.body.innerText.slice(0,260))};
    const click=(...keys)=>{for(const key of keys){
      const scope=document.querySelector('#overlay').childElementCount?'#overlay':'#game';
      const el=document.querySelector(scope+' [data-do="'+key+'"]');
      check(el&&!el.disabled,'No enabled button '+scope+' '+key);
      el.click();
    }};
    const pref=(key,v)=>{
      const el=document.querySelector('[data-pref="'+key+'"]');
      check(el,'No setting '+key);
      if(el.type==='checkbox'){if(v!==el.checked)el.click()}
      else {el.value=v;el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true}))}
    };
    const mute=()=>{click('settings');for(const k of ['music','sound','voice'])pref(k,0);for(const k of ['motion','buzz','particles'])pref(k,false);click('back')};
    const solve=(s=current())=>{
      check(s&&s.q,'outside game');
      let q=s.q;
      if(q.solved||q.k==='learn'||q.k==='speak')return click('advance');
      if(q.options){
        check(q.options.includes(q.en)&&new Set(q.options).size===q.options.length,'options invalid '+q.en);
        if(q.k==='use')check(!document.querySelector('.cloze').textContent.toLowerCase().split(/\W+/).includes(q.en),'fill blank not blank');
        click('choose:'+q.en);
      }else if(q.tiles) {
        let left=q.tiles.length;
        while(q.taken.length<q.answer.length && --left>=0) {
          const required=q.answer[q.taken.length];
          const idx=q.tiles.findIndex((v,i)=>v===required&&!q.taken.includes(i));
          check(idx!==-1,'missing tile '+required+' for '+q.en);
          click('tile:'+idx);
        }
      }
      check(q.solved&&document.querySelector('.feedback.yes'),'correct answer did not solve '+q.en+' '+q.k);
      click('advance');
    };
    const finish=()=>{
      let steps=0;
      while(page==='play'&&steps++<30) solve();
      check(page==='result','did not reach result');
      return result;
    };
    window.t={click,check,solve,finish,pref,mute};
  });
  const reload=async()=>{await pg.reload();await init()};
  const run=func=>pg.evaluate(func);
  const click=(...keys)=>pg.evaluate(k=>window.t.click(...k),keys);
  const get=()=>run(()=>({page,grade:p.grade,profile:p.name,active:state.active,coins:p.coins,stars:totalStars(),xp:p.xp,stats:stats(),due:due().map(r=>r.en),mistakes:mistakes().map(r=>r.en),records:p.records,cur:current(),prefs:p.prefs,days:p.days,won:today().won,wear:p.wear}));
  const report=async()=>{
    const [download]=await Promise.all([pg.waitForEvent('download',{timeout:3500}),click('export')]);
    return JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  };
  await init();
  const ambiguities=await run(()=>{
    const seen={};
    for(const w of Object.values(words).filter(w=>w.grade>=5)){
      for(let t=0;t<32;t++){
        const q=prepare({list:[w.en],steps:['listen'],i:0,j:0});
        const possible=q.options.filter(v=>w.sentence.toLowerCase().split(/\W+/).includes(v));
        if(possible.length!==1) seen[w.en]={sentence:w.sentence,options:q.options,possible};
      }
    }
    return seen;
  });
  assert.deepEqual(ambiguities,{});
  await run(()=>{
    const {click,check,pref,mute}=window.t;
    check(page==='home'&&state.profiles.length===1,'fresh state');
    click('nav:map','level:1');check(page==='map'&&!current(),'locked map entry');
    click('nav:shirt','wear:1');check(p.wear===0&&p.coins===0,'negative coins');
    click('nav:book');check(!document.querySelector('[data-do="review"]'),'review empty state');
    click('nav:home','mission','close');
    mute();
    click('settings','minutes:5');pref('timer',true);click('back');
    click('start','select:1','confirmGrade');check(current().q.en==='cat'&&current().q.k==='learn','start');
    click('advance');check(current().q.k==='listen','listen');
    const s=current(),q=s.q;
    check(document.querySelector('.tip')&&q.options.length===3,'silent visual prompt');
    click('back');const sec=s.seconds;tick();check(s.seconds===sec,'timer active during pause');
    click('close');setPaused(true);tick();check(s.seconds===sec,'timer active in background');setPaused(false);
    while(q.seconds<30)tick();
    check(q.hint&&q.message,'timer hint');
    const wrong=q.options.find(v=>v!==q.en);
    click('choose:'+wrong,'choose:'+wrong);check(!q.solved&&s.tests===1&&p.records.cat.errors===1,'double penalty');
    click('choose:cat','choose:'+wrong);check(q.solved&&s.tests===1,'mutated solved question');
    click('advance');check(s.q.k==='spell','no spelling');
    click('tile:'+s.q.tiles.findIndex(v=>v!=='c'));
    click('hint','tile:'+s.q.tiles.indexOf('c'));
    check(s.q.taken.length===1&&s.tests===2,'first tile');
  });
  const snapshot=await get();
  await reload();await click('start');
  const resumed=await get();
  assert.equal(resumed.cur.q.en,'cat');assert.deepEqual(resumed.cur.q.taken,snapshot.cur.q.taken);assert.deepEqual(resumed.cur.q.tiles,snapshot.cur.q.tiles);
  assert.deepEqual(resumed.prefs,snapshot.prefs);
  const r=await run(()=>window.t.finish());
  assert.equal(r.list.length,5);assert.equal(r.tests,10);assert.equal(r.right,8);assert.equal(r.accuracy,80);assert.equal(r.stars,2);assert.equal(r.spoken,5);
  const missedLabels=await run(()=>document.querySelector('.summary').innerText);
  assert.deepEqual(r.missed,["cat"]);assert(missedLabels.includes("错词"));
  log('PASS first-run, map, wallet, settings, timer, pause, incorrect answers, reload during spelling, grade 1 result',r.missed);
  await click('nav:home','mission');
  const rewarded=await get();assert.equal(rewarded.coins,r.coins+15);assert(rewarded.won);
  await click('close','mission','close','nav:shirt','wear:1','buy:1','wear:0','wear:1');
  const purchase=await get();assert.equal(purchase.coins,rewarded.coins-12);assert.equal(purchase.wear,1);
  await click('nav:report');const json=await report();
  assert.deepEqual(json.summary,purchase.stats);assert.equal(json.profile.name,purchase.profile);assert.equal(json.mistakes.length,1);assert.equal(json.mistakes[0].errors,2);assert.equal(json.vocabulary.length,5);
  log('PASS one daily reward, inventory, browser JSON export, error count',json.mistakes.length);
  await click('nav:book','review');
  const review=await run(()=>window.t.finish());assert.equal(review.list.join(','),'cat');
  const once=await get();assert.equal(once.stars,2);assert.equal(once.records.cat.repairs,1);assert.equal(once.mistakes.length,1);assert(!once.due.includes('cat'));
  await click('next','word:cat','practice:cat');await run(()=>window.t.finish());
  const twice=await get();assert.equal(twice.records.cat.repairs,2);assert.equal(twice.mistakes.length,0);assert.equal(twice.records.cat.next,'2026-12-28');
  await click('nav:home','nav:map','level:1','advance','back','nav:home');
  await click('profiles','add','select:3','confirmGrade');const other=await get();assert.equal(other.active,1);assert.equal(other.coins,0);assert.equal(other.stats.studied,0);assert.equal(other.grade,3);
  await run(()=>window.t.mute());await click('start');const g3=await run(()=>window.t.finish());assert(g3.steps.includes('use'));assert.equal(g3.stars,3);
  await click('next','advance','back','nav:home','profiles','grade','select:6','confirmGrade','start');const g6=await run(()=>window.t.finish());assert(g6.steps.includes('order'));assert.equal(g6.stars,3);
  await click('nav:home','profiles','grade','select:3','confirmGrade','start');const sd=await get();assert.equal(sd.cur.id,9);assert.equal(sd.cur.q.k,'listen');
  await click('back','nav:home','profiles','switch:0');await reload();
  const orig=await get();assert.equal(orig.active,0);assert.equal(orig.grade,1);assert.equal(orig.cur.id,1);assert.equal(orig.wear,1);assert.equal(orig.coins,twice.coins);assert.equal(orig.cur.q.k,'listen');
  log('PASS two reviews, study queue, separate profiles, in-progress grade switching, cloze and ordering');
  await day(2);await reload();const early=await get();assert(!early.due.includes('cat'));assert(!early.won);
  await day(3);await reload();const later=await get();assert(later.due.includes('cat'));
  await click('nav:book','tab:due','word:cat','practice:cat','close');assert.equal((await get()).cur.id,1);
  await click('word:cat','practice:cat','replace');await run(()=>window.t.finish());assert.equal((await get()).records.cat.next,'2027-01-04');
  log('PASS time-shifted review queue, cancel / replace session');
  await click('nav:home','profiles','add','select:1','confirmGrade');await run(()=>window.t.mute());
  for(let grade=1;grade<=6;grade++) {
    if(grade>1)await click('profiles','grade','select:'+grade,'confirmGrade');
    await click('start');
    for(let part=0;part<4;part++){
      const r=await run(()=>window.t.finish());
      assert.equal(r.id,(grade-1)*4+part);assert.equal(r.accuracy,100);assert.equal(r.stars,3);assert.equal(r.gain,3);
      await click('next');
    }
    const gradeStatus=await get();
    assert.equal(gradeStatus.page,'map');assert.equal(gradeStatus.stars,12*grade);assert.equal(gradeStatus.stats.studied,grade*20);
    log('PASS grade',grade,'all four levels',gradeStatus.stats);
    await click('nav:home');
  }
  await click('nav:report');
  const all=await report();assert.equal(all.vocabulary.length,120);assert.equal(all.summary.mastered,120);assert.equal(all.profile.best,15);assert.equal(all.mistakes.length,0);
  await click('clear','confirmClear','close');assert.equal((await get()).stats.studied,120);
  await click('clear','confirmClear','erase');await reload();
  const clean=await get();assert.equal(clean.active,0);assert.equal(clean.stats.studied,0);assert.equal(clean.coins,0);assert.equal(await run(()=>state.profiles.length),1);
  log('PASS full export and double-confirm cleanup. Browser errors',errors.length);
};
