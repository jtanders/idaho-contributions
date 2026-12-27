const DEF={sec:'candidates',donor:'',scope:'Legislature',elect:'',year:'',district:'',office:'',party:'',dtype:'',home:'',rq:'',dq:'',loans:false,group:'district',order:'amount',picks:[],rsort:'big',city:'',mapview:'idaho',measure:'',allmeasures:false,tab:'overview',tables:[]};
// Three kinds of money, plus everything together. The scope filter decides which one is showing.
const RACES=['Legislature','Statewide','County','City','Judicial','Other local'];
const SECTIONS={
  candidates:{scope:'Legislature',group:'district',scopes:[['Legislature','Legislative candidates'],['Statewide','Statewide candidates'],['County','County candidates'],['City','City candidates'],['Judicial','Judicial candidates'],['Other local','Schools and other local'],['Candidates','All candidates']],groups:['district','recipient','office','party','scope','dtype','donor','dcity','dstate','elect','year'],who:'Candidates'},
  pacs:{scope:'PACs',group:'recipient',scopes:[['PACs','PACs'],['Party committees','Party committees'],['Committees','PACs and party committees']],groups:['recipient','scope','dtype','donor','dcity','dstate','year'],who:'Committees'},
  initiatives:{scope:'Ballot measures',group:'recipient',scopes:[['Ballot measures','Ballot measure committees']],groups:['recipient','office','dtype','donor','dcity','dstate','year'],who:'Committees'},
  donors:{scope:'',group:'dcity',scopes:[['','Everyone'],['Candidates','Candidates'],['PACs','PACs'],['Party committees','Party committees'],['Ballot measures','Ballot measure committees']],groups:['scope','recipient','party','dtype','donor','dcity','dstate','year'],who:'Recipients'}};
const inScope=(v,scope)=>!scope||v===scope||(scope==='Candidates'?RACES.includes(v):scope==='Committees'&&(v==='PACs'||v==='Party committees'));
const P=()=>({...DEF,...dash.params()}),SEC=()=>P().sec;
const TYPES=['Individuals','Companies','Other candidates','PACs','Party committees',"Candidate's own money",'Not itemized'];
const KIND=['Contribution','Returned','Loan','In-kind'];
const NODIST='No district (committees)';
const yearOf=t=>new Date(Date.UTC(2024,0,1+t)).getUTCFullYear();
const all=(sel,fn)=>document.querySelectorAll(sel).forEach(fn);
// Donor cities, tidied so spelling variants land on one place: "ID|boise"
let MAP=null,PLACES=null;
const placeOf=d=>{if(d.length>4&&d[5]===PLACES)return d[4];let k='';if(d[1]&&d[2]){k=d[1].toLowerCase().replace(/\bst\b\.?/g,'saint').replace(/\bft\b\.?/g,'fort').replace(/\bmt\b\.?/g,'mount').replace(/[^a-z]/g,'');const q=PLACES&&PLACES[d[2]];if(q&&typeof q[k]==='string')k=q[k];k=d[2]+'|'+k}d[4]=k;d[5]=PLACES;return k};
// Positions of the records that pass the filters
let memo={};
function keep(c,p){
  const id=JSON.stringify([p.scope,p.elect,p.year,p.district,p.office,p.party,p.dtype,p.home,p.rq,p.dq,p.loans,p.city,p.donor]);
  if(memo.id===id&&memo.c===c)return memo.out;
  const rq=p.rq.trim().toLowerCase(),dq=p.dq.trim().toLowerCase(),x=c.tx;
  const f=c.filers.map(r=>inScope(r[1],p.scope)&&(!p.elect||r[5]===+p.elect)&&(!p.district||r[2]===p.district)&&(!p.office||r[3]===p.office)&&(!p.party||r[4]===p.party)&&(!rq||r[0].toLowerCase().includes(rq)));
  const d=c.donors.map((r,j)=>(p.donor===''||j===p.donor)&&(p.dtype===''||r[3]===+p.dtype)&&(!p.home||(p.home==='in'?r[2]==='ID':p.home==='out'?r[2]!==''&&r[2]!=='ID':r[2]===p.home))&&(!dq||r[0].toLowerCase().includes(dq))&&(!p.city||placeOf(r)===p.city));
  const out=[];
  for(let i=0;i<x.f.length;i++)if(f[x.f[i]]&&d[x.d[i]]&&(p.loans||x.k[i]!==2)&&(!p.year||yearOf(x.t[i])===+p.year))out.push(i);
  memo={id,c,out};return out;
}
// Which bar a record belongs to: [key, label, small print]
function groupOf(c,g){
  const x=c.tx,F=c.filers,D=c.donors;
  return {
    district:i=>{const r=F[x.f[i]];return [r[2]||NODIST,r[2]||NODIST,'']},
    recipient:i=>{const r=F[x.f[i]];return [r[0]+' | '+r[3]+' | '+r[2],r[0],SEC()==='pacs'&&P().scope!=='Committees'||SEC()==='initiatives'?'':r[3]?r[3]+(r[2]?', '+r[2].replace('Legislative District','LD'):''):r[1]]},
    office:i=>{const f=F[x.f[i]],v=f[3]||(f[1]==='Ballot measures'?'Measure not stated':'Committees');return [v,v,'']},
    party:i=>{const v=F[x.f[i]][4];return [v,v,'']},
    scope:i=>{let v=F[x.f[i]][1];if(SEC()==='donors'&&RACES.includes(v))v='Candidates';return [v,v,'']},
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
// Bars are split by the recipient's party for candidates, and by who gave for committees, which mostly have no party
const PARTY=[['Republican','#e15759'],['Democratic','#3f74b0'],['Other or nonpartisan','#a3a09b']],GIVERS=[['Individuals','#12a08a'],['Companies','#6a55c2'],['PACs, parties and candidates','#cf6f12'],['Other','#a3a09b']];
const sideOf=v=>v==='Republican'?0:v==='Democratic'?1:2;
const DEST=[['Candidates','#cf6f12'],['PACs','#6a55c2'],['Party committees','#12a08a'],['Ballot measures','#a83a6e']],destOf=v=>v==='PACs'?1:v==='Party committees'?2:v==='Ballot measures'?3:0;
const split=()=>SEC()==='candidates'?PARTY:SEC()==='donors'?DEST:GIVERS;
const partOf=(c,i)=>SEC()==='candidates'?sideOf(c.filers[c.tx.f[i]][4]):SEC()==='donors'?destOf(c.filers[c.tx.f[i]][1]):[0,1,2,2,2,3,3][c.donors[c.tx.d[i]][3]];
dash.calc('groups',{inputs:['contrib'],fn:c=>{if(!c)return [];const p=P(),of=groupOf(c,p.group),n=split().length,m=new Map();
  for(const i of keep(c,p)){const [key,label,sub]=of(i);let g=m.get(key);if(!g)m.set(key,g={key,label,sub,total:0,v:Array(n).fill(0)});g.total+=c.tx.c[i];g.v[partOf(c,i)]+=c.tx.c[i]}
  return [...m.values()].sort((a,b)=>b.total-a.total).slice(0,400).map(g=>({...g,total:g.total/100,v:g.v.map(q=>q/100)}))}});
dash.calc('topdonors',{inputs:['contrib'],title:'Biggest donors',description:'The 25 named donors who gave most under the filters.',fn:(contrib)=>{
  if(!contrib)return [];
  const x=contrib.tx,m=new Map();
  for(const i of keep(contrib,P())){const d=x.d[i];if(!named(contrib,d))continue;let g=m.get(d);if(!g)m.set(d,g={total:0,r:new Set()});g.total+=x.c[i];g.r.add(contrib.filers[x.f[i]][0])}
  return [...m].sort((a,b)=>b[1].total-a[1].total).slice(0,25).map(([d,g])=>({key:String(d),donor:contrib.donors[d][0],place:[contrib.donors[d][1],contrib.donors[d][2]].filter(Boolean).join(', '),recipients:g.r.size,total:g.total/100}));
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
const record=(c,i)=>{const x=c.tx,F=c.filers[x.f[i]],D=c.donors[x.d[i]];return {id:String(x.i[i]),date:day(x.t[i]),donor:D[0],city:[D[1],D[2]].filter(Boolean).join(', '),donor_type:TYPES[D[3]],recipient:F[0],race:F[3]?F[3]+(F[2]?', '+F[2]:''):F[1],party:F[4],election_year:F[5]||'',kind:KIND[x.k[i]],amount:x.c[i]/100}};
const ordered=(c,p)=>{const x=c.tx;return [...keep(c,p)].sort(p.rsort==='new'?(a,b)=>x.t[b]-x.t[a]||x.c[b]-x.c[a]:(a,b)=>x.c[b]-x.c[a])};
dash.calc('records',{inputs:['contrib'],title:'Individual contributions',description:'The first 25 matching records.',fn:(contrib)=>contrib?ordered(contrib,P()).slice(0,25).map(i=>record(contrib,i)):[]});

// Every chart below works from the same filtered records
const sums=(c,key,start)=>{const m=new Map();for(const i of keep(c,P())){const k=key(i);if(k==null)continue;let g=m.get(k);if(!g)m.set(k,g=start(i));g.total+=c.tx.c[i]/100}return [...m.values()].sort((a,b)=>b.total-a.total)};
const MONTHS=[];for(let t=0;t<366*30;t++){const d=new Date(Date.UTC(2024,0,1+t));MONTHS.push((d.getUTCFullYear()-2024)*12+d.getUTCMonth())}
const window_=(c,p)=>{const last=(+c.asOf.slice(0,4)-2024)*12+ +c.asOf.slice(5,7);return p.year?[(p.year-2024)*12,Math.min((p.year-2024)*12+12,last)]:[0,last]};
const mKey=k=>(2024+Math.floor(k/12))+'-'+String(k%12+1).padStart(2,'0');
dash.calc('splitmonths',{inputs:['contrib'],fn:c=>{if(!c)return [];const [a,b]=window_(c,P()),n=split().length,v=Array.from({length:b},(_,k)=>({month:mKey(k),v:Array(n).fill(0),total:0}));
  for(const i of keep(c,P())){const q=v[MONTHS[c.tx.t[i]]];if(!q)continue;const a=c.tx.c[i]/100;q.v[partOf(c,i)]+=a;q.total+=a}return v.slice(a)}});
// Donors tab: the biggest givers of each kind, and how much of the money comes in small or large amounts
const KINDS=[['Individuals',[0,5]],['Companies and organizations',[1]],['PACs, parties and candidates',[2,3,4]]];
const byDonor=c=>{const x=c.tx,m=new Map();for(const i of keep(c,P())){const d=x.d[i];if(!named(c,d))continue;let g=m.get(d);if(!g)m.set(d,g={id:d,total:0,v:[0,0,0,0],who:new Set()});const a=x.c[i]/100,f=c.filers[x.f[i]];g.total+=a;g.v[destOf(f[1])]+=a;g.who.add(f[0])}return [...m.values()].filter(g=>g.total>0).sort((a,b)=>b.total-a.total)};
dash.calc('givers',{inputs:['contrib'],fn:c=>c?byDonor(c):[]});
const SIZES=[[0,200,'Under $200'],[200,1000,'$200 to $999'],[1000,5000,'$1,000 to $4,999'],[5000,25000,'$5,000 to $24,999'],[25000,100000,'$25,000 to $99,999'],[100000,Infinity,'$100,000 or more']];
dash.calc('sizes',{inputs:['givers'],fn:d=>d&&d.length?SIZES.map(([a,b,name])=>{const g=d.filter(r=>r.total>=a&&r.total<b);return {name,count:g.length,total:g.reduce((t,r)=>t+r.total,0)}}):[]});
// PAC money that reached candidates, whatever the other filters say, except dates and donor name
dash.calc('pacgiving',{inputs:['contrib'],fn:c=>{if(!c)return [];const p=P(),dq=p.dq.trim().toLowerCase(),x=c.tx,m=new Map();
  for(let i=0;i<x.f.length;i++){const d=c.donors[x.d[i]],f=c.filers[x.f[i]];if(d[3]!==3||!RACES.includes(f[1])||x.k[i]===2||(p.year&&yearOf(x.t[i])!==+p.year)||(dq&&!d[0].toLowerCase().includes(dq)))continue;let g=m.get(x.d[i]);if(!g)m.set(x.d[i],g={name:d[0],total:0,v:[0,0,0],who:new Set()});const a=x.c[i]/100;g.total+=a;g.v[sideOf(f[4])]+=a;g.who.add(f[0])}
  return [...m.values()].sort((a,b)=>b.total-a.total).slice(0,20)}});
// Spending for and against each ballot measure, from the state's expenditure records
const spentIn=(c,p)=>(c.spent||[]).filter(r=>!p.year||yearOf(r[3])===+p.year);
dash.calc('measures',{inputs:['contrib'],fn:c=>{if(!c)return [];const m=new Map();for(const [k,,st,,a] of spentIn(c,P())){let g=m.get(k);if(!g)m.set(k,g={id:k,name:c.measures[k],yes:0,no:0,na:0,total:0});g[st>0?'yes':st<0?'no':'na']+=a/100;g.total+=a/100}return [...m.values()].sort((a,b)=>b.total-a.total)}});
dash.calc('recipients',{inputs:['contrib'],fn:c=>c?sums(c,i=>{const f=c.filers[c.tx.f[i]];return f[0]+'|'+f[1]},i=>{const f=c.filers[c.tx.f[i]];return {name:f[0],party:f[4],race:f[3]?f[3]+(f[2]?', '+f[2].replace('Legislative District','LD'):''):f[1],total:0}}):[]});
dash.calc('types',{inputs:['contrib'],fn:c=>c?sums(c,i=>c.donors[c.tx.d[i]][3],i=>({type:c.donors[c.tx.d[i]][3],name:TYPES[c.donors[c.tx.d[i]][3]],total:0})):[]});
dash.calc('states',{inputs:['contrib'],fn:c=>c?sums(c,i=>c.donors[c.tx.d[i]][2]||null,i=>({name:c.donors[c.tx.d[i]][2],total:0})):[]});
dash.calc('cities',{inputs:['contrib'],fn:c=>{if(!c)return [];const m=new Map();for(const i of keep(c,P())){const d=c.donors[c.tx.d[i]],k=placeOf(d);if(!k)continue;let g=m.get(k);if(!g)m.set(k,g={key:k,state:d[2],names:new Map(),total:0,who:new Set()});g.total+=c.tx.c[i]/100;g.who.add(c.tx.d[i]);g.names.set(d[1],(g.names.get(d[1])||0)+1)}
  return [...m.values()].map(g=>({key:g.key,state:g.state,city:[...g.names].sort((a,b)=>b[1]-a[1])[0][0],total:g.total,donors:g.who.size})).map(g=>({...g,name:g.city+', '+g.state})).sort((a,b)=>b.total-a.total)}});
dash.calc('quarters',{inputs:['contrib','groups'],fn:(c,groups)=>{if(!c||!groups)return [];const p=P(),of=groupOf(c,p.group),[a,b]=window_(c,p),q0=Math.floor(a/3),n=Math.ceil(b/3)-q0,m=new Map(groups.slice(0,15).map(g=>[g.key,{label:g.label,sub:g.sub,total:g.total,v:Array(n).fill(0)}]));
  for(const i of keep(c,p)){const g=m.get(of(i)[0]);if(!g)continue;const q=Math.floor(MONTHS[c.tx.t[i]]/3)-q0;if(q>=0&&q<n)g.v[q]+=c.tx.c[i]/100}
  return [...m.values()].map(g=>({...g,first:q0}))}});

const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}),usd2=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}),int=new Intl.NumberFormat('en-US');
const short=v=>{const a=Math.abs(v),s=v<0?'-$':'$';return a>=1e6?s+(a/1e6).toFixed(a>=1e7?1:2)+'M':a>=1e4?s+Math.round(a/1e3)+'K':a>=1e3?s+(a/1e3).toFixed(1)+'K':s+Math.round(a)};
const pct=v=>(v*100).toFixed(1)+'%';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const say=(e,s,none)=>{e.replaceChildren(el('p','ic-note',s==='error'?'This part failed to load.':s==='ok'?none:'Loading contributions…'))};
const figure=(name,src,fmt)=>dash.draw(name,e=>{const s=dash.data(src),v=s.status==='ok'&&s.data[0];e.textContent=v?fmt(v):'—';if(s.status!=='loading')e.classList.remove('dash-skeleton')});
figure('kTotal','summary',r=>short(r.total));figure('kN','summary',r=>int.format(r.count));figure('kD','summary',r=>int.format(r.donors));figure('kR','summary',r=>int.format(r.recipients));figure('kO','summary',r=>pct(r.out_share));figure('matching','summary',r=>int.format(r.rows));
dash.draw('shown',e=>{const s=dash.data('records');e.textContent=s.status==='ok'?int.format(s.data.length):'—'});
const scopeLabel=()=>SECTIONS[SEC()].scopes.find(q=>q[0]===P().scope)[1];
dash.draw('scopeName',e=>{const p=P(),c=dash.data('contrib').data;e.textContent=SEC()!=='donors'?scopeLabel():p.donor!==''&&c?c.donors[p.donor][0]:p.scope?'Money given to '+scopeLabel().replace('PACs','pacs').toLowerCase().replace('pacs','PACs'):'All donors'});
dash.draw('kWho',e=>{e.textContent=SECTIONS[SEC()].who});
dash.draw('leader',e=>{const s=dash.data('groups'),g=s.status==='ok'&&s.data;e.textContent=!g?'':g.length?(g.length>1?'Highest: '+g[0].label+' at '+short(g[0].total)+', then '+g[1].label+' at '+short(g[1].total)+'.':'All of it is '+g[0].label+'.'):'Nothing matches.'});

// Choices that come from the data
const natural=(a,b)=>String(a).localeCompare(String(b),'en',{numeric:true});
function choices(name,col,first){dash.draw(name,sel=>{const s=dash.data('contrib'),p=P();let v=[];
  if(s.status==='ok'&&s.data){v=[...new Set(s.data.filers.filter(r=>inScope(r[1],p.scope)).map(r=>r[col]).filter(Boolean))].map(String).sort(natural)}
  if(p[name]&&!v.includes(p[name]))v.unshift(p[name]);
  sel.replaceChildren(new Option(first,''),...v.map(o=>new Option(o,o)));sel.value=p[name];sel.disabled=!v.length})}
dash.draw('year',sel=>{const s=dash.data('contrib'),y=s.status==='ok'?s.data.years.map(String):[];sel.replaceChildren(new Option('All dates',''),...y.map(o=>new Option(o,o)));sel.value=P().year});
dash.draw('span',e=>{const s=dash.data('contrib'),f=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'});e.textContent=s.status==='ok'?f(s.data.years[0]+'-01-01')+' through '+f(s.data.asOf):'—'});
dash.draw('home',sel=>{const s=dash.data('contrib'),v=P().home,list=s.status==='ok'?[...new Set(s.data.donors.map(d=>d[2]))].filter(k=>MAP&&MAP[k]&&k!=='ID').sort((a,b)=>MAP[a][0].localeCompare(MAP[b][0])):[];
  sel.replaceChildren(new Option('Anywhere',''),new Option('Idaho','in'),new Option('Out of state','out'),...list.map(k=>new Option(MAP[k][0],k)));if(v&&!['in','out',...list].includes(v))sel.add(new Option(v,v));sel.value=v});
choices('elect',5,'All years');choices('district',2,'All districts');choices('office',3,'All');choices('party',4,'All parties');

const PICKABLE={district:'district',recipient:'rq',donor:'dq',office:'office',party:'party',scope:'scope',dtype:'dtype',elect:'elect',year:'year'};
const NEXT={district:'recipient',office:'recipient',party:'recipient',scope:'recipient',elect:'district',year:'district',dtype:'donor',recipient:'donor',donor:'recipient'};
function drill(g,group){const p=P();if(group==='scope')return dash.setParams({scope:g.label,district:'',office:'',elect:'',group:'recipient',picks:[]});if(group==='donor'&&SEC()==='donors')return dash.setParams({donor:+g.key,group:'recipient',picks:[]});let v=g.label;if(group==='dtype')v=String(TYPES.indexOf(g.label));
  if(v===NODIST||v==='Committees'||v==='Measure not stated')return;
  dash.setParams({[PICKABLE[group]]:v,group:NEXT[group],picks:[]})}
const canDrill=(g,group)=>PICKABLE[group]&&g.label!==NODIST&&g.label!=='Committees'&&g.label!=='Measure not stated'&&g.label!=='(Not itemized)';
// ---- Chart helpers ----
const NS='http://www.w3.org/2000/svg',svg=(t,a,txt)=>{const n=document.createElementNS(NS,t);for(const k in a)n.setAttribute(k,a[k]);if(txt!=null)n.textContent=txt;return n};
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],mName=m=>MON[+m.slice(5)-1]+' '+m.slice(0,4);
const MAIN='#2b8f88',RAMP=['#dcefec','#aedad3','#74bdb3','#2f807a','#145c57'],ON=['#222','#222','#222','#fff','#fff'];
Promise.all(['maps.json','places.json'].map(u=>fetch(u).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}))).then(([m,p])=>{IDAHO=m.idaho;MAP=m.us;PLACES=p;dash.setParams({})}).catch(()=>{mapFailed=true;dash.setParams({})});let IDAHO=null,mapFailed=false;
// One floating tooltip for the whole page; the same details show on hover and keyboard focus
const tipBox=el('div','ic-tip');tipBox.hidden=true;document.body.append(tipBox);
const showTip=(x,y,title,rows)=>{tipBox.replaceChildren(el('div','ic-tiph',title),...rows.map(([name,v,col])=>{const r=el('div','ic-tipr'),k=el('span','ic-tipk',name);if(col){const i=el('i','ic-line');i.style.background=col;k.prepend(i)}r.append(k,el('b','',v));return r}));tipBox.hidden=false;
  const w=tipBox.offsetWidth,h=tipBox.offsetHeight;tipBox.style.left=Math.max(6,x+16+w>innerWidth?x-w-12:x+16)+'px';tipBox.style.top=Math.max(6,Math.min(innerHeight-h-6,y+14))+'px'};
const hideTip=()=>{tipBox.hidden=true};addEventListener('scroll',hideTip,true);dash.onData(hideTip);
const hover=(n,title,rows,click)=>{n.addEventListener('pointermove',e=>showTip(e.clientX,e.clientY,title,rows));n.addEventListener('pointerleave',hideTip);n.addEventListener('blur',hideTip);
  n.addEventListener('focus',()=>{if(!n.matches(':focus-visible'))return;const b=n.getBoundingClientRect();showTip(b.left+b.width/2,b.top+b.height/2,title,rows)});
  if(click){n.classList.add('ic-go');n.setAttribute('tabindex',0);n.setAttribute('role','button');n.setAttribute('aria-label',title+', '+rows.map(r=>r[0]+' '+r[1]).join(', '));n.addEventListener('click',click);n.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click()}})}return n};
const legend=items=>{const k=el('div','ic-leg');items.forEach(([n,c])=>{const o=el('span'),i=el('i','ic-sw');i.style.background=c;o.append(i,n);k.append(o)});return k};
const grid=(head,rows)=>{const w=el('div','ic-scroll ic-data'),t=el('table','ic-t'),h=el('tr'),b=el('tbody'),th=el('thead');head.forEach((c,i)=>h.append(el('th',i?'ic-num':'',c)));th.append(h);rows.forEach(r=>{const q=el('tr');r.forEach((c,i)=>q.append(el('td',i?'ic-num':'',c)));b.append(q)});t.append(th,b);w.append(t);return w};
// A chart that can be switched to the numbers behind it
const chart=(name,src,none,f)=>dash.draw(name,e=>{const s=dash.data(src);if(s.status!=='ok'||!s.data.length)return say(e,s.status,none);f(e,s.data,(P().tables||[]).includes(name))});
all('[data-table]',b=>{b.onclick=()=>{const t=P().tables||[],k=b.dataset.table;dash.setParams({tables:t.includes(k)?t.filter(q=>q!==k):[...t,k]})}});
dash.onData(()=>all('[data-table]',b=>{const on=(P().tables||[]).includes(b.dataset.table);b.textContent=on?'Show chart':'View data';b.setAttribute('aria-pressed',on)}));
const scale=(vals,ticks)=>{const top=Math.max(1,...vals),low=Math.min(0,...vals),raw=(top-low)/ticks,mag=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].map(k=>k*mag).find(k=>k>=raw);return {step,hi:Math.ceil(top/step)*step,lo:Math.floor(low/step)*step}};
const axes=(g,o,W,R,L,Y)=>{for(let v=o.lo;v<=o.hi+o.step/2;v+=o.step){g.append(svg('line',{x1:L,x2:W-R,y1:Y(v),y2:Y(v),stroke:Math.abs(v)<o.step/2?'#a8a8a8':'#ececec'}),svg('text',{x:L-8,y:Y(v)+4,'text-anchor':'end',class:'ic-ax'},short(Math.abs(v)<o.step/2?0:v)))}};
const every=(n,W)=>n<=12?(W<420?3:1):W<520?12:n>48?12:3;

// ---- Overview ----
// Stacked monthly columns; keys is [[name, color]] and each row has v in the same order
const columns=(e,d,keys,label,H=250)=>{
  const W=e.clientWidth||600,L=54,R=6,T=10,B=26,n=d.length,sum=(r,f)=>r.v.reduce((a,q)=>a+f(q),0),o=scale([...d.map(r=>sum(r,q=>Math.max(0,q))),...d.map(r=>sum(r,q=>Math.min(0,q)))],4),Y=v=>T+(H-T-B)*(1-(v-o.lo)/(o.hi-o.lo)),band=(W-L-R)/n,bw=Math.min(24,Math.max(3,band*.72));
  const g=svg('svg',{width:W,height:H,role:'img','aria-label':label});axes(g,o,W,R,L,Y);
  d.forEach((r,i)=>{const x=L+band*i+(band-bw)/2;let a=0,b=0;const q=svg('g',{});q.append(svg('rect',{x:L+band*i,y:T,width:band,height:H-T-B,fill:'transparent',class:'ic-hit'}));
    keys.forEach(([,col],k)=>{const v=r.v[k];if(!v)return;const y0=v>0?a:b,y1=y0+v;v>0?a=y1:b=y1;const h=Math.abs(Y(y1)-Y(y0));q.append(svg('rect',{x,y:Math.min(Y(y0),Y(y1)),width:bw,height:Math.max(.5,h>4?h-1.5:h),fill:col}))});
    hover(q,mName(r.month),[...keys.map(([name,c],k)=>[name,usd.format(r.v[k]),c]),['Total',usd.format(r.total)]]);g.append(q);
    if(i%every(n,W)===0)g.append(svg('text',{x:L+band*(i+.5),y:H-7,'text-anchor':'middle',class:'ic-ax'},n<=12?MON[+r.month.slice(5)-1]:mName(r.month).replace(' 20'," '")))});
  e.replaceChildren(legend(keys),g)};
const monthTable=(e,d,keys)=>e.replaceChildren(grid(['Month',...keys.map(k=>k[0]),'Total'],d.map(r=>[mName(r.month),...r.v.map(q=>usd.format(q)),usd.format(r.total)])));
chart('timeline','splitmonths','No months to show.',(e,d,table)=>table?monthTable(e,d,split()):columns(e,d,split(),'Money received each month'));
dash.draw('clicknote',e=>{e.textContent=PICKABLE[P().group]||P().group==='donor'?'Click a name to filter to it':''});
dash.draw('splitnote',e=>{e.textContent=SEC()==='candidates'?"Split by the recipient's party":SEC()==='donors'?'Split by who received it':'Split by who gave'});
dash.draw('splitlegend',e=>e.replaceChildren(legend(split())));

const GROUPS={district:'district',recipient:'candidate or committee',office:'office',party:"recipient's party",scope:'type of recipient',dtype:'type of donor',donor:'donor',dcity:"donor's city",dstate:"donor's state",elect:'election year',year:'year received'};
const byName=()=>P().group==='office'&&SEC()==='initiatives'?'ballot measure':P().group==='recipient'&&SEC()!=='donors'?(SEC()==='candidates'?'candidate':'committee'):GROUPS[P().group];
dash.draw('bytitle',e=>{e.textContent=byName()});
function bars(e,ticks){const s=dash.data('groups'),p=P();if(s.status!=='ok'||!s.data.length)return say(e,s.status,'Nothing matches these filters. Reset them to start over.');
  const top=s.data.slice(0,45),max=Math.max(1,...top.map(g=>g.total)),rows=p.order==='name'?[...top].sort((a,b)=>natural(a.label,b.label)):top;
  const on=chosen(s.data,p).map(g=>g.key),ticked=(p.picks||[]).length>0,keepAt=e.scrollTop;
  e.replaceChildren(...rows.map(g=>{const r=el('div','ic-row'+(ticks?' ic-tick':'')+(SEC()==='candidates'?'':' ic-longname')),j=on.indexOf(g.key);
    if(ticks){const c=el('input');c.type='checkbox';c.checked=ticked&&j>=0;c.disabled=ticked&&!c.checked&&on.length>=4;c.setAttribute('aria-label','Compare '+g.label);c.onchange=()=>{const cur=ticked?on:[];dash.setParams({picks:c.checked?[...cur,g.key]:cur.filter(k=>k!==g.key)})};r.append(c)}
    const go=!ticks&&canDrill(g,p.group),n=el(go?'button':'span','ic-name',g.label);if(go){n.type='button';n.onclick=()=>drill(g,p.group)}if(g.sub)n.append(' ',el('span','ic-sub',g.sub));
    const b=el('div','ic-bar');if(ticks){if(g.total>0){const q=el('span');q.style.cssText='width:'+(g.total/max*100)+'%;background:'+(j>=0?dash.colors[j]:'#cfcfcc');b.append(q)}}
    else split().forEach(([,col],k)=>{if(g.v[k]>0){const q=el('span');q.style.cssText='width:'+(g.v[k]/max*100)+'%;background:'+col;b.append(q)}});
    r.append(n,b,el('span','ic-num',short(g.total)));hover(r,g.label,[...split().map(([name,c],k)=>[name,usd.format(g.v[k]),c]).filter((_,k)=>g.v[k]),['Total',usd.format(g.total)]]);return r}));
  if(s.data.length>45)e.append(el('p','ic-note','Showing the top 45 of '+(s.data.length>=400?'400 or more':s.data.length)+'. Narrow the filters to see the rest.'));e.scrollTop=keepAt}
dash.draw('bars',e=>bars(e,false));dash.draw('tickbars',e=>bars(e,true));

// Squarified treemap: area is money, color is party
function squarify(items,x,y,w,h){const out=[];let rest=items.slice(),sum=rest.reduce((a,b)=>a+b.total,0);const k=w*h/sum;
  while(rest.length){const s=Math.min(w,h),row=[];let area=0,worst=Infinity;
    while(rest.length){const a=rest[0].total*k,t=area+a,all_=[...row.map(r=>r.total*k),a],bad=Math.max(...all_.map(v=>Math.max(s*s*v/(t*t),t*t/(s*s*v))));if(bad>worst)break;worst=bad;area=t;row.push(rest.shift())}
    const th=area/s;let at=0;for(const r of row){const len=r.total*k/th;out.push(w>=h?{r,x,y:y+at,w:th,h:len}:{r,x:x+at,y,w:len,h:th});at+=len}
    if(w>=h){x+=th;w-=th}else{y+=th;h-=th}}
  return out}
chart('treemap','recipients','Nobody to show.',(e,d,table)=>{const pos=d.filter(r=>r.total>0),top=pos.slice(0,40),all_=pos.reduce((a,r)=>a+r.total,0);
  if(!top.length)return say(e,'ok','Nobody to show.');
  if(table)return e.replaceChildren(grid(['Candidate or committee','Party','Total'],pos.slice(0,100).map(r=>[r.name,r.party,usd.format(r.total)])));
  const W=e.clientWidth||400,H=W<420?340:SEC()==='initiatives'?540:SEC()==='donors'?520:760,g=svg('svg',{width:W,height:H,role:'group','aria-label':'Largest candidates and committees by money raised'});
  squarify(top,0,0,W,H).forEach(({r,x,y,w,h})=>{const q=svg('g',{}),iw=Math.max(1,w-2),ih=Math.max(1,h-2),share=(r.total/all_*100).toFixed(1)+'%',cand=SEC()==='candidates',col=cand?PARTY[sideOf(r.party)][1]:MAIN;q.append(svg('rect',{x,y,width:iw,height:ih,fill:col,class:'ic-lift'}));
    const last=cand?r.name.split(',')[0]:'',ink=!cand||sideOf(r.party)===1?'#fff':'#1c1c1c',fits=t=>t.length*6.4+12<iw;
    const lines=[];if(cand)lines.push(fits(r.name)?r.name:fits(last)?last:'');else for(const word of r.name.split(' ')){const t=lines.length?lines[lines.length-1]+' '+word:word;if(lines.length&&fits(t))lines[lines.length-1]=t;else lines.push(word)}
    if(lines[0]&&lines.every(fits)&&ih>lines.length*15+5){if(ih>lines.length*15+20&&fits(short(r.total)))lines.push(short(r.total));lines.forEach((t,k)=>q.append(svg('text',{x:x+6,y:y+15+15*k,fill:ink,class:'ic-tm'},t)))}
    hover(q,r.name,[['Raised',usd.format(r.total)],['Share of everything shown',share],['Party',r.party],['Race',r.race]],()=>dash.setParams({rq:r.name,group:'donor',picks:[]}));g.append(q)});
  e.replaceChildren(SEC()==='candidates'?legend(PARTY.filter((_,k)=>top.some(r=>sideOf(r.party)===k))):'',g,el('p','ic-note',(pos.length>40?'The 40 largest of '+int.format(pos.length)+', holding '+pct(top.reduce((a,r)=>a+r.total,0)/all_)+' of the money.':'All '+pos.length+' shown.')+' Click one to see its donors.'))});

// Plain one-color bars
const simple=(e,d,click,label)=>{const max=Math.max(1,...d.map(r=>r.total)),sum=d.reduce((a,r)=>a+Math.max(0,r.total),0);e.replaceChildren(...d.map(r=>{const q=el('div','ic-row'),go=click&&click(r),n=el(go?'button':'span','ic-name',label?label(r):r.name);if(go){n.type='button';n.onclick=go}
  const b=el('div','ic-bar'),i=el('span');i.style.cssText='width:'+Math.max(0,r.total/max*100)+'%;background:'+MAIN+'';if(r.total>0)b.append(i);q.append(n,b,el('span','ic-num',short(r.total)));hover(q,label?label(r):r.name,[['Total',usd.format(r.total)],['Share of these',pct(sum?Math.max(0,r.total)/sum:0)]]);return q}))};
chart('types','types','No donors to show.',(e,d)=>simple(e,d,r=>P().dtype===''&&(()=>dash.setParams({dtype:String(r.type)}))));

// ---- Compare ----
chart('trend','months','No months to show.',(e,data,table)=>{
  const c=dash.data('contrib').data,cut=c.asOf.slice(0,7),ser=[];data.filter(r=>r.month<=cut).forEach(r=>{let q=ser.find(o=>o.key===r.key);if(!q)ser.push(q={key:r.key,label:r.label,v:[]});q.v.push(r)});
  if(!ser.length)return say(e,'ok','No months to show.');
  if(table)return e.replaceChildren(grid(['Month',...ser.map(q=>q.label)],ser[0].v.map((r,i)=>[mName(r.month),...ser.map(q=>usd.format(q.v[i].total))])));
  const W=e.clientWidth||600,H=270,n=ser[0].v.length,o=scale(ser.flatMap(q=>q.v.map(r=>r.total)),4),L=54,R=12,T=12,B=26,X=i=>n>1?L+(W-L-R)*i/(n-1):(L+W-R)/2,Y=v=>T+(H-T-B)*(1-(v-o.lo)/(o.hi-o.lo));
  const g=svg('svg',{width:W,height:H,role:'img','aria-label':'Money received each month for '+ser.map(q=>q.label).join('; ')});axes(g,o,W,R,L,Y);
  ser[0].v.forEach((r,i)=>{if(i%every(n,W)===0)g.append(svg('text',{x:X(i),y:H-7,'text-anchor':'middle',class:'ic-ax'},n<=12?MON[+r.month.slice(5)-1]:mName(r.month).replace(' 20'," '")))});
  const cur=svg('line',{y1:T,y2:H-B,stroke:'#888'});cur.style.display='none';g.append(cur);
  ser.forEach((q,j)=>{g.append(svg('path',{d:q.v.map((r,i)=>(i?'L':'M')+X(i).toFixed(1)+','+Y(r.total).toFixed(1)).join(''),fill:'none',stroke:dash.colors[j],'stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round'}),svg('circle',{cx:X(n-1),cy:Y(q.v[n-1].total),r:4,fill:dash.colors[j],stroke:'#fff','stroke-width':2}))});
  g.onpointermove=ev=>{const px=ev.clientX-g.getBoundingClientRect().left,i=Math.max(0,Math.min(n-1,Math.round((px-L)/(W-L-R)*(n-1))));cur.style.display='';cur.setAttribute('x1',X(i));cur.setAttribute('x2',X(i));showTip(ev.clientX,ev.clientY,mName(ser[0].v[i].month),ser.map((q,j)=>[q.label,usd.format(q.v[i].total),dash.colors[j]]))};
  g.onpointerleave=()=>{hideTip();cur.style.display='none'};
  e.replaceChildren(legend(ser.map((q,j)=>[q.label,dash.colors[j]])),g)});
dash.draw('compare',e=>{const s=dash.data('compare');if(s.status!=='ok'||!s.data.length)return say(e,s.status,'Nothing to compare under these filters.');
  const t=el('table','ic-t ic-cmp'),h=el('tr');h.append(el('th'));s.data.forEach((r,j)=>{const c=el('th'),i=el('i','ic-sw');i.style.background=dash.colors[j];c.append(i,r.label);h.append(c)});const th=el('thead');th.append(h);const b=el('tbody');
  const line=(name,f,part)=>{const q=el('tr');q.append(el('td','ic-sub',name));const m=part===1?1:Math.max(1,...s.data.map(r=>part?r[part]:0));s.data.forEach((r,j)=>{const c=el('td'),v=f(r);if(Array.isArray(v))c.append(...v);else{c.textContent=v[0]??v;if(typeof v==='string')c.textContent=v;else{c.textContent=v.text;const w=el('div','ic-cell'),i=el('i');i.style.cssText='width:'+Math.max(0,Math.min(1,v.n/m))*100+'%;background:'+dash.colors[j];w.append(i);c.append(w)}}q.append(c)});b.append(q)};
  line('Total raised',r=>({text:usd.format(r.total),n:r.total}),'total');line('Contributions',r=>({text:int.format(r.count),n:r.count}),'count');line('Average contribution',r=>({text:usd.format(r.average),n:r.average}),'average');line('Named donors',r=>({text:int.format(r.donors),n:r.donors}),'donors');
  for(const [n,k] of [['From individuals','individuals'],['From companies and PACs','companies_pacs'],["Candidates' own money",'own_money'],['From out of state','out_of_state']])line(n,r=>({text:pct(r[k]),n:r[k]}),1);
  const list=k=>r=>r[k].map(o=>el('div','',o.name+', '+short(o.total)));const g=P().group;
  if(g!=='donor')line('Top donors',list('top_donors'));if(g!=='recipient')line('Top recipients',list('top_recipients'));
  t.append(th,b);e.replaceChildren(t)});
// Highlight table: darker means more money that quarter
const breaks=max=>[.03,.1,.3,.6].map(k=>{const v=max*k,m=10**Math.floor(Math.log10(Math.max(1,v)));return Math.max(1,Math.round(v/m)*m)});
const level=(v,b)=>b.filter(k=>v>=k).length;
const steps=b=>{const k=el('div','ic-steps');RAMP.forEach((c,i)=>{const o=el('span'),w=el('i');w.style.background=c;o.append(w,i?short(b[i-1])+'+':'under '+short(b[0]));k.append(o)});return k};
chart('heat','quarters','Nothing to show.',(e,d)=>{const b=breaks(Math.max(1,...d.flatMap(r=>r.v))),t=el('table','ic-heat'),h=el('tr'),th=el('thead'),y=el('tbody'),qn=i=>{const k=d[0].first+i;return 'Q'+(k%4+1)+" '"+(24+Math.floor(k/4))};
  h.append(el('th'),...d[0].v.map((_,i)=>el('th','',qn(i))),el('th','','Total'));th.append(h);
  d.forEach(r=>{const q=el('tr'),l=el('td','ic-hl',r.label);l.title=r.label;q.append(l);r.v.forEach((v,i)=>{const c=el('td','',v?short(v):'');if(v>0){const k=level(v,b);c.style.cssText='background:'+RAMP[k]+';color:'+ON[k]}hover(c,r.label,[[qn(i),usd.format(v)]]);q.append(c)});q.append(el('td','ic-ht',short(r.total)));y.append(q)});
  t.append(th,y);const w=el('div','ic-scroll');w.append(t);e.replaceChildren(steps(b),w)});

// ---- Donors ----
chart('map','cities','No donor locations to show.',(e,d,table)=>{const p=P(),only=p.home&&!['in','ID'].includes(p.home),id=!only&&p.mapview==='idaho'||p.home==='in',total=dash.data('summary').data[0].total;
  all('[data-mapview]',b=>b.setAttribute('aria-pressed',(b.dataset.mapview==='idaho')===id));
  const pos=d.filter(r=>r.total>0&&(r.state==='ID')===id);
  if(table)return e.replaceChildren(grid(['City','Donors','Total'],pos.slice(0,200).map(r=>[r.name,int.format(r.donors),usd.format(r.total)])));
  if(!MAP)return say(e,mapFailed?'error':'loading');
  const spot=r=>{const q=PLACES[r.state]&&PLACES[r.state][r.key.split('|')[1]];return q?id?q.slice(0,2):q.slice(-2):null};
  const dots=pos.map(r=>({r,at:spot(r)})).filter(o=>o.at),W=id?IDAHO.w:975,H=id?IDAHO.h:610,room=e.clientWidth||600,k=Math.min(room/W,(id?765:600)/H),u=1/k,max=Math.max(1,...dots.map(o=>o.r.total)),big=(id?46:34)*Math.min(1,k*(id?1.1:1.6))*u,rad=v=>Math.max(1.8*u,big*Math.sqrt(v/max));
  const g=svg('svg',{viewBox:`0 0 ${W} ${H}`,width:W*k,height:H*k,role:'group','aria-label':'Bubble map of money by donor\'s city'});g.style.margin='0 auto';g.style.overflow='visible';
  if(id)IDAHO.counties.forEach(([n,path])=>{const c=svg('path',{d:path,fill:'#efefec',stroke:'#fff','stroke-width':1.2*u});g.append(c)});
  else{const st=new Map(dash.data('states').data.map(r=>[r.name,r.total]));for(const q in MAP){const v=st.get(q)||0,c=svg('path',{d:MAP[q][1],fill:p.home===q?'#dfeeec':q==='ID'?'#d9d9d5':'#efefec',stroke:'#fff','stroke-width':1.2*u,class:'ic-land'});hover(c,MAP[q][0],[['Total',usd.format(v)]],v>0&&p.home!==q?()=>dash.setParams({home:q==='ID'?'in':q,city:'',mapview:q==='ID'?'idaho':'us',picks:[]}):null);g.append(c)}}
  dots.forEach(({r,at},i)=>{const q=svg('g',{}),R=rad(r.total);q.append(svg('circle',{cx:at[0],cy:at[1],r:Math.max(R,5*u),fill:'transparent'}),svg('circle',{cx:at[0],cy:at[1],r:R,fill:MAIN,'fill-opacity':.55,stroke:'#fff','stroke-width':1*u,class:'ic-dot'}));
    hover(q,r.name,[['Total',usd.format(r.total)],['Donors',int.format(r.donors)],['Share of all money shown',pct(total>0?r.total/total:0)]],p.city===r.key?null:()=>dash.setParams({city:r.key,picks:[]}));if(i>40)q.setAttribute('tabindex',-1);g.append(q)});
  // Name the biggest places where the names don't collide
  const boxes=[],fs=11.5*u;for(const {r,at} of dots.slice(0,id?16:14)){const R=rad(r.total),w=r.city.length*6.2*u,h=13*u;for(const [x,y] of [[at[0]+R+4*u,at[1]+4*u],[at[0]-R-4*u-w,at[1]+4*u],[at[0]-w/2,at[1]-R-4*u],[at[0]-w/2,at[1]+R+12*u]]){const b=[x,y-h,x+w,y+2*u];if(b[0]<0||b[2]>W||b[1]<0||b[3]>H||boxes.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1])||dots.slice(0,14).some(o=>{const q=rad(o.r.total)*.8;return o.r!==r&&o.at[0]+q>b[0]&&o.at[0]-q<b[2]&&o.at[1]+q>b[1]&&o.at[1]-q<b[3]}))continue;boxes.push(b);const t=svg('text',{x,y,class:'ic-ml'},r.city);t.style.fontSize=fs+'px';t.style.strokeWidth=3*u+'px';g.append(t);break}}
  const key=el('div','ic-size'),nice=v=>{const m=10**Math.floor(Math.log10(v));return Math.max(1,Math.floor(v/m)*m)};[...new Set([nice(max/4),nice(max/40)])].forEach(v=>{const R=rad(v)*k,o=el('span'),c=svg('svg',{width:R*2+2,height:R*2+2});c.append(svg('circle',{cx:R+1,cy:R+1,r:R,fill:MAIN,'fill-opacity':.55}));o.append(c,short(v));key.append(o)});
  const missing=pos.filter(r=>!spot(r)).reduce((a,r)=>a+r.total,0);
  const wrap=el('div','ic-map'+(id?' ic-idaho':''));wrap.append(key,g);e.replaceChildren(wrap,el('p','ic-note','Bubble area shows money given from each city'+(id?' in Idaho':' outside Idaho, on its own scale')+'. '+(missing>=1?short(missing)+' came from places that couldn\'t be put on the map. ':'')+'Click a bubble to filter to it.'))});
all('[data-mapview]',b=>{b.onclick=()=>{const v=b.dataset.mapview,h=P().home;dash.setParams({mapview:v,...(v==='idaho'?(h&&h!=='in'?{home:'',city:''}:{}):h==='in'?{home:''}:{})})}});
chart('outstates','states','No donor locations to show.',(e,d)=>{const o=d.filter(r=>r.name!=='ID'&&r.total>0).slice(0,12);o.length?simple(e,o,r=>MAP&&MAP[r.name]&&P().home!==r.name&&(()=>dash.setParams({home:r.name,picks:[]})),r=>MAP&&MAP[r.name]?MAP[r.name][0]:r.name):say(e,'ok','Nothing from outside Idaho under these filters.')});
chart('cities','cities','No donor locations to show.',(e,d)=>simple(e,d.filter(r=>r.total>0).slice(0,+e.dataset.max||15),r=>P().city!==r.key&&(()=>dash.setParams({city:r.key,picks:[]}))));
dash.draw('topdonors',e=>{const s=dash.data('topdonors'),d=s.status==='ok'?s.data:[],max=Math.max(1,...d.map(r=>r.total));e.replaceChildren(...d.map((r,i)=>{const t=el('tr');const a=el('td'),b=el('button','ic-name ic-wrap',r.donor);b.type='button';b.onclick=()=>showDonor(+r.key);a.append(b);
  const c=el('td','ic-barcell'),q=el('div','ic-bar'),f=el('span');f.style.cssText='width:'+Math.max(0,r.total/max*100)+'%;background:'+MAIN+'';q.append(f);c.append(q);t.append(el('td','ic-sub',i+1),a,el('td','ic-sub',r.place),el('td','ic-num',int.format(r.recipients)),c,el('td','ic-num',usd.format(r.total)));return t}))});

// ---- Donors ----
const showDonor=id=>openSection('donors',{donor:id,group:'recipient',tab:'overview'});
chart('givers','givers','No named donors under these filters.',(e,d,table)=>{const p=P(),c=dash.data('contrib').data,D=c.donors;
  if(p.donor!==''){const r=d[0],q=D[r.id],b=el('button','ic-btn','Back to all donors');b.type='button';b.onclick=()=>dash.setParams({donor:'',group:SECTIONS.donors.group,picks:[]});const w=el('div','ic-one'),t=el('div');t.append(el('div','ic-onen',q[0]),el('p','ic-note',[TYPES[q[3]].replace(/ies$/,'y').replace(/s$/,''),[q[1],q[2]].filter(Boolean).join(', '),'gave to '+int.format(r.who.size)+(r.who.size===1?' recipient':' recipients')].filter(Boolean).join(' · ')));w.append(t,b);
    const seg=el('div','ic-seg1');DEST.forEach(([n,col],k)=>{if(r.v[k]>0){const i=el('span');i.style.cssText='flex:'+r.v[k]+';background:'+col;hover(i,n,[['Given',usd.format(r.v[k])],['Share',pct(r.v[k]/r.total)]]);seg.append(i)}});
    return e.replaceChildren(w,seg,legend(DEST.map(([n,col],k)=>[n+' '+usd.format(r.v[k]),col]).filter((_,k)=>r.v[k]>0)))}
  if(table)return e.replaceChildren(grid(['Donor','Recipients',...DEST.map(q=>q[0]),'Total'],d.slice(0,200).map(r=>[D[r.id][0]+(D[r.id][1]?' ('+D[r.id][1]+')':''),int.format(r.who.size),...r.v.map(q=>usd.format(q)),usd.format(r.total)])));
  const w=el('div','ic-three');KINDS.forEach(([name,types])=>{const l=d.filter(r=>types.includes(D[r.id][3])).slice(0,20),box=el('div'),max=Math.max(1,...l.map(r=>r.total));box.append(el('div','ic-sideh',name));if(!l.length)box.append(el('p','ic-note','None under these filters.'));
    l.forEach(r=>{const q=D[r.id],o=el('div','ic-row'),n=el('button','ic-name',q[0]),b=el('div','ic-bar');n.type='button';n.onclick=()=>showDonor(r.id);DEST.forEach(([,col],k)=>{if(r.v[k]>0){const i=el('span');i.style.cssText='width:'+(r.v[k]/max*100)+'%;background:'+col;b.append(i)}});o.append(n,b,el('span','ic-num',short(r.total)));
      hover(o,q[0],[...(q[1]?[['From',q[1]+(q[2]?', '+q[2]:'')]]:[]),...DEST.map(([n,col],k)=>[n,usd.format(r.v[k]),col]).filter((_,k)=>r.v[k]),['Total',usd.format(r.total)],['Recipients',int.format(r.who.size)]]);box.append(o)});w.append(box)});
  e.replaceChildren(legend(DEST),w)});
dash.draw('gtitle',e=>{e.textContent=P().donor!==''?'Donor profile':'Largest donors'});
dash.draw('gnote',e=>{e.textContent=P().donor!==''?'Everything below shows this donor only':'Top 20 of each kind, split by who received the money. Click a name for their profile'});
chart('sizes','sizes','No named donors under these filters.',(e,d)=>{const sum=d.reduce((a,r)=>a+r.total,0),n=d.reduce((a,r)=>a+r.count,0),h=el('div','ic-size2 ic-sizeh');h.append(el('span','','Total given'),el('span','','Share of donors'),el('span','','Share of money'));
  e.replaceChildren(h,...d.map(r=>{const q=el('div','ic-size2');q.append(el('span','',r.name));[[r.count/n,'#a3a09b'],[r.total/sum,MAIN]].forEach(([v,c])=>{const w=el('div','ic-half'),b=el('i');b.style.cssText='width:'+v*62+'%;background:'+c;w.append(b,el('span','',pct(v)));q.append(w)});hover(q,r.name,[['Donors',int.format(r.count)],['Money',usd.format(r.total)]]);return q}))});

// ---- PACs ----
chart('pacgiving','pacgiving','No PAC money to candidates under these filters.',(e,d,table)=>{if(table)return e.replaceChildren(grid(['PAC','Candidates','Republican','Democratic','Other','Total'],d.map(r=>[r.name,int.format(r.who.size),...r.v.map(q=>usd.format(q)),usd.format(r.total)])));
  const max=Math.max(1,...d.map(r=>r.total)),w=el('div','ic-cols');d.forEach(r=>{const q=el('div','ic-row'),n=el('button','ic-name',r.name),b=el('div','ic-bar');n.type='button';n.onclick=()=>openSection('candidates',{scope:'Candidates',group:'recipient',dq:r.name,dtype:'3',tab:'overview'});
    PARTY.forEach(([,c],k)=>{if(r.v[k]>0){const i=el('span');i.style.cssText='width:'+(r.v[k]/max*100)+'%;background:'+c;b.append(i)}});q.append(n,b,el('span','ic-num',short(r.total)));hover(q,r.name,[...PARTY.map(([name,c],k)=>[name,usd.format(r.v[k]),c]),['Total',usd.format(r.total)],['Candidates',int.format(r.who.size)]]);w.append(q)});
  e.replaceChildren(legend(PARTY),w)});

// ---- Initiatives: for and against ----
const YES='#1f7a3f',NO='#c2559b',STANCE=[['For',YES],['Against',NO],['Side not stated','#a3a09b']];
const picked=d=>(d.find(r=>r.name===P().measure)||d[0]);
chart('measures','measures','No ballot measure spending in these dates.',(e,d,table)=>{if(table)return e.replaceChildren(grid(['Measure','For','Against','Side not stated','Total'],d.map(r=>[r.name,usd.format(r.yes),usd.format(r.no),usd.format(r.na),usd.format(r.total)])));
  const all_=P().allmeasures,rows=all_?d:d.slice(0,8),max=Math.max(1,...d.map(r=>Math.max(r.yes,r.no))),on=picked(d);
  const head=el('div','ic-vs ic-vsh');head.append(el('span'),el('span','ic-num','Against'),el('span','','For'));
  e.replaceChildren(head,...rows.map(r=>{const q=el('div','ic-vs'+(r===on?' ic-on':'')),n=el('button','ic-name ic-wrap',r.name);n.type='button';n.setAttribute('aria-pressed',r===on);
    const half=(v,c,cls)=>{const w=el('div','ic-half '+cls),b=el('i'),t=el('span','',v?short(v):'');b.style.cssText='width:'+(v/max*(innerWidth<521?55:78))+'%;background:'+c;w.append(...(cls==='ic-l'?[t,b]:[b,t]));return w};
    q.append(n,half(r.no,NO,'ic-l'),half(r.yes,YES,'ic-r'));q.onclick=()=>dash.setParams({measure:r.name});hover(q,r.name,[['For',usd.format(r.yes),YES],['Against',usd.format(r.no),NO],...(r.na?[['Side not stated',usd.format(r.na),'#a3a09b']]:[])]);return q}));
  if(d.length>8){const b=el('button','ic-link',all_?'Show the top 8':'Show all '+d.length+' measures');b.type='button';b.onclick=()=>dash.setParams({allmeasures:!all_});e.append(b)}});
const forMeasure=()=>{const s=dash.data('measures'),c=dash.data('contrib').data;if(s.status!=='ok'||!s.data.length)return null;const m=picked(s.data);return {m,rows:spentIn(c,P()).filter(r=>r[0]===m.id),c}};
dash.draw('mname',e=>{const q=forMeasure();e.textContent=q?q.m.name:'—'});
dash.draw('sides',e=>{const q=forMeasure();if(!q)return say(e,dash.data('measures').status,'Nothing to show.');
  const col=(st,name,c)=>{const m=new Map();q.rows.filter(r=>r[2]===st).forEach(r=>m.set(r[1],(m.get(r[1])||0)+r[4]/100));const d=[...m].sort((a,b)=>b[1]-a[1]),tot=d.reduce((a,r)=>a+r[1],0),w=el('div'),h=el('div','ic-sideh'),i=el('i','ic-sw');i.style.background=c;h.append(i,name+' ',el('b','',usd.format(tot)));w.append(h);if(!d.length)w.append(el('p','ic-note','No spending reported.'));
    const max=Math.max(1,...d.map(r=>r[1]));d.slice(0,8).forEach(([n,v])=>{const r=el('div','ic-row'),b=el('div','ic-bar'),k=el('span');k.style.cssText='width:'+Math.max(0,v/max*100)+'%;background:'+c;b.append(k);r.append(el('span','ic-name',n),b,el('span','ic-num',short(v)));hover(r,n,[['Spent',usd.format(v)]]);w.append(r)});
    if(d.length>8)w.append(el('p','ic-note','and '+(d.length-8)+' more, '+usd.format(d.slice(8).reduce((a,r)=>a+r[1],0))));return w};
  e.replaceChildren(col(1,'For',YES),col(-1,'Against',NO))});
dash.draw('mmonths',e=>{const q=forMeasure();if(!q)return say(e,dash.data('measures').status,'Nothing to show.');
  const at=r=>MONTHS[r[3]],ks=q.rows.filter(r=>r[3]>=0).map(at);if(!ks.length)return say(e,'ok','Nothing to show.');const a=Math.max(0,Math.min(...ks)-1),b=Math.max(a+5,Math.max(...ks)),keys=q.rows.some(r=>r[2]===0)?STANCE:STANCE.slice(0,2),d=Array.from({length:b-a+1},(_,i)=>({month:mKey(a+i),v:keys.map(()=>0),total:0}));
  q.rows.forEach(r=>{const g=d[at(r)-a];if(!g)return;g.v[r[2]>0?0:r[2]<0?1:2]+=r[4]/100;g.total+=r[4]/100});
  (P().tables||[]).includes('mmonths')?monthTable(e,d,keys):columns(e,d,keys,'Spending for and against by month',230)});

// ---- Main tabs ----
function openSection(n,more){all('.ic input[type=search]',i=>{i.value=''});const {year,tables,mapview,tab}=P();dash.resetParams();dash.setParams({year,tables,mapview,tab:n==='donors'&&tab==='donors'?'overview':tab,sec:n,scope:SECTIONS[n].scope,group:SECTIONS[n].group,...more})}
all('[data-sec]',b=>{b.onclick=()=>openSection(b.dataset.sec);b.onkeydown=e=>{const k=Object.keys(SECTIONS),s=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!s)return;const n=k[(k.indexOf(b.dataset.sec)+s+k.length)%k.length];openSection(n);document.querySelector('[data-sec='+n+']').focus()}});
if(SECTIONS[location.hash.slice(1)])openSection(location.hash.slice(1));
addEventListener('hashchange',()=>{const n=location.hash.slice(1);if(SECTIONS[n]&&n!==SEC())openSection(n)});
const GLABEL={district:'District',recipient:'Candidate or committee',office:'Office',party:"Recipient's party",scope:'Type of recipient',dtype:'Type of donor',donor:'Donor',dcity:"Donor's city",dstate:"Donor's state",elect:'Election year',year:'Year received'};
let shown='';
dash.onData(()=>{const n=SEC(),q=SECTIONS[n];all('[data-sec]',b=>{const on=b.dataset.sec===n;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1});all('[data-only]',e=>{e.hidden=!e.dataset.only.split(' ').includes(n)});all('[data-many]',e=>{e.hidden=P().donor!==''||(e.dataset.only&&!e.dataset.only.split(' ').includes(n))});all('[data-given]',e=>{e.textContent=n==='donors'?e.dataset.given:e.dataset.raised});
  if(shown===n)return;shown=n;if(location.hash.slice(1)!==n&&(location.hash||n!=='candidates'))history.replaceState(null,'','#'+n);
  document.getElementById('f-scope').replaceChildren(...q.scopes.map(([v,t])=>new Option(t,v)));
  document.getElementById('f-group').replaceChildren(...q.groups.map(v=>new Option(v==='office'&&n==='initiatives'?'Ballot measure':v==='recipient'&&n!=='donors'?(n==='candidates'?'Candidate':'Committee'):GLABEL[v],v)));
  all('.ic-scopel',e=>{e.textContent=n==='donors'?'Given to':'Money raised by'});all('.ic-officel',e=>{e.textContent=n==='initiatives'?'Ballot measure':'Office'});all('.ic-namel',e=>{e.textContent=n==='candidates'?'Candidate':n==='donors'?'Candidate or committee':'Committee'})});

// ---- Views and the list of filters in use ----
const TABS=['overview','compare','donors','records'];
const tabs=()=>all('[data-tab]',b=>{const on=b.dataset.tab===P().tab;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;document.getElementById(b.dataset.tab).hidden=!on});
dash.onData(tabs);
all('[data-tab]',b=>{b.onclick=()=>dash.setParams({tab:b.dataset.tab});b.onkeydown=e=>{const s=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!s)return;const T=TABS.filter(t=>t!=='donors'||SEC()!=='donors'),n=T[(T.indexOf(b.dataset.tab)+s+T.length)%T.length];dash.setParams({tab:n});document.querySelector('[data-tab='+n+']').focus()}});
dash.draw('chips',e=>{const p=P(),v={donor:p.donor!==''&&dash.data('contrib').data&&'Donor: '+dash.data('contrib').data.donors[p.donor][0],elect:p.elect&&'Election year '+p.elect,year:p.year&&'Received in '+p.year,district:p.district,office:p.office,party:p.party,scope:SEC()==='donors'&&p.scope&&'Given to: '+scopeLabel(),dtype:p.dtype!==''&&TYPES[p.dtype],home:p.home&&'Donors in: '+(p.home==='in'?'Idaho':p.home==='out'?'other states':MAP&&MAP[p.home]?MAP[p.home][0]:p.home),city:p.city&&(()=>{const c=dash.data('cities').data.find(r=>r.key===p.city);return 'City: '+(c?c.name:p.city.split('|')[1])})(),rq:p.rq&&'Raised by "'+p.rq+'"',dq:p.dq&&'Donor "'+p.dq+'"',loans:p.loans&&'Loans included'};
  e.replaceChildren(...Object.keys(v).filter(k=>v[k]).map(k=>{const b=el('button','ic-chip',v[k]);b.type='button';b.append(el('span','','×'));b.setAttribute('aria-label','Remove filter: '+v[k]);b.onclick=()=>{all('[data-p='+k+'][type=search]',i=>{i.value=''});dash.setParams({[k]:k==='scope'?'':DEF[k],...(k==='donor'||k==='scope'&&SEC()==='donors'?{group:SECTIONS.donors.group}:{}),picks:[]})};return b}))});
if(innerWidth<700)document.getElementById('filterbox').open=false;
dash.draw('records',e=>{const s=dash.data('records');e.replaceChildren(...(s.status==='ok'?s.data:[]).map(r=>{const t=el('tr');t.dataset.key=r.id;t.append(el('td','ic-num',r.date),el('td','',r.donor),el('td','',r.city),el('td','',r.recipient),el('td','',r.race),el('td','',r.kind),el('td','ic-num',usd2.format(r.amount)));t.firstChild.style.textAlign='left';return t}))});

// Controls
all('.ic [data-p]',c=>{const k=c.dataset.p;let wait;
  if(c.type==='search')c.addEventListener('input',()=>{clearTimeout(wait);wait=setTimeout(()=>dash.setParams({[k]:c.value,picks:[]}),300)});
  else c.addEventListener('change',()=>{const v=c.type==='checkbox'?c.checked:c.value;
    dash.setParams(k==='scope'?{scope:v,district:'',office:'',party:'',elect:'',group:SEC()==='donors'?(v?'recipient':SECTIONS.donors.group):v==='Legislature'||RACES.includes(v)&&v!=='Statewide'&&v!=='Judicial'?'district':v==='Statewide'?'office':'recipient',picks:[]}:k==='group'?{group:v,picks:[]}:{[k]:v})})});
all('#reset',b=>b.addEventListener('click',()=>{const {tab,tables,mapview}=P(),n=SEC();all('.ic input[type=search]',i=>{i.value=''});dash.resetParams();dash.setParams({tab,tables,mapview,sec:n,scope:SECTIONS[n].scope,group:SECTIONS[n].group})}));
all('#clearpicks',b=>b.addEventListener('click',()=>dash.setParams({picks:[]})));
dash.onData(()=>{const p=P();all('.ic [data-p]',c=>{if(c.hasAttribute('data-draw')||(c===document.activeElement&&c.type==='search'))return;if(c.type==='checkbox')c.checked=p[c.dataset.p];else c.value=p[c.dataset.p]});all('#clearpicks',b=>{b.hidden=!(p.picks||[]).length})});
all('#csv',b=>b.addEventListener('click',async()=>{const s=dash.data('contrib');if(s.status!=='ok')return;let ok=true;b.disabled=true;
  try{const q=v=>{let t=String(v);if(typeof v==='string'&&/^[=+\-@]/.test(t))t="'"+t;return /[",\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t};
    const rows=ordered(s.data,P()).map(i=>record(s.data,i)),cols=['id','date','donor','city','donor_type','recipient','race','party','election_year','kind','amount'];
    const url=URL.createObjectURL(new Blob(['\ufeff'+[cols.join(','),...rows.map(r=>cols.map(k=>q(r[k])).join(','))].join('\n')],{type:'text/csv'})),link=el('a');link.href=url;link.download='idaho-contributions.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}catch{ok=false}
  b.disabled=false;all('#csvfail',n=>{n.hidden=ok})}));
