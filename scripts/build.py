"""Turns the downloaded files into site/contributions.json.
Usage: python scripts/build.py <folder from fetch.py> <output json>"""
import pandas as pd,glob,json,sys,re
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
def filer(r,ty):
  i,e=r['Filing Entity ID'],r['Election Year']
  if r['Registration Type']=='Candidate':
    y,_,rid,c=pick(i,e,ty);ey=int(e) if e else y;key=('c',rid,ey)
    if key not in fi:
      fi[key]=len(F);F.append([clean(c['filerName']),scope(c['districtType']),clean(c['cityDistrict'] or ''),c['office'] or '',(c['politicalParty'] or 'Non-Partisan').replace(' Party',''),ey])
  else:
    c=com[i];key=('m',i)
    if key not in fi:
      fi[key]=len(F);F.append([clean(c['filerName']),'Party committees' if r['Registration Type']=='Central Committee' else 'PACs','','',(c['politicalParty'] or 'Non-Partisan').replace(' Party',''),0])
  return fi[key]
T=['Person','Company','Candidate','Political Committee','Central Committee','Self','Unitemized']
N={};names=[];cols={k:[] for k in 'fdtcki'}
for r in d.to_dict('records'):
  org=clean(r['Contributor Company Name']);last,first=clean(r['Contributor Last Name']),clean(r['Contributor First Name'])
  nm=org or clean(last+(', '+first if first else ''));city=clean(r['Contributor Address City']).title();st=r['Contributor Address State'].upper().strip()
  ty=r['Contributor Type'] or 'Unitemized'
  if not nm: nm,city,st,ty='(Not itemized)','','','Unitemized'
  # people: same name in the same city; organizations: same name anywhere
  k=re.sub(r'[^a-z0-9]','',nm.lower())+('' if org else '|'+city.lower())
  if k not in N: N[k]=len(names);names.append([Counter(),Counter(),Counter()])
  n=names[N[k]];n[0][nm]+=1;n[1][(city,st)]+=1;n[2][T.index(ty)]+=1
  yr=int(r['Transaction Date'][-4:])
  for a,b in zip('fdtcki',(filer(r,yr),N[k],r['t'],r['c'],r['k'],int(r['Transaction Id']))): cols[a].append(int(b))
top=lambda c:c.most_common(1)[0][0]
donors=[[top(n[0]),*top(n[1]),top(n[2])] for n in names]
info=json.load(open(D+'/info.json'))
o={'asOf':info['extracted'][:10],'years':info['years'],'types':T,'filers':F,'donors':donors,'tx':cols}
if len(d)<200000: sys.exit('Far fewer records than expected; not replacing the data')
json.dump(o,open(OUT,'w'),separators=(',',':'),ensure_ascii=False)
s=pd.DataFrame(cols);g=s.groupby(s.f.map(lambda i:F[i][1])).c.sum()/100
print('raw',raw,'kept',len(s),'filers',len(F),'donors',len(donors));print(g.to_string());print('kinds',(s.groupby('k').c.sum()/100).to_dict())
