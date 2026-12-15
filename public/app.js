/* Life OS front end. Reads /api/data (your Notion), writes through /api/action. */
(function(){
'use strict';
var MS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
var UKEY='lifeos-ui-v1',TKEY='lifeos-theme';
var nf=new Intl.NumberFormat('en-GB',{maximumFractionDigits:0});
var D=null,loadErr='',flash='',busy=false,PJ={},CL={},MI={},GO={},BZ={},IDX={},VL=null;
var UI=loadUI();

/* ---------- utils ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function eur(n){n=Number(n)||0;return (n<0?'\u2212':'')+'€'+nf.format(Math.abs(Math.round(n)));}
function pc(n){return Math.round(Number(n)||0)+'%';}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function sum(a){return a.reduce(function(x,y){return x+(Number(y)||0);},0);}
function avg(a){return a.length?sum(a)/a.length:0;}
function base(){var n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate());}
function parseD(iso){if(!iso)return null;var p=String(iso).slice(0,10).split('-').map(Number);if(p.length<3||isNaN(p[0]))return null;return new Date(p[0],p[1]-1,p[2]);}
function daysTo(iso){var t=parseD(iso);return t?Math.round((t-base())/864e5):null;}
function fmtDay(iso){var d=parseD(iso);return d?d.toLocaleDateString('en-GB',{weekday:'short'})+' '+d.getDate()+' '+MS[d.getMonth()]:'';}
function monthYear(iso){var d=parseD(iso);return d?MS[d.getMonth()]+' '+d.getFullYear():String(iso||'');}
function isoToday(){var d=base();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function p2(n){return String(n).padStart(2,'0');}
function localInput(iso){if(!iso)return '';if(!/T/.test(iso))return String(iso).slice(0,10)+'T09:00';var d=new Date(iso);if(isNaN(d))return '';return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())+'T'+p2(d.getHours())+':'+p2(d.getMinutes());}
function withOffset(local){if(!local)return '';var d=new Date(local);if(isNaN(d))return '';var o=-d.getTimezoneOffset(),a=Math.abs(o);return local.slice(0,16)+':00'+(o<0?'-':'+')+p2(Math.floor(a/60))+':'+p2(a%60);}
function hm(iso){if(!iso||!/T/.test(iso))return '';var d=new Date(iso);return p2(d.getHours())+':'+p2(d.getMinutes());}
function localDay(iso){if(!iso)return '';if(!/T/.test(iso))return String(iso).slice(0,10);var d=new Date(iso);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());}
function timeSaid(iso){var d=new Date(iso),h=d.getHours(),m=d.getMinutes(),ap=h<12?'a.m.':'p.m.';h=h%12||12;return h+(m?':'+p2(m):'')+' '+ap;}
function curKey(){return isoToday().slice(0,7);}
function monthKeys(n){var o=[],b=base();for(var i=n-1;i>=0;i--){var d=new Date(b.getFullYear(),b.getMonth()-i,1);o.push({k:d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'),l:MS[d.getMonth()]});}return o;}
function shownDate(v){if(v==null||v==='')return '';return /^\d{4}-\d{2}-\d{2}/.test(String(v))?monthYear(v):String(v);}
function loadUI(){var d={voice:true,incomeTarget:3000,profitGoal:1000,fx:0.92,calc:{mode:'store',visitors:4000,conv:2.2,aov:48,units:4,price:450,cProduct:14,cLabel:0.5,cPack:1.5,items:1,fees:3.2,ship:0,ads:900,fixed:120,growth:8}};
 try{var s=JSON.parse(localStorage.getItem(UKEY)||'null');if(s){for(var k in s)d[k]=s[k];}}catch(e){}
 if(d.calc.cProduct==null){d.calc.cProduct=14;d.calc.cLabel=0.5;d.calc.cPack=1.5;d.calc.items=1;delete d.calc.cogs;}return d;}
function saveUI(){try{localStorage.setItem(UKEY,JSON.stringify(UI));}catch(e){}}
function toast(msg,err){var t=document.getElementById('toast');t.innerHTML='<div class="toast'+(err?' err':'')+'" role="status">'+esc(msg)+'</div>';clearTimeout(toast._t);toast._t=setTimeout(function(){t.innerHTML='';},err?6000:2600);}

/* ---------- server ---------- */
function load(fresh){
 return fetch('/api/data'+(fresh?'?fresh=1':''),{cache:'no-store'}).then(function(r){
  if(r.status===401){location.href='/login';return null;}
  return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'Could not load your Notion');return j;});
 }).then(function(j){if(!j)return;D=j;loadErr='';index();render(true);autoBrief();})
 .catch(function(e){loadErr=e.message||'Could not load your Notion';render(true);});
}
function act(payload,okMsg){
 if(busy){toast('One moment, still saving the last change…');return Promise.resolve(false);}busy=true;toast('Saving to Notion…');
 return fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
 .then(function(r){if(r.status===401){location.href='/login';throw new Error('Signed out');}return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'Could not save');});})
 .then(function(){busy=false;toast(okMsg||'Saved to Notion');return load(true).then(function(){return true;});})
 .catch(function(e){busy=false;toast(e.message,true);return load(true).then(function(){return false;});});
}
function index(){PJ={};CL={};MI={};GO={};D.projects.forEach(function(p){PJ[p.id]=p;});D.clients.forEach(function(c){CL[c.id]=c;});D.milestones.forEach(function(m){MI[m.id]=m;});D.goals.forEach(function(g){GO[g.id]=g;});BZ={};IDX={};(D.businesses||[]).forEach(function(b){BZ[b.id]=b;});D.ideas.forEach(function(i){IDX[i.id]=i;});}

/* ---------- icons ---------- */
var IC={
clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
 wallet:'<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v10a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2z"/><circle cx="16.5" cy="14" r="1"/>',
 briefcase:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>',
 store:'<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 6 0 2.5 2.5 0 0 0 5 0"/><path d="M5 12v8h14v-8"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
 heart:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
 book:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/><path d="M9 7h6"/>',
 spark:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
 image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9"/><path d="M16 7l3 3"/>',
 users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6"/><path d="M18 14.8c2 .6 3.2 2.4 3.5 5.2"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
 euro:'<path d="M18 6.5A7 7 0 1 0 18 17.5"/><path d="M4 10h9M4 14h9"/>',
 list:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="M9 12h6M9 16h4"/>',
 trend:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
 piggy:'<path d="M5 11a7 6 0 0 1 12.5-3.5L20 7v4l-1.5 1.5V16h-3v-1.5h-5V16h-3v-3.2A4.6 4.6 0 0 1 5 11z"/><circle cx="15" cy="10" r=".7"/>',
 calc:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8"/><path d="M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 18h.01M12 18h.01"/>',
 send:'<path d="M4 12l16-8-6 16-3-7z"/>',
 moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
 chev:'<path d="M9 6l6 6-6 6"/>',
 bolt:'<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
 cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 bulb:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
 sliders:'<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
 refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
 out:'<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
 pen:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
 ext:'<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
 trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
 play:'<path d="M7 4.5v15l12-7.5z"/>',
 stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',
 vol:'<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
 mute:'<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>'
};
function icon(n,cls){return '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"'+(cls?' class="'+cls+'"':'')+'>'+IC[n]+'</svg>';}

/* ---------- derived numbers ---------- */
function isDone(t){return t.status==='Done';}
var PR={High:0,Medium:1,Low:2};
function openTasks(){return D.tasks.filter(function(t){return !isDone(t);}).map(function(t){return {t:t,d:daysTo(t.due)};})
 .sort(function(a,b){if(a.t.top3!==b.t.top3)return a.t.top3?-1:1;var da=a.d===null?9999:a.d,db=b.d===null?9999:b.d;if(da!==db)return da-db;return (PR[a.t.priority]??3)-(PR[b.t.priority]??3);});}
function projOf(t){var p=t.projectIds&&t.projectIds.length&&PJ[t.projectIds[0]];return p||null;}
function txInc(t){return t.income!=null?t.income:(t.type==='Income'?(t.eur||0):0);}
function txExp(t){return t.expense!=null?t.expense:(t.type==='Expense'?(t.eur||0):0);}
function txSav(t){return t.savings!=null?t.savings:(t.type==='Savings Deposit'?(t.eur||0):t.type==='Savings Withdrawal'?-(t.eur||0):0);}
function monthTx(k){return D.tx.filter(function(t){return t.date&&t.date.slice(0,7)===k;});}
function fin(){var m=monthTx(curKey()),inc=sum(m.map(txInc)),exp=sum(m.map(txExp)),sav=sum(m.map(txSav));
 return {inc:inc,exp:exp,sav:sav,left:Math.max(0,inc-exp-Math.max(sav,0)),rate:inc?sav/inc*100:0};}
function incomeSeries(){return monthKeys(6).map(function(m){return Math.round(sum(monthTx(m.k).map(txInc)));});}
function incomeSources(){var o={};monthTx(curKey()).forEach(function(t){var v=txInc(t);if(!v)return;var c=t.clientIds.length&&CL[t.clientIds[0]];var k=c?c.name:(t.category||'Other');o[k]=(o[k]||0)+v;});
 return Object.keys(o).map(function(k){return {k:k,v:o[k]};}).sort(function(a,b){return b.v-a.v;});}
function activeClients(){return D.clients.filter(function(c){return c.status==='Active';});}
// What actually reaches you per hour, in EUR: rate, minus the platform fee and the VAT charged on that fee, converted.
function fxOf(c){return c.currency==='EUR'||!c.rateToEur?1:c.rateToEur;}
function feeCut(c){return (c.fee||0)/100*(1+(c.feeVat||0)/100);}
function netRate(c){return c.rate?c.rate*(1-feeCut(c))*fxOf(c):0;}
function cExpected(c){var n=netRate(c);return n&&c.hoursPerWeek?n*c.hoursPerWeek*52/12:(c.expected||0);}
function rateNote(c){var cur=c.currency==='USD'?'$':'€',parts=[cur+c.rate+'/h'];if(c.fee)parts.push('minus '+c.fee+'% fee'+(c.feeVat?' and '+c.feeVat+'% VAT on it':''));if(fxOf(c)!==1)parts.push('in euros');return parts.join(', ');}
function hourlyRate(){var r=activeClients().map(netRate).filter(function(x){return x>0;});if(r.length)return avg(r);
 var h=0,v=0;D.tx.forEach(function(t){if(t.hours&&txInc(t)){h+=t.hours;v+=txInc(t);}});if(h)return v/h;
 r=activeClients().map(function(c){return c.avgRate||0;}).filter(function(x){return x>0;});return r.length?avg(r):0;}
function loggedRate(){var h=0,v=0;D.tx.forEach(function(t){if(t.hours&&txInc(t)&&t.category==='Freelance'){h+=t.hours;v+=txInc(t);}});return h?v/h:null;}
function rateExplain(r){var cs=activeClients().filter(function(c){return netRate(c)>0;}),o='';if(cs.length===1)o+='<p class="crumb" style="margin-top:8px">'+esc(rateNote(cs[0]))+' = '+eur2(r)+'/h.</p>';
 var lr=loggedRate();if(r&&lr&&Math.abs(lr-r)/r>0.08)o+='<p class="crumb">Your logged payments work out at '+eur2(lr)+'/h. If that looks low, check the hours on those income entries.</p>';return o;}
function eur2(n){return '€'+(Number(n)||0).toFixed(2);}
function incomeStats(){var f=fin(),b=base(),day=b.getDate(),dim=new Date(b.getFullYear(),b.getMonth()+1,0).getDate(),T=Number(UI.incomeTarget)||0;
 var proj=day>=3?f.inc/day*dim:f.inc,gap=Math.max(0,T-f.inc),wl=Math.max(1,Math.ceil((dim-day)/7)),ser=incomeSeries(),prev=ser[ser.length-2],rate=hourlyRate();
 var pl=D.plan,need=pl&&pl.reqIncome?pl.reqIncome:null;
 return {f:f,day:day,dim:dim,proj:proj,gap:gap,wl:wl,perWeek:gap/wl,prev:prev,delta:prev?(f.inc-prev)/prev*100:null,rate:rate,hoursNeeded:rate?gap/rate:null,pct:T?f.inc/T*100:0,onPace:T?proj>=T:true,cover:need?f.inc/need*100:null,expected:sum(activeClients().map(cExpected))};}
function planReady(){var p=D.plan;if(!p||!p.total)return null;return p.progress!=null?p.progress:(p.saved||0)/p.total*100;}
function goalPct(g){return g.type==='Annual'?(g.progress||g.subProgress||0):(g.progress||0);}
function topGoals(){var a=D.goals.filter(function(g){return g.type==='Annual'&&g.status!=='Achieved';});if(!a.length)a=D.goals.filter(function(g){return g.status==='Active';});return a.slice(0,4);}
function execPct(){return D.tasks.length?D.tasks.filter(isDone).length/D.tasks.length*100:0;}
function ideaScore(i){if(i.score!=null)return Math.round(i.score);var w=[[i.income,2],[i.fi,2],[i.simplicity,1],[i.lowCost,1],[i.lowTime,1],[i.market,1],[i.interest,1]],s=0,m=0;w.forEach(function(x){if(x[0]!=null){s+=x[0]*x[1];m+=5*x[1];}});return m?Math.round(s/m*100):0;}
function verdictOf(i){var s=ideaScore(i);if(i.verdict)return [i.verdict,/strong/i.test(i.verdict)?'good':/maybe/i.test(i.verdict)?'warn':'bad'];return s>=70?['Strong','good']:s>=50?['Maybe','warn']:['Park','bad'];}
function liveIdeas(){return D.ideas.filter(function(i){return i.status!=='Rejected';}).sort(function(a,b){return ideaScore(b)-ideaScore(a);});}

/* ---------- calculator ---------- */
function calcModel(c){var store=c.mode==='store';var orders=store?c.visitors*c.conv/100:c.units;var aov=store?c.aov:c.price;
 var unit=(c.cProduct||0)+(c.cLabel||0)+(c.cPack||0),perOrder=unit*(store?(c.items||1):1);
 var rev=orders*aov,cogs=orders*perOrder,fees=rev*c.fees/100,ship=store?orders*c.ship:0,net=rev-cogs-fees-ship-c.ads-c.fixed;
 var contrib=aov*(1-c.fees/100)-perOrder-(store?c.ship:0),beO=contrib>0?(c.ads+c.fixed)/contrib:null;
 return {unit:unit,perOrder:perOrder,cogsPct:aov?perOrder/aov*100:0,cProduct:orders*(c.cProduct||0)*(store?(c.items||1):1),cLabel:orders*(c.cLabel||0)*(store?(c.items||1):1),cPack:orders*(c.cPack||0)*(store?(c.items||1):1),orders:orders,aov:aov,rev:rev,cogs:cogs,fees:fees,ship:ship,net:net,contrib:contrib,beO:beO,margin:rev?net/rev*100:0,roas:c.ads?rev/c.ads:null,cac:(orders&&c.ads)?c.ads/orders:null};}
function calcSeries(c,m){var s=[];for(var i=0;i<12;i++){var o=m.orders*Math.pow(1+c.growth/100,i);s.push({rev:o*m.aov,net:o*m.contrib-c.ads-c.fixed});}return s;}
function withC(c,patch){var o={},k;for(k in c)o[k]=c[k];for(k in patch)o[k]=patch[k];return o;}

/* ---------- charts ---------- */
function fmtK(v){var a=Math.abs(v);return a>=1000?(v/1000).toFixed(a%1000?1:0)+'k':String(Math.round(v));}
function barChart(vals,labels,target,avgv){
 var W=380,H=200,pl=40,pr=8,pt=22,pb=26;var mx=Math.max(1000,Math.ceil(Math.max.apply(null,vals.concat([target||0]))/1000)*1000);
 var n=mx/1000;if(n>5){mx=Math.ceil(mx/2000)*2000;n=mx/2000;}
 var iw=W-pl-pr,ih=H-pt-pb,step=iw/vals.length,bw=step*.56,g='',i;
 for(i=0;i<=n;i++){var v=mx*i/n,y=pt+ih-ih*i/n;g+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+y+'" y2="'+y+'" class="grid"/><text x="'+(pl-6)+'" y="'+(y+3.5)+'" text-anchor="end" class="ax">'+fmtK(v)+'</text>';}
 vals.forEach(function(v,i){var h=ih*v/mx,x=pl+step*i+(step-bw)/2,y=pt+ih-h,cur=i===vals.length-1;
  g+='<rect x="'+x+'" y="'+y+'" width="'+bw+'" height="'+Math.max(h,1)+'" rx="5" class="'+(cur?'bar-c':'bar-o')+'"/><text x="'+(x+bw/2)+'" y="'+(H-8)+'" text-anchor="middle" class="ax">'+esc(labels[i])+'</text>';
  if(cur)g+='<text x="'+(x+bw/2)+'" y="'+(y-6)+'" text-anchor="middle" class="ax" style="font-weight:600;fill:var(--accent)">€'+fmtK(Math.round(v))+'</text>';});
 if(avgv){var ay=pt+ih-ih*avgv/mx;g+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+ay+'" y2="'+ay+'" class="aline"/>';}
 if(target){var ty=pt+ih-ih*target/mx;g+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+ty+'" y2="'+ty+'" class="tline"/><text x="'+(W-pr)+'" y="'+(ty-5)+'" text-anchor="end" class="ax">Target €'+fmtK(target)+'</text>';}
 return '<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Income for the last six months against the monthly target">'+g+'</svg>';}
function calcChart(s){
 var W=440,H=214,pl=44,pr=8,pt=14,pb=26,i;
 var mxv=Math.max(1000,Math.max.apply(null,s.map(function(x){return x.rev;}))),mnv=Math.min(0,Math.min.apply(null,s.map(function(x){return x.net;})));
 mxv=Math.ceil(mxv/500)*500;if(mnv<0)mnv=Math.floor(mnv/500)*500;
 var rng=mxv-mnv,iw=W-pl-pr,ih=H-pt-pb,step=iw/12,bw=step*.62;function Y(v){return pt+ih*(1-(v-mnv)/rng);}
 var g='';for(i=0;i<=4;i++){var v=mnv+rng*i/4,y=Y(v);g+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+y+'" y2="'+y+'" class="grid"/><text x="'+(pl-6)+'" y="'+(y+3.5)+'" text-anchor="end" class="ax">'+fmtK(Math.round(v/100)*100)+'</text>';}
 s.forEach(function(d,i){var x=pl+step*i+(step-bw)/2,y0=Y(0);g+='<rect x="'+x+'" y="'+Y(d.rev)+'" width="'+bw+'" height="'+Math.max(y0-Y(d.rev),1)+'" rx="3" class="bar-o"/>';
  var ny=d.net>=0?Y(d.net):y0,nh=Math.max(Math.abs(Y(d.net)-y0),1);g+='<rect x="'+(x+bw*.2)+'" y="'+ny+'" width="'+(bw*.6)+'" height="'+nh+'" rx="2" class="'+(d.net>=0?'bar-c':'bar-n')+'"/><text x="'+(x+bw/2)+'" y="'+(H-8)+'" text-anchor="middle" class="ax">'+(i+1)+'</text>';});
 g+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(0)+'" y2="'+Y(0)+'" class="aline"/>';
 return '<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Twelve month revenue and profit projection">'+g+'</svg>';}
function donut(parts,top,bottom){var r=52,C=2*Math.PI*r,off=0,tot=sum(parts.map(function(p){return p.v;}))||1;
 var segs='<circle cx="70" cy="70" r="'+r+'" fill="none" style="stroke:var(--line)" stroke-width="14"/>';
 parts.forEach(function(p){if(p.v<=0)return;var len=Math.max(C*p.v/tot-2,1);segs+='<circle cx="70" cy="70" r="'+r+'" fill="none" style="stroke:'+p.c+'" stroke-width="14" stroke-dasharray="'+len+' '+(C-len)+'" stroke-dashoffset="'+(-off)+'" transform="rotate(-90 70 70)"/>';off+=C*p.v/tot;});
 return '<svg viewBox="0 0 140 140" role="img" aria-label="'+esc(bottom)+'">'+segs+'<text x="70" y="68" text-anchor="middle" class="ring-t">'+esc(top)+'</text><text x="70" y="84" text-anchor="middle" class="ax">'+esc(bottom)+'</text></svg>';}
function ring(p,size){size=size||84;p=clamp(Number(p)||0,0,100);var r=size/2-7,C=2*Math.PI*r,c=size/2;
 return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 '+size+' '+size+'" role="img" aria-label="'+Math.round(p)+' percent"><circle class="ring-bg" cx="'+c+'" cy="'+c+'" r="'+r+'" stroke-width="6"/><circle class="ring-fg" cx="'+c+'" cy="'+c+'" r="'+r+'" stroke-width="6" stroke-dasharray="'+(C*p/100)+' '+C+'" transform="rotate(-90 '+c+' '+c+')"/><text x="'+c+'" y="'+(c+5)+'" text-anchor="middle" class="ring-t" style="font-size:'+(size<64?11:size<90?14:size<120?17:26)+'px">'+Math.round(p)+'%</text></svg>';}
var PAL=['var(--p500)','var(--p400)','var(--p700)','var(--p100)','var(--accent2)'];

/* ---------- navigation ---------- */
var NAV=[
 {g:'Today',id:'dashboard',l:'Overview',i:'grid'},
 {g:'Priorities',id:'financial',l:'Financial Independence',i:'wallet'},
 {id:'freelance',l:'Freelance Career',i:'briefcase'},
 {id:'goals',l:'Goals & Projects',i:'target'},
 {g:'Build and grow',id:'business',l:'Business & Ideas',i:'store'},
 {id:'learning',l:'Learning & Knowledge',i:'book'},
 {id:'ai',l:'AI & Strategy Library',i:'spark'},
 {id:'vision',l:'Vision Board',i:'image'},
 {g:'Life and rhythm',id:'personal',l:'Personal Life',i:'heart'},
 {id:'resources',l:'Resources & Admin',i:'folder'}
];
function route(){var h=(location.hash||'').replace('#','');return NAV.some(function(n){return n.id===h;})?h:'dashboard';}
function sideHTML(r){var h='<div class="brand"><div class="mono">L</div><div><b>LIFE OS</b><span>Personal and business</span></div></div><nav class="nav" aria-label="Areas">';
 NAV.forEach(function(n){if(n.g)h+='<h6>'+n.g+'</h6>';h+='<a href="#'+n.id+'" class="'+(n.id===r?'on':'')+'"'+(n.id===r?' aria-current="page"':'')+'>'+icon(n.i)+n.l+(n.soon?'<span class="soon">next</span>':'')+'</a>';});
 return h+'</nav><div class="sidefoot"><b>Discipline today, freedom tomorrow.</b>Priorities: own space, income, steady execution.<form method="post" action="/api/logout" style="margin-top:10px"><button class="tbtn" type="submit">'+icon('out')+'Sign out</button></form></div>';}
function curTheme(){var a=document.documentElement.getAttribute('data-theme');if(a)return a;try{return matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}catch(e){return 'light';}}
function topbar(){var dark=curTheme()==='dark',t=D&&D.loadedAt?new Date(D.loadedAt):null;
 return '<div class="top"><span class="hud">'+new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})+'</span><span class="live"><i style="background:var(--good);box-shadow:0 0 10px var(--good)"></i>'+(t?'Live from Notion · updated '+t.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'Connecting to Notion')+'</span><span class="sp"></span>'+timerPill()+'<button class="tbtn" data-act="refresh">'+icon('refresh')+'Refresh</button><button class="tbtn" data-act="settings">'+icon('sliders')+'Targets</button><button class="tbtn" data-act="theme" aria-label="Switch to '+(dark?'light':'dark')+' mode">'+icon(dark?'sun':'moon')+(dark?'Light':'Dark')+'</button></div>';}

/* ---------- shared pieces ---------- */
function ed(e,id,label){return '<button type="button" class="lnk" data-act="edit" data-e="'+e+'" data-id="'+id+'" title="Edit">'+esc(label)+icon('pen','pn')+'</button>';}
function lk(u){return u?' <a class="link xl" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer" aria-label="Open link">'+icon('ext')+'</a>':'';}
function src(t){return '<span class="src" title="Data from this Notion database">Notion · '+t+'</span>';}
function kv(k,v,cls){return '<div class="kv'+(cls?' '+cls:'')+'"><span>'+k+'</span><b>'+v+'</b></div>';}
function kpi(i,l,v,s,cls){return '<div class="kpi"><div class="ico">'+icon(i)+'</div><div style="min-width:0"><small>'+l+'</small><strong>'+v+'</strong><em class="'+(cls||'')+'">'+s+'</em></div></div>';}
function dueChip(d){if(d===null)return '<span class="chip">No date</span>';if(d<0)return '<span class="chip bad">'+(-d)+'d overdue</span>';if(d===0)return '<span class="chip hot">Today</span>';if(d===1)return '<span class="chip">Tomorrow</span>';var b=base();b.setDate(b.getDate()+d);return '<span class="chip">'+b.toLocaleDateString('en-GB',{weekday:'short'})+' '+b.getDate()+' '+MS[b.getMonth()]+'</span>';}
function taskRow(t,showProj){var done=isDone(t),p=projOf(t),d=daysTo(t.due);
 return '<div class="row'+(done?' done':'')+'"><button class="chk'+(done?' on':'')+'" data-act="toggle" data-id="'+t.id+'" aria-pressed="'+done+'" aria-label="Mark done: '+esc(t.title)+'">'+icon('check')+'</button><div class="t"><b>'+ed('task',t.id,t.title)+'</b>'+(showProj?'<small>'+(t.top3?'Top 3 today · ':'')+esc(p?p.name:((t.clientIds&&t.clientIds[0]&&CL[t.clientIds[0]])?CL[t.clientIds[0]].name:(t.area||'No project')))+'</small>':'')+'</div>'+(done?'<span class="chip good">Done</span>':dueChip(d))+'</div>';}
function clientTime(c){var mine=function(t){return t.clientIds.indexOf(c.id)>=0;},wk=sum(timeIn(monday()).filter(mine).map(function(t){return t.hours;})),mo=sum(timeIn(curKey()+'-01').filter(mine).map(function(t){return t.hours;})),rt=runningTimer(),run=rt&&mine(rt);
 if(!wk&&!mo&&!run)return '';var n=netRate(c);
 return '<div class="ctime">'+icon('clock')+'<span><b>'+hrs(wk)+'</b> this week · <b>'+hrs(mo)+'</b> this month'+(n&&mo?' · about '+eur(mo*n)+' earned':'')+'</span>'+(run?'<span class="chip hot" data-tick="'+tStart(rt)+'">'+clockTxt(Date.now()-tStart(rt))+'</span>':'')+'</div>';}
function clientTasks(c){var ts=D.tasks.filter(function(t){return (t.clientIds||[]).indexOf(c.id)>=0;}).sort(function(a,b){return (isDone(a)-isDone(b))||((a.due||'9')<(b.due||'9')?-1:1);});var open=ts.filter(function(t){return !isDone(t);});
 return '<div class="ctasks"><div class="ctl"><span>Tasks'+(open.length?' · '+open.length+' open':'')+'</span><button class="link" data-act="new" data-kind="task" data-pre="client:'+c.id+'">'+icon('plus')+'Add task</button></div>'+ts.filter(function(t,i){return !isDone(t)||i<open.length+2;}).slice(0,8).map(function(t){return taskRow(t,false);}).join('')+'</div>';}
function emptyMsg(s){return '<p class="note" style="margin:0">'+s+'</p>';}
function projectRows(list){if(!list.length)return emptyMsg('No projects yet. Add one with New project.');
 return list.map(function(p){var v=p.progress||0,m=p.milestoneIds.length&&MI[p.milestoneIds[0]];return '<div class="prow"><div class="n"><b>'+ed('project',p.id,p.name)+'</b><small>'+esc(m?m.title:(p.area||'Not linked to a milestone'))+'</small></div><span class="chip '+(p.status==='Active'?'good':p.status==='Blocked'?'bad':'')+'">'+esc(p.status||'Planning')+'</span><div class="bar"><i style="width:'+clamp(v,0,100)+'%"></i></div><div class="pc">'+pc(v)+'</div></div>';}).join('');}
function spendDonut(f){var parts=[{v:f.exp,c:'var(--p700)'},{v:Math.max(f.sav,0),c:'var(--p500)'},{v:f.left,c:'var(--p100)'}];
 return '<div class="donut">'+donut(parts,eur(f.inc-f.exp),'after spending')+'<div class="legend"><div><i style="background:var(--p700)"></i>Spent<b>'+eur(f.exp)+'</b></div><div><i style="background:var(--p500)"></i>Saved<b>'+eur(f.sav)+'</b></div><div><i style="background:var(--p100)"></i>Left over<b>'+eur(f.left)+'</b></div></div></div>';}
function ideaRow(i){var s=ideaScore(i),v=verdictOf(i);return '<div class="prow"><div class="n"><b>'+ed('idea',i.id,i.name)+'</b><small>'+esc(i.model||'Idea')+' · '+esc(i.status||'Captured')+(i.revenue!=null?' · '+eur(i.revenue)+' / month':'')+'</small></div><span class="chip '+v[1]+'">'+esc(v[0])+'</span><div class="bar"><i style="width:'+s+'%"></i></div><div class="pc">'+s+'</div></div>';}

function incomeCommand(){var st=incomeStats(),s2=incomeSources(),T=Number(UI.incomeTarget)||0;
 var parts=s2.slice(0,5).map(function(s,i){return {v:s.v,c:PAL[i%PAL.length]};});
 var h='<div class="card c12"><div class="ch"><h2>Income command</h2>'+src('Transactions · Clients')+'</div><div class="inc3">';
 h+='<div class="gauge">'+ring(st.pct,150)+'<div class="t1">'+eur(st.f.inc)+'</div><div class="t2">of '+eur(T)+' this month · <button class="link" style="background:none;border:0;padding:0" data-act="settings">change target</button></div>'
  +'<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:4px"><span class="chip '+(st.onPace?'good':'warn')+'">'+(st.onPace?'On pace':'Behind pace')+'</span><span class="chip">Pace '+eur(st.proj)+'</span></div>'
  +'<div class="pb" style="width:100%;text-align:left"><div class="l"><span>Target progress</span><b>'+pc(st.pct)+'</b></div><div class="bar"><i style="width:'+clamp(st.pct,0,100)+'%"></i></div>'
  +(st.cover!==null?'<div class="l" style="margin-top:6px"><span>Covers the income your move needs</span><b>'+pc(st.cover)+'</b></div><div class="bar"><i style="width:'+clamp(st.cover,0,100)+'%"></i></div>':'<p class="hint">Fill in the Moving-Out Plan to see how much of the income your move needs you already earn.</p>')+'</div></div>';
 h+='<div><div class="sub">Last six months'+(st.delta!==null&&isFinite(st.delta)?' <span style="text-transform:none;letter-spacing:0;font-weight:500;color:var(--muted)"> · '+(st.delta>=0?'up ':'down ')+Math.abs(Math.round(st.delta))+'% on last month</span>':'')+'</div>'+barChart(incomeSeries(),monthKeys(6).map(function(m){return m.l;}),T,avg(incomeSeries().slice(0,5).filter(function(x){return x>0;})))+'</div>';
 h+='<div><div class="sub">Where it comes from</div>'+(parts.length?'<div class="donut">'+donut(parts,eur(st.f.inc),'this month')+'<div class="legend">'+s2.slice(0,5).map(function(s,i){return '<div><i style="background:'+PAL[i%PAL.length]+'"></i>'+esc(s.k)+'<b>'+eur(s.v)+'</b></div>';}).join('')+'</div></div>':emptyMsg('No income logged this month yet. Add it with Income.'))
  +'<div class="sub">To reach the target</div>'+kv('Still to earn',eur(st.gap))+kv('Per week, '+st.wl+' week'+(st.wl>1?'s':'')+' left',eur(st.perWeek))+kv('Billable hours'+(st.rate?' at '+eur2(st.rate)+'/h you keep':''),st.hoursNeeded===null?'Log hours on income to see this':(Math.ceil(st.hoursNeeded)+' h'))+rateExplain(st.rate)+'</div>';
 return h+'</div></div>';}

/* ---------- ventures: businesses and business ideas, with what is linked to them ---------- */
function ventureList(){if(VL)return VL;var o=[];
 (D.businesses||[]).forEach(function(b){o.push({kind:'business',id:b.id,name:b.name,status:b.status||'Idea',total:b.revenueTotal,live:b.status==='Active'||b.status==='Validation',rank:b.status==='Active'?0:b.status==='Validation'?1:5});});
 D.ideas.forEach(function(i){o.push({kind:'idea',id:i.id,name:i.name,status:i.status||'Captured',total:i.revenueTotal,live:i.status==='Pursuing'||i.status==='Testing',rank:i.status==='Pursuing'?2:i.status==='Testing'?3:6});});
 VL=o.map(ventureStats);return VL;}
function ventureStats(v){
 function has(x){var a=(v.kind==='business'?x.businessIds:x.ideaIds)||[];return a.indexOf(v.id)>=0;}
 var projects=D.projects.filter(has),pids={};projects.forEach(function(p){pids[p.id]=1;});
 var tasks=D.tasks.filter(function(t){return has(t)||t.projectIds.some(function(id){return pids[id];});});
 var month=sum(monthTx(curKey()).filter(has).map(txInc));
 // Revenue to date comes from Notion's roll-up; the app falls back to the last six months it has loaded.
 var total=v.total!=null?v.total:sum(D.tx.filter(has).map(txInc));
 var milestones=D.milestones.filter(has),net=sum(D.tx.filter(has).map(function(t){return txInc(t)-txExp(t);}));
 v.rev=milestones.filter(function(m){return m.revTarget>0;}).map(function(m){var cur=m.revMeasure==='Total revenue'?total:m.revMeasure==='Net profit'?net:month;return {m:m,cur:cur,pct:m.status==='Done'?100:clamp(cur/m.revTarget*100,0,100)};});
 v.projects=projects;v.tasks=tasks;v.open=tasks.filter(function(t){return !isDone(t);});v.goals=D.goals.filter(has);v.milestones=milestones;v.month=month;v.total=total;
 v.taskPct=tasks.length?(tasks.length-v.open.length)/tasks.length*100:null;
 v.links=projects.length+tasks.length+v.goals.length+milestones.length;
 return v;}
function currentVenture(){var l=ventureList().filter(function(v){return v.live;}).sort(function(a,b){return a.rank-b.rank||b.links-a.links;});return l[0]||null;}
function msRevenue(m){if(!(m.revTarget>0))return null;var v=ventureList().find(function(x){return (m.businessIds||[]).indexOf(x.id)>=0||(m.ideaIds||[]).indexOf(x.id)>=0;});return v?v.rev.find(function(x){return x.m.id===m.id;}):msMoney(m);}
function ventureStrip(card){var cv=currentVenture();
 if(!cv)return card('business','Business in progress','None yet','mark a business Active or an idea Pursuing','<span class="chip">Business & Ideas</span>',0);
 var vr=cv.rev.find(function(x){return x.m.status!=='Done';});
 return card('business','Business in progress','<span class="vname">'+esc(cv.name)+'</span>',vr?eur(vr.cur)+' of '+eur(vr.m.revTarget)+(vr.m.revMeasure==='Total revenue'?' revenue':' this month'):cv.open.length+' open task'+(cv.open.length===1?'':'s')+' · '+eur(cv.month)+' this month','<span class="chip good">'+esc(cv.status)+'</span>',vr?vr.pct:(cv.taskPct||0));}
function byDue(a,b){var x=a.d===null?1e9:a.d,y=b.d===null?1e9:b.d;return x-y;}
function ventureCard(v){var isB=v.kind==='business';
 var h='<div class="cc venture'+(v.live?' vlive':'')+'"><div class="top2"><div style="min-width:0"><small class="vk">'+(isB?'Business':'Business idea')+'</small><b class="nm">'+ed(v.kind,v.id,v.name)+'</b></div><span class="chip '+(v.live?'good':'')+'">'+esc(v.status)+'</span></div>';
 h+='<div>'+kv('Revenue this month',eur(v.month))+kv('Revenue to date',eur(v.total))+kv('Tasks done',v.tasks.length?(v.tasks.length-v.open.length)+' of '+v.tasks.length:'None linked')+'</div>';
 if(v.rev.length)h+='<div class="sub">Revenue milestones</div>'+v.rev.map(function(x){return '<div class="pb"><div class="l"><span>'+ed('milestone',x.m.id,x.m.title)+'</span><b>'+eur(x.cur)+' / '+eur(x.m.revTarget)+'</b></div><div class="bar"><i style="width:'+x.pct+'%"></i></div><small class="hint">'+(x.m.revMeasure==='Total revenue'?'Total revenue':'Monthly revenue')+(x.m.target?' · by '+esc(fmtDay(x.m.target)):'')+(x.m.status==='Done'?' · reached':'')+'</small></div>';}).join('');
 var other=v.milestones.filter(function(m){return !(m.revTarget>0);});
 if(v.goals.length||other.length)h+='<div class="sub">Goals and milestones</div>'+v.goals.map(function(g){return kv(ed('goal',g.id,g.title),pc(goalPct(g)));}).join('')+other.map(function(m){return kv(ed('milestone',m.id,m.title),pc(m.progress));}).join('');
 if(v.projects.length)h+='<div class="sub">Projects</div>'+projectRows(v.projects);
 if(v.open.length)h+='<div class="sub">Next tasks</div><div class="rows">'+v.open.map(function(t){return {t:t,d:daysTo(t.due)};}).sort(byDue).slice(0,4).map(function(x){return taskRow(x.t,false);}).join('')+'</div>';
 if(!v.links)h+='<p class="hint">Nothing linked yet. Open a task, project, goal or milestone and choose this '+(isB?'business':'idea')+'.</p>';
 return h+'</div>';}
function venturesSection(){var vs=ventureList().filter(function(v){return v.live||v.links;}).sort(function(a,b){return a.rank-b.rank||b.links-a.links;});
 return '<div class="card c12"><div class="ch"><h2>Ventures in motion</h2>'+src('Businesses · Business Ideas')+'</div><p class="hint" style="margin:0 0 14px">Active businesses and ideas you are testing or pursuing, with every goal, revenue milestone, project and task linked to them.</p>'
  +(vs.length?'<div class="board vboard">'+vs.map(ventureCard).join('')+'</div>':emptyMsg('Nothing in motion yet. Add a business, or set an idea to Testing or Pursuing.'))+'</div>';}

/* ---------- views ---------- */
function priorityStrip(){var f=fin(),st=incomeStats(),ex=execPct(),pr=planReady(),pl=D.plan;
 function card(href,lbl,val,sb,chip,p){return '<a class="card pcard" href="#'+href+'"><div><div class="lbl">'+lbl+'</div><div class="val">'+val+'</div><div class="sb">'+sb+'</div>'+chip+'</div>'+ring(p,74)+'</a>';}
 var needS=pl&&pl.reqSavings;
 return '<div class="hudrow">'
  +card('financial','Financial independence',pc(f.rate),'savings rate this month','<span class="chip '+(f.rate>=20?'good':'warn')+'">'+(f.rate>=20?'On track':'Below 20%')+'</span>',f.rate)
  +card('financial','Own living space',pr===null?'Not set':pc(pr),pl&&pl.projected?'ready '+esc(shownDate(pl.projected)):'fill in the Moving-Out Plan',needS?'<span class="chip '+(f.sav>=needS?'good':'warn')+'">'+(f.sav>=needS?'Saved enough this month':'Needs '+eur(needS)+' / month')+'</span>':'<span class="chip">Plan</span>',pr||0)
  +ventureStrip(card)
  +goalStrip(card,ex)+'</div>';}
function goalStrip(card,ex){var g=moneyGoals()[0],gm=goalMoney(g);
 if(!gm)return card('goals','Execution',pc(ex),'of all tasks done','<span class="chip">'+openTasks().length+' open</span>',ex);
 return card('goals',esc(g.type?g.type+' goal':'Goal'),'<span class="'+(gm.net<0?'neg':'')+'">'+eur(gm.net)+'</span>','of '+eur(gm.T)+(gm.left!=null&&gm.left>=0?' · '+gm.left+' days left':''),gm.gap>0&&gm.perDay!=null?'<span class="chip '+(gm.ahead!=null&&gm.ahead>=0?'good':'warn')+'">'+eur(gm.perDay)+' / day needed</span>':paceText(gm),gm.pct);}
/* ---------- hologram assistant: spoken morning briefing ---------- */
function whenSaid(d,iso){if(d===null)return 'no deadline';if(d<0)return 'overdue by '+(-d)+' day'+(d===-1?'':'s');if(d===0)return 'due today';if(d===1)return 'due tomorrow';var t=parseD(iso);return 'due '+t.toLocaleDateString('en-GB',{weekday:'long'})+' the '+t.getDate()+ordinal(t.getDate());}
function ordinal(n){var v=n%100;if(v>=11&&v<=13)return 'th';return ['th','st','nd','rd'][n%10]||'th';}
function euroSaid(n){return nf.format(Math.round(Number(n)||0))+' euros';}
function briefing(){var hr=new Date().getHours(),greet=hr<12?'Good morning':hr<18?'Good afternoon':'Good evening';
 var open=openTasks(),od=open.filter(function(x){return x.d!==null&&x.d<0;});
 var list=open.filter(function(x){return (x.d!==null&&x.d<=7)||x.t.top3;}).slice(0,7);
 var now=new Date(),day=now.toLocaleDateString('en-GB',{weekday:'long'})+' the '+now.getDate()+ordinal(now.getDate())+' of '+now.toLocaleDateString('en-GB',{month:'long'});
 var say=greet+', Carole. Today is '+day+'. ';
 var td=isoToday(),ap=(D.appts||[]).filter(function(a){return localDay(a.start)===td&&(!a.timed||new Date(a.end||a.start).getTime()>=Date.now());});
 if(ap.length){say+='You have '+ap.length+' appointment'+(ap.length>1?'s':'')+' today. ';ap.forEach(function(a){say+=(a.timed?'At '+timeSaid(a.start)+', ':'')+a.title.replace(/[.!?]+$/,'')+(a.with?' with '+a.with:'')+(a.type==='Business'?', for business':'')+'. ';});}
 if(list.length){say+='You have '+list.length+' task'+(list.length>1?'s':'')+' coming up. ';list.forEach(function(x){say+=x.t.title.replace(/[.!?]+$/,'')+', '+whenSaid(x.d,x.t.due)+'. ';});}
 else say+=open.length?'Nothing is due this week. Your next open task is '+open[0].t.title+'. ':'Your task list is clear. ';
 if(od.length)say+='Heads up: '+od.length+' task'+(od.length>1?'s are':' is')+' overdue. ';
 var bg=moneyGoals()[0],bm=goalMoney(bg);if(bm&&bm.gap>0&&bm.left>0)say+='For '+bg.title.replace(/[.!?]+$/,'')+', you are at '+euroSaid(bm.net)+' of '+euroSaid(bm.T)+', with '+bm.left+' days left. That is about '+euroSaid(bm.perDay)+' a day. ';
 var cv=currentVenture();if(cv){var vr=cv.rev.find(function(x){return x.m.status!=='Done';});say+='Your business in progress is '+cv.name+'. ';if(vr)say+='You are at '+euroSaid(vr.cur)+' of your '+euroSaid(vr.m.revTarget)+' milestone. ';}
 say+='Let\'s make it a beautiful day.';
 var apH=ap.length?'<ul class="tl ap">'+ap.map(function(a){return '<li><b>'+ed('appt',a.id,a.title)+'</b><span class="chip '+(a.type==='Business'?'biz':'pers')+'">'+(a.timed?hm(a.start):'Today')+'</span></li>';}).join('')+'</ul>':'';
 var html=apH+(list.length?'<ul class="tl">'+list.map(function(x){return '<li><b>'+ed('task',x.t.id,x.t.title)+'</b>'+dueChip(x.d)+'</li>';}).join('')+'</ul>':emptyMsg(open.length?'Nothing due this week. Next up: '+esc(open[0].t.title)+'.':'Your task list is clear.'));
 var sub=(ap.length?ap.length+' appointment'+(ap.length>1?'s':'')+' today · ':'')+(list.length?list.length+' task'+(list.length>1?'s':'')+' on your radar'+(od.length?', '+od.length+' overdue':''):'A calm day ahead');
 return {greet:greet,sub:sub,html:html,say:say};}
var HOLO_OK=false,speaking=false,VOICE=null,BKEY='lifeos-briefed',briefPending=true;
function holoCard(){var b=briefing(),on=UI.voice!==false;
 return '<div class="card assist holo'+(HOLO_OK?' hasimg':'')+(speaking?' talking':'')+'" id="holo"><div class="tag">Life OS · your assistant</div>'
  +'<div class="holostage" aria-hidden="true"><div class="beam"></div><div class="orbwrap orb holofall"><i class="r1"></i><i class="r2"></i><i class="r3"></i><i class="r4"></i><i class="core"></i></div><img class="holoimg" src="/hologram.png" alt=""><div class="scan"></div><div class="pad"><i></i><i></i><i></i></div></div>'
  +'<div class="hello">'+esc(b.greet)+',<span>Carole</span></div><p class="q">'+esc(b.sub)+'</p>'
  +'<div class="wave" aria-hidden="true">'+waveHTML()+'</div>'
  +'<div class="brief" aria-live="polite">'+b.html+'</div>'
  +'<div class="holoacts"><button type="button" class="btn pri" data-act="speak">'+speakLabel()+'</button><button type="button" class="btn" data-act="voice" aria-pressed="'+on+'" title="Greet me aloud the first time I open Life OS each day">'+icon(on?'vol':'mute')+(on?'Morning voice on':'Morning voice off')+'</button></div></div>';}
function speakLabel(){return icon(speaking?'stop':'play')+(speaking?'Stop':'Play my briefing');}
function pickVoice(){if(!('speechSynthesis' in window))return null;var vs=speechSynthesis.getVoices();if(!vs.length)return null;
 // A calm British female voice, the closest built-in match to a female Jarvis.
 var pref=['Microsoft Sonia Online','Microsoft Libby Online','Microsoft Maisie Online','Google UK English Female','Serena','Kate','Stephanie','Martha','Microsoft Hazel','Microsoft Susan'];
 for(var i=0;i<pref.length;i++){for(var j=0;j<vs.length;j++){if(vs[j].name.indexOf(pref[i])===0)return vs[j];}}
 var gb=vs.filter(function(x){return /^en[-_]GB/i.test(x.lang);});
 return gb.find(function(x){return /female|sonia|libby|maisie|hazel|susan|kate|serena|stephanie|martha|amy|emma|olivia/i.test(x.name);})||gb[0]||vs.find(function(x){return /^en/i.test(x.lang)&&/female|samantha|zira|aria|jenny/i.test(x.name);})||vs.find(function(x){return /^en/i.test(x.lang);})||null;}
if('speechSynthesis' in window){VOICE=pickVoice();speechSynthesis.onvoiceschanged=function(){VOICE=pickVoice();};}
function setTalking(on){speaking=on;var c=document.getElementById('holo');if(!c)return;c.classList.toggle('talking',on);var b=c.querySelector('[data-act="speak"]');if(b)b.innerHTML=speakLabel();}
function stopTalk(){if('speechSynthesis' in window)speechSynthesis.cancel();setTalking(false);}
// onStart runs once the browser really starts talking (it refuses before the first tap or click).
function speak(text,onStart){if(!('speechSynthesis' in window)){toast('This browser cannot speak. Try Chrome, Edge or Safari.',true);return;}
 speechSynthesis.cancel();VOICE=VOICE||pickVoice();
 var parts=String(text).match(/[^.!?]+[.!?]*/g)||[text];
 parts.forEach(function(p,i){var u=new SpeechSynthesisUtterance(p.trim());if(VOICE){u.voice=VOICE;u.lang=VOICE.lang;}else u.lang='en-GB';u.rate=1;u.pitch=1.08;
  if(i===0)u.onstart=function(){setTalking(true);if(onStart)onStart();};
  if(i===parts.length-1)u.onend=function(){setTalking(false);};
  u.onerror=function(){if(i===parts.length-1||!speaking)setTalking(false);};
  speechSynthesis.speak(u);});}
function briefedToday(){try{return localStorage.getItem(BKEY)===isoToday();}catch(e){return false;}}
function autoBrief(){if(!briefPending||UI.voice===false||!D||route()!=='dashboard'||briefedToday())return;
 speak(briefing().say,function(){briefPending=false;try{localStorage.setItem(BKEY,isoToday());}catch(e){}});}
function waveHTML(){var h='';for(var i=0;i<34;i++){var hh=(.35+.65*Math.abs(Math.sin(i*1.7)*Math.cos(i*.6))).toFixed(2);h+='<i style="--i:'+i+';--h:'+hh+'"></i>';}return h;}
function comingUp(){var o=[];
 D.projects.forEach(function(p){if(p.deadline&&p.status!=='Done'){var d=daysTo(p.deadline);if(d!==null&&d>=-7&&d<=45)o.push({d:d,iso:p.deadline,t:p.name,k:'Project deadline',e:'project',id:p.id});}});
 D.milestones.forEach(function(m){if(m.target&&m.status!=='Done'){var d=daysTo(m.target);if(d!==null&&d>=-7&&d<=60)o.push({d:d,iso:m.target,t:m.title,k:'Milestone',e:'milestone',id:m.id});}});
 D.goals.forEach(function(g){if(g.target&&g.status!=='Achieved'){var d=daysTo(g.target);if(d!==null&&d>=0&&d<=90)o.push({d:d,iso:g.target,t:g.title,k:(g.type||'Goal')+' goal',e:'goal',id:g.id});}});
 D.tasks.forEach(function(t){if(!isDone(t)&&t.due){var d=daysTo(t.due);if(d!==null&&d>=2&&d<=14)o.push({d:d,iso:t.due,t:t.title,k:'Task',e:'task',id:t.id});}});
 (D.admin||[]).forEach(function(x){if(x.date&&x.type!=='Shopping list'){var d=daysTo(x.date);if(d!==null&&d>=-3&&d<=30)o.push({d:d,iso:x.date,t:x.item,k:x.type||'Admin'});}});
 (D.lifestyle||[]).forEach(function(x){if(x.type==='Maintenance'&&x.nextDue){var d=daysTo(x.nextDue);if(d!==null&&d>=-3&&d<=7)o.push({d:d,iso:x.nextDue,t:x.item,k:'Self-care'});}});
 return o.sort(function(a,b){return a.d-b.d;}).slice(0,6);}

/* ---------- time log ---------- */
var TCAT=['Client work','Business projects','Life OS','Claude skills','Learning','Admin','Other'];
var TCOL={'Client work':'#c2406b','Business projects':'#e08a5a','Life OS':'#9a6bd1','Claude skills':'#e46aa7','Learning':'#4fa77f','Admin':'#8a8190','Other':'#b7a9b2'};
function hrs(n){n=Math.round((Number(n)||0)*4)/4;var h=Math.floor(n),m=Math.round((n-h)*60);return h+'h'+(m?' '+m+'m':'');}
function timeIn(a,b){return (D.time||[]).filter(function(t){var d=String(t.date).slice(0,10);return t.hours>0&&d>=a&&(!b||d<b);});}
/* Timer: a running timer is a Time Log entry with a start and no end, so it survives reloads and works across devices. */
function runningTimer(){return (D&&D.time||[]).filter(function(t){return t.timerStart&&!t.timerEnd&&!t.hours;}).sort(function(a,b){return a.timerStart<b.timerStart?1:-1;})[0]||null;}
function tStart(t){var k='lifeos.timer.'+t.id,v=null;try{v=localStorage.getItem(k);}catch(e){}return new Date(v||t.timerStart).getTime();}
function clockTxt(ms){var s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return h+':'+p2(m)+':'+p2(x);}
function timerPill(){var t=runningTimer();if(!t)return '<button class="tbtn tstartbtn" data-act="tpick">'+icon('clock')+'Timer</button>';
 return '<span class="tpill" style="--c:'+(TCOL[t.category]||'var(--accent)')+'"><i></i><span>'+esc(t.category)+'</span><b data-tick="'+tStart(t)+'">'+clockTxt(Date.now()-tStart(t))+'</b><button class="tbtn" data-act="tstop">'+icon('stop')+'Stop</button></span>';}
function openTimerPicker(){var cats=['Client work','Business projects','Life OS','Claude skills','Learning','Admin','Other'];
 document.getElementById('modal').innerHTML='<div class="mback" data-act="closeback"><div class="modal tpicker" role="dialog" aria-modal="true" aria-label="Start a timer"><h2>Start a timer</h2><p class="note" style="margin:0 0 12px">What are you working on?</p><div class="tgrid">'+cats.map(function(c){return '<button data-act="tstart" data-cat="'+esc(c)+'"><i class="dot" style="background:'+TCOL[c]+'"></i>'+esc(c)+icon('play')+'</button>';}).join('')+'</div><div class="acts"><button type="button" class="btn" data-act="close">Cancel</button></div></div></div>';
 var f=document.querySelector('.tgrid button');if(f)f.focus();}
function timerBox(){var t=runningTimer();
 if(t){var c=t.clientIds[0]&&CL[t.clientIds[0]];return '<div class="tbox on" style="--c:'+(TCOL[t.category]||'var(--accent)')+'"><div><small><i class="dot pulse"></i>Timer running · '+esc(t.category)+(c?' · '+esc(c.name):'')+'</small><b data-tick="'+tStart(t)+'">'+clockTxt(Date.now()-tStart(t))+'</b></div><div class="tbtns"><button class="btn pri" data-act="tstop">'+icon('stop')+'Stop</button><button class="link" data-act="tdiscard">Discard</button></div></div>';}
 return '<div class="tbox"><small>Start a timer: tap what you are working on below</small></div>';}
function startTimer(cat){var now=new Date().toISOString(),v={Entry:cat,Category:cat,Date:isoToday(),Timer:{start:now,end:''}};
 if(cat==='Client work'){var ac=activeClients();if(ac.length===1)v.Client=[ac[0].id];}
 var go=function(){return act({type:'save',entity:'time',values:v},'Timer started: '+cat).then(function(){var t=runningTimer();if(t&&Math.abs(new Date(t.timerStart).getTime()-new Date(now).getTime())<120000){try{localStorage.setItem('lifeos.timer.'+t.id,now);}catch(e){}}});};
 var r=runningTimer();return r?stopTimer(r,true).then(go):go();}
function stopTimer(t,quiet){var st=tStart(t),ms=Date.now()-st,h=Math.max(0.02,Math.round(ms/36e3)/100),end=new Date().toISOString();
 try{localStorage.removeItem('lifeos.timer.'+t.id);}catch(e){}
 var p=act({type:'save',entity:'time',id:t.id,values:{Hours:h,Timer:{start:new Date(st).toISOString(),end:end}}},quiet?'Previous timer stopped: '+hrs(h):'Logged '+hrs(h)+' of '+t.category);
 if(!quiet&&h>8)p.then(function(){toast('That timer ran '+hrs(h)+'. If you forgot to stop it, open the entry in Notion or log the right hours.',true);});
 return p;}
function timeCard(){var wk=monday(),nxt=addDays(wk,7),prev=addDays(wk,-7),cur=timeIn(wk,nxt),last=timeIn(prev,wk),mo=timeIn(curKey()+'-01');
 var tot=sum(cur.map(function(t){return t.hours;})),lt=sum(last.map(function(t){return t.hours;})),by={};cur.forEach(function(t){by[t.category]=(by[t.category]||0)+t.hours;});
 var cats=TCAT.filter(function(c){return by[c];}),days=[0,1,2,3,4,5,6].map(function(i){var d=addDays(wk,i);return {d:d,h:sum(cur.filter(function(t){return String(t.date).slice(0,10)===d;}).map(function(t){return t.hours;}))};}),mx=Math.max.apply(null,days.map(function(x){return x.h;}).concat([1])),today=isoToday();
 var h='<div class="card tcard"><div class="ch"><h2>Time this week</h2><button class="btn" style="padding:5px 12px" data-act="new" data-kind="time">'+icon('plus')+'Log hours</button></div>'+timerBox();
 h+='<div class="ttop"><div><b>'+hrs(tot)+'</b><small>'+(lt?(tot>=lt?'+':'−')+hrs(Math.abs(tot-lt))+' vs last week':'this week')+' · '+hrs(sum(mo.map(function(t){return t.hours;})))+' this month</small></div>'
  +'<div class="tdays" role="img" aria-label="Hours per day this week">'+days.map(function(x,i){return '<span class="'+(x.d===today?'on':'')+'" title="'+esc(fmtDay(x.d)+': '+hrs(x.h))+'"><i style="height:'+(x.h?Math.max(8,x.h/mx*100):0)+'%"></i><em>'+'MTWTFSS'[i]+'</em></span>';}).join('')+'</div></div>';
 if(tot){h+='<div class="tstack">'+cats.map(function(c){return '<i style="width:'+by[c]/tot*100+'%;background:'+TCOL[c]+'" title="'+esc(c)+'"></i>';}).join('')+'</div>'
  +'<div class="tlist">'+cats.sort(function(a,b){return by[b]-by[a];}).map(function(c){return '<div class="kv"><span><i class="dot" style="background:'+TCOL[c]+'"></i>'+esc(c)+'</span><b>'+hrs(by[c])+' <small>'+Math.round(by[c]/tot*100)+'%</small></b></div>';}).join('')+'</div>';}
 else h+=emptyMsg('No time logged this week yet.');
 var rec=(D.time||[]).filter(function(t){return t.hours>0;}).sort(function(a,b){var x=String(b.date).slice(0,10),y=String(a.date).slice(0,10);return x<y?-1:x>y?1:(b.timerEnd||'')<(a.timerEnd||'')?-1:1;}).slice(0,8);
 if(rec.length)h+='<details class="trecent"'+(UI.trOpen?' open':'')+'><summary>Recent entries <small>tap one to change it</small></summary>'+rec.map(function(t){var c=t.clientIds[0]&&CL[t.clientIds[0]],nm=t.title&&t.title!==t.category?t.title:(c?c.name:t.category);
  return '<button type="button" class="trow" data-act="edit" data-e="time" data-id="'+t.id+'"><i class="dot" style="background:'+(TCOL[t.category]||'#999')+'"></i><span><b>'+esc(nm)+'</b><small>'+esc(fmtDay(String(t.date).slice(0,10))+(nm!==t.category?' · '+t.category:''))+'</small></span><em>'+hrs(t.hours)+'</em>'+icon('pen','pn')+'</button>';}).join('')+'</details>';
 var rt=runningTimer();h+='<div class="tquick">'+['Client work','Business projects','Life OS','Claude skills','Learning','Admin'].map(function(c){var on=rt&&rt.category===c;return '<button data-act="tstart" data-cat="'+esc(c)+'"'+(on?' class="on" disabled':'')+' aria-label="Start timer: '+esc(c)+'">'+icon(on?'stop':'play')+'<i class="dot" style="background:'+TCOL[c]+'"></i>'+esc(c)+'</button>';}).join('')+'</div>';
 return h+'</div>';}

/* ---------- house chores ---------- */
var CHORES=[['Load or unload dishwasher','Dishwasher','🍽️','#5b8def'],['Set the table','Set the table','🍴','#e0a33a'],['Clean kitchen','Kitchen','🧽','#e08a5a'],['Clean toilet','Toilet','🚽','#9a6bd1'],['Clean living room','Living room','🛋️','#4fa77f'],['Clean stairs','Stairs','🪜','#e46aa7'],['Laundry','Laundry','🧺','#8a8190']];
var CH_PEND={};
function chKey(c,d){return d+'|'+c;}
function choreRec(c,d){var k=chKey(c,d),p=CH_PEND[k];D.chores=D.chores||[];
 if(p&&(p.busy||p.t||p.dirty)){if(D.chores.indexOf(p)<0){D.chores=D.chores.filter(function(x){return chKey(x.chore,x.date)!==k;});D.chores.push(p);}return p;}
 return D.chores.find(function(x){return x.chore===c&&x.date===d;})||null;}
function choreCount(c,d){var r=choreRec(c,d);return r?r.count:0;}
function choresIn(a,b){return (D.chores||[]).filter(function(x){return x.date>=a&&(!b||x.date<b)&&x.count>0;});}
function choreBump(c,delta){var d=isoToday(),r=choreRec(c,d);
 if(!r){if(delta<0)return;r={id:null,chore:c,date:d,count:0,minutes:0};D.chores.push(r);}
 r.count=Math.max(0,(r.count||0)+delta);CH_PEND[chKey(c,d)]=r;
 if(r.count<=0&&!r.id&&!r.busy)D.chores=D.chores.filter(function(x){return x!==r;});
 clearTimeout(r.t);r.t=setTimeout(function(){r.t=null;choreSync(r);},700);render(true);}
function choreSync(r){if(r.busy){r.dirty=true;return;}r.dirty=false;
 var body;if(r.count<=0){if(!r.id){delete CH_PEND[chKey(r.chore,r.date)];return;}body={type:'delete',entity:'chore',id:r.id};}
 else body=r.id?{type:'save',entity:'chore',id:r.id,values:{Count:r.count}}:{type:'save',entity:'chore',values:{Entry:r.chore,Chore:r.chore,Date:r.date,Count:r.count}};
 r.busy=true;
 fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 .then(function(res){if(res.status===401){location.href='/login';throw new Error('Signed out');}return res.json().then(function(j){if(!res.ok)throw new Error(j.error||'Could not save the chore');return j;});})
 .then(function(j){r.busy=false;if(body.type==='delete'){r.id=null;D.chores=D.chores.filter(function(x){return x!==r||r.count>0;});}else if(j&&j.id)r.id=j.id;
  if(r.dirty||r.t){if(!r.t)choreSync(r);}else{delete CH_PEND[chKey(r.chore,r.date)];if(D.records&&r.id)D.records[r.id]={e:'chore',f:{Chore:r.chore,Count:r.count,Date:r.date,Entry:r.chore,Minutes:r.minutes||null}};}})
 .catch(function(e){r.busy=false;delete CH_PEND[chKey(r.chore,r.date)];toast(e.message||'Could not save the chore',true);load(true);});}
function choreTiles(){var d=isoToday();
 return '<div class="chtiles">'+CHORES.map(function(c){var n=choreCount(c[0],d);
  return '<div class="chtile'+(n?' on':'')+'" style="--cc:'+c[3]+'"><button class="chmain" data-act="chplus" data-c="'+esc(c[0])+'" aria-label="'+esc(c[1])+': done '+n+' times today. Tap to add one."><span class="chico" aria-hidden="true">'+c[2]+'</span><span class="chname">'+esc(c[1])+'</span><span class="chn">'+(n?(n>1?'×'+n:icon('check')):'')+'</span></button>'
   +(n?'<button class="chminus" data-act="chminus" data-c="'+esc(c[0])+'" aria-label="Take one away from '+esc(c[1])+'">−</button>':'')+'</div>';}).join('')+'</div>';}
function choreWeek(){var wk=monday(),days=[];for(var i=0;i<7;i++)days.push(addDays(wk,i));var td=isoToday(),DN=['M','T','W','T','F','S','S'];
 var names=CHORES.map(function(c){return c[0];});choresIn(wk,addDays(wk,7)).forEach(function(x){if(names.indexOf(x.chore)<0)names.push(x.chore);});
 var h='<table class="chweek"><thead><tr><th></th>'+days.map(function(d,i){return '<th class="'+(d===td?'td':'')+'">'+DN[i]+'<small>'+parseD(d).getDate()+'</small></th>';}).join('')+'<th>Week</th></tr></thead><tbody>';
 names.forEach(function(nm){var c=CHORES.find(function(x){return x[0]===nm;})||[nm,nm,'✨','#b7a9b2'],tot=0;
  h+='<tr><th scope="row" title="'+esc(c[1])+'"><span aria-hidden="true">'+c[2]+'</span> <span class="lbl">'+esc(c[1])+'</span></th>'+days.map(function(d){var r=choreRec(nm,d),n=r?r.count:0;tot+=n;
   var inner=n?'<i style="background:'+c[3]+'">'+(n>1?n:'✓')+'</i>':'<i class="z"></i>';
   return '<td class="'+(d===td?'td':'')+'">'+(n&&r.id&&D.records&&D.records[r.id]?'<button data-act="edit" data-e="chore" data-id="'+r.id+'" aria-label="Edit '+esc(c[1])+' on '+esc(fmtDay(d))+'">'+inner+'</button>':inner)+'</td>';}).join('')+'<td class="tot">'+(tot||'')+'</td></tr>';});
 return h+'</tbody></table>';}
function choreStats(){var wk=monday(),cur=sum(choresIn(wk,addDays(wk,7)).map(function(x){return x.count;})),last=sum(choresIn(addDays(wk,-7),wk).map(function(x){return x.count;})),
 td=sum(choresIn(isoToday(),addDays(isoToday(),1)).map(function(x){return x.count;})),mins=sum(choresIn(wk,addDays(wk,7)).map(function(x){return x.minutes||0;}));
 var st=0,d=isoToday();if(!td)d=addDays(d,-1);while(choresIn(d,addDays(d,1)).length){st++;d=addDays(d,-1);}
 return {today:td,week:cur,last:last,mins:mins,streak:st};}
function choresCard(cls,full){var s=choreStats();
 return '<div class="card chcard '+(cls||'')+'"><div class="ch"><h2>Chores today</h2><button class="btn" style="padding:5px 12px" data-act="new" data-kind="chore">'+icon('plus')+'Other</button></div>'
  +'<div class="chsum"><span><b>'+s.today+'</b> today</span><span><b>'+s.week+'</b> this week'+(s.last?' <small>('+s.last+' last week)</small>':'')+'</span>'+(s.streak>1?'<span><b>'+s.streak+'</b> day streak</span>':'')+(s.mins?'<span><b>'+(s.mins<60?Math.round(s.mins)+' min':hrs(s.mins/60))+'</b> spent</span>':'')+'</div>'
  +choreTiles()+'<p class="hint">Tap a chore each time you do it. Tap − to undo.</p>'
  +(full?'<div class="sub">This week</div><div class="chscroll">'+choreWeek()+'</div><p class="hint">Tap a day to add minutes or notes.</p>':'')+'</div>';}

/* ---------- appointments ---------- */
function upcomingAppts(type,days){var now=Date.now(),lim=now+(days||14)*864e5;return (D.appts||[]).filter(function(a){var st=new Date(a.timed?a.start:a.start+'T23:59'),en=a.end?new Date(a.end):st;return en.getTime()>=now-36e5&&st.getTime()<=lim&&(!type||a.type===type);});}
function apptWhen(a){var t=a.timed?hm(a.start)+(a.end&&localDay(a.end)===localDay(a.start)?' to '+hm(a.end):''):'All day';var d=daysTo(localDay(a.start));return (d===0?'Today':d===1?'Tomorrow':fmtDay(localDay(a.start)))+' · '+t;}
function apptRow(a){var day=parseD(localDay(a.start)),biz=a.type==='Business',v=biz&&((a.businessIds[0]&&BZ[a.businessIds[0]])||(a.ideaIds[0]&&IDX[a.ideaIds[0]]));
 return '<div class="row appt'+(biz?' biz':' pers')+'"><div class="datebox"><b>'+day.getDate()+'</b><span>'+MS[day.getMonth()]+'</span></div><div class="t"><b>'+ed('appt',a.id,a.title)+lk(a.link)+'</b><small>'+esc([apptWhen(a),a.with?'with '+a.with:'',a.location,v?v.name:''].filter(Boolean).join(' · '))+'</small></div><span class="chip '+(biz?'biz':'pers')+'">'+(biz?'Business':'Personal')+'</span></div>';}
function apptCard(type,cls,title){var L=upcomingAppts(type,type?30:14).slice(0,type?8:6);
 return '<div class="card '+(cls||'')+'"><div class="ch"><h2>'+title+'</h2><button class="btn" style="padding:5px 12px" data-act="new" data-kind="appt"'+(type?' data-pre="'+type+'"':'')+'>'+icon('plus')+'New</button></div>'+(L.length?'<div class="rows">'+L.map(apptRow).join('')+'</div>':emptyMsg(type==='Business'?'No business meetings booked in the next 30 days.':type==='Personal'?'No personal appointments in the next 30 days.':'Nothing booked for the next two weeks.'))+'</div>';}
function viewDashboard(){var open=openTasks(),pr=planReady(),pl=D.plan;
 var h='<div class="page-h"><div><div class="eyebrow">Command centre</div><h1>Overview</h1><p>Everything that moves your four priorities, in one place.</p></div></div><div style="margin-top:18px">'+priorityStrip()+'</div><div class="trio">';
 h+='<div class="colm"><div class="card"><div class="ch"><h2>Quick actions</h2></div><div class="qa">'
  +'<button data-act="new" data-kind="task"><span class="ico">'+icon('list')+'</span>New task</button>'
  +'<button data-act="new" data-kind="tx"><span class="ico">'+icon('euro')+'</span>Money</button>'
  +'<button data-act="new" data-kind="time"><span class="ico">'+icon('clock')+'</span>Log time</button>'
  +'<button data-act="new" data-kind="project"><span class="ico">'+icon('folder')+'</span>Project</button>'
  +'<button data-act="new" data-kind="idea"><span class="ico">'+icon('bulb')+'</span>Idea</button>'
  +'<button data-act="new" data-kind="appt"><span class="ico">'+icon('cal')+'</span>Appointment</button></div></div>'
  +timeCard()+choresCard()
  +'<div class="card"><div class="ch"><h2>Smart shortcuts</h2></div><div class="sc">'
  +'<button data-act="speak"><span class="ico">'+icon('cal')+'</span><span><b>Plan my day</b><small>Hear your tasks and deadlines</small></span>'+icon('chev','ch2')+'</button>'
  +'<button data-act="new" data-kind="review"><span class="ico">'+icon('check')+'</span><span><b>Weekly review</b><small>Wins, gaps, next week</small></span>'+icon('chev','ch2')+'</button>'
  +'<a href="#financial"><span class="ico">'+icon('key')+'</span><span><b>Moving-out plan</b><small>Adjust the numbers</small></span>'+icon('chev','ch2')+'</a>'
  +'<a href="#business"><span class="ico">'+icon('calc')+'</span><span><b>Revenue calculator</b><small>Test a business idea</small></span>'+icon('chev','ch2')+'</a></div></div>'
  +'<div class="card"><div class="ch"><h2>Goals</h2>'+src('Goals')+'</div>'+(topGoals().length?'<div class="rings">'+topGoals().map(function(g){return '<figure>'+ring(goalPct(g),78)+'<figcaption>'+esc(g.title)+'</figcaption></figure>';}).join('')+'</div>':emptyMsg('No active goals yet. Add them on Goals & Projects.'))+'</div></div>';
 h+='<div class="colm mid">'+holoCard()+'</div>';
 var cu=comingUp();
 h+='<div class="colm">'+apptCard('','','Appointments')+'<div class="card"><div class="ch"><h2>Today\'s focus</h2>'+src('Tasks')+'</div><div class="rows">'+(open.slice(0,6).map(function(x){return taskRow(x.t,true);}).join('')||emptyMsg('All clear. Add a task to plan your next move.'))+'</div></div>'
  +'<div class="card"><div class="ch"><h2>Coming up</h2>'+src('Projects · Goals · Admin')+'</div><div class="rows">'+(cu.map(function(e){var d=parseD(e.iso);return '<div class="row"><div class="datebox"><b>'+d.getDate()+'</b><span>'+MS[d.getMonth()]+'</span></div><div class="t"><b>'+(e.e?ed(e.e,e.id,e.t):esc(e.t))+'</b><small>'+esc(e.k)+'</small></div>'+dueChip(e.d)+'</div>';}).join('')||emptyMsg('Nothing dated in the next weeks. Add deadlines to projects and milestones.'))+'</div></div>'
  +'<div class="card"><div class="ch"><h2>Moving out</h2>'+src('Moving-Out Plan')+'</div>'+(pr===null?emptyMsg('Add your rent, costs and fund to the Moving-Out Plan to see progress here.'):'<div class="big">'+pc(pr)+'</div><div class="bar" style="margin:12px 0 12px"><i style="width:'+clamp(pr,0,100)+'%"></i></div>'+kv('Saved so far',eur(pl.saved))+kv('Still to go',eur(pl.remaining))+kv('Ready by',esc(shownDate(pl.projected)||'-')))+'</div></div></div>';
 var act=D.projects.filter(function(p){return p.status!=='Done';}).sort(function(a,b){var o={Active:0,Blocked:1,Planning:2};return (o[a.status]??3)-(o[b.status]??3);}).slice(0,7);
 h+='<div class="g">'+incomeCommand()+'<div class="card c7"><div class="ch"><h2>Projects in motion</h2>'+src('Projects')+'</div>'+projectRows(act)+'</div>';
 var li=liveIdeas().slice(0,4);
 h+='<div class="card c5"><div class="ch"><h2>Ventures to build</h2>'+src('Business Ideas')+'</div>'+(li.length?li.map(ideaRow).join(''):emptyMsg('No ideas captured yet.'))+'<div style="margin-top:14px"><a class="link" href="#business">Open the calculator</a></div></div></div>';
 return h;}

var PLAN_IN=[['rent','Rent'],['utilities','Utilities'],['food','Food'],['transport','Transport'],['other','Other essentials'],['deposit','Deposit'],['furniture','Furniture & essentials'],['moving','Moving costs'],['emMonths','Emergency fund (months)']];
function viewFinancial(){var f=fin(),pl=D.plan;
 var h='<div class="page-h"><div><div class="eyebrow">Priority one</div><h1>Financial Independence</h1><p>Where your money comes in, where it goes, and how close your own place is.</p></div><div class="acts"><button class="btn pri" data-act="new" data-kind="tx">'+icon('plus')+'Add income, expense or saving</button></div></div>';
 h+='<div class="kpis">'+kpi('euro','Income',eur(f.inc),'this month','mut')+kpi('wallet','Spent',eur(f.exp),'this month','mut')+kpi('piggy','Saved',eur(f.sav),'this month','')+kpi('trend','Savings rate',pc(f.rate),'of income','mut')+'</div><div class="g">'+incomeCommand();
 if(pl){
  h+='<div class="card c7"><div class="ch"><h2>Moving-out plan</h2>'+src('Moving-Out Plan')+'</div><div class="eyebrow" style="margin-bottom:14px">Edit a number and it saves to Notion when you leave the field</div>'
   +'<div class="sub">Monthly cost of living (€)</div><div class="fields">'+PLAN_IN.slice(0,5).map(planField).join('')+'</div><div class="sub">One-off costs (€)</div><div class="fields">'+PLAN_IN.slice(5).map(planField).join('')+'</div>'
   +'<div class="sub">Target</div><div class="fields"><label class="f">Target move-out date<input class="in" type="date" data-plantarget value="'+esc((pl.targetDate||'').slice(0,10))+'"></label></div></div>';
  h+='<div class="card c5"><div class="ch"><h2>The result</h2>'+src('Moving-Out Plan · Funds')+'</div>'+(planReady()===null?emptyMsg('Fill in the costs to see your total and timeline.'):'<div class="big">'+pc(planReady())+'</div><div class="eyebrow" style="margin:6px 0 12px">of what you need is saved</div><div class="bar" style="margin-bottom:14px"><i style="width:'+clamp(planReady(),0,100)+'%"></i></div>')
   +kv('Monthly cost of living',eur(pl.cost))+kv('Upfront costs',eur(pl.upfront))+kv('Emergency fund target',eur(pl.emTarget))+kv('Total needed',eur(pl.total),'tot')+kv('Saved so far',eur(pl.saved))+kv('Still to go',eur(pl.remaining),'tot')
   +(pl.reqSavings!=null?kv('Needed per month for your date',eur(pl.reqSavings)):'')+(pl.reqIncome!=null?kv('Income needed to live there',eur(pl.reqIncome)):'')+(pl.projected?kv('Projected',esc(shownDate(pl.projected))):'')+(pl.timeline?'<p class="note">'+esc(pl.timeline)+'</p>':'')+'</div>';
 } else h+='<div class="card c12">'+emptyMsg('You have no moving-out plan yet.')+'<div style="margin-top:12px"><button class="btn pri" data-act="mkplan">'+icon('plus')+'Create my plan</button></div>'+'</div>';
 h+='<div class="card c6"><div class="ch"><h2>Scenarios</h2><button class="btn" style="padding:5px 12px" data-act="new" data-kind="scenario">'+icon('plus')+'New</button></div><div class="tw"><table style="min-width:360px"><thead><tr><th>Scenario</th><th class="r">Saves / month</th><th class="r">Timeline</th></tr></thead><tbody>'+D.scenarios.map(function(s){return '<tr><td>'+ed('scenario',s.id,s.name)+'</td><td class="r">'+(s.savings!=null?eur(s.savings):'-')+'</td><td class="r">'+esc(s.timeline||shownDate(s.projected)||'-')+'</td></tr>';}).join('')+'</tbody></table></div></div>';
 h+='<div class="card c6"><div class="ch"><h2>Funds</h2><button class="btn" style="padding:5px 12px" data-act="new" data-kind="fund">'+icon('plus')+'New fund</button></div>'+D.funds.map(function(fd){var p=fd.progress!=null?fd.progress:(fd.target?(fd.saved||0)/fd.target*100:0);return '<div class="prow" style="grid-template-columns:minmax(0,1.3fr) minmax(80px,1fr) 80px"><div class="n"><b>'+ed('fund',fd.id,fd.name)+'</b><small>'+eur(fd.saved)+(fd.target?' of '+eur(fd.target):' saved, no target yet')+'</small></div><div class="bar"><i style="width:'+clamp(p,0,100)+'%"></i></div><div class="pc">'+(fd.target?pc(p):'-')+'</div></div>';}).join('')+'</div>';
 h+='<div class="card c12"><div class="ch"><h2>Where this month went</h2>'+src('Transactions')+'</div>'+spendDonut(f)+'</div>';
 var rows=D.tx.slice(0,40);
 h+='<div class="card c12"><div class="ch"><h2>Recent transactions</h2>'+src('Transactions')+'</div>'+(rows.length?'<div class="tw"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Scope</th><th class="r">Amount</th><th class="r">In euro</th></tr></thead><tbody>'
  +rows.map(function(t){var c=t.clientIds.length&&CL[t.clientIds[0]];var sign=t.type==='Income'?'+':t.type==='Expense'?'-':'';return '<tr><td>'+esc(fmtDay(t.date))+'</td><td>'+ed('tx',t.id,t.title||'(no description)')+(c?'<br><small style="color:var(--muted)">'+esc(c.name)+'</small>':'')+'</td><td><span class="chip'+(/Savings/.test(t.type||'')?' hot':'')+'">'+esc(t.category||t.type||'')+'</span></td><td>'+esc(t.scope||'')+'</td><td class="r">'+(t.amount!=null?(t.currency==='USD'?'$':t.currency==='EUR'?'€':'')+nf.format(t.amount):'')+'</td><td class="r '+(t.type==='Income'?'pos':'')+'">'+sign+eur(Math.abs(t.eur||0))+'</td></tr>';}).join('')+'</tbody></table></div>':emptyMsg('No transactions in the last six months yet.'))+'</div></div>';
 return h;}
function planField(x){var v=D.plan[x[0]];return '<label class="f">'+x[1]+'<input class="in" type="number" min="0" step="1" inputmode="decimal" data-planfield="'+x[0]+'" value="'+(v==null?'':v)+'"></label>';}

function viewFreelance(){var active=activeClients(),st=incomeStats();
 var h='<div class="page-h"><div><div class="eyebrow">Priority two</div><h1>Freelance Career</h1><p>Clients, the pipeline behind them, and the rate you actually earn per hour.</p></div><div class="acts"><button class="btn pri" data-act="new" data-kind="client">'+icon('plus')+'New client</button></div></div>';
 h+='<div class="kpis">'+kpi('users','Active clients',String(active.length),D.clients.filter(function(c){return c.status==='Lead';}).length+' leads','mut')+kpi('euro','Expected a month',eur(st.expected),'from active clients','')+kpi('trend','Hourly rate you keep',st.rate?eur2(st.rate):'-',activeClients().some(function(c){return netRate(c)>0;})?'after platform fee and VAT':'from logged hours and income','mut')+kpi('target','Income target',eur(UI.incomeTarget),pc(st.pct)+' reached this month','mut')+'</div>';
 var cols=['Lead','Active','Paused','Ended'];
 h+='<div class="g"><div class="card c12"><div class="ch"><h2>Client pipeline</h2>'+src('Clients')+'</div><div class="board">'+cols.map(function(s){var cs=D.clients.filter(function(c){return (c.status||'Lead')===s;});
  return '<div class="col"><h3>'+s+'<span>'+cs.length+'</span></h3>'+cs.map(function(c){return '<div class="cc"><b>'+ed('client',c.id,c.name)+'</b><small>'+(c.rate?(c.currency==='USD'?'$':'€')+c.rate+'/h'+(netRate(c)?' · you get '+eur2(netRate(c))+'/h':''):'No rate yet')+(c.hoursPerWeek?' · '+c.hoursPerWeek+' h/week':'')+'</small>'+(cExpected(c)?'<small>Expected '+eur(cExpected(c))+' / month</small>':'')+(c.revenue?'<small>Logged '+eur(c.revenue)+'</small>':'')+clientTime(c)+clientTasks(c)
   +'<select data-act="cstatus" data-id="'+c.id+'" aria-label="Status for '+esc(c.name)+'">'+cols.map(function(o){return '<option'+(o===(c.status||'Lead')?' selected':'')+'>'+o+'</option>';}).join('')+'</select></div>';}).join('')+'</div>';}).join('')+'</div></div>';
 h+=incomeCommand();
 var byRev=active.slice().sort(function(a,b){return cExpected(b)-cExpected(a);}),mx=Math.max.apply(null,byRev.map(function(c){return cExpected(c);}).concat([1]));
 h+='<div class="card c12"><div class="ch"><h2>Expected revenue by client</h2>'+src('Clients')+'</div>'+(byRev.length?byRev.map(function(c){return '<div class="prow" style="grid-template-columns:minmax(0,1.3fr) minmax(80px,1fr) 80px"><div class="n"><b>'+esc(c.name)+'</b><small>'+(c.hoursPerWeek?c.hoursPerWeek+' h/week':'')+(netRate(c)?' · you keep '+eur2(netRate(c))+'/h':(c.avgRate?' · real rate '+eur(c.avgRate)+'/h':''))+'</small></div><div class="bar"><i style="width:'+(cExpected(c)||0)/mx*100+'%"></i></div><div class="pc">'+eur(cExpected(c))+'</div></div>';}).join(''):emptyMsg('No active clients yet.'))+'</div></div>';
 return h;}

/* ---------- money goals: profit so far, pace and what is needed per day ---------- */
var BIZ_CAT={'Freelance':1,'Business Revenue':1,'Business Costs':1};
function ymd(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());}
function addDays(iso,n){var d=parseD(iso);if(!d)return null;d.setDate(d.getDate()+n);return ymd(d);}
function isBizTx(t){return t.scope==='Business'||!!BIZ_CAT[t.category];}
function goalLinks(g){var L={p:{},b:{},i:{},c:{}};function add(k,a){(a||[]).forEach(function(id){L[k][id]=1;});}
 var gs=[g].concat(D.goals.filter(function(x){return x.parentIds.indexOf(g.id)>=0;}));
 gs.forEach(function(x){add('b',x.businessIds);add('i',x.ideaIds);});
 var ms={};D.milestones.forEach(function(m){if(gs.some(function(x){return m.goalIds.indexOf(x.id)>=0;})){ms[m.id]=1;add('b',m.businessIds);add('i',m.ideaIds);}});
 D.projects.forEach(function(p){if(p.milestoneIds.some(function(id){return ms[id];})){L.p[p.id]=1;add('b',p.businessIds);add('i',p.ideaIds);add('c',p.clientIds);}});
 return L;}
function anyIn(a,set){return (a||[]).some(function(id){return set[id];});}
function txLinked(t,L){return anyIn(t.projectIds,L.p)||anyIn(t.businessIds,L.b)||anyIn(t.ideaIds,L.i)||anyIn(t.clientIds,L.c);}
function srcOf(t){var p=t.projectIds&&t.projectIds[0]&&PJ[t.projectIds[0]];if(p)return {k:'p'+p.id,n:p.name,e:'project',id:p.id,w:'Project'};
 var b=t.businessIds[0]&&BZ[t.businessIds[0]];if(b)return {k:'b'+b.id,n:b.name,e:'business',id:b.id,w:'Business'};
 var i=t.ideaIds[0]&&IDX[t.ideaIds[0]];if(i)return {k:'i'+i.id,n:i.name,e:'idea',id:i.id,w:'Idea'};
 var c=t.clientIds[0]&&CL[t.clientIds[0]];if(c)return {k:'c'+c.id,n:c.name,e:'client',id:c.id,w:'Client'};
 return {k:'x'+(t.category||'Other'),n:t.category||'Other',w:'Not linked'};}
function goalMoney(g){if(!g||!(g.moneyTarget>0))return null;
 var end=g.target?String(g.target).slice(0,10):null,start=g.start?String(g.start).slice(0,10):(end?addDays(end,-90):null);
 var L=goalLinks(g),only=g.moneyCounts==='Only linked work';
 var txs=D.tx.filter(function(t){if(!t.date)return false;var d=String(t.date).slice(0,10);if(start&&d<start)return false;if(end&&d>end)return false;if(!(txInc(t)||txExp(t)))return false;return only?txLinked(t,L):(isBizTx(t)||txLinked(t,L));});
 var inc=sum(txs.map(txInc)),exp=sum(txs.map(txExp)),adj=Number(g.moneyAdjust)||0,net=inc-exp+adj;
 var by={},src=[];txs.forEach(function(t){var s=srcOf(t);if(!by[s.k]){by[s.k]={s:s,inc:0,exp:0};src.push(by[s.k]);}by[s.k].inc+=txInc(t);by[s.k].exp+=txExp(t);});
 if(adj)src.push({s:{n:'Manual correction',w:'Set on the goal',e:'goal',id:g.id},inc:adj>0?adj:0,exp:adj<0?-adj:0});
 src.sort(function(a,b){return (b.inc-b.exp)-(a.inc-a.exp);});
 var T=g.moneyTarget,sd=parseD(start),ed=parseD(end),b=base();
 var total=sd&&ed?Math.max(1,Math.round((ed-sd)/864e5)):null,left=ed?Math.round((ed-b)/864e5):null,el=total!=null&&left!=null?clamp(total-left,0,total):null;
 var expected=total&&el!=null?T*el/total:null,gap=Math.max(0,T-net),perDay=left>0?gap/left:null;
 return {T:T,net:net,inc:inc,exp:exp,adj:adj,src:src,left:left,total:total,elapsed:el,expected:expected,gap:gap,perDay:perDay,perWeek:perDay!=null?perDay*7:null,
  pct:clamp(net/T*100,0,100),timePct:total&&el!=null?el/total*100:null,ahead:expected!=null?net-expected:null,start:start,end:end,txs:txs};}
function moneyGoals(){return D.goals.filter(function(g){return g.moneyTarget>0&&g.status!=='Achieved';}).sort(function(a,b){return (a.target||'9')<(b.target||'9')?-1:1;});}
// A milestone with a revenue target but no business or idea: measure it inside its goal.
function msMoney(m){var g=m.goalIds.length&&GO[m.goalIds[0]];if(!g)return null;var gm=goalMoney(withC(g,{moneyTarget:m.revTarget,moneyAdjust:m.revMeasure==='Net profit'?g.moneyAdjust:0}));if(!gm)return null;
 var cur=m.revMeasure==='Net profit'?gm.net:m.revMeasure==='Total revenue'?gm.inc:sum(gm.txs.filter(function(t){return String(t.date).slice(0,7)===curKey();}).map(txInc));
 return {m:m,cur:cur,pct:m.status==='Done'?100:clamp(cur/m.revTarget*100,0,100)};}
function paceText(gm){if(gm.gap<=0)return '<span class="chip good">Target reached</span>';if(gm.left!=null&&gm.left<0)return '<span class="chip bad">Ended '+eur(gm.gap)+' short</span>';
 if(gm.ahead==null)return '<span class="chip">Add a start and target date to see your pace</span>';
 return gm.ahead>=0?'<span class="chip good">Ahead of pace by '+eur(gm.ahead)+'</span>':'<span class="chip warn">Behind pace by '+eur(-gm.ahead)+'</span>';}
function paceBar(gm){var neg=gm.net<0,w=neg?clamp(-gm.net/gm.T*100,3,40):gm.pct;
 return '<div class="pace" role="img" aria-label="'+esc(eur(gm.net)+' of '+eur(gm.T))+'"><div class="track"><i class="'+(neg?'neg':'')+'" style="width:'+w+'%"></i>'+(gm.timePct!=null?'<b class="mark" style="left:'+clamp(gm.timePct,0,100)+'%" title="Where you would be on an even pace"><em>today\'s pace: '+eur(gm.expected)+'</em></b>':'')+'</div>'
  +'<div class="ends"><span>'+(neg?'Below zero':'€0')+'</span><span>'+eur(gm.T)+'</span></div></div>';}
function moneyPanel(g){var gm=goalMoney(g);if(!gm)return '<div class="money empty"><p>Give this goal a money target to track profit, pace and what you need per day.</p><button class="btn" data-act="edit" data-e="goal" data-id="'+g.id+'">'+icon('target')+'Set a money target</button></div>';
 var h='<div class="money"><div class="mstats">'
  +'<div><small>Profit so far</small><b class="'+(gm.net<0?'neg':'')+'">'+eur(gm.net)+'</b><span>'+eur(gm.inc)+' in · '+eur(gm.exp)+' out</span></div>'
  +'<div><small>Target</small><b>'+eur(gm.T)+'</b><span>'+(gm.gap>0?eur(gm.gap)+' to go':'reached')+'</span></div>'
  +'<div><small>Time left</small><b>'+(gm.left==null?'-':gm.left<0?'Ended':gm.left+' days')+'</b><span>'+(gm.total?'day '+gm.elapsed+' of '+gm.total+' · ends '+esc(fmtDay(gm.end)):'add a target date')+'</span></div>'
  +'<div class="need"><small>You need</small><b>'+(gm.gap<=0?'Done':gm.perDay!=null?eur(gm.perDay)+'<i> / day</i>':'-')+'</b><span>'+(gm.gap>0&&gm.perWeek!=null?eur(gm.perWeek)+' a week, updated every day':'')+'</span></div></div>'
  +paceBar(gm)+'<div class="mpace">'+paceText(gm)+'</div>';
 h+='<div class="sub">Where it came from</div>'+(gm.src.length?'<div class="msrc">'+gm.src.map(function(x){var n=x.inc-x.exp;return '<div class="kv"><span>'+(x.s.e?ed(x.s.e,x.s.id,x.s.n):esc(x.s.n))+'<small> · '+esc(x.s.w)+'</small></span><b class="'+(n<0?'neg':'pos')+'">'+(n>0?'+':'')+eur(n)+'</b></div>';}).join('')+'</div>':emptyMsg('No money logged in this period yet. Log income or a cost below.'));
 h+='<div class="macts"><button class="btn" data-act="new" data-kind="tx" data-pre="Income">'+icon('plus')+'Log income</button><button class="btn" data-act="new" data-kind="tx" data-pre="Expense">'+icon('plus')+'Log a cost</button><button class="btn" data-act="edit" data-e="goal" data-id="'+g.id+'">'+icon('pen')+'Correct the total</button></div>';
 return h+'</div>';}
var IDEA_BANK=[
 {t:'Shopify speed and conversion audit',m:'Service',rev:450,days:5,d:'A fixed-price audit for small Shopify stores: speed, theme fixes and checkout friction, with a short video walkthrough. Two or three sales covers a big part of a 90-day target.',next:'Write a one-page offer and send it to 10 stores'},
 {t:'Monthly retainer for your current client',m:'Service',rev:600,days:7,d:'Turn the ongoing work for your freelance client into a fixed monthly maintenance and conversion retainer, so income arrives every month without new sales.',next:'Draft a three-tier retainer proposal'},
 {t:'Upwork quick wins',m:'Service',rev:350,days:7,d:'Small fixed-price Liquid and theme jobs that can be finished in a day. Fast cash and new reviews.',next:'Send three tailored proposals today'},
 {t:'Sale-ready store in 48 hours',m:'Service',rev:300,days:4,d:'A package for January sales: banners, discount logic and sale collection pages, set up in two days.',next:'Post the package on Upwork and LinkedIn'},
 {t:'Clear the Christmas store stock',m:'Physical product',rev:200,days:10,d:'Run an after-Christmas sale, bundle what is left and turn stock back into cash before it loses value. This also helps pull the Christmas store out of the negative.',next:'Set a bundle discount and email past buyers'},
 {t:'Sell your Shopify sections',m:'Digital product',rev:250,days:21,d:'Package custom Liquid sections you have already built and sell them on your own store or a marketplace. Build once, sell many times.',next:'Pick three sections and record a one-minute demo of each'},
 {t:'Small dropshipping test',m:'Physical product',rev:300,days:30,d:'One product, one landing page and a capped €100 ad budget. Stop after two weeks if it is not profitable, so the downside stays small.',next:'Shortlist three products with at least 3x markup'}];
function ideasCard(gm){var have={};D.ideas.forEach(function(i){have[String(i.name).toLowerCase()]=1;});
 var L=IDEA_BANK.map(function(x,i){return {x:x,i:i};}).filter(function(o){return !have[o.x.t.toLowerCase()];});
 if(gm&&gm.left!=null)L.sort(function(a,b){return a.x.days-b.x.days;});
 return '<div class="card c12"><div class="ch"><h2>Ideas to reach your goal</h2><span class="src">'+(gm&&gm.gap>0?eur(gm.gap)+' to go'+(gm.left>0?' in '+gm.left+' days':''):'Fits your skills')+'</span></div>'
  +(L.length?'<div class="board">'+L.map(function(o){var x=o.x,fits=gm&&gm.left!=null&&x.days<=gm.left;return '<div class="cc idea"><div class="top2"><b class="nm">'+esc(x.t)+'</b><span class="chip '+(fits?'good':'')+'">'+(fits?'Fits your time':'Takes '+x.days+' days')+'</span></div><small>'+esc(x.d)+'</small><div><span class="chip">'+esc(x.m)+'</span> <span class="chip hot">about '+eur(x.rev)+'</span></div><small>First step: '+esc(x.next)+'</small><button class="btn" data-act="addidea" data-i="'+o.i+'">'+icon('plus')+'Add to my ideas</button></div>';}).join('')+'</div>':emptyMsg('You have added every suggestion. Score them on Business & Ideas.'))+'</div>';}
function viewGoals(){
 var h='<div class="page-h"><div><div class="eyebrow">Priority three</div><h1>Goals & Projects</h1><p>Annual goal, 90-day goal, milestone, project, task. Tick a task and Notion updates every level above it.</p></div><div class="acts"><button class="btn" data-act="new" data-kind="goal">'+icon('plus')+'New goal</button><button class="btn" data-act="new" data-kind="milestone">'+icon('plus')+'New milestone</button><button class="btn" data-act="new" data-kind="project">'+icon('plus')+'New project</button><button class="btn pri" data-act="new" data-kind="task">'+icon('plus')+'New task</button></div></div><div class="g">';
 var shownP={},shownT={};
 function msBlock(m){var mr=msRevenue(m),dl=m.target?daysTo(m.target):null,o='<p class="crumb"><b>Milestone</b> · '+ed('milestone',m.id,m.title)+' · '+(mr?'<span class="'+(mr.cur<0?'neg':'')+'">'+eur(mr.cur)+'</span> of '+eur(m.revTarget)+' '+(m.revMeasure==='Net profit'?'profit':'revenue')+' ('+pc(mr.pct)+')':pc(m.progress))+(dl!=null&&m.status!=='Done'?' · '+(dl<0?(-dl)+' days late':dl+' days left'):'')+'</p>';
  D.projects.filter(function(p){return p.milestoneIds.indexOf(m.id)>=0;}).forEach(function(p){shownP[p.id]=1;o+=projBlock(p);});return o;}
 function projBlock(p){var ts=D.tasks.filter(function(t){return t.projectIds.indexOf(p.id)>=0;});ts.forEach(function(t){shownT[t.id]=1;});
  return '<div class="proj"><div class="ph"><b>'+ed('project',p.id,p.name)+'</b><span style="display:flex;align-items:center;gap:10px;min-width:150px"><span class="bar" style="flex:1"><i style="width:'+clamp(p.progress||0,0,100)+'%"></i></span><span class="num" style="font-weight:600;font-size:13px">'+pc(p.progress)+'</span></span></div>'+(ts.length?ts.map(function(t){return taskRow(t,false);}).join(''):'<p class="crumb" style="margin:6px 0 0">No tasks yet.</p>')+'</div>';}
 // Top-level goals are those without a parent the app knows; children show inside their parent, at any depth.
 var tops=D.goals.filter(function(g){return !g.parentIds.some(function(id){return GO[id];});}).sort(function(a,b){var o={Annual:0,'90-Day':1};return (o[a.type]??2)-(o[b.type]??2);});
 var mg=moneyGoals()[0],mgm=goalMoney(mg);
 if(!tops.length)h+='<div class="card c12">'+emptyMsg('No goals yet. Add an annual goal with New goal, then a 90-day goal under it.')+'</div>';
 function kids(g,depth){var o='';D.milestones.filter(function(m){return m.goalIds.indexOf(g.id)>=0;}).forEach(function(m){o+=msBlock(m);});
  D.goals.filter(function(c){return c.parentIds.indexOf(g.id)>=0;}).forEach(function(c){var cm=goalMoney(c);
   o+='<div class="subgoal"><p class="crumb"><b>'+esc(c.type||'Goal')+'</b> · '+ed('goal',c.id,c.title)+' · '+(cm?eur(cm.net)+' of '+eur(cm.T):pc(goalPct(c)))+(c.target?' · '+esc(fmtDay(c.target)):'')+'</p>'+(cm?moneyPanel(c):'')+(depth<3?kids(c,depth+1):'')+'</div>';});
  return o;}
 tops.forEach(function(g){var gm=goalMoney(g),dl=g.target?daysTo(g.target):null;
  h+='<div class="card c12'+(gm?' gcard':'')+'"><div class="goal"><div class="rc">'+ring(gm?gm.pct:goalPct(g),104)+'<span class="eyebrow">'+esc(g.type||'Goal')+'</span>'+(dl!=null?'<span class="chip '+(dl<0?'bad':dl<=14?'warn':'')+'">'+(dl<0?'Ended':dl+' days left')+'</span>':'')+'</div><div style="min-width:0"><div style="font:600 19px/1.25 var(--head);margin-bottom:6px">'+ed('goal',g.id,g.title)+'</div>'+(g.countdown&&!gm?'<p class="crumb">'+esc(g.countdown)+'</p>':'')+moneyPanel(g)+kids(g,1)+'</div></div></div>';});
 h+=ideasCard(mgm);
 var loose=D.projects.filter(function(p){return !shownP[p.id]&&p.status!=='Done';});
 if(loose.length){h+='<div class="card c12"><div class="ch"><h2>Projects not linked to a milestone</h2>'+src('Projects')+'</div>';loose.forEach(function(p){h+=projBlock(p);});h+='</div>';}
 var lt=D.tasks.filter(function(t){return !shownT[t.id]&&!isDone(t);});
 if(lt.length)h+='<div class="card c12"><div class="ch"><h2>Tasks without a project</h2>'+src('Tasks')+'</div><div class="rows">'+lt.map(function(t){return taskRow(t,false);}).join('')+'</div></div>';
 return h+'</div>';}

var IDEA_ST=['Captured','Researching','Testing','Pursuing','Rejected'];
function calcInputs(){var c=UI.calc,store=c.mode==='store';
 function f(k,l,step){return '<label class="f">'+l+'<input class="in" type="number" min="0" step="'+(step||1)+'" inputmode="decimal" data-calc="'+k+'" value="'+c[k]+'"></label>';}
 var ideas=liveIdeas();
 return '<div class="seg" role="group" aria-label="Business model"><button data-act="cmode" data-m="store" class="'+(store?'on':'')+'">Online store</button><button data-act="cmode" data-m="service" class="'+(!store?'on':'')+'">Service or digital product</button></div>'
  +'<div class="sub" style="margin-top:18px">'+(store?'Traffic and sales':'Sales')+'</div><div class="fields">'+(store?f('visitors','Visitors / month',100)+f('conv','Conversion (%)',.1)+f('aov','Average order (€)',1):f('units','Sales / month',1)+f('price','Price per sale (€)',10))+'</div>'
  +'<div class="sub">Cost of goods, per '+(store?'item':'sale')+' (€)</div><div class="fields">'+f('cProduct','Product',.01)+f('cLabel','Labels',.01)+f('cPack','Packaging',.01)+(store?f('items','Items per order',1):'')+'</div><p class="hint" id="cogsHint">'+cogsHint()+'</p>'
  +'<div class="sub">Other costs</div><div class="fields">'+f('fees','Payment and platform fees (% of revenue)',.1)+(store?f('ship','Shipping per order (€)',.5):'')+f('ads','Marketing / month (€)',10)+f('fixed','Fixed costs / month (€)',10)+'</div>'
  +'<div class="sub">Outlook</div><div class="fields">'+f('growth','Monthly growth (%)',1)+'<label class="f">Monthly profit goal (€)<input class="in" type="number" min="0" step="50" data-goal value="'+UI.profitGoal+'"></label></div>'
  +'<div class="sub">Save to an idea</div>'+(ideas.length?'<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><select class="in" id="applySel" style="max-width:260px" aria-label="Idea to update">'+ideas.map(function(i){return '<option value="'+i.id+'">'+esc(i.name)+'</option>';}).join('')+'</select><button class="btn pri" data-act="apply">Save monthly revenue</button></div><p class="hint">Writes the revenue to the idea\'s Potential Monthly Revenue in Notion.</p>':emptyMsg('Add an idea first, then save the result to it.'))+'<p class="note">'+esc(flash)+'</p>';}
function cogsHint(){var c=UI.calc,m=calcModel(c),store=c.mode==='store';return 'Cost of goods: '+eur2(m.unit)+' per '+(store?'item':'sale')+(store&&(c.items||1)!==1?', '+eur2(m.perOrder)+' per order':'')+(m.aov?' · '+pc(m.cogsPct)+' of the '+(store?'average order':'price'):'')+'.';}
function eur2(n){return '€'+(Math.round((Number(n)||0)*100)/100).toFixed(2);}
function calcOut(){var c=UI.calc,m=calcModel(c),s=calcSeries(c,m),store=c.mode==='store',goal=Number(UI.profitGoal)||0;
 var h='<div class="mini"><div><small>Revenue / month</small><b>'+eur(m.rev)+'</b></div><div><small>Net profit / month</small><b class="'+(m.net<0?'neg':'ok')+'">'+eur(m.net)+'</b></div><div><small>Margin</small><b>'+pc(m.margin)+'</b></div><div><small>Cost of goods / '+(store?'order':'sale')+'</small><b>'+eur2(m.perOrder)+'</b></div><div><small>'+(store?'Orders':'Sales')+' / month</small><b>'+Math.round(m.orders*10)/10+'</b></div><div><small>Break-even</small><b>'+(m.beO===null?'Never':Math.ceil(m.beO)+(store?' orders':' sales'))+'</b></div><div><small>'+(m.roas!==null?'Return on ads':'Marketing')+'</small><b>'+(m.roas!==null?(Math.round(m.roas*10)/10)+'x':'None')+'</b></div></div>';
 h+='<div class="sub">Twelve months at '+c.growth+'% monthly growth · light bars revenue, solid bars profit</div>'+calcChart(s);
 var hit=-1;for(var i=0;i<12;i++){if(s[i].net>=goal){hit=i;break;}}
 h+='<p class="note">'+(hit===0?'Month 1 already reaches your '+eur(goal)+' profit goal.':hit>0?'Reaches your '+eur(goal)+' monthly profit goal in month '+(hit+1)+'.':'Does not reach your '+eur(goal)+' monthly profit goal within 12 months.')+(m.cac!==null?' Cost to win one '+(store?'order':'sale')+': '+eur(m.cac)+'.':'')+'</p>';
 var base0=m.net,sc=store?[['Conversion +0.5 points',withC(c,{conv:c.conv+.5})],['Average order +10%',withC(c,{aov:c.aov*1.1})],['Marketing -20%',withC(c,{ads:c.ads*.8})],['Product cost -10%',withC(c,{cProduct:(c.cProduct||0)*.9})]]:[['One more sale a month',withC(c,{units:c.units+1})],['Price +10%',withC(c,{price:c.price*1.1})],['Marketing -20%',withC(c,{ads:c.ads*.8})],['Cost per sale -10%',withC(c,{cProduct:(c.cProduct||0)*.9})]];
 h+='<div class="sub">What if</div><div class="tw"><table style="min-width:360px"><thead><tr><th>Change</th><th class="r">Net profit</th><th class="r">Difference</th></tr></thead><tbody>'+sc.map(function(x){var n=calcModel(x[1]).net,d=n-base0;return '<tr><td>'+x[0]+'</td><td class="r">'+eur(n)+'</td><td class="r '+(d>=0?'pos':'')+'">'+(d>=0?'+':'')+eur(d)+'</td></tr>';}).join('')+'</tbody></table></div>';
 return h+'<div class="sub">Where each euro goes</div>'+kv('Revenue',eur(m.rev))+kv('Products',eur(-m.cProduct))+kv('Labels',eur(-m.cLabel))+kv('Packaging',eur(-m.cPack))+kv('Fees',eur(-m.fees))+(store?kv('Shipping',eur(-m.ship)):'')+kv('Marketing',eur(-c.ads))+kv('Fixed costs',eur(-c.fixed))+kv('Net profit',eur(m.net),'tot');}
function viewBusiness(){var ideas=liveIdeas(),pursuing=D.ideas.filter(function(i){return i.status==='Pursuing';}).length,best=ideas[0];
 var h='<div class="page-h"><div><div class="eyebrow">Build and grow</div><h1>Business & Ideas</h1><p>Every idea scored by your Notion formula, and a calculator to test the numbers before you spend a euro or an evening.</p></div><div class="acts"><button class="btn" data-act="new" data-kind="business">'+icon('plus')+'New business</button><button class="btn pri" data-act="new" data-kind="idea">'+icon('plus')+'New idea</button></div></div>';
 h+='<div class="kpis">'+kpi('bulb','Live ideas',String(ideas.length),D.ideas.length-ideas.length+' rejected','mut')+kpi('bolt','Pursuing now',String(pursuing),pursuing>1?'Focus guard: finish one first':pursuing===1?'One at a time':'None in progress',pursuing>1?'warn':'')+kpi('target','Best score',best?String(ideaScore(best)):'-',best?esc(best.name):'','mut')+kpi('euro','Profit goal',eur(UI.profitGoal),'per month, from ventures','mut')+'</div>';
 h+='<div class="g">'+venturesSection()+apptCard('Business','c12','Business meetings')+'<div class="card c12"><div class="ch"><h2>Idea pipeline</h2>'+src('Business Ideas')+'</div>'+(ideas.length?'<div class="board">'+ideas.map(function(i){var s=ideaScore(i),v=verdictOf(i);
  return '<div class="cc idea"><div class="top2"><b class="nm">'+ed('idea',i.id,i.name)+'</b>'+ring(s,56)+'</div>'+ideaExtra(i)+'<div>'+(i.model?'<span class="chip">'+esc(i.model)+'</span> ':'')+'<span class="chip '+v[1]+'">'+esc(v[0])+'</span>'+(i.risk&&i.risk!==false?' <span class="chip warn">'+esc(i.risk===true?'Distraction risk':i.risk)+'</span>':'')+'</div>'
   +'<small>Potential revenue</small><b class="num" style="font:600 20px/1 var(--head)">'+(i.revenue!=null?eur(i.revenue)+' <span style="font:500 12px var(--body);color:var(--muted)">/ month</span>':'<span style="font:500 13px var(--body);color:var(--muted)">Not estimated yet</span>')+'</b>'
   +(i.hours!=null?'<small>'+i.hours+' h / week needed</small>':'')+(i.nextAction?'<small>Next: '+esc(i.nextAction)+'</small>':'')
   +'<select data-act="istatus" data-id="'+i.id+'" aria-label="Status for '+esc(i.name)+'">'+IDEA_ST.map(function(o){return '<option'+(o===(i.status||'Captured')?' selected':'')+'>'+o+'</option>';}).join('')+'</select></div>';}).join('')+'</div>':emptyMsg('No ideas yet. Capture one with New idea.'))+'</div>';
 h+='<div class="card c5"><div class="ch"><h2>Revenue calculator</h2></div>'+calcInputs()+'</div><div class="card c7"><div class="ch"><h2>Projection</h2></div><div id="calcOut">'+calcOut()+'</div></div></div>';
 flash='';return h;}

function viewVision(){var v=D.vision.slice().sort(function(a,b){var o={Active:0,Someday:1,Achieved:2};if(a.current!==b.current)return a.current?-1:1;return (o[a.status]??3)-(o[b.status]??3);});
 var h='<div class="page-h"><div><div class="eyebrow">Build and grow</div><h1>Vision Board</h1><p>The picture every goal points back to. Click a card to change it.</p></div><div class="acts"><button class="btn pri" data-act="new" data-kind="vision">'+icon('plus')+'New vision card</button></div></div>';
 if(!v.length)return h+'<div class="card empty" style="margin-top:18px"><h2>Your board is empty</h2><p>Add your first card with New vision card.</p></div>';
 return h+'<div class="vgrid" style="margin-top:18px">'+v.map(function(c){var img=c.images[0];
  return '<div class="vcard'+(img?' img':'')+'"'+(img?' style="background-image:url(\''+esc(img).replace(/'/g,'%27')+'\')"':'')+'><small>'+esc(c.section||c.type||'Vision')+(c.current?' · Now':'')+'</small><p>'+ed('vision',c.id,c.title)+'</p>'+(c.affirmation?'<em>'+esc(c.affirmation)+'</em>':'')+(c.goalProgress!=null?'<em>Linked goal '+pc(c.goalProgress)+'</em>':'')+'</div>';}).join('')+'</div>';}
/* ---------- personal life ---------- */
var HAB=[['morning','Morning routine'],['deep','Deep work block'],['movement','Movement'],['reading','Reading or learning'],['plan','Daily plan done'],['shutdown','Evening shutdown']];
function todayLog(){var t=isoToday();return D.daily.find(function(x){return x.date&&x.date.slice(0,10)===t;})||null;}
function habitPct(x){if(!x)return 0;if(x.score!=null)return x.score;var n=0;HAB.forEach(function(h){if(x.habits[h[1]])n++;});return n/HAB.length*100;}
function last14(){var o=[],b=base();for(var i=13;i>=0;i--){var d=new Date(b.getFullYear(),b.getMonth(),b.getDate()-i),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');var x=D.daily.find(function(r){return r.date&&r.date.slice(0,10)===k;});o.push({k:k,d:d,x:x,p:x?habitPct(x):null});}return o;}
function streak(){var s=0,b=base();for(var i=0;i<60;i++){var d=new Date(b.getFullYear(),b.getMonth(),b.getDate()-i),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');var x=D.daily.find(function(r){return r.date&&r.date.slice(0,10)===k;});if(x&&habitPct(x)>=50)s++;else if(i>0)break;}return s;}
function habitChart(days){var W=420,H=150,pl=8,pr=8,pt=12,pb=22,iw=W-pl-pr,ih=H-pt-pb,step=iw/days.length,bw=step*.6,g='';
 [0,50,100].forEach(function(v){var y=pt+ih-ih*v/100;g+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+y+'" y2="'+y+'" class="grid"/>';});
 days.forEach(function(d,i){var x=pl+step*i+(step-bw)/2;if(d.p===null){g+='<rect x="'+x+'" y="'+(pt+ih-3)+'" width="'+bw+'" height="3" rx="1.5" class="bar-o"/>';}else{var h=Math.max(ih*d.p/100,3);g+='<rect x="'+x+'" y="'+(pt+ih-h)+'" width="'+bw+'" height="'+h+'" rx="4" class="'+(i===days.length-1?'bar-c':'bar-o')+'" style="'+(i===days.length-1?'':'opacity:.55')+'"><title>'+d.d.getDate()+' '+MS[d.d.getMonth()]+': '+Math.round(d.p)+'%</title></rect>';}
  if(i%2===days.length%2||i===days.length-1)g+='<text x="'+(x+bw/2)+'" y="'+(H-6)+'" text-anchor="middle" class="ax">'+d.d.getDate()+'</text>';});
 return '<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Habit score for the last 14 days">'+g+'</svg>';}
function viewPersonal(){var t=todayLog(),days=last14(),logged=days.filter(function(d){return d.p!==null;}),avgP=avg(logged.map(function(d){return d.p;})),en=D.daily.slice(0,7).map(function(x){return x.energy;}).filter(function(x){return x!=null;});
 var h='<div class="page-h"><div><div class="eyebrow">Life and rhythm</div><h1>Personal Life</h1><p>Your daily rhythm, routines, reflections and the small things that keep life running well.</p></div><div class="acts"><button class="btn" data-act="new" data-kind="lifelog">'+icon('plus')+'Life log</button><button class="btn pri" data-act="new" data-kind="review">'+icon('check')+'Weekly review</button></div></div>';
 h+='<div class="kpis">'+kpi('check','Today',pc(habitPct(t)),t?'of your habits done':'nothing ticked yet','mut')+kpi('bolt','Streak',streak()+' day'+(streak()===1?'':'s'),'at 50% or more','mut')+kpi('trend','14-day average',logged.length?pc(avgP):'-',logged.length+' days logged','mut')+kpi('heart','Energy',en.length?(Math.round(avg(en)*10)/10)+' / 5':'-','average, last 7 logs','mut')+'</div><div class="g">';
 h+='<div class="card c5"><div class="ch"><h2>Today\'s habits</h2>'+src('Daily Log')+'</div><div class="rows">'+HAB.map(function(x){var on=!!(t&&t.habits[x[1]]);return '<div class="row'+(on?' done':'')+'"><button class="chk'+(on?' on':'')+'" data-act="habit" data-f="'+x[0]+'" aria-pressed="'+on+'" aria-label="'+x[1]+'">'+icon('check')+'</button><div class="t"><b>'+x[1]+'</b></div></div>';}).join('')+'</div>'
  +'<div class="sub">Energy today</div><div class="seg" role="group" aria-label="Energy today">'+[1,2,3,4,5].map(function(n){return '<button data-act="energy" data-v="'+n+'" class="'+(t&&t.energy===n?'on':'')+'" aria-label="Energy '+n+' of 5">'+n+'</button>';}).join('')+'</div>'
  +'<div class="sub">One win</div><input class="in" data-win type="text" maxlength="300" placeholder="What went well today?" value="'+esc(t&&t.win||'')+'" aria-label="One win today"><p class="hint">Saves when you leave the field.</p></div>';
 h+='<div class="card c7"><div class="ch"><h2>Last 14 days</h2>'+src('Daily Log')+'</div>'+habitChart(days)+'<div class="sub">Recent wins</div>'+(D.daily.filter(function(x){return x.win;}).slice(0,4).map(function(x){return '<div class="kv"><span>'+esc(fmtDay(x.date))+'</span><b style="font-weight:500;text-align:right">'+esc(x.win)+'</b></div>';}).join('')||emptyMsg('Write one win a day and they collect here.'))+'</div>';
 h+=choresCard('c12',true);
 h+='<div class="card c6"><div class="ch"><h2>Routines</h2><button class="btn" style="padding:5px 12px" data-act="new" data-kind="routine">'+icon('plus')+'New</button></div>'+(D.routines.length?'<div class="sc">'+D.routines.map(function(r){return '<div class="cc" style="background:var(--inset)"><b>'+ed('routine',r.id,r.name)+'</b><small>'+esc([r.type,r.minutes?r.minutes+' min':'',r.energy?r.energy+' energy':''].filter(Boolean).join(' · '))+'</small>'+(r.when?'<small>'+esc(r.when)+'</small>':'')+'</div>';}).join('')+'</div>':emptyMsg('No routines yet. Add one with New.'))+'</div>';
 h+='<div class="card c6"><div class="ch"><h2>Life log</h2>'+src('Life Log')+'</div>'+(D.lifelog.length?'<div class="rows">'+D.lifelog.slice(0,8).map(function(x){return '<div class="row"><div class="t"><b>'+ed('lifelog',x.id,x.entry)+'</b><small>'+esc(x.type||'Entry')+(x.date?' · '+esc(fmtDay(x.date)):'')+'</small></div></div>';}).join('')+'</div>':emptyMsg('Gratitude, reflections and milestones you add appear here.'))+'<div style="margin-top:12px"><button class="btn" data-act="new" data-kind="lifelog">'+icon('plus')+'Add a line</button></div></div>';
 var due=D.lifestyle.filter(function(x){return x.type==='Maintenance'&&x.nextDue;}).map(function(x){return {x:x,d:daysTo(x.nextDue)};}).sort(function(a,b){return a.d-b.d;}).slice(0,6);
 var wish=D.lifestyle.filter(function(x){return x.type==='Wishlist'&&(x.status==='Want'||x.status==='Idea');});
 h+='<div class="card c6"><div class="ch"><h2>Self-care and upkeep</h2><button class="btn" style="padding:5px 12px" data-act="new" data-kind="lifestyle" data-pre="Maintenance">'+icon('plus')+'New</button></div>'+(due.length?'<div class="rows">'+due.map(function(o){return '<div class="row"><div class="t"><b>'+ed('lifestyle',o.x.id,o.x.item)+'</b><small>'+esc(o.x.category||'')+(o.x.repeat?' · every '+o.x.repeat+' days':'')+'</small></div>'+dueChip(o.d)+(o.x.repeat?'<button class="btn" style="padding:5px 11px" data-act="maint" data-id="'+o.x.id+'" data-r="'+o.x.repeat+'">Done</button>':'')+'</div>';}).join('')+'</div>':emptyMsg('Add upkeep like a hair trim or skincare refill, with a next date and how often it repeats.'))+'</div>';
 h+='<div class="card c6"><div class="ch"><h2>Wishlist</h2><button class="btn" style="padding:5px 12px" data-act="new" data-kind="lifestyle" data-pre="Wishlist">'+icon('plus')+'New</button></div>'+(wish.length?wish.slice(0,8).map(function(x){return '<div class="kv"><span>'+ed('lifestyle',x.id,x.item)+lk(x.link)+'</span><b>'+(x.price!=null?eur(x.price):'')+'</b></div>';}).join('')+kv('Total','<span>'+eur(sum(wish.map(function(x){return x.price||0;})))+'</span>','tot'):emptyMsg('Nothing on the wishlist.'))+'</div>';
 h+=apptCard('Personal','c6','Personal appointments');
 h+=bucketCard();
 var rv=D.reviews.slice(0,4);
 h+='<div class="card c12"><div class="ch"><h2>Reviews</h2>'+src('Reviews')+'</div>'+(rv.length?'<div class="board">'+rv.map(function(r){return '<div class="cc"><b>'+ed('review',r.id,(r.type||'Review')+' · '+fmtDay(r.start))+'</b>'+(r.wins?'<small><b style="font-size:12px">Wins:</b> '+esc(r.wins)+'</small>':'')+(r.top3?'<small><b style="font-size:12px">Next:</b> '+esc(r.top3)+'</small>':'')+(r.energy?'<small>Energy '+r.energy+' / 5</small>':'')+'</div>';}).join('')+'</div>':emptyMsg('No reviews yet. Five minutes on Sunday: start one with Weekly review.'))+'</div>';
 return h+'</div>';}

/* ---------- bucket list ---------- */
function bucketCard(){var B=(D.bucket||[]).slice(),o={Booked:0,Planning:1,Someday:2,Done:3};B.sort(function(a,b){return (o[a.status]??2)-(o[b.status]??2)||(a.year||9999)-(b.year||9999);});
 var done=B.filter(function(x){return x.status==='Done';}).length;
 return '<div class="card c12"><div class="ch"><h2>Bucket list</h2>'+(B.length?'<span class="src">'+done+' of '+B.length+' lived</span>':src('Bucket List'))+'<button class="btn" style="padding:5px 12px" data-act="new" data-kind="bucket">'+icon('plus')+'New dream</button></div>'
  +(B.length?'<div class="bgrid">'+B.map(function(x){var img=x.images[0],isD=x.status==='Done';
   return '<div class="bcard'+(img?' img':'')+(isD?' done':'')+'"'+(img?' style="background-image:url(\''+esc(img).replace(/'/g,'%27')+'\')"':'')+'><button class="chk'+(isD?' on':'')+'" data-act="bucketdone" data-id="'+x.id+'" aria-pressed="'+isD+'" aria-label="Mark lived: '+esc(x.dream)+'">'+icon('check')+'</button>'
    +'<small>'+esc([x.category,isD?(x.doneDate?'Lived '+monthYear(x.doneDate):'Lived'):x.status,!isD&&x.year?String(x.year):''].filter(Boolean).join(' · '))+'</small><p>'+ed('bucket',x.id,x.dream)+'</p>'+(x.cost!=null&&!isD?'<em>About '+eur(x.cost)+'</em>':'')+'</div>';}).join('')+'</div>'
  :emptyMsg('Write down the first thing you want to do in this life. Add it with New dream.'))+'</div>';}

/* ---------- knowledge ---------- */
var LEARN_T=['Book','Course','Article','Lesson learned','Insight','Framework or mental model','Website or document','Design inspiration'];
var K_ST=['To review','Reviewing','Reviewed'];
var kFilter={learning:{q:'',t:''},ai:{q:'',t:''}};
function kCard(k){return '<div class="cc idea"><div class="top2"><b class="nm">'+ed('knowledge',k.id,k.title)+lk(k.url)+'</b>'+(k.usefulness?'<span class="chip '+(k.usefulness==='Essential'?'hot':'')+'">'+esc(k.usefulness)+'</span>':'')+'</div><div>'+(k.type?'<span class="chip">'+esc(k.type)+'</span> ':'')+k.topics.map(function(t){return '<span class="chip">'+esc(t)+'</span>';}).join(' ')+'</div>'
 +(k.summary?'<small>'+esc(k.summary)+'</small>':'')+(k.takeaways?'<small><b style="font-size:12px">Takeaways:</b> '+esc(k.takeaways)+'</small>':'')+'<small>Added '+esc(fmtDay(k.added))+'</small>'
 +'<select data-act="kstatus" data-id="'+k.id+'" aria-label="Status for '+esc(k.title)+'">'+K_ST.map(function(o){return '<option'+(o===(k.status||'To review')?' selected':'')+'>'+o+'</option>';}).join('')+'</select></div>';}
function kList(which){var isL=which==='learning',f=kFilter[which];var all=D.knowledge.filter(function(k){var lt=LEARN_T.indexOf(k.type)>=0;return isL?lt:!lt;});
 var types=[];all.forEach(function(k){if(k.type&&types.indexOf(k.type)<0)types.push(k.type);});
 var q=f.q.toLowerCase(),list=all.filter(function(k){return (!f.t||k.type===f.t)&&(!q||(k.title+' '+(k.summary||'')+' '+(k.takeaways||'')+' '+k.topics.join(' ')).toLowerCase().indexOf(q)>=0);});
 return {all:all,types:types,list:list};}
function kSection(which){var r=kList(which),f=kFilter[which];
 return '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px"><input class="in" style="max-width:320px" type="search" data-ksearch="'+which+'" placeholder="Search titles, summaries, topics" value="'+esc(f.q)+'" aria-label="Search"><div class="seg2" role="group" aria-label="Filter by type"><button data-act="kfilter" data-w="'+which+'" data-t="" class="'+(!f.t?'on':'')+'" aria-pressed="'+!f.t+'">All <span>'+r.all.length+'</span></button>'+r.types.map(function(t){var n=r.all.filter(function(k){return k.type===t;}).length;return '<button data-act="kfilter" data-w="'+which+'" data-t="'+esc(t)+'" class="'+(f.t===t?'on':'')+'" aria-pressed="'+(f.t===t)+'">'+esc(t)+' <span>'+n+'</span></button>';}).join('')+'</div></div>'
  +'<div id="klist-'+which+'">'+kGrid(r.list)+'</div>';}
function kGrid(list){return list.length?'<div class="board">'+list.slice(0,60).map(kCard).join('')+'</div>':emptyMsg('Nothing here yet.');}
var CAREER_T=['Skill to develop','Portfolio piece','Case study','Achievement','Rate change','Income opportunity','Learning resource'];
function viewLearning(){var r=kList('learning'),cs=D.career;
 var skills=cs.filter(function(c){return c.type==='Skill to develop';}),inProg=cs.filter(function(c){return c.status==='In progress';});
 var h='<div class="page-h"><div><div class="eyebrow">Build and grow</div><h1>Learning & Knowledge</h1><p>Skills you are building, proof of your work, and what you are reading and studying.</p></div><div class="acts"><button class="btn" data-act="new" data-kind="career">'+icon('plus')+'Career entry</button><button class="btn pri" data-act="new" data-kind="knowledge" data-pre="learning">'+icon('plus')+'Add to library</button></div></div>';
 h+='<div class="kpis">'+kpi('spark','Skills in progress',String(skills.filter(function(c){return c.status==='In progress';}).length),skills.length+' on your list','mut')+kpi('briefcase','Portfolio and case studies',String(cs.filter(function(c){return c.type==='Portfolio piece'||c.type==='Case study';}).length),'logged','mut')+kpi('book','To review',String(r.all.filter(function(k){return (k.status||'To review')==='To review';}).length),'in your learning library','mut')+kpi('trend','Achievements',String(cs.filter(function(c){return c.type==='Achievement';}).length),'logged','mut')+'</div><div class="g">';
 var cols=['Idea','In progress','Done'];
 h+='<div class="card c12"><div class="ch"><h2>Career log</h2>'+src('Career Log')+'</div>'+(cs.length?'<div class="board">'+cols.map(function(s){var items=cs.filter(function(c){return (c.status||'Idea')===s;});return '<div class="col"><h3>'+s+'<span>'+items.length+'</span></h3>'+items.map(function(c){return '<div class="cc"><b>'+ed('career',c.id,c.entry)+lk(c.link)+'</b><small>'+esc([c.type,c.priority?c.priority+' priority':''].filter(Boolean).join(' · '))+'</small>'+(c.notes?'<small>'+esc(c.notes)+'</small>':'')+'<select data-act="cstatus2" data-id="'+c.id+'" aria-label="Status for '+esc(c.entry)+'">'+cols.map(function(o){return '<option'+(o===(c.status||'Idea')?' selected':'')+'>'+o+'</option>';}).join('')+'</select></div>';}).join('')+'</div>';}).join('')+'</div>':emptyMsg('Log skills to develop, portfolio pieces, achievements and rate changes with Career entry.'))+'</div>';
 h+='<div class="card c12"><div class="ch"><h2>Learning library</h2>'+src('Knowledge and Resources')+'</div>'+kSection('learning')+'</div>';
 return h+'</div>';}
function viewAI(){var r=kList('ai');
 var h='<div class="page-h"><div><div class="eyebrow">Build and grow</div><h1>AI & Strategy Library</h1><p>Your AI conversations, prompts, research, decisions and playbooks, searchable in one place.</p></div><div class="acts"><button class="btn pri" data-act="new" data-kind="knowledge" data-pre="ai">'+icon('plus')+'Add to library</button></div></div>';
 function count(ts){return r.all.filter(function(k){return ts.indexOf(k.type)>=0;}).length;}
 h+='<div class="kpis">'+kpi('spark','AI conversations',String(count(['Claude conversation','ChatGPT conversation','AI analysis'])),'saved','mut')+kpi('list','Prompts and workflows',String(count(['Prompt','Workflow','SOP or checklist','Template'])),'ready to reuse','mut')+kpi('target','Strategy and decisions',String(count(['Strategy document','Decision','Market research','Experiment'])),'on record','mut')+kpi('book','To review',String(r.all.filter(function(k){return (k.status||'To review')==='To review';}).length),'waiting for you','mut')+'</div>';
 return h+'<div class="g"><div class="card c12"><div class="ch"><h2>Library</h2>'+src('Knowledge and Resources')+'</div>'+kSection('ai')+'</div></div>';}

/* ---------- resources & admin ---------- */
function viewResources(){var A=D.admin;
 var ren=A.filter(function(x){return x.type==='Renewal or subscription';}),soon=A.filter(function(x){return x.date;}).map(function(x){return {x:x,d:daysTo(x.date)};}).filter(function(o){return o.d!==null&&o.d<=60;}).sort(function(a,b){return a.d-b.d;});
 var shop=A.filter(function(x){return x.type==='Shopping list';}),docs=A.filter(function(x){return x.type==='Document';}),info=A.filter(function(x){return x.type==='Useful information';});
 var subCost=sum(ren.map(function(x){return x.cost||0;}));
 var h='<div class="page-h"><div><div class="eyebrow">Life and rhythm</div><h1>Resources & Admin</h1><p>Renewals, documents, shopping and the paperwork of running your life. Never store passwords or full card or ID numbers here.</p></div><div class="acts"><button class="btn pri" data-act="new" data-kind="admin">'+icon('plus')+'Add item</button></div></div>';
 h+='<div class="kpis">'+kpi('cal','Due in 60 days',String(soon.length),soon.filter(function(o){return o.d<0;}).length+' already past','mut')+kpi('euro','Renewals and subscriptions',eur(subCost),ren.length+' items, as entered','mut')+kpi('list','Shopping list',String(shop.filter(function(x){return !x.gotIt;}).length),'still to get','mut')+kpi('folder','Documents',String(docs.length),'recorded','mut')+'</div><div class="g">';
 h+='<div class="card c6"><div class="ch"><h2>Coming due</h2>'+src('Life Admin')+'</div>'+(soon.length?'<div class="rows">'+soon.map(function(o){return '<div class="row"><div class="t"><b>'+ed('admin',o.x.id,o.x.item)+'</b><small>'+esc([o.x.type,o.x.category,o.x.cost!=null?eur(o.x.cost):''].filter(Boolean).join(' · '))+'</small></div>'+dueChip(o.d)+'</div>';}).join('')+'</div>':emptyMsg('No renewals or expiry dates in the next 60 days.'))+'</div>';
 h+='<div class="card c6"><div class="ch"><h2>Shopping list</h2>'+src('Life Admin')+'</div>'+(shop.length?'<div class="rows">'+shop.sort(function(a,b){return a.gotIt-b.gotIt;}).map(function(x){return '<div class="row'+(x.gotIt?' done':'')+'"><button class="chk'+(x.gotIt?' on':'')+'" data-act="gotit" data-id="'+x.id+'" data-v="'+(x.gotIt?0:1)+'" aria-pressed="'+x.gotIt+'" aria-label="Got it: '+esc(x.item)+'">'+icon('check')+'</button><div class="t"><b>'+ed('admin',x.id,x.item)+'</b>'+(x.category?'<small>'+esc(x.category)+'</small>':'')+'</div>'+(x.cost!=null?'<span class="chip">'+eur(x.cost)+'</span>':'')+'</div>';}).join('')+'</div>':emptyMsg('Shopping list is empty.'))+'</div>';
 function table(list,title){return '<div class="card c6"><div class="ch"><h2>'+title+'</h2>'+src('Life Admin')+'</div>'+(list.length?list.map(function(x){return '<div class="kv"><span>'+ed('admin',x.id,x.item)+lk(x.link)+(x.notes?'<br><small style="color:var(--muted)">'+esc(x.notes)+'</small>':'')+'</span><b style="font-weight:500">'+esc([x.category,x.hasFile?'Has a file':'',x.date?shownDate(x.date):''].filter(Boolean).join(' · '))+'</b></div>';}).join(''):emptyMsg('Nothing here yet.'))+'</div>';}
 h+=table(ren,'Renewals and subscriptions')+table(docs,'Documents')+table(info,'Useful information');
 var top=D.knowledge.filter(function(k){return k.usefulness==='Essential'&&['SOP or checklist','Template','Tool or software','Workflow'].indexOf(k.type)>=0;});
 h+='<div class="card c6"><div class="ch"><h2>Essential tools and templates</h2>'+src('Knowledge and Resources')+'</div>'+(top.length?top.slice(0,10).map(function(k){return '<div class="kv"><span>'+ed('knowledge',k.id,k.title)+lk(k.url)+'</span><b style="font-weight:500">'+esc(k.type)+'</b></div>';}).join(''):emptyMsg('Mark SOPs, templates and tools as Essential in the library to pin them here.'))+'</div>';
 return h+'</div>';}
function view(r){if(r==='dashboard')return viewDashboard();if(r==='financial')return viewFinancial();if(r==='freelance')return viewFreelance();if(r==='goals')return viewGoals();if(r==='business')return viewBusiness();if(r==='vision')return viewVision();if(r==='personal')return viewPersonal();if(r==='learning')return viewLearning();if(r==='ai')return viewAI();return viewResources();}

setInterval(function(){var n=Date.now();Array.prototype.forEach.call(document.querySelectorAll('[data-tick]'),function(e){e.textContent=clockTxt(n-Number(e.getAttribute('data-tick')));});},1000);
document.addEventListener('toggle',function(e){if(e.target&&e.target.classList&&e.target.classList.contains('trecent'))UI.trOpen=e.target.open;},true);
function render(keepScroll){var y=window.scrollY,r=route();VL=null;
 document.getElementById('side').innerHTML=sideHTML(r);
 var main=document.getElementById('main');
 if(!D){main.innerHTML=(loadErr?'<div class="loading"><div class="card" style="max-width:460px"><h2>Could not load your Notion</h2><p>'+esc(loadErr)+'</p><button class="btn pri" data-act="refresh">'+icon('refresh')+'Try again</button></div></div>':main.innerHTML);return;}
 main.innerHTML=topbar()+(loadErr?'<p class="note" style="color:var(--bad)">Last refresh failed: '+esc(loadErr)+'</p>':'')+view(r);
 if(keepScroll)window.scrollTo(0,y);}

/* ---------- modals ---------- */
function opts(a,selected){return a.map(function(o){var v=Array.isArray(o)?o[0]:o,l=Array.isArray(o)?o[1]:o;return '<option value="'+esc(v)+'"'+(v===selected?' selected':'')+'>'+esc(l)+'</option>';}).join('');}
function fld(id,l,type,extra,cls){return '<label class="f '+(cls||'')+'">'+l+'<input class="in" id="f_'+id+'" name="'+id+'" type="'+type+'" '+(extra||'')+'></label>';}
function sel(id,l,o,cls,selected){return '<label class="f '+(cls||'')+'">'+l+'<select class="in" id="f_'+id+'" name="'+id+'">'+opts(o,selected)+'</select></label>';}
var SC=[['1','1'],['2','2'],['3','3'],['4','4'],['5','5']];
var CATS=['Freelance','Business Revenue','Other Income','Housing','Food','Transport','Utilities','Health','Subscriptions & Software','Business Costs','Taxes','Shopping','Leisure','Other'];
var AREAS=['Financial Independence','Home & Moving Out','Freelance Career','Business','Learning & Skills','Personal Life','Wellbeing','Brand'];
var FORMS={
 task:function(){return {t:'New task',h:fld('title','Task','text','required maxlength="200" placeholder="What needs doing?"','full')+sel('projectId','Project',[['','No project']].concat(D.projects.filter(function(p){return p.status!=='Done';}).map(function(p){return [p.id,p.name];})),'full')+fld('due','Due date','date','')+sel('priority','Priority',['High','Medium','Low'],'','Medium')};},
 tx:function(){var mf=D.funds.find(function(f){return /mov/i.test(f.name);});return {t:'Money in or out',h:sel('txType','Type',[['Income','Income'],['Expense','Expense'],['Savings Deposit','Saved to a fund'],['Savings Withdrawal','Taken from a fund']],'full')+fld('title','Description','text','required maxlength="200" placeholder="What was it?"','full')+fld('amount','Amount','number','required min="0" step="0.01" inputmode="decimal"')+sel('currency','Currency',['EUR','USD'])
  +fld('rate','USD to EUR rate (only for USD)','number','min="0" step="0.0001" value="'+esc(UI.fx)+'"')+fld('date','Date','date','value="'+isoToday()+'"')+sel('category','Category',CATS,'','Freelance')+sel('scope','Scope',['Personal','Business'])
  +sel('clientId','Client (for income)',[['','None']].concat(D.clients.map(function(c){return [c.id,c.name];})))+fld('hours','Hours worked (optional)','number','min="0" step="0.25"')
  +sel('fundId','Fund (for savings)',[['','None']].concat(D.funds.map(function(f){return [f.id,f.name];})),'full',mf?mf.id:'')};},
 client:function(){return {t:'New client',h:fld('name','Client name','text','required maxlength="200"','full')+sel('status','Status',['Lead','Active','Paused','Ended'])+sel('currency','Currency',['EUR','USD'])+fld('rate','Hourly rate','number','min="0" step="1"')+fld('rateToEur','USD to EUR rate (USD clients)','number','min="0" step="0.0001" value="'+esc(UI.fx)+'"')+fld('hoursPerWeek','Hours per week','number','min="0" step="0.5"')+fld('retainer','Monthly retainer','number','min="0" step="10"')};},
 project:function(){return {t:'New project',h:fld('name','Project name','text','required maxlength="200"','full')+sel('milestoneId','Milestone',[['','No milestone yet']].concat(D.milestones.filter(function(m){return m.status!=='Done';}).map(function(m){var g=m.goalIds.length&&GO[m.goalIds[0]];return [m.id,(g?g.title+' › ':'')+m.title];})),'full')+sel('status','Status',['Planning','Active'])+sel('area','Life area',AREAS)+fld('deadline','Deadline','date','','full')};},
 idea:function(){return {t:'New idea',h:fld('name','Idea','text','required maxlength="200" placeholder="What could you build?"','full')+sel('model','Business model',['Service','Physical product','Digital product','Subscription','Affiliate or marketplace','Other'])+sel('status','Status',IDEA_ST.slice(0,4))
  +sel('income','Income potential (1 to 5)',SC,'','3')+sel('fi','Fits financial independence (1 to 5)',SC,'','3')+sel('simplicity','Simplicity (1 to 5)',SC,'','3')+sel('lowCost','Low startup cost (1 to 5)',SC,'','3')+sel('lowTime','Low time needed (1 to 5)',SC,'','3')+sel('market','Market opportunity (1 to 5)',SC,'','3')+sel('interest','Personal interest (1 to 5)',SC,'','3')+fld('revenue','Potential monthly revenue (€)','number','min="0" step="10"')};},
 lifelog:function(){return {t:'Life log',h:fld('entry','One line','text','required maxlength="300" placeholder="What is worth keeping?"','full')+sel('logType','Type',['Gratitude','Reflection','Insight','Milestone','Accomplishment','Lesson learned'])+fld('date','Date','date','value="'+isoToday()+'"')+'<label class="f full">Notes<textarea class="in" name="notes" rows="3" maxlength="1500"></textarea></label>'};},
 review:function(){var b=base(),mon=new Date(b.getFullYear(),b.getMonth(),b.getDate()-((b.getDay()+6)%7)),ms=mon.getFullYear()+'-'+String(mon.getMonth()+1).padStart(2,'0')+'-'+String(mon.getDate()).padStart(2,'0'),f=fin();
  return {t:'Weekly review',h:sel('reviewType','Type',['Weekly','Monthly','Business monthly'])+fld('start','Period start','date','value="'+ms+'"')+'<label class="f full">Wins<textarea class="in" name="wins" rows="2" maxlength="1500"></textarea></label><label class="f full">What moved me forward<textarea class="in" name="forward" rows="2" maxlength="1500"></textarea></label><label class="f full">What to drop or postpone<textarea class="in" name="drop" rows="2" maxlength="1500"></textarea></label><label class="f full">Top 3 for next week<textarea class="in" name="top3" rows="2" maxlength="1500"></textarea></label>'+sel('energy','Energy (1 to 5)',SC,'','3')+fld('income','Income this month (€, monthly reviews)','number','min="0" step="1" placeholder="'+Math.round(f.inc)+'"')+'<p class="hint full">This month so far: income '+eur(f.inc)+', spent '+eur(f.exp)+'.</p>'};},
 knowledge:function(pre){var ts=pre==='ai'?['Claude conversation','ChatGPT conversation','AI analysis','Prompt','Workflow','SOP or checklist','Template','Tool or software','Strategy document','Decision','Market research','Experiment']:LEARN_T;
  return {t:'Add to library',h:fld('title','Name','text','required maxlength="200"','full')+sel('kType','Type',ts)+sel('topic','Topic',['','Business strategy','Marketing','Sales','Shopify','Freelancing','Finance','Productivity','AI','Design','Mindset','Health'].map(function(x){return [x,x||'None'];}))+fld('url','Link (optional)','url','placeholder="https://"','full')+'<label class="f full">Summary<textarea class="in" name="summary" rows="2" maxlength="1900"></textarea></label><label class="f full">Key takeaways<textarea class="in" name="takeaways" rows="2" maxlength="1900"></textarea></label>'+sel('usefulness','Usefulness',['Useful','Essential','Maybe','Archive'])+sel('status','Status',K_ST)};},
 career:function(){return {t:'Career entry',h:fld('entry','Entry','text','required maxlength="200"','full')+sel('careerType','Type',CAREER_T)+sel('status','Status',['Idea','In progress','Done'])+sel('priority','Priority',['High','Medium','Low'],'','Medium')+fld('date','Date','date','value="'+isoToday()+'"')+fld('link','Link (optional)','url','placeholder="https://"','full')+'<label class="f full">Notes<textarea class="in" name="notes" rows="2" maxlength="1500"></textarea></label>'};},
 admin:function(){return {t:'Add admin item',h:fld('item','Item','text','required maxlength="200"','full')+sel('adminType','Type',['Renewal or subscription','Document','Shopping list','Useful information'])+sel('category','Category',['Housing','Health','Money and tax','Work and contracts','Travel','Identity and legal','Household','Other'])+fld('cost','Cost (€)','number','min="0" step="0.01"')+fld('date','Renewal or expiry date','date','')+fld('link','Link (optional)','url','placeholder="https://"','full')+'<label class="f full">Notes<textarea class="in" name="notes" rows="2" maxlength="1500" placeholder="No passwords, card or ID numbers"></textarea></label>'};},
 settings:function(){return {t:'Targets',h:fld('incomeTarget','Monthly income target (€)','number','min="0" step="50" value="'+esc(UI.incomeTarget)+'"','full')+fld('profitGoal','Monthly profit goal for ventures (€)','number','min="0" step="50" value="'+esc(UI.profitGoal)+'"','full')+fld('fx','Default USD to EUR rate','number','min="0" step="0.0001" value="'+esc(UI.fx)+'"','full')+'<p class="hint full">Saved on this device.</p>'};}
};

/* ---------- edit any record ---------- */
var EDIT=null;
function relOpts(to){var L=to==='project'?D.projects.map(function(x){return [x.id,x.name];}):to==='milestone'?D.milestones.map(function(x){var g=x.goalIds.length&&GO[x.goalIds[0]];return [x.id,(g?g.title+' › ':'')+x.title];}):to==='goal'?D.goals.map(function(x){return [x.id,(x.type?x.type+' · ':'')+x.title];}):to==='client'?D.clients.map(function(x){return [x.id,x.name];}):to==='fund'?D.funds.map(function(x){return [x.id,x.name];}):to==='plan'?(D.plan?[[D.plan.id,D.plan.name||'Plan']]:[]):to==='business'?(D.businesses||[]).map(function(x){return [x.id,x.name];}):to==='idea'?D.ideas.map(function(x){return [x.id,x.name+(x.status?' · '+x.status:'')];}):[];return L;}
function fieldHTML(fd,i,v){var nm='x'+i,lab=esc(fd.l);
 switch(fd.k){
  case 'title':return '<label class="f full">'+lab+'<input class="in" name="'+nm+'" type="text" maxlength="1900"'+(fd.opt?'':' required')+' value="'+esc(v||'')+'"></label>';
  case 'text':return '<label class="f full">'+lab+'<input class="in" name="'+nm+'" type="text" maxlength="1900" value="'+esc(v||'')+'"></label>';
  case 'long':return '<label class="f full">'+lab+'<textarea class="in" name="'+nm+'" rows="'+(String(v||'').length>300?6:3)+'" maxlength="19000">'+esc(v||'')+'</textarea></label>';
  case 'number':return '<label class="f">'+lab+'<input class="in" name="'+nm+'" type="number" step="any" inputmode="decimal" value="'+(v===''||v==null?'':esc(v))+'"></label>';
  case 'date':return '<label class="f">'+lab+'<input class="in" name="'+nm+'" type="date" value="'+esc(String(v||'').slice(0,10))+'"></label>';
  case 'when':v=v||{};return '<label class="f">'+(fd.opt?'Timer started':'Starts')+'<input class="in" name="'+nm+'" type="datetime-local"'+(fd.opt?'':' required')+' value="'+esc(localInput(v.start))+'"></label><label class="f">'+(fd.opt?'Timer ended':'Ends (optional)')+'<input class="in" name="'+nm+'e" type="datetime-local" value="'+esc(v.end?localInput(v.end):'')+'"></label>';
  case 'url':return '<label class="f full">'+lab+'<input class="in" name="'+nm+'" type="url" placeholder="https://" value="'+esc(v||'')+'"></label>';
  case 'email':return '<label class="f">'+lab+'<input class="in" name="'+nm+'" type="email" value="'+esc(v||'')+'"></label>';
  case 'image':return '<label class="f full">'+lab+'<input class="in" name="'+nm+'" type="url" placeholder="https://" value="'+esc(v||'')+'">'+(/^https:\/\//.test(v||'')?'<img class="imgprev" src="'+esc(v)+'" alt="">':'')+'</label>';
  case 'select':case 'status':return '<label class="f">'+lab+'<select class="in" name="'+nm+'">'+(fd.k==='select'?'<option value="">None</option>':'')+fd.o.map(function(o){return '<option'+(o===v?' selected':'')+'>'+esc(o)+'</option>';}).join('')+'</select></label>';
  case 'checkbox':return '<label class="f fcheck"><input type="checkbox" name="'+nm+'"'+(v?' checked':'')+'>'+lab+'</label>';
  case 'relation':var cur=(v&&v[0])||'';return '<label class="f">'+lab+'<select class="in" name="'+nm+'"><option value="">None</option>'+relOpts(fd.to).map(function(o){return '<option value="'+esc(o[0])+'"'+(o[0]===cur?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+'</select></label>';
  case 'multi':var on=v||[];return '<fieldset class="f full"><legend>'+lab+'</legend><div class="mchips">'+fd.o.map(function(o){return '<label class="mc"><input type="checkbox" name="'+nm+'" value="'+esc(o)+'"'+(on.indexOf(o)>=0?' checked':'')+'>'+esc(o)+'</label>';}).join('')+'</div></fieldset>';
 }return '';}
function openEditor(e,id,def){if(!D||!D.schema)return;var sc=D.schema[e];if(!sc)return;var rec=id?(D.records[id]&&D.records[id].f):null;
 if(id&&!rec){toast('This record is not loaded in the app right now. Try Refresh.',true);return;}
 var vals=rec||def||{};EDIT={e:e,id:id||null,orig:rec||{}};modalKind='editor';
 document.getElementById('modal').innerHTML='<div class="mback" data-act="closeback"><form class="modal wide" id="eform" role="dialog" aria-modal="true" aria-label="'+esc((id?'Edit ':'New ')+sc.name)+'"><h2>'+esc((id?'Edit ':'New ')+sc.name.toLowerCase())+'</h2><div class="fields">'+sc.fields.map(function(fd,i){return fieldHTML(fd,i,vals[fd.p]);}).join('')+'</div><div class="acts">'+(id?'<button type="button" class="btn danger" data-act="del">'+icon('trash')+'Delete</button>':'')+'<span class="sp"></span><button type="button" class="btn" data-act="close">Cancel</button><button type="submit" class="btn pri">Save</button></div></form></div>';
 var first=document.querySelector('#eform input,#eform select,#eform textarea');if(first)first.focus();}
function readEditor(form){var sc=D.schema[EDIT.e],out={},creating=!EDIT.id;
 sc.fields.forEach(function(fd,i){var nm='x'+i,v;
  if(fd.k==='checkbox'){var c=form.querySelector('[name="'+nm+'"]');v=!!(c&&c.checked);}
  else if(fd.k==='multi'){v=Array.prototype.slice.call(form.querySelectorAll('[name="'+nm+'"]:checked')).map(function(x){return x.value;});}
  else if(fd.k==='when'){var e1=form.elements[nm],e2=form.elements[nm+'e'],a1=e1?e1.value:'',a2=e2?e2.value:'';v={start:withOffset(a1),end:a2&&a2>a1?withOffset(a2):''};
   var ow=EDIT.orig[fd.p]||{};if(creating){if(v.start)out[fd.p]=v;return;}
   if(localInput(ow.start)!==a1||(ow.end?localInput(ow.end):'')!==(v.end?a2:''))out[fd.p]=v;return;}
  else{var el=form.elements[nm];v=el?String(el.value):'';if(fd.k!=='long')v=v.trim();}
  if(fd.k==='relation')v=v?[v]:[];
  var o=EDIT.orig[fd.p];
  if(creating){var empty=v===''||v===false||(Array.isArray(v)&&!v.length);if(!empty)out[fd.p]=v;return;}
  var same;
  if(fd.k==='relation')same=((o&&o[0])||'')===(v[0]||'');
  else if(fd.k==='multi')same=JSON.stringify((o||[]).slice().sort())===JSON.stringify(v.slice().sort());
  else if(fd.k==='date')same=String(o||'').slice(0,10)===v;
  else if(fd.k==='checkbox')same=!!o===v;
  else same=String(o==null?'':o)===v;
  if(!same)out[fd.p]=v;});
 if(creating)sc.fields.forEach(function(fd){if(fd.k==='title'&&fd.opt&&!out[fd.p])out[fd.p]=out.Category||out.Chore||'Work';});
 return out;}
function ideaExtra(i){var r=D.records[i.id],f=r?r.f:{},h='';
 if(f.Description)h+='<small class="idesc">'+esc(f.Description)+'</small>';
 var links=String(f['AI Conversation Links']||'').match(/https:\/\/[^\s<>"']+/g)||[];
 if(links.length)h+='<div style="display:flex;gap:6px;flex-wrap:wrap">'+links.slice(0,6).map(function(u,k){return '<a class="chip hot" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+icon('spark','pn')+'AI chat '+(k+1)+'</a>';}).join('')+'</div>';
 var more=['Competitors','Market Research','Notes'].filter(function(k){return f[k];});
 if(more.length)h+='<small>Has notes: '+more.map(function(k){return k==='Market Research'?'business analysis':k.toLowerCase();}).join(', ')+'</small>';
 return h;}
function monday(){var b=base(),m=new Date(b.getFullYear(),b.getMonth(),b.getDate()-((b.getDay()+6)%7));return m.getFullYear()+'-'+String(m.getMonth()+1).padStart(2,'0')+'-'+String(m.getDate()).padStart(2,'0');}
function nextHour(){var d=new Date();d.setMinutes(0,0,0);d.setHours(d.getHours()+1);return withOffset(localInput(d.toISOString()));}
function newDefaults(k,pre){var t=isoToday();switch(k){
 case 'appt':return {Type:pre||'Personal',Kind:pre==='Business'?'Meeting':'Appointment',When:{start:nextHour(),end:''}};
 case 'task':var o={Status:'Not Started',Priority:'Medium'};if(pre&&pre.indexOf('client:')===0){o.Client=[pre.slice(7)];o['Life Area']='Freelance Career';}return o;
 case 'tx':return pre==='Expense'?{Type:'Expense',Date:t,Currency:'EUR','Rate to EUR':UI.fx,Category:'Business Costs',Scope:'Business'}:{Type:'Income',Date:t,Currency:'EUR','Rate to EUR':UI.fx,Category:'Freelance',Scope:'Business'};
 case 'client':return {Status:'Lead',Currency:'EUR'};
 case 'project':return {Status:'Planning',Priority:'Medium'};
 case 'idea':return {Status:'Captured','Income Potential':'3','FI Alignment':'3','Simplicity':'3','Low Startup Cost':'3','Low Time Investment':'3','Market Opportunity':'3','Personal Interest':'3'};
 case 'lifelog':return {Date:t,Type:'Gratitude'};
 case 'review':return {Review:'Weekly review · '+fmtDay(monday()),Type:'Weekly','Period Start':monday(),Completed:true};
 case 'knowledge':return {Status:'To review',Usefulness:'Useful',Type:pre==='ai'?'Prompt':'Book'};
 case 'career':return {Status:'Idea',Date:t,Priority:'Medium'};
 case 'admin':return {Type:'Renewal or subscription'};
 case 'goal':return {'Goal Type':'90-Day',Status:'Active'};
 case 'milestone':return {Status:'Not Started'};
 case 'vision':return {Status:'Active',Type:'Key goal'};
 case 'business':return {Status:'Active'};
 case 'bucket':return {Status:'Someday',Category:'Travel'};
 case 'chore':return {Date:t,Count:1,Chore:pre||'Other'};
 case 'time':var tm={Date:t,Hours:1,Category:pre||'Client work'};if(tm.Category==='Client work'){var ac=activeClients();if(ac.length===1)tm.Client=[ac[0].id];}return tm;
 case 'scenario':return D.plan?{Plan:[D.plan.id]}:{};
 case 'lifestyle':return {Type:pre||'Maintenance',Status:pre==='Wishlist'?'Want':'Own it'};
 default:return {};}}
var modalKind=null;
function openModal(kind,pre){if(!D)return;var f=FORMS[kind](pre);modalKind=kind;
 document.getElementById('modal').innerHTML='<div class="mback" data-act="closeback"><form class="modal" id="mform" role="dialog" aria-modal="true" aria-label="'+f.t+'"><h2>'+f.t+'</h2><div class="fields">'+f.h+'</div><div class="acts"><button type="button" class="btn" data-act="close">Cancel</button><button type="submit" class="btn pri">'+(kind==='settings'?'Save':'Save to Notion')+'</button></div></form></div>';
 var first=document.querySelector('#mform input,#mform select');if(first)first.focus();}
function closeModal(){modalKind=null;EDIT=null;document.getElementById('modal').innerHTML='';}
function submitModal(fd){var v={};fd.forEach(function(val,k){v[k]=String(val).trim();});var k=modalKind;
 if(k==='settings'){UI.incomeTarget=Math.max(0,Number(v.incomeTarget)||0);UI.profitGoal=Math.max(0,Number(v.profitGoal)||0);UI.fx=Math.max(0,Number(v.fx)||0.92);saveUI();closeModal();render(true);toast('Targets saved');return;}
 var map={task:'createTask',tx:'createTx',client:'createClient',project:'createProject',idea:'createIdea',lifelog:'createLifeLog',review:'createReview',knowledge:'createKnowledge',career:'createCareer',admin:'createAdmin'};
 v.type=map[k];if(k==='tx'&&v.currency==='USD'&&v.rate){UI.fx=Number(v.rate)||UI.fx;saveUI();}
 closeModal();act(v,'Saved to Notion');}

/* ---------- events ---------- */
document.addEventListener('click',function(e){var el=e.target.closest('[data-act]');if(!el)return;var a=el.getAttribute('data-act');
 if(a==='closeback'){if(e.target===el)closeModal();return;}
 if(a==='toggle'){var id=el.getAttribute('data-id'),t=D.tasks.find(function(x){return x.id===id;});if(!t)return;var done=!isDone(t);t.status=done?'Done':'Not Started';render(true);act({type:'toggleTask',id:id,done:done},done?'Done. Saved to Notion':'Reopened in Notion');}
 else if(a==='new'){var nk=el.getAttribute('data-kind'),pr=el.getAttribute('data-pre');openEditor(nk,null,newDefaults(nk,pr));}
 else if(a==='edit'){openEditor(el.getAttribute('data-e'),el.getAttribute('data-id'));}
 else if(a==='del'){if(!EDIT||!EDIT.id)return;if(!el.classList.contains('armed')){el.classList.add('armed');el.innerHTML=icon('trash')+'Click again to delete';return;}var de=EDIT;closeModal();act({type:'delete',entity:de.e,id:de.id},'Deleted. It is in Notion\'s trash for 30 days.');}
 else if(a==='bucketdone'){var bi=(D.bucket||[]).find(function(x){return x.id===el.getAttribute('data-id');});if(!bi)return;var nowD=bi.status!=='Done';bi.status=nowD?'Done':'Someday';render(true);act({type:'save',entity:'bucket',id:bi.id,values:nowD?{Status:'Done','Done Date':isoToday()}:{Status:'Planning','Done Date':''}},nowD?'Lived it! Saved to Notion':'Back on the list');}
 else if(a==='mkplan'){act({type:'createPlan'},'Plan created');}
 else if(a==='habit'){var tl=todayLog(),f=el.getAttribute('data-f'),nm=HAB.find(function(x){return x[0]===f;})[1],nv=!(tl&&tl.habits[nm]);if(tl){tl.habits[nm]=nv;tl.score=null;}render(true);act({type:'daily',id:tl?tl.id:null,date:isoToday(),field:f,value:nv},nv?'Habit ticked':'Habit unticked');}
 else if(a==='energy'){var tl2=todayLog();act({type:'daily',id:tl2?tl2.id:null,date:isoToday(),field:'energy',value:Number(el.getAttribute('data-v'))},'Energy saved');}
 else if(a==='maint'){act({type:'maintenanceDone',id:el.getAttribute('data-id'),repeat:Number(el.getAttribute('data-r'))},'Next date set');}
 else if(a==='gotit'){act({type:'adminGotIt',id:el.getAttribute('data-id'),value:el.getAttribute('data-v')==='1'},'Updated');}
 else if(a==='addidea'){var x=IDEA_BANK[+el.getAttribute('data-i')];if(!x)return;act({type:'save',entity:'idea',values:{Idea:x.t,Status:'Captured','Business Model':x.m,Description:x.d,'Next Action':x.next,'Potential Monthly Revenue (EUR)':x.rev}},'Added to your ideas');}
 else if(a==='kfilter'){kFilter[el.getAttribute('data-w')].t=el.getAttribute('data-t');render(true);}
 else if(a==='settings'){openModal('settings');}
 else if(a==='close'){closeModal();}
 else if(a==='go'){location.hash=el.getAttribute('data-to');}
 else if(a==='tpick'){openTimerPicker();}
 else if(a==='chplus'){choreBump(el.getAttribute('data-c'),1);}
 else if(a==='chminus'){choreBump(el.getAttribute('data-c'),-1);}
 else if(a==='tstart'){if(document.querySelector('.tpicker'))closeModal();startTimer(el.getAttribute('data-cat'));}
 else if(a==='tstop'){var rt=runningTimer();if(rt)stopTimer(rt);}
 else if(a==='tdiscard'){var rd=runningTimer();if(!rd)return;if(!el.classList.contains('armed')){el.classList.add('armed');el.textContent='Tap again to discard';return;}try{localStorage.removeItem('lifeos.timer.'+rd.id);}catch(e){}act({type:'delete',entity:'time',id:rd.id},'Timer discarded');}
 else if(a==='speak'){if(speaking)stopTalk();else if(D)speak(briefing().say,function(){briefPending=false;});}
 else if(a==='voice'){UI.voice=UI.voice===false;saveUI();if(!UI.voice)stopTalk();render(true);toast(UI.voice?'I will greet you each morning':'Morning voice off');}
 else if(a==='refresh'){toast('Refreshing…');load(true);}
 else if(a==='cmode'){UI.calc.mode=el.getAttribute('data-m');saveUI();render(true);}
 else if(a==='apply'){var sl=document.getElementById('applySel');if(!sl)return;var m=calcModel(UI.calc),i=D.ideas.find(function(x){return x.id===sl.value;});flash=i?'Saved '+eur(m.rev)+' a month to "'+i.name+'".':'';act({type:'ideaRevenue',id:sl.value,revenue:Math.round(m.rev)},'Revenue saved to the idea');}
 else if(a==='theme'){var th=curTheme()==='dark'?'light':'dark';document.documentElement.setAttribute('data-theme',th);try{localStorage.setItem(TKEY,th);}catch(x){}render(true);}
});
document.addEventListener('change',function(e){var el=e.target,a=el.getAttribute&&el.getAttribute('data-act');
 if(a==='cstatus')act({type:'clientStatus',id:el.getAttribute('data-id'),status:el.value},'Client updated');
 else if(a==='kstatus')act({type:'knowledgeStatus',id:el.getAttribute('data-id'),status:el.value},'Status saved');
 else if(a==='cstatus2')act({type:'careerStatus',id:el.getAttribute('data-id'),status:el.value},'Career log updated');
 else if(el.hasAttribute&&el.hasAttribute('data-win')){var tl3=todayLog();if((tl3&&tl3.win||'')!==el.value)act({type:'daily',id:tl3?tl3.id:null,date:isoToday(),field:'win',value:el.value},'Win saved');}
 else if(a==='istatus')act({type:'ideaStatus',id:el.getAttribute('data-id'),status:el.value},'Idea updated');
 else if(el.hasAttribute&&el.hasAttribute('data-planfield')&&D.plan)act({type:'planField',id:D.plan.id,field:el.getAttribute('data-planfield'),value:el.value},'Plan updated');
 else if(el.hasAttribute&&el.hasAttribute('data-plantarget')&&D.plan)act({type:'planTargetDate',id:D.plan.id,value:el.value},'Target date saved');
});
document.addEventListener('input',function(e){var el=e.target;if(!el.hasAttribute)return;
 if(el.hasAttribute('data-calc')){UI.calc[el.getAttribute('data-calc')]=Math.max(0,parseFloat(el.value)||0);saveUI();var c=document.getElementById('calcOut');if(c)c.innerHTML=calcOut();var ch=document.getElementById('cogsHint');if(ch)ch.textContent=cogsHint();}
 else if(el.hasAttribute('data-ksearch')){var w=el.getAttribute('data-ksearch');kFilter[w].q=el.value;var box=document.getElementById('klist-'+w);if(box)box.innerHTML=kGrid(kList(w).list);}
 else if(el.hasAttribute('data-goal')){UI.profitGoal=Math.max(0,parseFloat(el.value)||0);saveUI();var c2=document.getElementById('calcOut');if(c2)c2.innerHTML=calcOut();}
});
document.addEventListener('submit',function(e){if(e.target.id==='eform'){e.preventDefault();var vals=readEditor(e.target),ed0=EDIT;if(ed0.id&&!Object.keys(vals).length){closeModal();toast('Nothing changed');return;}closeModal();act({type:'save',entity:ed0.e,id:ed0.id,values:vals},ed0.id?'Changes saved to Notion':'Added to Notion');return;}if(e.target.id==='mform'){e.preventDefault();submitModal(new FormData(e.target));}});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&modalKind)closeModal();});
window.addEventListener('hashchange',function(){stopTalk();render(false);window.scrollTo(0,0);});
// Browsers only let a page talk after a tap or click, so the morning greeting waits for the first one.
function firstGesture(e){if(e.target.closest&&e.target.closest('[data-act="speak"],[data-act="voice"]'))return;autoBrief();}
document.addEventListener('pointerdown',firstGesture,true);document.addEventListener('keydown',firstGesture,true);
document.addEventListener('load',function(e){var t=e.target;if(t&&t.classList&&t.classList.contains('holoimg')){HOLO_OK=true;var c=document.getElementById('holo');if(c)c.classList.add('hasimg');}},true);
document.addEventListener('visibilitychange',function(){if(!document.hidden&&D&&Date.now()-new Date(D.loadedAt).getTime()>120000)load(false);});

render(false);load(false);
})();
