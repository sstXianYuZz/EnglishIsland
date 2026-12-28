'use strict';
let soundCtx, paused=false, interrupted=false, toastId, speaking=null, rest=0;
let prefsFrom='home', pending, afterGrade;
const music=new Audio('island.m4a');
music.loop=true;
function playMusic() {
  music.volume=p.prefs.music/100*(page==='play'?0.21:0.5);
  if (paused||!p.prefs.music) music.pause();
  else if(music.paused) music.play().catch(()=>{ /* 首次触摸时允许媒体播放 */ });
}
function tone(kind) {
  if (!p.prefs.sound||paused||!window.AudioContext) return;
  soundCtx=soundCtx||new AudioContext();
  if (soundCtx.state==='suspended') soundCtx.resume();
  const hz={tap:510,yes:990,tile:790,oops:360,combo:1230,prize:1400}[kind];
  const node=soundCtx.createOscillator(), amp=soundCtx.createGain(), t=soundCtx.currentTime;
  const dt=kind==='tap'?.055:kind==='tile'?.10:.24;
  node.frequency.setValueAtTime(hz*.72,t);
  node.frequency.exponentialRampToValueAtTime(kind==='oops'?220:hz*1.32,t+dt);
  amp.gain.setValueAtTime(.0001,t);
  amp.gain.exponentialRampToValueAtTime(.16*p.prefs.sound/100,t+.009);
  amp.gain.exponentialRampToValueAtTime(.0001,t+dt);
  node.connect(amp); amp.connect(soundCtx.destination); node.start(t); node.stop(t+dt);
}
function stopVoice() {
  if(speaking) speaking.pause();
  speaking=null; game.classList.remove('speaking');
}
function say(id,slow=false) {
  stopVoice();
  if(paused) return;
  if(!p.prefs.voice) { toast('英文发音已静音，可在设置中开启'); return; }
  const a=speaking=new Audio('voice/'+id+'.m4a');
  a.volume=p.prefs.voice/100; a.playbackRate=slow?.73:1;
  game.classList.add('speaking');
  a.onended=()=>{if(a===speaking) stopVoice();};
  a.play().catch(()=>{
    if(a!==speaking) return;
    stopVoice();
    const q=current()?.q;
    if(page==='play' && q?.k==='listen') { q.hint=true; render(false); }
    toast('当前无法播放，请参考文字提示');
  });
}
function vibrate(ms) {
  if(!p.prefs.buzz||paused) return;
  if(window.Island) Island.buzz(ms);
  else if(navigator.vibrate) navigator.vibrate(ms);
}
function toast(msg) {
  const t=$('#toast');
  t.textContent=msg; t.className='show'; clearTimeout(toastId);
  toastId=setTimeout(()=>t.className='',2300);
}
function celebrate(n=20) {
  if(!p.prefs.motion||!p.prefs.particles) return;
  const fx=$('#fx');
  fx.innerHTML=Array.from({length:n},(_,i)=>`<i style="left:${Math.random()*100}%;background:${['#ff6867','#13cebf','#ffcf25','#3f9dff','#a88cff'][i%5]};animation-delay:${Math.random()*.35}s"></i>`).join('');
}
$('#fx').addEventListener('animationend',e=>e.target.remove());
function render(autoplay=true) {
  const views={home,map:mapPage,shirt:wardrobe,report,settings,play:lesson,book:bookPage,result:finishPage};
  const old=$('.scroll')?.scrollTop||0;
  document.body.className=(p.prefs.motion?'':'still ')+(p.grade>=5?'senior':p.grade>=3?'middle':'junior');
  game.className='view-'+page;
  const inner=views[page]();
  game.innerHTML=page==='home'?inner:`<div class="scroll">${inner}</div>${tabs.some(t=>t[0]===page)?nav():''}`;
  if(!autoplay&&$('.scroll')) $('.scroll').scrollTop=old;
  if(autoplay && page==='play') {
    const q=current().q;
    if(!q.solved && ['learn','listen','speak'].includes(q.k)&&p.prefs.voice) say(demo(q));
  }
}
function closeDialog() {
  overlay.innerHTML='';
  game.removeAttribute('inert');
}
function modal(label,content) {
  game.setAttribute('inert','');
  overlay.innerHTML=`<section class="modal" role="dialog" aria-modal="true" aria-label="${label}">
    <div class="dialog-top"><h2>${label}</h2>${button('close',ic('close'),'round','关闭')}</div>${content}</section>`;
}
function ask(label,text,action,yes='确定') {
  modal(label,`<p>${text}</p><div class="actions">${button('close','取消','secondary')}${button(action,yes,'primary')}</div>`);
}
function go(key) {
  $('#fx').replaceChildren();
  if(key==='settings'&&page!=='settings') prefsFrom=page;
  closeDialog(); stopVoice();
  page=key;
  if(key==='book') reviewTab=mistakes().length?'fix':due().length?'due':allRecords().length?'all':'fix';
  render(); playMusic();
}
function goBack() {
  if (overlay.childElementCount) { closeDialog(); stopVoice(); return true; }
  if (page==='home') return false;
  if (page==='play') {
    ask('暂停闯关','已经保存到当前题，随时都可以继续。','nav:home','返回首页');
    stopVoice();
  } else go(page==='settings'?prefsFrom:'home');
  return true;
}
function chooseGrade(mode) {
  afterGrade=mode; draftGrade=p.grade;
  showGrades();
}
function showGrades() {
  const themes=BOOK.filter(b=>b.grade===draftGrade);
  modal(afterGrade==='add'?'创建新档案':'选择你的年级',`
    <div class="grades">${grades.map((g,i)=>button('select:'+(i+1),g+'年级',i+1===draftGrade?'sel':'')).join('')}</div>
    <div class="preview">${themes.map(t=>`<span>${t.icon} ${t.title}</span>`).join('')}</div>
    <p>每天建议学 ${[5,8,10,12,15,18][draftGrade-1]} 个词，可以随时切换年级。</p>
    ${button('confirmGrade',afterGrade==='start'?'开始冒险':afterGrade==='add'?'创建并进入':'确定','primary')}`);
}
function profiles() {
  modal('我的档案',`<p>每个档案单独保存学习进度。</p>
    ${state.profiles.map((v,i)=>button('switch:'+i,badge(i)+`<span>${v.name} · ${gradeText(v.grade)}</span>`+(i===state.active?ic('check'):ic('next')),'profile-line')).join('')}
    ${button('grade','调整当前年级 '+ic('next'),'line')}
    ${state.profiles.length<names.length?button('add',ic('plus')+' 添加档案','primary'):''}`);
}
function switchTo(i) {
  state.active=i; p=state.profiles[i]; rest=0; save(); go('home');
}
function launch(id,list) {
  if(current()) {
    if((!list&&id===current().id)||(list&&current().review&&list.join()===current().list.join())) {
      go('play'); return;
    }
    pending={id,list};
    ask('开始新的挑战？','当前这一轮将重新开始，已学单词和错题记录都会保留。','replace','开始挑战');
    return;
  }
  begin(id,list); go('play');
}
function start() {
  if(!p.ready) { chooseGrade('start'); return; }
  if(current()) go('play');
  else launch(nextLevel().id);
}
function mission() {
  const d=today(), count=d.words.length;
  if(count>=goal()&&!d.won) {
    d.won=true; p.coins+=15; save(); render(false); celebrate(); tone('prize'); vibrate(38);
    modal('宝箱打开啦！',`<div class="treasure">${ic('chest')}</div><h2>获得 15 枚金币</h2><p>今天学了 ${count} 个单词，去试试新装扮吧！</p>${button('nav:shirt','去装扮','primary')}`);
  } else {
    modal('今日任务',`<p>今天已学习 ${count} / ${goal()} 个不同的单词</p>${bar(count,goal())}<p>${d.won?'今天的奖励已领取，明天再来吧。':'完成任务就能打开宝箱，获得 15 枚金币。'}</p>${button('start','继续冒险','primary')}`);
  }
}
function wear(i) {
  const [name,,cost]=accessories[i];
  if(!p.items.includes(i)) {
    if(p.coins<cost) { toast('还差 '+(cost-p.coins)+' 枚金币，闯关就能获得！'); return; }
    ask('兑换装扮','使用 '+cost+' 枚金币兑换「'+name+'」？','buy:'+i,'兑换');
    return;
  }
  p.wear=i; save(); render(false); toast('已穿戴 · '+name);
}
function tick() {
  if (page!=='play'||paused||overlay.childElementCount||!current()) return;
  const s=current(), q=s.q;
  dayLog().seconds++; s.seconds++; rest++;
  if (s.seconds%5===0) save();
  if(p.prefs.timer&&q&&!q.solved&&(q.options||q.answer)) {
    q.seconds++;
    if($('#timer')) $('#timer').textContent=Math.max(0,30-q.seconds);
    if(q.seconds===30) { tone('tap'); reveal(q,true); }
  }
  if(rest>=p.prefs.minutes*60) {
    rest=0; stopVoice();
    ask('让眼睛休息一下','已经学习 '+p.prefs.minutes+' 分钟，眺望远处，活动一下吧。','nav:home','回首页休息');
    overlay.querySelector('.secondary').textContent='继续学习';
  }
}
function setPaused(value) {
  if(paused===value) return;
  paused=value;
  if(paused) {
    interrupted=!!speaking;
    music.pause(); stopVoice(); save();
    if(soundCtx) soundCtx.suspend();
  } else {
    playMusic();
    if(interrupted&&page==='play'&&!overlay.childElementCount) say(demo(current().q));
    interrupted=false; if(page==='home') render(false);
  }
}
document.addEventListener('visibilitychange',()=>setPaused(document.hidden));
window.addEventListener('pagehide',()=>setPaused(true));
window.addEventListener('pageshow',()=>setPaused(false));
document.addEventListener('input',event=>{
  const el=event.target, k=el.dataset.pref;
  if(!k) return;
  if(el.type==='range') {
    p.prefs[k]=Number(el.value); el.nextElementSibling.textContent=el.value; playMusic();
  } else {
    p.prefs[k]=el.checked;
    if(k==='motion') document.body.classList.toggle('still',!el.checked);
    if(k==='buzz') vibrate(25);
  }
  save();
});
document.addEventListener('change',event=>{
  if(event.target.dataset.pref==='voice'&&p.prefs.voice) say('great');
  if(event.target.dataset.pref==='sound') tone('yes');
});
document.addEventListener('click',event=>{
  const el=event.target.closest('button[data-do]');
  if(!el || el.disabled || !el.isConnected || (overlay.childElementCount&&!overlay.contains(el))) return;
  const [cmd,arg]=el.dataset.do.split(':'), i=Number(arg);
  if (cmd!=='choose'&&cmd!=='tile') tone('tap');
  playMusic();
  switch(cmd) {
    case 'back':goBack();break;
    case 'close':closeDialog();stopVoice();break;
    case 'nav':go(arg);break;
    case 'settings':go('settings');break;
    case 'minutes':p.prefs.minutes=i;rest=0;save();render(false);break;
    case 'profiles':profiles();break;
    case 'switch':switchTo(i);break;
    case 'add':chooseGrade('add');break;
    case 'grade':chooseGrade('change');break;
    case 'select':draftGrade=i; showGrades();break;
    case 'confirmGrade':
      if(afterGrade==='add') {
        p=newProfile(state.profiles.length,draftGrade);
        state.active=state.profiles.push(p)-1;
      }
      p.grade=draftGrade; p.ready=true; rest=0; save(); go('home');
      if(afterGrade==='start') start();
      break;
    case 'start':start();break;
    case 'mission':mission();break;
    case 'level':
      if(!unlocked(levels[i])) { toast('完成上一关，就能到达这里啦'); break; }
      p.ready=true; launch(i);break;
    case 'replace':begin(pending.id,pending.list); pending=null; go('play');break;
    case 'advance':stopVoice();advance();break;
    case 'choose':case 'tile':respond(arg);break;
    case 'hint':reveal(current().q);break;
    case 'again':say(demo(current().q),true); break;
    case 'slow':case 'say':say(arg,cmd==='slow');break;
    case 'tab':reviewTab=arg;render();break;
    case 'review':{
      const items=reviewTab==='fix'?mistakes():reviewTab==='due'?due():allRecords().sort((a,b)=>a.next.localeCompare(b.next));
      launch(null,items.slice(0,5).map(r=>r.en));break;
    }
    case 'word':
      modal('单词卡',card(words[arg],true)+button('practice:'+arg,'单独复习','primary')); say(arg);break;
    case 'practice':launch(null,[arg]);break;
    case 'retry':launch(result.id,result.review?result.list:undefined);break;
    case 'next':
      if(result.review) go('book');
      else if(result.id%4===3) go('map');
      else launch(result.id+1);
      break;
    case 'wear':wear(i);break;
    case 'buy':
      if(p.coins>=accessories[i][2]&&!p.items.includes(i)) {
        p.coins-=accessories[i][2]; p.items.push(i); closeDialog(); wear(i); celebrate(); tone('prize');
      }
      break;
    case 'export':exportData();break;
    case 'clear':ask('清除全部档案？','将清除这台设备上所有档案、奖励和学习记录。建议先导出记录。','confirmClear','下一步');break;
    case 'confirmClear':ask('最后确认','清除后无法恢复，确定要删除全部 '+state.profiles.length+' 个档案吗？','erase','确认清除');break;
    case 'erase':
      try { localStorage.removeItem(STORE); } catch(e) { toast('无法清除，请检查本机存储权限'); break; }
      readError=false; state=cleanData(); result=null; pending=null; switchTo(0);toast('学习记录已清除');break;
  }
});
render(); playMusic();
if(readError) toast('存档读取异常，未覆盖原记录');
setInterval(tick,1000);
