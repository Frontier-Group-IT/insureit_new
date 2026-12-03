#!/usr/bin/env python3
"""Disposable PG only: feed Agent C parsed synthetic policy evidence into
Agent D's REAL existing fixture SQL. Does not rewrite or deploy D's functions.
Original real PDFs, signed identities and protected customer IDs are NOT present.
"""
import json
import re
import sys
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo

if len(sys.argv)!=4:
    raise SystemExit("Usage: agent-c-patch-agent-d-pg-fixture.py source.json D-test.sql output.sql")
data=json.loads(Path(sys.argv[1]).read_text())
assert data["syntheticIdentities"] is True and data["realCurrentPdfSourceCertified"] is False
cpm=data["caseData"]["iffco_cpm"]
flexi=data["caseData"]["iffco_flexi"]
text=Path(sys.argv[2]).read_text()
def replace_one(old,new):
    global text
    count=text.count(old)
    if count!=1:
        raise RuntimeError(f"Expected D fixture source contract marker exactly once; found {count}: {old[:68]}")
    text=text.replace(old,new)
def choose(field):
    return f"case when i.intake_number like '%41FF80' then {int(cpm[field])} else {int(flexi[field])} end"
replace_one(
 "10000000,case when i.intake_number like '%41FF80' then 1483000 else 81649 end",
 choose("sum_insured_paise")+","+choose("net_paise")
)
for field,old in [
 ("igst_paise","case when i.intake_number like '%41FF80' then 266940 else 14697 end"),
 ("rounding_paise","case when i.intake_number like '%41FF80' then 0 else -46 end"),
 ("gross_paise","case when i.intake_number like '%41FF80' then 1749940 else 96300 end")
]:
    replace_one(old,choose(field))
risk_old=(
 "case when i.intake_number like '%41FF80' then "
 """'{"machineType":"Excavator","equipmentModel":"SYNTH","equipmentSerial":"SYNTH123","riskLocation":"Fixture site"}'::jsonb """
 "else "
 """'{"riskPremises":"Synthetic property","occupancy":"Factory","riskLocation":"Fixture site"}'::jsonb end"""
)
def sql_quote_json(value):
    return "'"+json.dumps(value,ensure_ascii=False,separators=(",",":")).replace("'","''")+"'::jsonb"
replace_one(risk_old,
 "case when i.intake_number like '%41FF80' then "+
 sql_quote_json(cpm["risk"])+" else "+sql_quote_json(flexi["risk"])+" end")
today=datetime.now(ZoneInfo("Asia/Kolkata")).date()
original_window=today.year==2026 and today.month==12 and today.day<=15
if original_window:
    for item in [cpm,flexi]:
        assert re.fullmatch(r"2026-11-(?:20|25)",item["issuance_date"])
    replace_one(
      "(now() at time zone 'Asia/Kolkata')::date,'verified_printed_issue_date'",
      "case when i.intake_number like '%41FF80' then DATE '"+
       cpm["issuance_date"]+"' else DATE '"+flexi["issuance_date"]+
       "' end,'verified_printed_issue_date'"
    )
for item in [cpm,flexi]:
    assert item["net_paise"]+item["igst_paise"]+item["rounding_paise"]==item["gross_paise"]
assert cpm["risk"]["machineType"] and cpm["risk"]["equipmentSerial"]
assert flexi["risk"]["riskPremises"] and flexi["risk"]["occupancy"]
# No live original PDF identity, no actual intake FK or customer identity
# from the uploaded policies is placed into this synthetic PG fixture.
Path(sys.argv[3]).write_text(
 "-- Agent C synthetic-fixture-only generated values, D's actual protected functions\n"
 +f"-- Original issuance dates exercised: {original_window}; never claims production source proof\n"
 +text
)
print(json.dumps({"fixtureIsSynthetic":True,
 "actualSourceNovemberDateWindowExercised":original_window,
 "DContractEditedInTempOnly":True,
 "sourceAmountsPopulatedFromAgentCParser":True}))
