"""Turns the downloaded files into site/contributions.json.
Usage: python scripts/build.py <folder from fetch.py> <output json>"""
import pandas as pd,glob,io,json,os,sys,re
from collections import Counter,defaultdict
D,OUT=sys.argv[1:3]
d=pd.concat([pd.read_csv(f,dtype=str,encoding='utf-8-sig') for f in sorted(glob.glob(D+'/20*.csv'))]).fillna('')
raw=len(d)
d=d.drop_duplicates('Transaction Id')              # same transaction listed under two reports
# Interest is not a contribution; forgiven/outstanding loan lines repeat money already logged as a loan
d=d[d['Transaction Type'].isin(['Contribution','Return Contribution','Loan Received'])&(d['Transaction Sub Type']!='Interest')].copy()
d['c']=(d['Transaction Amount'].str.replace(r'[$,()]','',regex=True).astype(float)*100).round().astype(int)
d['k']=d['Transaction Type'].map({'Contribution':0,'Return Contribution':1,'Loan Received':2})
d.loc[(d.k==0)&(d['Transaction Sub Type']=='In-Kind'),'k']=3
d.loc[d.k==1,'c']*=-1                              # returned money is subtracted
d['t']=(pd.to_datetime(d['Transaction Date'],format='%m/%d/%Y')-pd.Timestamp('2024-01-01')).dt.days
clean=lambda s:re.sub(r'\s+',' ',s).strip(' ,')
regs=defaultdict(list);F=[];fi={}
def scope(t): return {'Legislative':'Legislature','State':'Statewide','County':'County','City':'City','Judicial':'Judicial'}.get(t,'Other local')
for c in json.load(open(D+'/Candidates.json')):
  regs[str(c['filerEntityID'])].append((int(c['electionYear']),-(c['totalRaised'] or 0),c['filerRegistrationId'],c))
for v in regs.values(): v.sort(key=lambda r:r[:3])
def pick(i,e,ty):   # a candidate can run in several years: use the campaign the money was reported for
  r=regs[i];m=[q for q in r if str(q[0])==e] or [q for q in r if q[0]>=ty] or r[-1:]
  return m[0]
com={str(c['filerEntityID']):c for c in json.load(open(D+'/Committees.json'))}
# Ballot measures: the spending files say which measure an expense was for, and whether to support or oppose it
RULES=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'measures.json'),encoding='utf-8'))
def spending(p):
  b=open(p,'rb').read()
  try: t=b.decode('utf-8-sig')
  except UnicodeDecodeError: t=b.decode('cp1252','replace')   # the state's files don't all use the same encoding
  s=pd.read_csv(io.StringIO(t),dtype=str,on_bad_lines='skip').fillna('');s.columns=s.columns.str.strip();s['year']=int(p[-8:-4]);return s
sp=pd.concat([spending(p) for p in sorted(glob.glob(D+'/spending-20*.csv'))])
money=lambda s:pd.to_numeric(s.str.replace(r'[$,()]','',regex=True),errors='coerce').fillna(0)
sp['amt']=money(sp['Transaction Amount']);sp['part']=money(sp['Amount Applied']);sp['m']=sp['Measure Supported/Opposed'].map(clean)
squash=lambda s:re.sub(r'\W','',s.lower())
people={squash(c[k]) for c in json.load(open(D+'/Candidates.json')) for k in ('filerName','firstNameLastName','firstMiddleLastName') if c.get(k)}
bm=sp[(sp.m!='')&(sp['Candidate Office Sought'].str.strip()=='')&(sp['Candidate Supported/Opposed'].str.strip()=='')&~sp.m.isin(RULES['skip'])&~sp.m.map(squash).isin(people)].drop_duplicates(['Transaction Id','m']).copy()
def tidy(n,y): return next((new for pat,yr,new in RULES['names'] if yr in (None,y) and re.search(pat,n,re.I)),n)
bm['m']=[tidy(n,y) for n,y in zip(bm.m,bm.year)]
MS=list(bm.groupby('m').part.sum().sort_values(ascending=False).index)
SPENT=[[MS.index(r['m']),clean(r['Filing Entity Name']),{'Support':1,'Oppose':-1}.get(r['Stance'].strip(),0),int((pd.to_datetime(r['Transaction Date'],format='%m/%d/%Y')-pd.Timestamp('2024-01-01')).days),int(round(r['part']*100))] for r in bm.to_dict('records')]
once=sp[~sp['Transaction Type'].isin(['Debt','Outstanding Debt','Return Expenditure'])].drop_duplicates('Transaction Id').groupby('Filing Entity ID').amt.sum()
focus=bm.groupby('Filing Entity ID').part.sum()/once
MAIN={i:g.groupby('m').part.sum().idxmax() for i,g in bm.groupby('Filing Entity ID')}
MAIN={**RULES['measure_for'],**MAIN}
ballot={i for i,v in focus.items() if v>=RULES['focus_share']}|set(RULES['committees'])
def filer(r,ty):
  i,e=r['Filing Entity ID'],r['Election Year']
  if r['Registration Type']=='Candidate':
    y,_,rid,c=pick(i,e,ty);ey=int(e) if e else y;key=('c',rid,ey)
    if key not in fi:
      fi[key]=len(F);F.append([clean(c['filerName']),scope(c['districtType']),clean(c['cityDistrict'] or ''),c['office'] or '',(c['politicalParty'] or 'Non-Partisan').replace(' Party',''),ey])
  else:
    c=com[i];key=('m',i)
    if key not in fi:
      fi[key]=len(F);F.append([clean(c['filerName']),'Party committees' if r['Registration Type']=='Central Committee' else 'Ballot measures' if i in ballot else 'PACs','',MAIN.get(i,'') if i in ballot and r['Registration Type']!='Central Committee' else '',(c['politicalParty'] or 'Non-Partisan').replace(' Party',''),0])
  return fi[key]
T=['Person','Company','Candidate','Political Committee','Central Committee','Self','Unitemized']
PLACES=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../site/places.json'),encoding='utf-8'))
def citykey(c,s):   # same tidying as placeOf in site/app.js
  c=re.sub(r'\bmt\b\.?','mount',re.sub(r'\bft\b\.?','fort',re.sub(r'\bst\b\.?','saint',c.lower())));c=re.sub(r'[^a-z]','',c)
  a=PLACES.get(s,{}).get(c);return a if isinstance(a,str) else c
def orgkey(n):
  w=re.sub(r'[^a-z0-9 ]','',re.sub(r'\(fe[cd] id.*?\)','',n.lower()).replace('&',' and ').replace('-',' ')).split()
  if len(w)>1 and w[0]=='the': w=w[1:]
  while len(w)>1 and w[-1] in ('inc','incorporated','llc','llp','ltd','co','company','corp','corporation'): w=w[:-1]
  return ''.join(w)
perkey=lambda n,c,s:re.sub(r'[^a-z0-9]','',n.lower().replace('&',' and '))+'|'+citykey(c,s)
SAME={};SHOW={}   # donors confirmed to be the same
for q in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'same-donors.json'),encoding='utf-8'))['donors']:
  key=perkey(q['show'],q['city'],q['state']);SHOW[key]=(q['show'],q['city'])
  for n,cs in q['also'].items():
    for c in cs: SAME[perkey(n,c,q['state']),q['state']]=key
N={};names=[];cols={k:[] for k in 'fdtcki'}
for r in d.to_dict('records'):
  org=clean(r['Contributor Company Name']);last,first=clean(r['Contributor Last Name']),clean(r['Contributor First Name'])
  nm=org or clean(last+(', '+first if first else ''));city=clean(r['Contributor Address City']).title();st=r['Contributor Address State'].upper().strip()
  ty=r['Contributor Type'] or 'Unitemized'
  if not nm: nm,city,st,ty='(Not itemized)','','','Unitemized'
  # people: same name in the same city; organizations: same name anywhere, ignoring Inc, LLC, Co and the like
  k=orgkey(nm) if org else SAME.get((perkey(nm,city,st),st),perkey(nm,city,st))
  if k not in N: N[k]=len(names);names.append([Counter(),Counter(),Counter()])
  n=names[N[k]];n[0][nm]+=1;n[1][(city,st)]+=1;n[2][T.index(ty)]+=1
  yr=int(r['Transaction Date'][-4:])
  for a,b in zip('fdtcki',(filer(r,yr),N[k],r['t'],r['c'],r['k'],int(r['Transaction Id']))): cols[a].append(int(b))
top=lambda c:c.most_common(1)[0][0]
donors=[[top(n[0]),*top(n[1]),top(n[2])] for n in names]
for k,(n,c) in SHOW.items():
  if k in N: donors[N[k]][:2]=[n,c]
cities=defaultdict(Counter)                        # show each city under its most common spelling
for n in names:
  for (c,s),k in n[1].items(): cities[citykey(c,s),s][c]+=k
for q in donors:
  if q[1]: q[1]=top(cities[citykey(q[1],q[2]),q[2]])
info=json.load(open(D+'/info.json'))
o={'asOf':info['extracted'][:10],'years':info['years'],'types':T,'filers':F,'donors':donors,'tx':cols,'measures':MS,'spent':SPENT}
if len(d)<200000: sys.exit('Far fewer records than expected; not replacing the data')
json.dump(o,open(OUT,'w'),separators=(',',':'),ensure_ascii=False)
s=pd.DataFrame(cols);g=s.groupby(s.f.map(lambda i:F[i][1])).c.sum()/100
print('raw',raw,'kept',len(s),'filers',len(F),'donors',len(donors));print(g.to_string());print('measures',len(MS),'spending rows',len(SPENT),'total',round(sum(r[4] for r in SPENT)/100,2));print('kinds',(s.groupby('k').c.sum()/100).to_dict())
