'use strict';
const names = ['小橘子','小海星','小菠萝','小青柠','小草莓','小蓝莓','小芒果','小桃子'];
const grades = ['一','二','三','四','五','六'];
const words = {};
const levels = BOOK.flatMap((topic,t) => {
  topic.words.forEach(w => { words[w.en] = {...w, topic:t, grade:topic.grade}; });
  return [0,1].map(part => ({
    id:2*t+part, topic:t, title:topic.title, part, grade:topic.grade,
    list:topic.words.slice(5*part, 5*part+5).map(w=>w.en)
  }));
});
const STORE = 'island.1';
const pad = n => String(n).padStart(2,'0');
function dateKey(offset=0) {
  const d = new Date();
  d.setDate(d.getDate()+offset);
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
}
function newProfile(index, grade=1) {
  return {
    name:names[index], grade, ready:false, coins:0, xp:0, items:[0], wear:0,
    records:{}, days:{}, stars:{}, sessions:{}, best:0,
    prefs:{music:28,voice:95,sound:65,minutes:10,buzz:true,motion:true,particles:true,timer:false}
  };
}
function cleanData() { return {active:0, profiles:[newProfile(0)]}; }
let readError = false;
function read() {
  try {
    const stored = localStorage.getItem(STORE);
    return stored ? JSON.parse(stored) : cleanData();
  } catch(e) { readError = true; return cleanData(); }
}
let state = read();
let p = state.profiles[state.active];
function save() {
  try {
    if (readError) throw new Error('Unreadable save');
    localStorage.setItem(STORE,JSON.stringify(state));
  } catch(e) {
    toast('存档未写入，请在家长页导出记录并检查设备空间');
  }
}
const gradeText = n => grades[n-1]+'年级';
const gradeLevels = () => levels.slice((p.grade-1)*4,p.grade*4);
const goal = () => [5,8,10,12,15,18][p.grade-1];
const totalStars = () => Object.values(p.stars).reduce((a,b)=>a+b,0);
const today = () => p.days[dateKey()] || {seconds:0,words:[],won:false,tests:0,right:0,speak:0};
function dayLog() {
  const log = today();
  p.days[dateKey()] = log;
  return log;
}
function streak() {
  let n=0;
  const start = today().words.length ? 0 : 1;
  while (p.days[dateKey(-start-n)]?.words.length) n++;
  return n;
}
const current = () => p.sessions[p.grade];
const allRecords = () => Object.values(p.records);
const mistakes = () => allRecords().filter(r=>r.fix).sort((a,b)=>b.lastError-a.lastError);
const due = () => allRecords().filter(r=>r.next<=dateKey()).sort((a,b)=>b.fix-a.fix || a.next.localeCompare(b.next));
const gradeDone = () => gradeLevels().every(l=>p.stars[l.id]);
const nextLevel = () => gradeLevels().find(l=>!p.stars[l.id]) || gradeLevels()[0];
const unlocked = l => l.grade===p.grade && (l.id%4===0 || p.stars[l.id-1]>0);
const kinds = {learn:'认识新词',listen:'听力挑战',spell:'字母拼写',speak:'开口跟读',use:'例句填空',order:'句子排序'};
function touchWord(en) {
  const d=dayLog();
  if (!d.words.includes(en)) d.words.push(en);
  if (!p.records[en]) {
    p.records[en]={en,first:dateKey(),last:dateKey(),next:dateKey(),chain:0,tests:0,right:0,
      skills:{},spoken:0,errors:0,fix:false,repairs:0,mastery:1};
  }
  return p.records[en];
}
function recordAnswer(s,correct,input) {
  const r=touchWord(s.list[s.i]), d=dayLog();
  const type=s.steps[s.j];
  const skill=r.skills[type] || (r.skills[type]={right:0,tests:0});
  r.tests++; d.tests++; skill.tests++; s.tests++;
  if (correct) {
    r.right++; d.right++; skill.right++; s.right++;
    s.combo++; s.best=Math.max(s.combo,s.best);
    p.best=Math.max(p.best,s.combo);
  } else {
    s.combo=0;
    if (!s.missed.includes(r.en)) s.missed.push(r.en);
    r.errors++; r.recent=type; r.answer=input; r.lastError=Date.now();
    r.fix=true; r.repairs=0; r.chain=0; r.next=dateKey();
    r.mastery=Math.max(1,r.mastery-1);
  }
}
function completeWord(s) {
  const r=touchWord(s.list[s.i]);
  r.last=dateKey();
  if (s.missed.includes(r.en)) return;
  r.mastery=Math.max(r.mastery, s.steps.includes('use') || s.steps.includes('order') ? 6 : 4);
  if (r.fix && ++r.repairs>=2) r.fix=false;
  if (s.review || r.chain>0) {
    r.chain=Math.min(4,r.chain+1);
    r.next=dateKey([0,1,3,7,15][r.chain]);
  }
}
function begin(id,list) {
  const review = !!list;
  const steps=review ? ['listen','spell'] : ['learn','listen','spell','speak'];
  if (p.grade>=3) steps.push(p.grade>=5?'order':'use');
  p.sessions[p.grade]={id,review,list:review?list:levels[id].list,steps,
    i:0,j:0,seconds:0,tests:0,right:0,combo:0,best:0,spoken:0,missed:[]};
  save();
}
function reward(s) {
  const accuracy = Math.round(s.right*100/Math.max(1,s.tests));
  const stars=accuracy>=90 && (s.review || s.spoken===s.list.length) ? 3 : accuracy>=80 ? 2 : 1;
  const coins=(s.review?4:10)+3*stars+Math.floor(s.best/3);
  const xp=s.right*3+s.spoken*2;
  let gain=0;
  if (!s.review) {
    const old=p.stars[s.id] || 0;
    gain=Math.max(stars-old,0);
    p.stars[s.id]=old+gain;
  }
  p.coins+=coins; p.xp+=xp;
  const result={...s,accuracy,stars,coins,xp,gain};
  delete p.sessions[p.grade];
  save();
  return result;
}
function stats() {
  const all=allRecords();
  const tests=all.reduce((n,r)=>n+r.tests,0);
  const right=all.reduce((n,r)=>n+r.right,0);
  return {studied:all.length,mastered:all.filter(r=>r.mastery>=4&&!r.fix).length,
    accuracy:tests?Math.round(right*100/tests)+'%':'—',streak:streak(),
    seconds:Object.values(p.days).reduce((n,d)=>n+d.seconds,0),errors:mistakes().length};
}
function exportData() {
  const json=JSON.stringify({version:1,date:dateKey(),summary:stats(),profile:p,
    vocabulary:allRecords().map(r=>words[r.en]),mistakes:mistakes()},null,2);
  if (window.Island) Island.exportReport(json);
  else {
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
    a.download='英语欢乐岛-'+p.name+'.json'; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
}
