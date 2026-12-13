"""Private preferences, progress and social history for the mobile interface."""
import json
import secrets
SCHEMA="""
CREATE TABLE IF NOT EXISTS solo_enrolments(
  person TEXT NOT NULL REFERENCES people, plan TEXT NOT NULL, started REAL NOT NULL,
  selected INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(person,plan));
CREATE TABLE IF NOT EXISTS solo_days(
  person TEXT NOT NULL, plan TEXT NOT NULL, day TEXT NOT NULL, action TEXT NOT NULL REFERENCES actions,
  PRIMARY KEY(person,plan,day), FOREIGN KEY(person,plan) REFERENCES solo_enrolments(person,plan));
CREATE UNIQUE INDEX IF NOT EXISTS one_current_solo ON solo_enrolments(person) WHERE selected=1;
CREATE TABLE IF NOT EXISTS solo_cycles(
 id TEXT PRIMARY KEY,person TEXT NOT NULL REFERENCES people,plan TEXT NOT NULL,
 started REAL NOT NULL,ended REAL);
CREATE UNIQUE INDEX IF NOT EXISTS one_open_solo_cycle ON solo_cycles(person,plan) WHERE ended IS NULL;
CREATE TABLE IF NOT EXISTS solo_cycle_days(
 cycle TEXT NOT NULL REFERENCES solo_cycles,day TEXT NOT NULL,action TEXT NOT NULL REFERENCES actions,
 PRIMARY KEY(cycle,day));
CREATE TABLE IF NOT EXISTS mobile_prefs(person TEXT PRIMARY KEY REFERENCES people, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cheers(circle TEXT REFERENCES games,action TEXT REFERENCES actions,person TEXT REFERENCES people,at REAL NOT NULL,PRIMARY KEY(circle,action,person));
CREATE TABLE IF NOT EXISTS training_notes(action TEXT PRIMARY KEY REFERENCES actions,workout TEXT NOT NULL,sets INTEGER NOT NULL,reps INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS expert_interest(person TEXT REFERENCES people,role TEXT NOT NULL,kind TEXT NOT NULL,at REAL NOT NULL,PRIMARY KEY(person,role,kind));
"""
EXTRA_FOOD=('Яйцо на тосте с зеленью','Овсянка с яблоком','Зелёный боул с авокадо','Боул с нутом и рисом','Паста с зеленью','Салат с фасолью и томатами')
def ensure_cycles(c,person):
    for s in list(c.execute('SELECT * FROM solo_enrolments WHERE person=?',(person,))):
        if c.execute('SELECT 1 FROM solo_cycles WHERE person=? AND plan=?',(person,s['plan'])).fetchone():continue
        cid='legacy:'+person+':'+s['plan']
        c.execute('INSERT OR IGNORE INTO solo_cycles VALUES(?,?,?,?,NULL)',(cid,person,s['plan'],s['started']))
        c.execute('INSERT OR IGNORE INTO solo_cycle_days SELECT ?,day,action FROM solo_days WHERE person=? AND plan=? ORDER BY day LIMIT 3',(cid,person,s['plan']))

def solo_state(c, person):
    ensure_cycles(c,person)
    result={}
    for s in c.execute('SELECT plan,selected FROM solo_enrolments WHERE person=?',(person,)):
        cycles=[dict(r) for r in c.execute('SELECT x.id AS enrollment_id,x.started,x.ended,COUNT(d.day) AS days FROM solo_cycles x LEFT JOIN solo_cycle_days d ON d.cycle=x.id WHERE x.person=? AND x.plan=? GROUP BY x.id ORDER BY x.started DESC,x.rowid DESC',(person,s['plan']))]
        current=next((x for x in cycles if x['ended'] is None),cycles[0] if cycles else None)
        if current:result[s['plan']]={**current,'selected':bool(s['selected']),'completed':current['days']>=3,'history':[x for x in cycles if x['enrollment_id']!=current['enrollment_id']]}
    return result

def mark_solo(c,person,kind,task,training,day,action,enrollment_id=None):
    if kind=='food' and task in EXTRA_FOOD: plan='kitchen'
    elif kind=='walk': plan='walk'
    elif kind=='move' and training: plan=training['workout']
    else: return
    ensure_cycles(c,person)
    cycle=c.execute('SELECT x.id,x.started FROM solo_cycles x JOIN solo_enrolments s ON s.person=x.person AND s.plan=x.plan WHERE x.person=? AND x.plan=? AND x.ended IS NULL AND s.selected=1',(person,plan)).fetchone()
    if not cycle or (enrollment_id is not None and cycle['id']!=enrollment_id):return
    recorded=c.execute('SELECT at FROM actions WHERE id=? AND person=?',(action,person)).fetchone()
    if not recorded or recorded['at']<cycle['started']:return
    c.execute("""INSERT OR IGNORE INTO solo_cycle_days(cycle,day,action)
        SELECT id,?,? FROM solo_cycles WHERE id=? AND date(started,'unixepoch','+3 hours')<=?
        AND (SELECT COUNT(*) FROM solo_cycle_days WHERE cycle=?)<3""",(day,action,cycle['id'],day,cycle['id']))
    c.execute("""INSERT OR IGNORE INTO solo_days(person,plan,day,action)
        SELECT person,plan,?,? FROM solo_enrolments s WHERE person=? AND plan=? AND selected=1
        AND date(started,'unixepoch','+3 hours')<=?
        AND (SELECT COUNT(*) FROM solo_days d WHERE d.person=s.person AND d.plan=s.plan)<3""",
        (day,action,person,plan,day))

def extra(c,p,t):
    s=c.execute('SELECT data FROM mobile_prefs WHERE person=?',(p,)).fetchone()
    stats=[dict(r) for r in c.execute('SELECT a.id,a.day,a.kind,a.minutes,a.at,a.label,a.variant,n.workout,n.sets,n.reps,(SELECT workout FROM workout_details d WHERE d.linked_action=a.id) AS session_id,NOT EXISTS(SELECT 1 FROM hidden_actions h WHERE h.action=a.id) AS shared FROM actions a LEFT JOIN training_notes n ON n.action=a.id WHERE a.person=? AND a.at>=? ORDER BY a.at DESC',(p,t-56*86400))]
    feed=[dict(r) for r in c.execute("""SELECT g.id AS circle,a.id AS action,a.person,p.name,a.kind,a.at,
        (SELECT count(*) FROM cheers h WHERE h.circle=g.id AND h.action=a.id) cheers,
        EXISTS(SELECT 1 FROM cheers h WHERE h.circle=g.id AND h.action=a.id AND h.person=?) cheered,
        EXISTS(SELECT 1 FROM replies r JOIN actions src ON src.id=r.source_action WHERE r.game=g.id AND r.reply_action=a.id AND src.person=?) to_me
        FROM members viewer JOIN games g ON viewer.game=g.id AND g.mode='circle'
        JOIN members m ON m.game=g.id JOIN actions a ON a.person=m.person AND a.at>=MAX(m.joined,viewer.joined)
        JOIN people p ON p.id=a.person WHERE viewer.person=? AND a.at>=? AND NOT EXISTS (SELECT 1 FROM hidden_actions h WHERE h.action=a.id)
        ORDER BY a.at DESC LIMIT 60""",(p,p,p,t-28*86400))]
    leads=[r[0]+':'+r[1] for r in c.execute('SELECT role,kind FROM expert_interest WHERE person=?',(p,))]
    return dict(solo=solo_state(c,p),dna=json.loads(s[0]) if s else {},history=stats,feed=feed,interest=leads)
def operate(c,p,v,b,t):
    if v=='solo-select':
        plan=b.get('plan')
        if plan not in ('walk','kitchen','studio','strength'):
            raise ValueError('Выбери программу из каталога.')
        ensure_cycles(c,p)
        current=c.execute('SELECT id FROM solo_cycles WHERE person=? AND plan=? AND ended IS NULL',(p,plan)).fetchone()
        if b.get('restart') is True and current:
            c.execute('UPDATE solo_cycles SET ended=? WHERE id=?',(t,current['id']))
            current=None
        if not current:c.execute('INSERT INTO solo_cycles VALUES(?,?,?,?,NULL)',(secrets.token_urlsafe(16),p,plan,t))
        c.execute('UPDATE solo_enrolments SET selected=0 WHERE person=? AND selected=1',(p,))
        c.execute('''INSERT INTO solo_enrolments(person,plan,started) VALUES(?,?,?)
                     ON CONFLICT(person,plan) DO UPDATE SET selected=1,started=CASE WHEN ? THEN excluded.started ELSE started END''',(p,plan,t,b.get('restart') is True))
    elif v=='dna':
        d=b.get('data')
        if not isinstance(d,dict) or len(d)>18 or any(not isinstance(k,str) or not isinstance(x,str) or len(k)>32 or len(x)>180 for k,x in d.items()):raise ValueError('Проверьте ответы анкеты.')
        c.execute('INSERT INTO mobile_prefs VALUES(?,?) ON CONFLICT(person) DO UPDATE SET data=excluded.data',(p,json.dumps(d,ensure_ascii=False)))
    elif v=='cheer':
        g=b.get('circle');a=b.get('action')
        eligible=c.execute("""SELECT 1 FROM games g JOIN members v ON v.game=g.id JOIN members m ON m.game=g.id
        JOIN actions a ON a.person=m.person AND a.at>=MAX(m.joined,v.joined) WHERE g.id=? AND g.mode='circle' AND v.person=? AND a.id=? AND a.person<>? AND NOT EXISTS(SELECT 1 FROM hidden_actions h WHERE h.action=a.id)""",(g,p,a,p)).fetchone()
        if not eligible:raise ValueError('Действие недоступно.')
        if b.get('on') is True:c.execute('INSERT OR IGNORE INTO cheers VALUES(?,?,?,?)',(g,a,p,t))
        else:c.execute('DELETE FROM cheers WHERE circle=? AND action=? AND person=?',(g,a,p))
    elif v=='interest':
        role=b.get('role');kind=b.get('kind')
        expert_offer=role in ('train','food','ai') and kind in ('consult','program','event','plus')
        if not expert_offer and (role,kind) not in (('platform','plus'),('platform','plus990')):
            raise ValueError('Предложение недоступно.')
        c.execute('INSERT OR IGNORE INTO expert_interest VALUES(?,?,?,?)',(p,role,kind,t))
    return {}

