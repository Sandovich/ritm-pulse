"""Edge cases from the 29bb792 audit. All sessions are synthetic and isolated."""
import json
import subprocess
from pathlib import Path
from time import perf_counter
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
from check import BASE
from ux_review_check import url, out

def route_view(page, name, detail=''):
    page.evaluate("""([view,detail])=>dispatchEvent(new PopStateEvent('popstate',{
        state:{ritm:true,view,detail,stack:[['today','']],y:0}}))""",[name,detail])

def baseline(browser):
    # Exercise the old JS and CSS directly from the reviewed commit on the local test origin.
    ctx=browser.new_context(service_workers='block',viewport={'width':390,'height':844})
    page=ctx.new_page()
    def old(route):
        path=urlparse(route.request.url).path
        if '/exact-plus/' not in path or not path.endswith(('.html','.js','.css','/')):
            route.continue_();return
        name=path.split('/exact-plus/',1)[1] or 'index.html'
        data=subprocess.check_output(['git','show','29bb792:docs/athletic/exact-plus/'+name])
        route.fulfill(body=data,content_type={'js':'application/javascript','css':'text/css','html':'text/html'}[name.rsplit('.',1)[-1]]+'; charset=utf-8')
    page.route('**/*',old)
    page.goto(url);page.locator('.weekbox').wait_for(timeout=90000)
    page.locator('[data-a="homeplan"]').click()
    initial=page.evaluate('history.length')
    original=[]
    for value in (5,20,30):
        page.locator('#home-sheet [data-a="time:'+str(value)+'"]').click()
        original.append(page.locator('#content .planline').all_text_contents())
    assert original[0]==original[1]==original[2]
    delta=page.evaluate('history.length')-initial
    assert delta==3,delta
    page.locator('[data-a="sheetclose"]').click()
    page.locator('#nav [data-a="go:store"]').click()
    for action in ('product:RESET','book:RESET','receipt:paid'):
        page.locator('[data-a="'+action+'"]').first.click()
    expect(page.get_by_role('heading',name='Оплата подтверждена')).to_be_visible()
    page.locator('#nav [data-a="go:today"]').click()
    page.locator('.weekbox').wait_for()
    assert page.locator('.featured-cover[data-a="product:RESET"]').count()
    assert not page.locator('#content [data-a="go:league-support"]').count()
    ctx.close()
    return {'plan_changes':False,'extra_history_entries':delta,'paid_home_offers_reset':True}

def ready(page):
    page.goto(url);page.locator('.weekbox').wait_for(timeout=90000)

def enlarged(page):
    page.evaluate("""()=>{const els=[...document.querySelectorAll('#content *')];
      const sizes=els.map(el=>parseFloat(getComputedStyle(el).fontSize));
      els.forEach((el,i)=>el.style.setProperty('font-size',2*sizes[i]+'px','important'));}""")

def check_geometry(page):
    for width in (320,390,430):
        page.set_viewport_size({'width':width,'height':844})
        for route,detail in [('league-desk',''),('next-season',''),('expert','train'),('expert','food'),('solo','studio')]:
            route_view(page,'today')
            route_view(page,route,detail)
            enlarged(page)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,route,page.locator('#content *').evaluate_all("els=>els.filter(el=>el.getBoundingClientRect().right>innerWidth+1).slice(0,6).map(el=>[el.tagName,el.className,el.textContent.slice(0,35)])"))
            assert page.locator('#content').evaluate("""el=>[...el.querySelectorAll('.lc-figures>div,.lc-price,.expert-intro,.expert-terms,.solo-cover')].every(x=>x.scrollWidth<=x.clientWidth+1)"""),(width,route)
            if route=='league-desk':
                assert page.locator('.lc-figures>div').evaluate_all("els=>els.every(e=>e.lastChild.getBoundingClientRect().top-e.firstChild.getBoundingClientRect().bottom>=6)")
            if route=='next-season':
                assert page.locator('.lc-price').evaluate("e=>{let a=e.firstChild.getBoundingClientRect(),b=e.lastChild.getBoundingClientRect();return b.left>=a.right+7||b.top>=a.bottom+5}")
            if route=='expert':
                face=page.locator('.expert-intro img').bounding_box()
                title=page.locator('.expert-intro h1').bounding_box()
                assert face['x']+face['width']<=title['x'] or face['y']+face['height']<=title['y']
            if route=='solo':
                box=page.locator('.solo-cover').bounding_box()
                assert abs(box['width']/box['height']-16/9)<.03

def empty_food(browser):
    page=browser.new_page(viewport={'width':390,'height':844})
    page.goto(BASE+'?screen=today');page.locator('.weekbox').wait_for(timeout=90000)
    page.locator('#nav [data-a="go:food"]').click()
    expect(page.locator('.intake img')).to_have_count(0)
    page.locator('[data-a="jr-meal:Завтрак"]').click()
    dialog=page.locator('#jr-food-sheet')
    for k,v in dict(name='Учебный продукт',grams='125',kcal='200',protein='10',fat='4',carbs='30').items():
        dialog.locator('#jr-'+k).fill(v)
    dialog.locator('[data-a="jr-food-save"]').click()
    record=page.locator('.mealrecord')
    expect(record).to_contain_text('125 г')
    expect(record).to_contain_text('250 ккал')
    expect(record.locator('img')).to_have_count(0)
    expect(page.locator('.nutribars')).to_contain_text('13 г')
    page.close()

def plural_cases(browser):
    # Load the formatter definition from this checkout and exercise it in the browser's Intl locale.
    js=Path('premium.js').read_text('utf8')
    formatter=js[js.index('const pluralRules='):js.index('let invokingButton=')]
    page=browser.new_page()
    for n,expected in [(0,'подходов'),(1,'подход'),(2,'подхода'),(5,'подходов'),(11,'подходов'),(21,'подход')]:
        assert page.evaluate("n=>{"+formatter+"return formOf(n,'подход','подхода','подходов')}",n)==expected
    page.close()

def goals(browser):
    for goal,limit in [('Больше движения',7),('Стать сильнее',300),('Питание в будни',5)]:
        page=browser.new_page()
        ready(page)
        page.evaluate("""goal=>ritmDemo.api('/api/action',{verb:'dna',data:{goal},nonce:crypto.randomUUID()})""",goal)
        page.reload();page.locator('.weekbox').wait_for(timeout=90000)
        route_view(page,'seasonplan')
        field=page.locator('#target')
        expect(field).to_have_attribute('max',str(limit))
        expect(page.locator('#comp')).to_have_count(int(limit==300))
        if limit==300:page.locator('#comp').fill('Учебное упражнение, 12 кг')
        field.fill(str(limit+1))
        assert not field.evaluate('el=>el.validity.valid')
        page.locator('#base').fill('0');field.fill(str(limit))
        page.locator('[data-a="startseason"]').click()
        expect(page.locator('body')).to_have_attribute('data-screen','profile')
        page.locator('[data-a="go:seasonplan"]').click()
        expect(page.locator('#target')).to_have_value(str(limit))
        saved=page.evaluate("ritmDemo.api('/api/me').then(s=>s.season)")
        assert saved['plan']['focus']==goal and saved['baseline']==0
        page.close()

def lifecycle_states(browser):
    ctx=browser.new_context(service_workers='block')
    # Vary just the exported UI snapshot for boundary values. No server time is altered.
    page=ctx.new_page()
    def fixture(route):
        response=route.fetch()
        prefix="""const originalMe=ritmDemo.api.bind(ritmDemo);
        ritmDemo.api=async(...args)=>{const s=await originalMe(...args);
        if(s.games&&sessionStorage.testDuel){const game=s.games.find(g=>g.mode==='duel'&&g.starts);
          if(game){game.starts=Date.parse(s.day+'T12:00:00Z')/1000-6*86400;game.active=sessionStorage.testDuel==='last';}}
        return s;};"""
        route.fulfill(response=response,body=prefix+response.text())
    page.route('**/premium.js*',fixture)
    ready(page)
    for variant in ('last','closed'):
        page.evaluate("x=>sessionStorage.testDuel=x",variant)
        page.reload();page.locator('.weekbox').wait_for(timeout=90000)
        game=page.evaluate("ritmDemo.api('/api/me').then(s=>s.games.find(g=>g.mode==='duel'&&g.starts))")
        route_view(page,'game',game['id'])
        expect(page.locator('.xduel')).to_contain_text('День 7 из 7')
        if variant=='closed':
            expect(page.locator('.xduel')).to_contain_text('Завершена')
            expect(page.locator('[data-a^="play:"]')).to_have_count(0)
    ctx.close()

def startup(browser):
    results=[]
    for _ in range(3):
        page=browser.new_page()
        start=perf_counter();ready(page);cold=perf_counter()-start
        start=perf_counter();page.reload();page.locator('.weekbox').wait_for(timeout=90000)
        results.append({'cold':round(cold,2),'warm':round(perf_counter()-start,2),'warm_marks_ms':page.evaluate("Object.fromEntries(performance.getEntriesByType('mark').filter(m=>m.name.startsWith('ritm-')).map(m=>[m.name,Math.round(m.startTime)]))")})
        page.close()
    ctx=browser.new_context(service_workers='block')
    page=ctx.new_page()
    page.route('**/worker.js*',lambda route:route.abort())
    page.goto(url)
    page.locator('#retry').wait_for(timeout=90000)
    page.unroute('**/worker.js*')
    page.locator('#retry').click()
    page.locator('.weekbox').wait_for(timeout=90000)
    ctx.close()
    return results

if __name__=='__main__':
    assert BASE.startswith('http://127.0.0.1'), 'Use a local test checkout.'
    with sync_playwright() as p:
        browser=p.chromium.launch()
        old=baseline(browser)
        print('baseline',old,flush=True)
        page=browser.new_page();ready(page);check_geometry(page);page.close()
        empty_food(browser);plural_cases(browser);goals(browser);lifecycle_states(browser)
        timings=startup(browser)
        print('startup cold/warm',timings,flush=True)
        (out/'edges.json').write_text(json.dumps(dict(baseline=old,startup_seconds=timings),indent=2),'utf-8')
        browser.close()
