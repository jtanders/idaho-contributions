"""Adds one line per refresh to refresh-log.csv. The weekly commit also keeps GitHub from pausing the schedule.
Usage: python scripts/log.py <site json> <log csv>"""
import json,sys
from datetime import datetime,timezone
from pathlib import Path
d=json.load(open(sys.argv[1],encoding='utf-8'));log=Path(sys.argv[2])
if not log.exists():log.write_text('refreshed_utc,state_data_as_of,records,net_total_with_loans\n')
with log.open('a') as f:f.write(f"{datetime.now(timezone.utc):%Y-%m-%d %H:%M},{d['asOf']},{len(d['tx']['c'])},{sum(d['tx']['c'])/100:.2f}\n")
