"""Run two isolated browser sessions against the standalone HTTP server and a disposable DB."""
from http.cookiejar import CookieJar
import json
import sqlite3
import sys
import tempfile
import threading
import uuid
from contextlib import closing
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.request import build_opener, HTTPCookieProcessor, Request

from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'web'))
sys.path.insert(0,str(ROOT/'analysis'))
import server
import sales


def verify(base, db):
    owner=build_opener(HTTPCookieProcessor(CookieJar()))
    fresh=build_opener(HTTPCookieProcessor(CookieJar()))

    def request(client, path='/api/me', **body):
        req=Request(base+path, data=json.dumps(body).encode() if body else None,
                    headers={'Content-Type':'application/json'})
        with client.open(req) as response:
            return json.load(response)

    def write(verb, **fields):
        fields.setdefault('nonce',uuid.uuid4().hex)
        return request(owner,'/api/action',verb=verb,**fields)

    state=request(owner)
    person=state['profile']['id']
    title='Сохранённый продукт'
    with closing(sqlite3.connect(db)) as c, c:
        c.execute('INSERT INTO food_log VALUES(?,?,?,?,?,?,?,?,?)',('old',person,state['day'],title,150,90,3,1,5))
        c.execute('INSERT INTO workouts(id,owner,title,started,day,status) VALUES(?,?,?,?,?,?)',
                  ('legacy',person,'Архивное занятие',100,state['day'],'complete'))
    write('solo-select',plan='walk')
    manual=write('journal_log',title='Прогулка',catalog='walk',minutes=12,day=state['day'],nonce='repeated-log')
    retry=write('journal_log',title='Прогулка',catalog='walk',minutes=12,day=state['day'],nonce='repeated-log')
    assert manual['result']==retry['result'] and len(retry['workouts'])==2
    assert retry['solo']['walk']['days']==1
    diary=write('journal_food',title='Учебный рецепт',unit='portion',recipe_id='qa-recipe',quantity=.5,kcal=179.2,
                protein=4,fat=2,carbs=10,day=state['day'])
    portion=next(r for r in diary['food_log'] if r['unit']=='portion')
    assert portion['grams'] is None and portion['quantity']*portion['kcal']==89.6
    assert next(r for r in diary['food_log'] if r['id']=='old')['grams']==150
    assert not request(fresh)['food_log'] and not request(fresh)['workouts']
    write('exposure',step='offers')
    ref=write('book',sku='FOOD')['result']['ref']
    with closing(sqlite3.connect(db)) as c:
        sales.record(c,ref,'fixture-payment','paid',249000,server.now(),'direct')
        sales.record(c,ref,'fixture-refund','refund',249000,server.now(),'direct')
    new=write('book',sku='FOOD')['result']['ref']
    assert ref!=new and write('book',sku='FOOD')['result']['ref']==new
    proof=request(owner,'/api/recovery/create',nonce='recovery-test')['code']
    request(fresh,'/api/recovery/restore',nonce='restore-test',code=proof)
    restored=request(fresh)
    assert restored['profile']['id']==person and len(restored['food_log'])==2 and len(restored['bookings'])==2
    assert request(owner)['profile']['id']!=person
    with closing(sqlite3.connect(db)) as c:
        assert c.execute('PRAGMA foreign_key_check').fetchall()==[]

    with sync_playwright() as p:
        browser=p.chromium.launch()
        actor=browser.new_page(viewport={'width':390,'height':844})
        voter=browser.new_page(viewport={'width':390,'height':844})
        actor.goto(base+'/exact-plus/')
        expect(actor.get_by_role('heading',name='Что сделаем сегодня?')).to_be_visible()
        assert not actor.evaluate('!!window.ritmDemo')
        def act(page, key):
            page.locator('[data-a="'+key+'"]:visible').first.click()
        actor.locator('[data-a="start-goal:Больше движения"]').click()
        act(actor,'quick-minutes:10')
        act(actor,'quick-plan')
        act(actor,'go:pulse')
        act(actor,'go:arena')
        act(actor,'choice-new')
        picks=actor.locator('[data-a^="choice-option:"]')
        for btn in picks.all()[:2]:
            if btn.get_attribute('aria-pressed')!='true':btn.click()
        make=actor.locator('[data-a="choice-create"]')
        if make.is_disabled():act(actor,'choice-minutes:10')
        make.click()
        actor.wait_for_function("document.querySelector('.choice-flow input[readonly]') || document.body.innerText.includes('Приглашение готово')")
        choice=actor.evaluate("async()=> (await (await fetch('/api/me')).json()).choices[0]")
        voter.goto(base+'/exact-plus/?choice='+choice['token'])
        voter.locator('[data-a^="choice-pick:"]').first.click()
        act(voter,'choice-vote')
        expect(voter.get_by_role('heading',name='Твой выбор отправлен')).to_be_visible()
        actor.reload()
        act(actor,'choice-complete')
        expect(actor.get_by_role('heading',name='Ты подтвердил выполнение.')).to_be_visible()
        voter.reload()
        expect(voter.get_by_role('heading',name='Друг подтвердил выполнение.')).to_be_visible()
        browser.close()
    print('PASS standalone HTTP, legacy grams/workouts, portions, solo credit, request replay, distinct orders and recovery')
    print('PASS two independent browser sessions on /exact-plus/: creator, voter, completion, reload')


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as temporary:
        db=Path(temporary)/'synthetic.sqlite'
        with closing(sqlite3.connect(db)) as conn:
            # File from the pre-journal-detail schema. Preserve rows when the server initializes.
            conn.execute("CREATE TABLE people(id TEXT PRIMARY KEY,session_hash TEXT UNIQUE NOT NULL,name TEXT NOT NULL DEFAULT '',goal TEXT NOT NULL DEFAULT '',barrier TEXT NOT NULL DEFAULT '',program TEXT NOT NULL DEFAULT '')")
            conn.execute("CREATE TABLE food_log(id TEXT PRIMARY KEY,owner TEXT,day TEXT,title TEXT,grams REAL,kcal REAL,protein REAL,fat REAL,carbs REAL)")
            conn.execute("CREATE TABLE workouts(id TEXT PRIMARY KEY,owner TEXT,title TEXT,started INTEGER,day TEXT,status TEXT,rest_until INTEGER DEFAULT 0)")
            conn.execute("INSERT INTO people(id, session_hash) VALUES('past-user','synthetic')")
            conn.execute("INSERT INTO food_log VALUES('old-food','past-user','2026-11-01','Еда',120,90,5,3,9)")
            conn.execute("INSERT INTO workouts VALUES('old-work','past-user','Старое занятие',100,'2026-11-01','complete',0)")
            conn.commit()
            conn.executescript(server.SQL)
            conn.row_factory=sqlite3.Row
            previous=server.snapshot(conn,'past-user',server.now())
            assert previous['food_log'][0]['grams']==120 and previous['workouts'][0]['id']=='old-work'
            conn.commit()
        http=ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
        http.db=db
        thread=threading.Thread(target=http.serve_forever,daemon=True)
        thread.start()
        try:
            verify('http://127.0.0.1:'+str(http.server_port),db)
        finally:
            http.shutdown()
            thread.join()
            http.server_close()
