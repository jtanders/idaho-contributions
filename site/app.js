const DEF={scope:'Legislature',elect:'',year:'',district:'',office:'',party:'',dtype:'',home:'',rq:'',dq:'',loans:false,group:'district',order:'amount',picks:[],rsort:'big'};
const P=()=>({...DEF,...dash.params()});
const TYPES=['Individuals','Companies','Other candidates','PACs','Party committees',"Candidate's own money",'Not itemized'];
const KIND=['Contribution','Returned','Loan','In-kind'];
const NODIST='No district (committees)';
const yearOf=t=>new Date(Date.UTC(2024,0,1+t)).getUTCFullYear();
const all=(sel,fn)=>document.querySelectorAll(sel).forEach(fn);
// Positions of the records that pass the filters
let memo={};
function keep(c,p){
  const id=JSON.stringify([p.scope,p.elect,p.year,p.district,p.office,p.party,p.dtype,p.home,p.rq,p.dq,p.loans]);
  if(memo.id===id&&memo.c===c)return memo.out;
  const rq=p.rq.trim().toLowerCase(),dq=p.dq.trim().toLowerCase(),x=c.tx;
  const f=c.filers.map(r=>(!p.scope||r[1]===p.scope)&&(!p.elect||r[5]===+p.elect)&&(!p.district||r[2]===p.district)&&(!p.office||r[3]===p.office)&&(!p.party||r[4]===p.party)&&(!rq||r[0].toLowerCase().includes(rq)));
  const d=c.donors.map(r=>(p.dtype===''||r[3]===+p.dtype)&&(!p.home||(p.home==='in'?r[2]==='ID':r[2]!==''&&r[2]!=='ID'))&&(!dq||r[0].toLowerCase().includes(dq)));
  const out=[];
  for(let i=0;i<x.f.length;i++)if(f[x.f[i]]&&d[x.d[i]]&&(p.loans||x.k[i]!==2)&&(!p.year||yearOf(x.t[i])===+p.year))out.push(i);
  memo={id,c,out};return out;
}
// Which bar a record belongs to: [key, label, small print]
function groupOf(c,g){
  const x=c.tx,F=c.filers,D=c.donors;
  return {
    district:i=>{const r=F[x.f[i]];return [r[2]||NODIST,r[2]||NODIST,'']},
    recipient:i=>{const r=F[x.f[i]];return [r[0]+' | '+r[3]+' | '+r[2],r[0],r[3]?r[3]+', '+r[2].replace('Legislative District','LD'):r[1]]},
    office:i=>{const v=F[x.f[i]][3]||'Committees';return [v,v,'']},
    party:i=>{const v=F[x.f[i]][4];return [v,v,'']},
    scope:i=>{const v=F[x.f[i]][1];return [v,v,'']},
    dtype:i=>{const v=TYPES[D[x.d[i]][3]];return [v,v,'']},
    donor:i=>{const r=D[x.d[i]];return [String(x.d[i]),r[0],r[1]]},
    dcity:i=>{const r=D[x.d[i]],v=r[1]?r[1]+(r[2]?', '+r[2]:''):'Not given';return [v,v,'']},
    dstate:i=>{const v=D[x.d[i]][2]||'Not given';return [v,v,'']},
    elect:i=>{const v=F[x.f[i]][5]?String(F[x.f[i]][5]):'Committees';return [v,v,'']},
    year:i=>{const v=String(yearOf(x.t[i]));return [v,v,'']}
  }[g];
}
const named=(c,d)=>c.donors[d][3]!==6;
const day=t=>new Date(Date.UTC(2024,0,1+t)).toISOString().slice(0,10);

dash.calc('summary',{inputs:['contrib'],title:'Totals for the filters',description:'Money, records, donors and recipients after the filters.',fn:(contrib)=>{
  if(!contrib)return [];
  const p=P(),ix=keep(contrib,p),x=contrib.tx,ds=new Set(),rs=new Set();let total=0,out=0,known=0,count=0;
  for(const i of ix){const d=x.d[i],r=contrib.filers[x.f[i]];total+=x.c[i];if(x.k[i]!==1)count++;if(named(contrib,d))ds.add(d);rs.add(r[0]+'|'+r[1]);
    const s=contrib.donors[d][2];if(s){known+=x.c[i];if(s!=='ID')out+=x.c[i]}}
  return [{total:total/100,count,rows:ix.length,donors:ds.size,recipients:rs.size,out_share:known>0?out/known:0}];
}});
dash.calc('groups',{inputs:['contrib'],title:'Totals by the chosen comparison',description:'Net money for each bar, split by the recipient\'s party.',fn:(contrib)=>{
  if(!contrib)return [];
  const p=P(),x=contrib.tx,of=groupOf(contrib,p.group),m=new Map();
  for(const i of keep(contrib,p)){const [key,label,sub]=of(i);let g=m.get(key);if(!g)m.set(key,g={key,label,sub,total:0,republican:0,democratic:0,other:0});
    const party=contrib.filers[x.f[i]][4],a=x.c[i];g.total+=a;g[party==='Republican'?'republican':party==='Democratic'?'democratic':'other']+=a}
  return [...m.values()].sort((a,b)=>b.total-a.total).slice(0,400).map(g=>({...g,total:g.total/100,republican:g.republican/100,democratic:g.democratic/100,other:g.other/100}));
}});
dash.calc('topdonors',{inputs:['contrib'],title:'Biggest donors',description:'The 15 named donors who gave most under the filters.',fn:(contrib)=>{
  if(!contrib)return [];
  const x=contrib.tx,m=new Map();
  for(const i of keep(contrib,P())){const d=x.d[i];if(!named(contrib,d))continue;let g=m.get(d);if(!g)m.set(d,g={total:0,r:new Set()});g.total+=x.c[i];g.r.add(contrib.filers[x.f[i]][0])}
  return [...m].sort((a,b)=>b[1].total-a[1].total).slice(0,15).map(([d,g])=>({key:String(d),donor:contrib.donors[d][0],place:[contrib.donors[d][1],contrib.donors[d][2]].filter(Boolean).join(', '),recipients:g.r.size,total:g.total/100}));
}});
const chosen=(groups,p)=>{const by=new Map(groups.map(g=>[g.key,g])),t=(p.picks||[]).filter(k=>by.has(k));return (t.length?t:groups.slice(0,3).map(g=>g.key)).map(k=>by.get(k))};
dash.calc('compare',{inputs:['contrib','groups'],title:'Side by side',description:'Measures for each ticked item.',fn:(contrib,groups)=>{
  if(!contrib||!groups)return [];
  const p=P(),x=contrib.tx,of=groupOf(contrib,p.group),m=new Map(chosen(groups,p).map(g=>[g.key,{g,n:0,gross:0,big:0,out:0,known:0,ind:0,org:0,self:0,d:new Map(),r:new Map()}]));
  for(const i of keep(contrib,p)){const s=m.get(of(i)[0]);if(!s)continue;const d=x.d[i],a=x.c[i],D=contrib.donors[d],r=contrib.filers[x.f[i]][0];
    if(x.k[i]!==1){s.n++;s.gross+=a}if(D[2]){s.known+=a;if(D[2]!=='ID')s.out+=a}
    if(D[3]===0)s.ind+=a;else if(D[3]===1||D[3]===3)s.org+=a;else if(D[3]===5)s.self+=a;
    if(named(contrib,d))s.d.set(d,(s.d.get(d)||0)+a);s.r.set(r,(s.r.get(r)||0)+a)}
  const share=(v,t)=>t>0?v/t:0,top=(map,name)=>[...map].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,v])=>({name:name(k),total:v/100}));
  return [...m.values()].map(s=>({key:s.g.key,label:s.g.label,total:s.g.total,count:s.n,average:s.n?s.gross/s.n/100:0,donors:s.d.size,individuals:share(s.ind,s.g.total*100),companies_pacs:share(s.org,s.g.total*100),own_money:share(s.self,s.g.total*100),out_of_state:share(s.out,s.known),top_donors:top(s.d,k=>contrib.donors[k][0]),top_recipients:top(s.r,k=>k)}));
}});
dash.calc('months',{inputs:['contrib','groups'],title:'Money by month',description:'Net money received each month for each ticked item.',fn:(contrib,groups)=>{
  if(!contrib||!groups)return [];
  const p=P(),x=contrib.tx,of=groupOf(contrib,p.group),cs=chosen(groups,p),at=new Map(cs.map((g,j)=>[g.key,j])),first=contrib.years[0],count=contrib.years.length*12,v=cs.map(()=>Array(count).fill(0));
  const mon=[];for(let t=0;t<count*31;t++){const d=new Date(Date.UTC(2024,0,1+t));mon.push((d.getUTCFullYear()-first)*12+d.getUTCMonth())}
  for(const i of keep(contrib,p)){const j=at.get(of(i)[0]);if(j!==undefined)v[j][mon[x.t[i]]]+=x.c[i]}
  const [a,b]=p.year?[(p.year-first)*12,(p.year-first)*12+12]:[0,count],rows=[];
  cs.forEach((g,j)=>{for(let k=a;k<b;k++)rows.push({key:g.key,label:g.label,month:(first+Math.floor(k/12))+'-'+String(k%12+1).padStart(2,'0'),total:v[j][k]/100})});
  return rows;
}});
const record=(c,i)=>{const x=c.tx,F=c.filers[x.f[i]],D=c.donors[x.d[i]];return {id:String(x.i[i]),date:day(x.t[i]),donor:D[0],city:[D[1],D[2]].filter(Boolean).join(', '),donor_type:TYPES[D[3]],recipient:F[0],race:F[3]?F[3]+', '+F[2]:F[1],party:F[4],election_year:F[5]||'',kind:KIND[x.k[i]],amount:x.c[i]/100}};
const ordered=(c,p)=>{const x=c.tx;return [...keep(c,p)].sort(p.rsort==='new'?(a,b)=>x.t[b]-x.t[a]||x.c[b]-x.c[a]:(a,b)=>x.c[b]-x.c[a])};
dash.calc('records',{inputs:['contrib'],title:'Individual contributions',description:'The first 25 matching records.',fn:(contrib)=>contrib?ordered(contrib,P()).slice(0,25).map(i=>record(contrib,i)):[]});

const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}),usd2=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}),int=new Intl.NumberFormat('en-US');
const short=v=>{const a=Math.abs(v),s=v<0?'-$':'$';return a>=1e6?s+(a/1e6).toFixed(a>=1e7?1:2)+'M':a>=1e4?s+Math.round(a/1e3)+'K':a>=1e3?s+(a/1e3).toFixed(1)+'K':s+Math.round(a)};
const pct=v=>(v*100).toFixed(1)+'%';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const say=(e,s,none)=>{e.replaceChildren(el('p','ic-note',s==='error'?'This part failed to load.':s==='ok'?none:'Loading contributions…'))};
const figure=(name,src,fmt)=>dash.draw(name,e=>{const s=dash.data(src),v=s.status==='ok'&&s.data[0];e.textContent=v?fmt(v):'—';if(s.status!=='loading')e.classList.remove('dash-skeleton')});
figure('kTotal','summary',r=>short(r.total));figure('kN','summary',r=>int.format(r.count));figure('kD','summary',r=>int.format(r.donors));figure('kR','summary',r=>int.format(r.recipients));figure('kO','summary',r=>pct(r.out_share));figure('matching','summary',r=>int.format(r.rows));
dash.draw('shown',e=>{const s=dash.data('records');e.textContent=s.status==='ok'?int.format(s.data.length):'—'});
const SC={Legislature:'Legislative candidates',Statewide:'Statewide candidates',County:'County candidates',City:'City candidates',Judicial:'Judicial candidates','Other local':'School and other local candidates',PACs:'PACs','Party committees':'Party committees','':'Candidates, PACs and party committees'};
dash.draw('scopeName',e=>{e.textContent=SC[P().scope]});
dash.draw('leader',e=>{const s=dash.data('groups'),g=s.status==='ok'&&s.data;e.textContent=!g?'':g.length?(g.length>1?'Highest: '+g[0].label+' at '+short(g[0].total)+', then '+g[1].label+' at '+short(g[1].total)+'.':'All of it is '+g[0].label+'.'):'Nothing matches.'});

// Choices that come from the data
const natural=(a,b)=>String(a).localeCompare(String(b),'en',{numeric:true});
function choices(name,col,first){dash.draw(name,sel=>{const s=dash.data('contrib'),p=P();let v=[];
  if(s.status==='ok'&&s.data){v=[...new Set(s.data.filers.filter(r=>!p.scope||r[1]===p.scope).map(r=>r[col]).filter(Boolean))].map(String).sort(natural)}
  if(p[name]&&!v.includes(p[name]))v.unshift(p[name]);
  sel.replaceChildren(new Option(first,''),...v.map(o=>new Option(o,o)));sel.value=p[name];sel.disabled=!v.length})}
dash.draw('year',sel=>{const s=dash.data('contrib'),y=s.status==='ok'?s.data.years.map(String):[];sel.replaceChildren(new Option('All dates',''),...y.map(o=>new Option(o,o)));sel.value=P().year});
dash.draw('span',e=>{const s=dash.data('contrib'),f=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'});e.textContent=s.status==='ok'?f(s.data.years[0]+'-01-01')+' through '+f(s.data.asOf):'—'});
choices('elect',5,'All years');choices('district',2,'All districts');choices('office',3,'All offices');choices('party',4,'All parties');

const PICKABLE={district:'district',recipient:'rq',donor:'dq',office:'office',party:'party',scope:'scope',dtype:'dtype',elect:'elect',year:'year'};
const NEXT={district:'recipient',office:'recipient',party:'recipient',scope:'recipient',elect:'district',year:'district',dtype:'donor',recipient:'donor',donor:'recipient'};
function drill(g,group){const p=P();let v=g.label;if(group==='dtype')v=String(TYPES.indexOf(g.label));
  if(v===NODIST||v==='Committees')return;
  dash.setParams({[PICKABLE[group]]:v,group:NEXT[group],picks:[],...(group==='scope'?{district:'',office:'',elect:''}:{})})}
const canDrill=(g,group)=>PICKABLE[group]&&g.label!==NODIST&&g.label!=='Committees'&&g.label!=='(Not itemized)';
dash.draw('bars',e=>{const s=dash.data('groups'),p=P();if(s.status!=='ok'||!s.data.length)return say(e,s.status,'Nothing matches these filters. Reset them to start over.');
  const top=s.data.slice(0,45),max=Math.max(1,...top.map(g=>g.total)),rows=p.order==='name'?[...top].sort((a,b)=>natural(a.label,b.label)):top;
  const on=chosen(s.data,p).map(g=>g.key),ticked=(p.picks||[]).length>0;
  e.replaceChildren(...rows.map(g=>{const r=el('div','ic-row'),c=el('input');c.type='checkbox';c.checked=ticked&&on.includes(g.key);c.disabled=ticked&&!c.checked&&on.length>=4;c.setAttribute('aria-label','Compare '+g.label);
    c.onchange=()=>{const cur=ticked?on:[];dash.setParams({picks:c.checked?[...cur,g.key]:cur.filter(k=>k!==g.key)})};
    const go=canDrill(g,p.group),n=el(go?'button':'span','ic-name',g.label);if(go){n.type='button';n.onclick=()=>drill(g,p.group)}if(g.sub)n.append(' ',el('span','ic-sub',g.sub));
    const b=el('div','ic-bar');[['republican','--rep'],['democratic','--dem'],['other','--oth']].forEach(([k,col])=>{if(g[k]>0){const q=el('span');q.style.cssText='width:'+(g[k]/max*100)+'%;background:var('+col+')';b.append(q)}});
    r.append(c,n,b,el('span','ic-num',short(g.total)));return r}));
  if(s.data.length>45)e.append(el('p','ic-note','Showing the top 45 of '+(s.data.length>=400?'400 or more':s.data.length)+'. Narrow the filters to see the rest.'))});
dash.draw('topdonors',e=>{const s=dash.data('topdonors');e.replaceChildren(...(s.status==='ok'?s.data:[]).map(r=>{const t=el('tr');t.dataset.key=r.key;const a=el('td'),b=el('button','ic-name',r.donor);b.type='button';b.style.cssText='white-space:normal;padding:0';b.onclick=()=>dash.setParams({dq:r.donor,group:'recipient',picks:[]});a.append(b,el('div','ic-sub',r.place));t.append(a,el('td','ic-num',int.format(r.recipients)),el('td','ic-num',short(r.total)));return t}))});

dash.draw('compare',e=>{const s=dash.data('compare');if(s.status!=='ok'||!s.data.length)return say(e,s.status,'Nothing to compare under these filters.');
  const t=el('table','ic-t ic-cmp'),h=el('tr');h.append(el('th'));s.data.forEach((r,j)=>{const c=el('th'),i=el('i','ic-sw');i.style.background=dash.colors[j];c.append(i,r.label);h.append(c)});const th=el('thead');th.append(h);const b=el('tbody');
  const line=(name,f)=>{const q=el('tr');q.append(el('td','ic-sub',name));s.data.forEach(r=>{const c=el('td');const v=f(r);if(typeof v==='string')c.textContent=v;else c.append(...v);q.append(c)});b.append(q)};
  line('Total raised',r=>usd.format(r.total));line('Contributions',r=>int.format(r.count));line('Average contribution',r=>usd.format(r.average));line('Named donors',r=>int.format(r.donors));
  line('From individuals',r=>pct(r.individuals));line('From companies and PACs',r=>pct(r.companies_pacs));line("Candidates' own money",r=>pct(r.own_money));line('From out of state',r=>pct(r.out_of_state));
  const list=k=>r=>r[k].map(o=>el('div','',o.name+', '+short(o.total)));const g=P().group;
  if(g!=='donor')line('Top donors',list('top_donors'));if(g!=='recipient')line('Top recipients',list('top_recipients'));
  t.append(th,b);e.replaceChildren(t)});

const NS='http://www.w3.org/2000/svg',svg=(t,a,txt)=>{const n=document.createElementNS(NS,t);for(const k in a)n.setAttribute(k,a[k]);if(txt!=null)n.textContent=txt;return n};
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],mName=m=>MON[+m.slice(5)-1]+' '+m.slice(0,4);
dash.draw('trend',e=>{const s=dash.data('months');if(s.status!=='ok'||!s.data.length)return say(e,s.status,'No months to show.');
  const ser=[];s.data.forEach(r=>{let q=ser.find(o=>o.key===r.key);if(!q)ser.push(q={key:r.key,label:r.label,v:[]});q.v.push(r)});
  const W=e.clientWidth||600,H=250,n=ser[0].v.length,vals=s.data.map(r=>r.total),raw=Math.max(1,...vals)/4,mag=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].map(k=>k*mag).find(k=>k>=raw),hi=Math.ceil(Math.max(1,...vals)/step)*step,lo=Math.min(0,Math.floor(Math.min(...vals)/step)*step);
  const L=58,R=12,T=12,B=26,X=i=>L+(W-L-R)*i/(n-1),Y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  const g=svg('svg',{width:W,height:H,role:'img','aria-label':'Money received each month for '+ser.map(q=>q.label).join('; ')});g.style.display='block';
  for(let v=lo;v<=hi+step/2;v+=step){const l=svg('line',{x1:L,x2:W-R,y1:Y(v),y2:Y(v)});l.style.stroke='var(--cds-chart-grid)';g.append(l,svg('text',{x:L-8,y:Y(v)+4,'text-anchor':'end',class:'ic-ax'},short(v)))}
  const every=n<=12?(W<520?3:1):(W<520||n>48?12:6);ser[0].v.forEach((r,i)=>{if(i%every===0)g.append(svg('text',{x:X(i),y:H-6,'text-anchor':i?'middle':'start',class:'ic-ax'},n<=12?MON[i]:mName(r.month)))});
  ser.forEach((q,j)=>{const l=svg('path',{d:q.v.map((r,i)=>(i?'L':'M')+X(i).toFixed(1)+','+Y(r.total).toFixed(1)).join(''),fill:'none','stroke-width':2,'stroke-linejoin':'round'});l.style.stroke=dash.colors[j];g.append(l)});
  const cur=svg('line',{y1:T,y2:H-B});cur.style.stroke='var(--cds-chart-reference)';cur.style.display='none';g.append(cur);
  const key=el('div','ic-leg');key.style.marginTop='8px';ser.forEach((q,j)=>{const o=el('span'),i=el('i','ic-sw');i.style.background=dash.colors[j];o.append(i,q.label);key.append(o)});
  const tip=el('div','ic-tip');tip.hidden=true;const box=el('div');box.style.position='relative';box.append(g,tip);
  g.onpointermove=ev=>{const px=ev.clientX-g.getBoundingClientRect().left,i=Math.max(0,Math.min(n-1,Math.round((px-L)/(W-L-R)*(n-1))));cur.style.display='';cur.setAttribute('x1',X(i));cur.setAttribute('x2',X(i));
    tip.replaceChildren(el('b','',mName(ser[0].v[i].month)),...ser.map(q=>el('div','',q.label+': '+usd.format(q.v[i].total))));tip.hidden=false;const w=tip.offsetWidth;tip.style.left=Math.max(0,X(i)+12+w>W?X(i)-w-12:X(i)+12)+'px';tip.style.top='8px'};
  g.onpointerleave=()=>{tip.hidden=true;cur.style.display='none'};
  e.replaceChildren(key,box)});
dash.draw('records',e=>{const s=dash.data('records');e.replaceChildren(...(s.status==='ok'?s.data:[]).map(r=>{const t=el('tr');t.dataset.key=r.id;t.append(el('td','ic-num',r.date),el('td','',r.donor),el('td','',r.city),el('td','',r.recipient),el('td','',r.race),el('td','',r.kind),el('td','ic-num',usd2.format(r.amount)));t.firstChild.style.textAlign='left';return t}))});

// Controls
const HOME={Legislature:'district',Statewide:'office',County:'district',City:'district',Judicial:'district','Other local':'district',PACs:'recipient','Party committees':'recipient','':'scope'};
all('.ic [data-p]',c=>{const k=c.dataset.p;let wait;
  if(c.type==='search')c.addEventListener('input',()=>{clearTimeout(wait);wait=setTimeout(()=>dash.setParams({[k]:c.value,picks:[]}),300)});
  else c.addEventListener('change',()=>{const v=c.type==='checkbox'?c.checked:c.value;
    dash.setParams(k==='scope'?{scope:v,district:'',office:'',party:'',elect:'',group:HOME[v],picks:[]}:k==='group'?{group:v,picks:[]}:{[k]:v})})});
all('#reset',b=>b.addEventListener('click',()=>{all('.ic input[type=search]',i=>{i.value=''});dash.resetParams()}));
all('#clearpicks',b=>b.addEventListener('click',()=>dash.setParams({picks:[]})));
dash.onData(()=>{const p=P();all('.ic [data-p]',c=>{if(c.hasAttribute('data-draw')||(c===document.activeElement&&c.type==='search'))return;if(c.type==='checkbox')c.checked=p[c.dataset.p];else c.value=p[c.dataset.p]});all('#clearpicks',b=>{b.hidden=!(p.picks||[]).length})});
all('#csv',b=>b.addEventListener('click',async()=>{const s=dash.data('contrib');if(s.status!=='ok')return;let ok=true;b.disabled=true;
  try{const q=v=>{let t=String(v);if(typeof v==='string'&&/^[=+\-@]/.test(t))t="'"+t;return /[",\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t};
    const rows=ordered(s.data,P()).map(i=>record(s.data,i)),cols=['id','date','donor','city','donor_type','recipient','race','party','election_year','kind','amount'];
    const url=URL.createObjectURL(new Blob(['\ufeff'+[cols.join(','),...rows.map(r=>cols.map(k=>q(r[k])).join(','))].join('\n')],{type:'text/csv'})),link=el('a');link.href=url;link.download='idaho-contributions.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}catch{ok=false}
  b.disabled=false;all('#csvfail',n=>{n.hidden=ok})}));
