"""Exercise diary's real storage path for grams, recipe portions and ownership."""
import itertools
import sqlite3
import sys
from datetime import date
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import diary
import core

c = sqlite3.connect(':memory:')
c.row_factory = sqlite3.Row
c.execute('PRAGMA foreign_keys=ON')
# Same complete schema initialization used by bridge.request and the local server.
c.executescript(core.SQL)
c.executemany('INSERT INTO people(id,session_hash) VALUES(?,?)', [('owner','owner'),('stranger','stranger')])
seq = itertools.count()
ident = lambda: 'test-' + str(next(seq))
today = lambda _: date(2026,11,28)

def write(verb, data, owner='owner'):
    with c:
        return diary.record(c,owner,verb,data,0,today,ident)

def entries():
    return diary.state(c, 'owner')['food_log']

def rejected(verb,data,owner='owner'):
    try:
        write(verb,data,owner)
    except ValueError:
        return
    raise AssertionError('Expected invalid food mutation to be rejected')

# Compatibility: older fixtures still insert exactly the same nine columns.
c.execute('INSERT INTO food_log VALUES(?,?,?,?,?,?,?,?,?)',('legacy','owner','2026-11-27','Старый продукт',100,80,5,2,8))
c.executescript(diary.SCHEMA)
assert len(list(c.execute('PRAGMA table_info(food_log)'))) == 9
assert next(e for e in entries() if e['id']=='legacy')['unit'] == 'g'
print('PASS existing database / nine-column fixtures migrate without altering food_log')

label=dict(day='2026-11-28',title='По этикетке',category='Завтрак',grams=150,kcal=90,protein=10,fat=2,carbs=8)
write('journal_food',label)
row=next(e for e in entries() if e['title']=='По этикетке')
assert row['grams']*row['kcal']/100==135
write('journal_food',{**label,'id':row['id'],'grams':200})
row=next(e for e in entries() if e['id']==row['id'])
assert row['grams']*row['kcal']/100==180
assert row['protein']==10
print('PASS manual 150 g -> 200 g updates energy 135 -> 180 kcal')

serving=dict(day='2026-11-28',title='Яйцо на тосте с зеленью',category='Завтрак',unit='portion',quantity=.5,kcal=150.7,protein=10.312,fat=5.884,carbs=13.806,recipe_id='egg')
write('journal_food',serving)
row=next(e for e in entries() if e['unit']=='portion')
assert row['grams'] is None and row['recipe_id']=='egg'
assert abs(row['quantity']*row['kcal']-75.35)<1e-8
portion_id=row['id']
write('journal_food',{**serving,'id':portion_id,'quantity':2})
row=next(e for e in entries() if e['id']==portion_id)
assert row['quantity']==2 and row['kcal']==150.7
assert abs(row['quantity']*row['kcal']-301.4)<1e-8
assert len([e for e in entries() if e['id']==portion_id])==1
print('PASS recipe portions persist/edit with grams NULL and stable per-serving nutrients')

rejected('journal_food',{**serving,'id':portion_id,'quantity':3},'stranger')
rejected('journal_delete',{'id':portion_id},'stranger')
assert next(e for e in entries() if e['id']==portion_id)['quantity']==2
rejected('journal_food',{**serving,'id':portion_id,'unit':'g','grams':100})
print('PASS foreign-owner mutation and changing quantity unit are rejected')

rejected('journal_food',{**serving,'day':'2026-11-29'})
rejected('journal_food',{**serving,'quantity':0})
rejected('journal_food',{**serving,'kcal':float('nan')})
assert len(entries())==3
print('PASS future meals and invalid numeric values are not recorded as eaten')

write('journal_delete',{'id':portion_id})
assert len(entries())==2
assert diary.state(c, 'stranger')['food_log']==[]
assert not diary.state(c,'owner')['workouts']
assert [r[0] for r in c.execute('PRAGMA foreign_key_check')]==[]
print('PASS deleting recipe serving leaves gram records and other owner untouched')
print('6 storage scenario checks passed')
