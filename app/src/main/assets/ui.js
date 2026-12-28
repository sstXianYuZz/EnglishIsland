'use strict';
const $=q=>document.querySelector(q);
const game=$('#game'), overlay=$('#overlay');
let page='home', result=null, reviewTab='fix', draftGrade=1;
const icons={
  back:'<path d="m15 5-7 7 7 7"/>',
  next:'<path d="m9 5 7 7-7 7"/>',
  down:'<path d="m6 10 6 6 6-6"/>',
  close:'<path d="M6 6l12 12M18 6 6 18"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',
  play:'<path fill="currentColor" d="M6 4Q6 2 8 3L20 11Q21 12 20 13L8 21Q6 22 6 20Z"/>',
  sound:'<path fill="currentColor" d="M3 9h3l5-5v16l-5-5H3z"/><path d="M15 8q4 4 0 8m3-11q7 7 0 14"/>',
  redo:'<path d="M4 11a8 8 0 1 1 3 7M4 4v7h7"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="3" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path stroke="white" d="M12 15v2"/>',
  settings:'<path d="m10 3 .5-1h3l1 3 2 1 3-.6 1.5 2.8-2 2.4v2.8l2 2.4-1.5 2.8-3-.6-2 1-1 3h-3l-1-3-2-1-3 .6L3 15.8l2-2.4v-2.8L3 8.2l1.5-2.8 3 .6 2-1Z"/><circle cx="12" cy="12" r="3"/>',
  time:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  save:'<path d="M12 3v12M7 10l5 5 5-5M4 15v5h16v-5"/>',
  user:'<circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
};
function ic(key) {
  if (icons[key]) return `<svg aria-hidden="true" viewBox="0 0 24 24" class="ic" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`;
  return `<img alt="" class="art-icon" src="icons/${key}.svg">`;
}
function button(action,label,cls='',aria='') {
  return `<button class="${cls}" data-do="${action}" ${aria?'aria-label="'+aria+'"':''}>${label}</button>`;
}
function bar(value,max) {
  return `<div class="meter"><div style="width:${Math.min(100,value*100/max)}%"></div></div>`;
}
function stars(n) {
  return `<span class="stars">${[1,2,3].map(i=>`<span class="${i>n?'off':''}">${ic('star')}</span>`).join('')}</span>`;
}
function pic(w) {
  return w.grade===1?`<img class="pic" src="pics/${w.en}.svg" alt="${w.zh}">`:`<span class="emoji" role="img" aria-label="${w.zh}">${w.pic}</span>`;
}
function duration(sec) { return Math.floor(sec/60)+':'+pad(sec%60); }
function title(label,sub='',right='') {
  return `<header>${button('back',ic('back'),'round','返回')}<div><h1>${label}</h1>${sub?'<small>'+sub+'</small>':''}</div>${right||'<i></i>'}</header>`;
}
const tabs=[['home','首页'],['map','地图'],['book','复习'],['shirt','装扮'],['report','家长']];
function nav() {
  return '<nav>'+tabs.map(([key,label])=>button('nav:'+key,ic(key)+`<b>${label}</b>`+(key==='book'&&due().length?'<i class="dot"></i>':''),key===page?'active':'')).join('')+'</nav>';
}
const accessories=[
  ['轻装出发','',0],['珊瑚蝴蝶结','🎀',12],['星光王冠','👑',24],['海岛墨镜','🕶️',32],
  ['探险礼帽','🎩',40],['幸运小花','🌼',48]
];
function fox(item=p.wear) {
  return `<div class="fox"><img class="scenery" src="island.jpg" alt="拿着故事书的小狐狸和小黄鸟"><span class="wear w${item}">${accessories[item][1]}</span></div>`;
}
function badge(i=state.active) {
  return `<div class="avatar">${i===0?'':['','⭐','🍍','🍈','🍓','🫐','🥭','🍑'][i]}</div>`;
}
function currency(type,n) { return `<span class="money">${ic(type)}${n}</span>`; }
function home() {
  const s=current(), l=s&&!s.review?levels[s.id]:nextLevel(), d=today();
  const label=s?(s.review?'继续复习':'继续闯关'):gradeDone()?'再闯一关':'开始闯关';
  const target=goal(), done=d.words.length>=target;
  return `<section class="home">
    <div class="hero">
      ${fox()}
      <div class="hud">
        ${button('profiles',badge()+`<span>${p.name}<small>${gradeText(p.grade)} ${ic('down')}</small></span>`,'player')}
        <div class="cash">${currency('coin',p.coins)}${currency('star',totalStars())}</div>
        ${button('settings',ic('settings'),'round','设置')}
      </div>
      <img class="brand" src="logo.png" alt="英语欢乐岛">
      <span class="spark one">✦</span><span class="spark two">✦</span><span class="spark three">✦</span>
    </div>
    <div class="dock">
      ${button('start',ic('play')+label,'start')}
      ${button('nav:map',s?.review?'复习挑战 · '+(s.i+1)+' / '+s.list.length:`第 ${l.id%4+1} 关 <span>·</span> ${l.title} ${ic('next')}`,'location')}
      ${button('mission',`<div class="task-left"><div class="row"><strong>今日任务</strong><span class="flame">${ic('fire')}连续 ${streak()} 天</span></div>
      <div class="row goal"><span>学习单词</span>${bar(d.words.length,target)}<b>${d.words.length}/${target}</b></div></div>
      <div class="chest ${done?'ready':''}">${ic('chest')}<small>${d.won?'已领取':done?'领取奖励':'+15 金币'}</small></div>`,'mission')}
    </div>
    ${nav()}
  </section>`;
}
function mapPage() {
  const route=gradeLevels(), n=route.filter(l=>p.stars[l.id]).length;
  return title('冒险地图',gradeText(p.grade)+' · 已通关 '+n+'/4',button('grade',ic('user'),'round','选择年级'))+`
    <div class="trail">
    <svg class="waves" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
      <path d="M80 72 C70 158 286 126 286 222 S76 280 76 374 S285 435 285 524" stroke="#ffffff" fill="none" stroke-dasharray="4 16" stroke-width="7" stroke-linecap="round"/>
    </svg>
    ${route.map((l,i)=>{
      const open=unlocked(l), done=p.stars[l.id];
      return button('level:'+l.id,`<div class="islet">${pic(words[l.list[0]])}<em>${open?i+1:ic('lock')}</em></div>
        <div class="sign"><small>第 ${i+1} 关 · 5 词</small><strong>${l.title}</strong>${done?stars(done):'<b>'+(open?(current()?.id===l.id?'继续学习':'开始挑战'):'通过上一关解锁')+'</b>'}</div>`,
        'node '+(open?'open':'locked')+(open&&!done?' pulse':''));
    }).join('')}</div>`;
}
function bookPage() {
  const sets=[['fix','错题本',mistakes()],['due','待复习',due()],['all','已学单词',allRecords()]];
  const entries=sets.find(([key])=>key===reviewTab)[2];
  return title('复习小站','按 1、3、7、15 天间隔复习')+`<div class="content">
    <div class="switches">${sets.map(([key,label,list])=>button('tab:'+key,label+' '+list.length,key===reviewTab?'sel':'')).join('')}</div>
    ${entries.length?`<div class="row"><p>${reviewTab==='fix'?'连续两轮答对，移出错题本':'每轮最多复习 5 个单词'}</p></div>
    ${button('review',ic('play')+' 开始复习（'+Math.min(5,entries.length)+' 词）','primary')}
    <div class="list">${entries.map(r=>{
      const w=words[r.en];
      return button('word:'+r.en,`<div class="thumb">${pic(w)}</div><div><strong>${w.en} <span>${w.zh}</span></strong>
      <small>${r.fix?kinds[r.recent]+' · 已修正 '+r.repairs+'/2':r.next<=dateKey()?'今天复习':'下次复习 '+r.next.slice(5)}</small></div>${ic('next')}`,'entry');
    }).join('')}</div>`:
    `<div class="empty">${ic(reviewTab==='fix'?'star':'book')}<h2>${reviewTab==='fix'?'还没有待订正的错题':reviewTab==='all'?'收集你的第一个单词':'今天没有待复习单词'}</h2><p>去小岛上学几个新单词吧！</p>${button('start','去闯关','primary')}</div>`}
    </div>`;
}
function wardrobe() {
  return title('我的装扮','Lv.'+(1+Math.floor(p.xp/100))+' · '+p.xp+' 经验',currency('coin',p.coins))+`
  <div class="portrait">${fox()}</div><div class="content">
    <h2>探险衣橱</h2><div class="items">${accessories.map(([name,emoji,cost],i)=>
      button('wear:'+i,`<span>${emoji||'🦊'}</span><b>${name}</b><small>${i===p.wear?'穿戴中':p.items.includes(i)?'穿戴':ic('coin')+cost}</small>`,i===p.wear?'wearing':'')
    ).join('')}</div>
    <p>闯关赚金币，装扮会出现在首页。</p></div>`;
}
function report() {
  const d=today(), info=stats(), entries=allRecords();
  const week=Array.from({length:7},(_,i)=>dateKey(i-6));
  const mx=Math.max(1,...week.map(k=>p.days[k]?.words.length||0));
  const skills=['listen','spell','use','order'].map(k=>{
    let right=0,total=0;
    entries.forEach(r=>{right+=r.skills[k]?.right||0; total+=r.skills[k]?.tests||0;});
    return `<div class="skill"><span>${kinds[k]}</span>${bar(right,total||1)}<b>${total?Math.round(right/total*100)+'%':'—'}</b></div>`;
  }).join('');
  return title('家长中心',p.name+' · '+gradeText(p.grade),button('settings',ic('settings'),'round','学习设置'))+`<div class="content">
    <section class="panel"><h2>今日学习</h2>
    <div class="metrics">${[[duration(d.seconds),'时长（分:秒）'],[d.words.length,'学习单词'],[d.tests?Math.round(d.right*100/d.tests)+'%':'—','首次答对率'],[d.speak,'跟读自评']].map(([v,n])=>`<div><strong>${v}</strong><small>${n}</small></div>`).join('')}</div>
    <div class="week">${week.map(k=>{
      const count=p.days[k]?.words.length||0;
      return `<div><b>${count}</b><i style="height:${4+count/mx*45}px"></i><small>${k===dateKey()?'今天':k.slice(5).replace('-','/')}</small></div>`;
    }).join('')}</div><p>近 7 天学习单词数 · 连续学习 ${streak()} 天</p></section>
    <section class="panel"><h2>累计表现</h2><p>已学 ${info.studied} 词 · 掌握 ${info.mastered} 词 · 正确率 ${info.accuracy}</p>${skills}
      <p>累计学习 ${Math.floor(info.seconds/60)} 分 ${info.seconds%60} 秒，最高连击 ${p.best} 次。跟读仅记录孩子的自评次数。</p>
      ${button('nav:book','错题本 · '+info.errors+' 词'+ic('next'),'line')}
      <p>${info.errors?'建议先练习 '+mistakes().slice(0,3).map(r=>r.en).join('、')+'，再挑战新关卡。':due().length?'今天还有 '+due().length+' 个单词等你复习。':'新词学完后，记得当天再复习一次。'}</p>
    </section>
    <section class="panel"><h2>档案与数据</h2>
      ${button('profiles','切换或新增档案'+ic('next'),'line')}
      ${button('grade','调整年级'+ic('next'),'line')}
      ${button('settings','声音、动画和学习时长'+ic('next'),'line')}
      ${button('export','导出当前档案与错题（JSON）'+ic('save'),'line')}
      ${button('clear','清除全部本地数据','line danger')}
      <p>所有进度仅保存在本机。卸载前可导出学习记录供查看。</p>
    </section></div>`;
}
function settings() {
  return title('学习设置',p.name+' · '+gradeText(p.grade))+`<div class="content">
    <section class="panel"><h2>声音</h2>
    ${[['music','背景音乐'],['sound','反馈音效'],['voice','英文发音']].map(([k,label])=>
      `<label class="range">${label}<input type="range" min="0" max="100" value="${p.prefs[k]}" data-pref="${k}"><b>${p.prefs[k]}</b></label>`).join('')}</section>
    <section class="panel"><h2>学习与反馈</h2>
    ${[['motion','动画效果'],['particles','庆祝彩带'],['buzz','振动反馈'],['timer','答题计时提醒']].map(([k,label])=>
     `<label class="line">${label}<input type="checkbox" data-pref="${k}" ${p.prefs[k]?'checked':''}></label>`).join('')}
    <p>开启计时后，思考 30 秒会出现提示，可以继续作答。</p>
    <h3>每次学习休息提醒</h3>
    <div class="switches">${[5,10,15,20].map(n=>button('minutes:'+n,n+' 分',n===p.prefs.minutes?'sel':'')).join('')}</div>
    </section>
    <section class="panel">${button('grade','当前年级 · '+gradeText(p.grade)+ic('next'),'line')}
    ${button('profiles','档案管理'+ic('next'),'line')}<p>无需联网、登录或麦克风权限。语音示范与图片已包含在应用内。</p></section>
  </div>`;
}
