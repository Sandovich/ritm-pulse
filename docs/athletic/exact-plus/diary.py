"""Owner-scoped training and food journals for the internal pilot."""
from datetime import date
from math import isfinite

SCHEMA = """
CREATE TABLE IF NOT EXISTS workouts(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES people(id), title TEXT NOT NULL,
 started INTEGER NOT NULL, day TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', rest_until INTEGER NOT NULL DEFAULT 0);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_workout ON workouts(owner) WHERE status='active';
CREATE TABLE IF NOT EXISTS workout_sets(
 workout TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE, position INTEGER NOT NULL,
 exercise TEXT NOT NULL, kg REAL NOT NULL, reps INTEGER NOT NULL, PRIMARY KEY(workout,position));
CREATE TABLE IF NOT EXISTS workout_steps(
 workout TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE, idx INTEGER NOT NULL, title TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'next', PRIMARY KEY(workout,idx));
CREATE TABLE IF NOT EXISTS workout_details(
 workout TEXT PRIMARY KEY REFERENCES workouts(id) ON DELETE CASCADE,
 mode TEXT NOT NULL DEFAULT 'sets', catalog TEXT NOT NULL DEFAULT '',
 planned_seconds INTEGER NOT NULL DEFAULT 0, elapsed_seconds REAL NOT NULL DEFAULT 0,
 resumed_at REAL, finished_at REAL, linked_action TEXT REFERENCES actions(id),enrollment_id TEXT REFERENCES solo_cycles(id));
CREATE TABLE IF NOT EXISTS meal_categories(entry TEXT PRIMARY KEY REFERENCES food_log(id) ON DELETE CASCADE, category TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS food_log(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES people(id), day TEXT NOT NULL, title TEXT NOT NULL,
 grams REAL NOT NULL, kcal REAL NOT NULL, protein REAL NOT NULL, fat REAL NOT NULL, carbs REAL NOT NULL);
CREATE TABLE IF NOT EXISTS food_servings(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES people(id), day TEXT NOT NULL, title TEXT NOT NULL,
 quantity REAL NOT NULL, kcal REAL NOT NULL, protein REAL NOT NULL, fat REAL NOT NULL, carbs REAL NOT NULL,
 recipe_id TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '');
"""

def state(c, who):
    workouts = [dict(r) for r in c.execute("""SELECT w.id,w.title,w.started,w.day,w.status,w.rest_until,
        COALESCE(d.mode,'sets') AS mode,COALESCE(d.catalog,'') AS catalog,
        COALESCE(d.planned_seconds,0) AS planned_seconds,COALESCE(d.elapsed_seconds,0) AS elapsed_seconds,
        d.resumed_at,d.finished_at,d.linked_action,d.enrollment_id,
        (SELECT x.plan FROM solo_cycle_days s JOIN solo_cycles x ON x.id=s.cycle WHERE x.person=w.owner AND s.action=d.linked_action LIMIT 1) AS credited_plan
        FROM workouts w LEFT JOIN workout_details d ON d.workout=w.id WHERE w.owner=? ORDER BY w.started DESC,w.rowid DESC""",(who,))]
    by_id = {w["id"]:w for w in workouts}
    for w in workouts:
        w["sets"] = []
        w["steps"] = []
    for r in c.execute("SELECT s.* FROM workout_steps s JOIN workouts w ON w.id=s.workout WHERE w.owner=? ORDER BY idx",(who,)):
        by_id[r["workout"]]["steps"].append(dict(r))
    for r in c.execute("SELECT s.* FROM workout_sets s JOIN workouts w ON w.id=s.workout WHERE w.owner=? ORDER BY position",(who,)):
        by_id[r["workout"]]["sets"].append(dict(r))
    food = [dict(r) for r in c.execute("SELECT id,day,title,grams,kcal,protein,fat,carbs,(SELECT category FROM meal_categories WHERE entry=food_log.id) AS category,'g' AS unit,grams AS quantity,'' AS recipe_id FROM food_log WHERE owner=? ORDER BY day DESC,rowid DESC",(who,))]
    food += [dict(r) for r in c.execute("SELECT id,day,title,NULL AS grams,kcal,protein,fat,carbs,category,'portion' AS unit,quantity,recipe_id FROM food_servings WHERE owner=? ORDER BY day DESC,rowid DESC",(who,))]
    food.sort(key=lambda entry: entry['day'], reverse=True)
    return dict(workouts=workouts, food_log=food)

def number(b,key,low,high):
    value=float(b[key] if key in b else -1)
    if not isfinite(value) or not low <= value <= high:
        raise ValueError("Проверь числовые значения.")
    return value

def title(b):
    text=b.get("title")
    if not isinstance(text,str) or not 1 <= len(text.strip()) <= 80:
        raise ValueError("Укажи название длиной до 80 символов.")
    return text.strip()

def elapsed(detail, t):
    """Wall-clock session time, excluding explicitly paused intervals."""
    return max(0, detail['elapsed_seconds'] + (max(0, t-detail['resumed_at']) if detail['resumed_at'] is not None else 0))

def session_options(b):
    mode=b.get('mode','sets')
    catalog=b.get('catalog','')
    if mode not in ('sets','timed','manual') or catalog not in ('','strength','studio','walk'):
        raise ValueError('Выбери формат занятия.')
    minutes=number(b,'minutes',1,1440) if 'minutes' in b else 0
    if mode=='timed' and not minutes:
        raise ValueError('Выбери длительность занятия.')
    return mode,catalog,int(minutes*60)

def record(c, who, verb, b, t, day, ident):
    uid=b.get("id","")
    if verb=="journal_start":
        active=c.execute("SELECT id FROM workouts WHERE owner=? AND status='active'",(who,)).fetchone()
        if active:
            return {'workout':active['id'],'resumed':True}
        else:
            mode,catalog,planned=session_options(b)
            if mode=='manual':raise ValueError('Для завершённого занятия используй ручную запись.')
            plan=b.get("steps",[])
            if not isinstance(plan,list) or len(plan)>40 or any(not isinstance(v,str) or not 1<=len(v.strip())<=80 for v in plan):
                raise ValueError("Проверь названия упражнений.")
            workout_id=ident()
            c.execute("INSERT INTO workouts(id,owner,title,started,day) VALUES(?,?,?,?,?)",(workout_id,who,title(b),int(t),str(day(t))))
            c.executemany("INSERT INTO workout_steps(workout,idx,title) VALUES(?,?,?)",[(workout_id,i,v.strip()) for i,v in enumerate(plan,1)])
            cycle=c.execute('SELECT x.id FROM solo_cycles x JOIN solo_enrolments s ON s.person=x.person AND s.plan=x.plan WHERE x.person=? AND x.plan=? AND x.ended IS NULL AND s.selected=1',(who,catalog)).fetchone()
            c.execute('INSERT INTO workout_details(workout,mode,catalog,planned_seconds,resumed_at,enrollment_id) VALUES(?,?,?,?,?,?)',(workout_id,mode,catalog,planned,t,cycle['id'] if cycle else None))
            return {'workout':workout_id,'resumed':False}
    elif verb=='journal_log':
        _,catalog,planned=session_options({**b,'mode':'manual'})
        if not planned:raise ValueError('Укажи фактическую длительность.')
        d=date.fromisoformat(b.get('day',''))
        if d>day(t):raise ValueError('Выбери дату выполненного занятия.')
        workout_id=ident()
        c.execute("INSERT INTO workouts(id,owner,title,started,day,status) VALUES(?,?,?,?,?,'complete')",(workout_id,who,title(b),int(t),str(d)))
        cycle=c.execute('SELECT x.id FROM solo_cycles x JOIN solo_enrolments s ON s.person=x.person AND s.plan=x.plan WHERE x.person=? AND x.plan=? AND x.ended IS NULL AND s.selected=1 AND date(x.started,\'unixepoch\',\'+3 hours\')<=?',(who,catalog,str(d))).fetchone()
        c.execute('INSERT INTO workout_details(workout,mode,catalog,planned_seconds,elapsed_seconds,finished_at,enrollment_id) VALUES(?,?,?,?,?,?,?)',(workout_id,'manual',catalog,planned,planned,t,cycle['id'] if cycle else None))
        return {'workout':workout_id,'status':'complete'}
    elif verb in ("journal_set","journal_end","journal_next","journal_clock"):
        w=c.execute("SELECT * FROM workouts WHERE owner=? AND id=?",(who,uid)).fetchone()
        if not w:
            raise ValueError("Занятие недоступно.")
        if w['status']!='active':
            if verb=='journal_end' and b.get('status')!='discard':
                return {'workout':uid,'status':w['status']}
            raise ValueError('Занятие уже завершено. Открой его результат.')
        # Legacy sessions had no persisted session clock; do not invent elapsed time.
        c.execute("INSERT OR IGNORE INTO workout_details(workout,mode) VALUES(?,'sets')",(uid,))
        details=c.execute('SELECT * FROM workout_details WHERE workout=?',(uid,)).fetchone()
        if verb=='journal_clock':
            if b.get('state')=='paused':
                c.execute('UPDATE workout_details SET elapsed_seconds=?,resumed_at=NULL WHERE workout=?',(elapsed(details,t),uid))
            elif b.get('state')=='running':
                c.execute('UPDATE workout_details SET resumed_at=COALESCE(resumed_at,?) WHERE workout=?',(t,uid))
            else:raise ValueError('Выбери продолжение или паузу.')
            return {'workout':uid}
        if verb=="journal_next":
            idx=b.get("idx")
            status=b.get("status")
            if status not in ("done","skipped") or not isinstance(idx,int):
                raise ValueError("Проверь выбранное упражнение.")
            changed=c.execute("UPDATE workout_steps SET status=? WHERE workout=? AND idx=? AND status='next' AND idx=(SELECT MIN(idx) FROM workout_steps WHERE workout=? AND status='next')",(status,uid,idx,uid))
            if not changed.rowcount:
                raise ValueError("Очередь упражнений изменилась. Обнови дневник.")
        elif verb=="journal_set":
            if details['mode']!='sets':raise ValueError('Подходы доступны в силовой тренировке.')
            kg=number(b,"kg",0,1500)
            reps=number(b,"reps",1,10000)
            if not reps.is_integer():
                raise ValueError("Повторения должны быть целыми.")
            position=c.execute("SELECT count(*) FROM workout_sets WHERE workout=?",(uid,)).fetchone()[0]+1
            c.execute("INSERT INTO workout_sets VALUES(?,?,?,?,?)",(uid,position,title(b),kg,int(reps)))
            c.execute("UPDATE workouts SET rest_until=? WHERE id=?",(int(t)+int(number(b,"rest",0,3600)),uid))
        else:
            status=b.get("status")
            if status=="discard":
                c.execute("DELETE FROM workouts WHERE id=?",(uid,))
                return {'workout':uid,'status':'discard'}
            elif status in ("complete","partial"):
                seconds=elapsed(details,t)
                count=c.execute('SELECT COUNT(*) FROM workout_sets WHERE workout=?',(uid,)).fetchone()[0]
                if details['mode']=='sets' and not count:raise ValueError('Запиши хотя бы один подход или удали пустое занятие.')
                if details['mode']=='timed' and seconds<1:raise ValueError('Таймер только запущен. Продолжи занятие или удали его.')
                if details['mode']=='timed' and seconds<details['planned_seconds'] and status=='complete':
                    status='partial'
                c.execute("UPDATE workouts SET status=?,rest_until=0,day=? WHERE id=?",(status,str(day(t)),uid))
                c.execute('UPDATE workout_details SET elapsed_seconds=?,resumed_at=NULL,finished_at=? WHERE workout=?',(seconds,t,uid))
                return {'workout':uid,'status':status}
            else:
                raise ValueError("Выбери способ завершения.")
    elif verb in ("journal_food","journal_delete"):
        existing_grams = c.execute("SELECT 1 FROM food_log WHERE owner=? AND id=?",(who,uid)).fetchone() if uid else None
        existing_servings = c.execute("SELECT 1 FROM food_servings WHERE owner=? AND id=?",(who,uid)).fetchone() if uid else None
        if uid and not (existing_grams or existing_servings):
            raise ValueError("Запись недоступна.")
        if verb=="journal_delete":
            table = 'food_servings' if existing_servings else 'food_log'
            c.execute(f"DELETE FROM {table} WHERE owner=? AND id=?",(who,uid))
        else:
            d=date.fromisoformat(b.get("day",""))
            if d>day(t):
                raise ValueError("Выбери дату фактического приёма пищи.")
            unit = b.get('unit', 'portion' if existing_servings else 'g')
            if unit not in ('g', 'portion') or (uid and (unit == 'portion') != bool(existing_servings)):
                raise ValueError("Не меняй единицу существующей записи. Создай новую запись.")
            category = b.get('category', '')
            if category not in ('','Завтрак','Обед','Перекус','Ужин'):
                raise ValueError("Выбери приём пищи.")
            nutrients=[number(b,k,0,(10000 if k=='kcal' else 1000) if unit=='portion' else (1000 if k=='kcal' else 100)) for k in ("kcal","protein","fat","carbs")]
            if unit == 'portion':
                recipe_id = str(b.get('recipe_id', ''))[:80]
                values=(str(d),title(b),number(b,'quantity',0.01,50),*nutrients,recipe_id,category)
                if uid:
                    c.execute("UPDATE food_servings SET day=?,title=?,quantity=?,kcal=?,protein=?,fat=?,carbs=?,recipe_id=?,category=? WHERE id=? AND owner=?",(*values,uid,who))
                else:
                    uid=ident()
                    c.execute("INSERT INTO food_servings VALUES(?,?,?,?,?,?,?,?,?,?,?)",(uid,who,*values))
                return {}
            values=(str(d),title(b),number(b,"grams",0.1,10000),*nutrients)
            if uid:
                c.execute("UPDATE food_log SET day=?,title=?,grams=?,kcal=?,protein=?,fat=?,carbs=? WHERE id=? AND owner=?",(*values,uid,who))
            else:
                uid=ident()
                c.execute("INSERT INTO food_log VALUES(?,?,?,?,?,?,?,?,?)",(uid,who,*values))
            if "category" in b:
                c.execute("INSERT OR REPLACE INTO meal_categories VALUES(?,?)",(uid,category))
    else:
        raise ValueError("Неизвестное действие дневника.")
    return {}
