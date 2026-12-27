"""Downloads the public bulk contribution and spending files and the candidate and committee lists from Idaho's Sunshine portal.
Usage: python scripts/fetch.py <output folder>"""
import json,re,sys,time,urllib.request
from pathlib import Path
API='https://api-sunshine.voteidaho.gov/api/'
FIRST_YEAR=2024   # the current portal's first full year; earlier files hold records from the old site
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)

def post(path,body):
    req=urllib.request.Request(API+path,json.dumps(body).encode(),{'Content-Type':'application/json','Accept':'application/json, text/csv, */*','User-Agent':'idaho-contributions-dashboard'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req,timeout=120) as r:return r.read()
        except OSError as e:
            if getattr(e,'code',None) in (401,403) or attempt==2:raise
            time.sleep(10*(attempt+1))

info=json.loads(post('PublicFiledReportAndDownload/GetDataDownloadDetails',{'pageNumber':1,'pageSize':50}))
row=next(i for i in info['data']['items'] if i['transactionTypeCode']=='TCON')
years=[y for y in re.findall(r'\d{4}',row['year']) if int(y)>=FIRST_YEAR]
for y in years:
    data=post('ExportData/GetExportPublicDownloadData',{'transactionTypeCode':'TCON','type':'CSV','filingYear':y,'openInNewTab':False})
    if b'Filing Entity ID' not in data[:200]:sys.exit(f'{y}: the state sent something other than the contribution file')
    (out/f'{y}.csv').write_bytes(data);print(y,len(data))
    data=post('ExportData/GetExportPublicDownloadData',{'transactionTypeCode':'TEXP','type':'CSV','filingYear':y,'openInNewTab':False})
    if b'Measure Supported/Opposed' not in data[:900]:sys.exit(f'{y}: the state sent something other than the spending file')
    (out/f'spending-{y}.csv').write_bytes(data);print('spending',y,len(data))
for name,path,kind in (('Candidates','GetCandidateDetails','CAN'),('Committees','GetCommitteeDetails',None)):
    d=json.loads(post('PublicFilerDetails/'+path,{'pageNumber':1,'pageSize':10000,**({'filerTypeCode':kind} if kind else {})}))['data']
    if len(d['items'])!=d['totalItems']:sys.exit(f'{name}: got {len(d["items"])} of {d["totalItems"]}')
    (out/f'{name}.json').write_text(json.dumps(d['items']));print(name,len(d['items']))
(out/'info.json').write_text(json.dumps({'extracted':row['dataExtractedDate'],'years':[int(y) for y in years]}))
