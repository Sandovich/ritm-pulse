"""Capture the secondary routes through their existing browser-history restoration entry point."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from check import BASE
out=Path('review/routes')
out.mkdir(exist_ok=True)
routes={'intro':'Первый запуск','name':'Имя профиля','dna':'Онбординг','dna-map':'Личная карта','settings':'Настройки','notifications':'Уведомления','privacy':'Приватность','training-settings':'История тренировок','journalStats':'Статистика','journalFood':'Дневник питания','work':'Карточка занятия','meal':'Рецепт','plus':'RITM PLUS','solo':'Бесплатная программа','action':'Действие','setup':'Создание дуэли','game':'Дуэль','checkin':'Замеры','seasonplan':'План','choice-compose':'Создание CHOICE','choice':'Приглашение CHOICE','league-desk':'Кабинет специалиста','season-story':'Активный сезон','next-season':'Следующий сезон','league-support':'Сопровождение','recap':'Итоги','recover':'Восстановление','ai':'Подбор плана','invitation':'Вход по приглашению'}
with sync_playwright() as pw:
    page=pw.chromium.launch().new_page(viewport={'width':390,'height':844},locale='ru-RU')
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(BASE+'?screen=today&profile=review');page.wait_for_selector('.weekbox',timeout=90000)
    state=page.evaluate("ritmDemo.api('/api/me')")
    details=dict(work='studio',meal='salad',solo='studio',game=next((g['id'] for g in state['games'] if g['mode']=='duel'),''),setup='duel',choice=next((c['id'] for c in state['choices'] if c.get('id')),''))
    for route,title in routes.items():
        page.evaluate("""r=>window.dispatchEvent(new PopStateEvent('popstate',{state:{ritm:true,view:r[0],detail:r[1],stack:[['today','']],depth:1,y:0}}))""",[route,details.get(route,'')])
        page.evaluate("Promise.all([document.fonts.ready,...Array.from(document.images,x=>x.decode().catch(()=>{}))])")
        page.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
        assert page.locator('body').get_attribute('data-screen')==route,route
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),route
        assert not errors,(route,errors)
        page.screenshot(path=out/(route+'.png'), animations='disabled')
    (out/'routes.json').write_text(json.dumps(routes,ensure_ascii=False),'utf-8')
    print(len(routes),'secondary route views at 390 x 844')
