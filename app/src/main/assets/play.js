'use strict';
const shuffle = items => {
  const a=[...items];
  for(let i=a.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
};
function prepare(s) {
  const w=words[s.list[s.i]], k=s.steps[s.j];
  if (!s.q) {
    const q=s.q={k,en:w.en,seconds:0,tries:0,taken:[],message:'',hint:false};
    if (k==='listen'||k==='use') {
      const heard=k==='listen' && w.grade>=5 ? w.sentence.toLowerCase().split(/\W+/) : [w.en];
      const distractors=BOOK[w.topic].words.map(v=>v.en).filter(en=>!heard.includes(en));
      const count=k==='listen'&&w.grade<3?3:4;
      q.options=shuffle([w.en,...shuffle(distractors).slice(0,count-1)]);
    }
    if (k==='spell'||k==='order') {
      q.answer=k==='spell'?w.en.split(''):w.sentence.split(' ');
      q.tiles=shuffle(q.answer);
      if (q.tiles.every((t,i)=>t===q.answer[i])) q.tiles.push(q.tiles.shift());
    }
    save();
  }
  return s.q;
}
function speakControls(w,sentence=false) {
  const id=w.en+(sentence?'-s':'');
  return `<div class="voices">${button('say:'+id,ic('sound')+' 听示范','sound')}
    ${button('slow:'+id,ic('sound')+' 慢速','sound slow')}</div>`;
}
function example(w) {
  return button('say:'+w.en+'-s',`<span>${w.sentence.replace(new RegExp('\\b'+w.en+'\\b','i'),'<em>$&</em>')}<small>${w.translation}</small></span>${ic('sound')}`,'example');
}
function card(w,small=false) {
  return `<div class="study ${small?'mini':''}">
    <div class="figure">${pic(w)}</div>
    ${button('say:'+w.en,w.en+ic('sound'),'word')}
    <div class="meaning"><span>${w.ipa}</span> · ${w.pos} ${w.zh}</div>
    ${speakControls(w)}
    ${example(w)}
  </div>`;
}
function quiz(q,w) {
  if (q.k==='learn') return card(w);
  if (q.k==='speak') {
    const sentence=w.grade>=4;
    return `<div class="study repeat"><div class="figure">${pic(w)}</div>
      <h2>${sentence?w.sentence:w.en}</h2>
      <p>${sentence?w.translation:w.ipa+' · '+w.zh}</p><div class="waveform">${'123456789012345'.split('').map((_,i)=>`<i style="--i:${i}"></i>`).join('')}</div>
      ${speakControls(w,sentence)}
      <p>听示范，自己大声读一遍。<br>在心里比一比，读得怎么样？</p>
    </div>`;
  }
  if (q.k==='listen'||q.k==='use') {
    const listen=q.k==='listen', visual=listen&&w.grade<=2;
    const sentence=listen&&w.grade>=5;
    const prompt=listen?(visual?'听一听，选出正确的图片':sentence?'听例句，选出听到的单词':'听一听，选出正确的单词'):'哪个词能补全句子？';
    const cloze=w.sentence.replace(new RegExp('\\b'+w.en+'\\b','i'),' _____ ');
    return `<h2>${prompt}</h2>
    ${listen?speakControls(w,sentence):`<div class="cloze">${cloze}<small>${w.translation}</small></div>`}
    ${listen&&(q.hint||!p.prefs.voice)?`<p class="tip">提示 · ${visual?w.en:w.zh}</p>`:''}
    <div class="options ${visual?'visual':''}">${q.options.map(id=>{
      const v=words[id];
      return button('choose:'+id,visual?pic(v):id,'choice '+((q.tries||q.solved)&&id===q.en?'right':q.wrong===id?'wrong':''),visual?v.zh:id);
    }).join('')}</div>
    ${listen&&!q.tries&&!q.solved?button('hint','看提示','helper'):''}`;
  }
  const spell=q.k==='spell', n=q.taken.length;
  let highlight=q.hint||q.tries;
  const target=q.tiles.findIndex((t,i)=>t===q.answer[n]&&!q.taken.includes(i));
  return `<h2>${spell?'点字母，拼出单词':'把单词排成一句话'}</h2>
    ${spell?`<div class="prompt"><div class="thumb">${pic(w)}</div><strong>${w.zh}</strong>${button('say:'+w.en,ic('sound'),'round','读单词')}</div>`:`<p class="cloze">${w.translation}</p>`}
    <div class="slots ${spell?'letters':''}" style="--n:${q.answer.length}">${q.answer.map((t,i)=>`<span class="${i===n?'cursor':''}">${i<n?t:i===n&&highlight?t:spell?'':'…'}</span>`).join('')}</div>
    <div class="tiles ${spell?'letters':''}">${q.tiles.map((t,i)=>
      `<button data-do="tile:${i}" ${q.taken.includes(i)?'disabled':''} class="${i===target&&highlight?'right':q.wrong===i?'wrong':''}">${t}</button>`
    ).join('')}</div>
    ${!q.solved?button('hint',spell?'提示下一个字母':'提示下一个单词','helper'):''}`;
}
function lesson() {
  const s=current(), q=prepare(s), w=words[q.en], total=s.steps.length*s.list.length;
  const at=s.i*s.steps.length+s.j+1;
  let next='';
  if (q.k==='learn') next=button('advance','记住了，去挑战 '+ic('next'),'primary');
  else if(q.k==='speak') next=button('again','再练一次','secondary')+button('advance','我读好了 '+ic('check'),'primary');
  else if(q.solved) next=button('advance',at===total?'打开宝箱 '+ic('chest'):'继续 '+ic('next'),'primary');
  const combo=s.combo>=3?ic('fire')+s.combo+' 连击':at+' / '+total;
  return title(kinds[q.k],(s.review?'复习挑战':levels[s.id].title)+' · 第 '+(s.i+1)+' / '+s.list.length+' 词',`<b class="count">${combo}</b>`)+`
    <div class="progress">${bar(at-1+(q.solved?1:0),total)}</div>
    <div class="play-area">
      <div class="panel question ${q.solved?'solved':''}">
      ${quiz(q,w)}
      ${q.message?`<div class="feedback ${q.solved?'yes':''}" role="status">${q.message}</div>`:''}
      ${p.prefs.timer&&(q.answer||q.options)&&!q.solved?`<small class="timer">${ic('time')}<span id="timer">${Math.max(0,30-q.seconds)}</span></small>`:''}
      </div>
    </div>
    <div class="actions">${next}</div>`;
}
function demo(q) {
  const w=words[q.en];
  return q.en+((q.k==='speak'&&w.grade>=4)||(q.k==='listen'&&w.grade>=5)?'-s':'');
}
function reveal(q,timeout=false) {
  q.hint=true;
  q.message=timeout?'慢慢来，看看提示吧。':q.k==='listen'?'再听一遍，找找看。':'试试亮起来的积木。';
  save(); render(false);
  if (q.k==='listen') say(demo(q),true);
}
function respond(value) {
  const s=current(), q=s.q, w=words[q.en];
  if (q.solved) return;
  let ok=value===q.en, input=value;
  if (q.answer) {
    value=Number(value);
    if (q.taken.includes(value)) return;
    input=q.tiles[value];
    ok=input===q.answer[q.taken.length];
    if (ok) {
      q.taken.push(value);
      q.message=''; q.wrong=null; q.hint=false;
      if (q.taken.length<q.answer.length) {
        tone('tile'); vibrate(8); save(); render(false); return;
      }
    }
  }
  if (q.tries===0) recordAnswer(s,ok,input);
  q.tries++;
  if (ok) {
    q.solved=true; q.wrong=null;
    q.message=(s.combo>=3?'太棒了，'+s.combo+' 连击！':q.tries>1?'学会啦！':'答对啦！')+' '+w.en+' · '+w.zh;
    save(); render(false);
    tone(s.combo>=3?'combo':'yes'); vibrate(26); celebrate(s.combo>=3?28:12);
    say(q.k==='use'||q.k==='order'?q.en+'-s':s.combo>=3?'amazing':s.combo%2?'great':'well');
  } else {
    q.wrong=value;
    q.message='再试一次 · '+(q.k==='order'?w.sentence:w.en+' 是“'+w.zh+'”');
    save(); render(false); tone('oops'); vibrate(13);
    say(q.en+(q.k==='order'||q.k==='use'?'-s':''),true);
  }
}
function advance() {
  const s=current(), q=s.q;
  if (!q.solved && q.k!=='learn' && q.k!=='speak') return;
  if (q.k==='learn') touchWord(q.en);
  if (q.k==='speak') {
    s.spoken++;
    touchWord(q.en).spoken++; dayLog().speak++;
  }
  s.q=null;
  if (++s.j===s.steps.length) {
    completeWord(s); s.i++; s.j=0;
    if (s.i===s.list.length) {
      result=reward(s);
      go('result'); vibrate(54); celebrate(46); tone('combo'); say('finish'); return;
    }
  }
  save(); render();
}
function finishPage() {
  const r=result;
  const again=r.review?'复习完成':'第 '+(r.id%4+1)+' 关完成';
  return `<div class="finish"><div class="winner">${stars(r.stars)}</div>
    <h1>${again}！</h1><div class="treasure">${ic('chest')}</div>
    <div class="loot">${currency('coin','+'+r.coins)}${currency('star','+'+r.gain)}<b>+${r.xp} 经验</b></div>
    <div class="panel summary">
    ${[[r.accuracy+'%','首次答对率'],[duration(r.seconds),'用时'],[r.best,'最高连击'],[r.missed.length,'错词'],[r.spoken,'跟读自评'],[r.list.length,'完成单词']].map(([v,k])=>`<div><b>${v}</b><small>${k}</small></div>`).join('')}
    </div>
    ${button('next',r.review?'回到复习小站':r.id%4===3?'查看冒险地图':'进入下一关 '+ic('next'),'primary')}
    <div class="actions">${button('retry','再玩一次','secondary')}${button('nav:book','复习错题','secondary')}</div>
    ${button('nav:home','返回首页','helper')}</div>`;
}
