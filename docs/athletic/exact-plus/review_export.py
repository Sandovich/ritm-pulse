from pathlib import Path
import json
from PIL import Image,ImageOps,ImageDraw
from playwright.sync_api import sync_playwright
out=Path('review')
scenes={'today':'Сегодня','pulse':'PULSE','train':'Тренировки','session':'SMART TRAIN','food':'SMART FOOD','food-empty':'Пустой дневник питания','experts':'Выбери специалиста','expert':'Страница специалиста','store':'Программы','product':'RESET LEAGUE','food-detail':'FOOD 28','duo-detail':'DUO 28','arena-detail':'Арена','recipes-detail':'Рецепты','profile-detail':'Профиль'}
refs={'today':'01-today','pulse':'02-pulse','train':'04-training','session':'05-smart-train','food':'03-food'}
scenes.update({'routes/'+route:name for route,name in json.loads((out/'routes/routes.json').read_text('utf-8')).items()})
scenes.update({'ux/'+key:name for key,name in {'plan-5':'План на 5 минут','plan-30':'План на 30 минут','choice-result':'CHOICE после ответа','duel':'Подробности дуэли','today-paid':'Сегодня после учебной покупки'}.items()})
scenes={k:v for k,v in scenes.items() if (out/(k+'.png')).is_file()}
cards=''.join('<article id="'+k+'"><h2>'+v+'</h2><a href="'+k+'.png"><img width="390" height="844" src="'+k+'.png" alt="'+v+'"></a>'+('<a class="compare" href="'+k+'-compare.jpg">Эталон и реализация ↗</a>' if k in refs else '')+'</article>' for k,v in scenes.items())
doc='<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RITM · Визуальная приёмка</title><style>html{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#101113;color:#f5f6f2;font:16px/1.45 system-ui}main{max-width:1060px;margin:auto;padding:20px}h1{margin:0;font-size:28px}h2{font-size:20px}a{color:#d5fc53;display:inline-block;padding:8px 0}nav{display:flex;gap:14px;flex-wrap:wrap}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:20px}article img{display:block;width:100%;max-width:390px;height:auto}article>a:first-of-type{padding:0;display:block}p{color:#bfc2c6}</style><main><h1>RITM Exact Plus</h1><p>Визуальная приёмка · 390 × 844 · учебный профиль</p><nav><a href="../?screen=today&amp;profile=review">Открыть приложение</a><a href="RITM-Exact-Plus.pdf">Скачать PDF для просмотра</a><a href="route.mp4">Запись прохождения</a><a href="https://github.com/Sandovich/ritm-pulse/blob/ui/exact-reference-detail/docs/athletic/exact-plus/DESIGN.md">Архитектура</a></nav><section>'+cards+'</section></main></html>'
(out/'index.html').write_text(doc,'utf-8')
def page(title,kind,path):return '<section><h2>'+title+'</h2><p>'+kind+' · 390 × 844</p><img src="'+path.resolve().as_uri()+'"></section>'
pages=[]
for k,v in scenes.items():
 if k in refs:pages.append(page(v,'Эталон основателя',out/'refs'/(refs[k]+'.png')))
 pages.append(page(v,'Работающее приложение · учебные данные',out/(k+'.png')))
architecture='<section class="notes"><h1>RITM Exact Plus</h1><p>Архитектура и визуальная приёмка</p><h2>Как читать материал</h2><p>Для пяти экранов за оригиналом идёт отдельная страница со снимком реализации. Цифры зависят от состояния учебного профиля. Программы и специалисты показаны дополнительно.</p><h2>Как устроен интерфейс</h2><p>Маршрутизатор premium.js открывает Сегодня, Тренировки, PULSE, Питание и Программы. Отдельные редакторы используют действующие операции журналов и каталога. Данные проверочного профиля хранятся в отдельной IndexedDB.</p><p>Golos Text использует переменные начертания. JSON-токены и манифест фотографий управляют типографикой, кадрированием и защищёнными зонами лиц. На телефоне обложка, портрет и компактная строка плана используют разные композиции.</p><p>В демо можно выбрать CHOICE, записать подход или порцию. Иллюстрации техники требуют проверки специалистом. Тарифы и распределение 30/70 сохранены.</p></section>'
style='<style>@page{size:414px 970px;margin:10px}*{box-sizing:border-box}body{margin:0;font:15px/1.45 Arial,sans-serif;color:#121417}section{break-after:page;width:390px}section:last-child{break-after:auto}img{display:block;width:390px;height:844px}h1{font-size:28px}h2{font-size:19px;margin:0}p{margin:2px 0 7px;font-size:13px}.notes{padding:15px}.notes p{font-size:16px;margin:8px 0 20px}</style>'
with sync_playwright() as w:
 browser=w.chromium.launch();p=browser.new_page();p.goto((out/'index.html').resolve().as_uri());p.set_content(style+architecture+''.join(pages));p.evaluate('Promise.all(Array.from(document.images,i=>i.decode()))');p.pdf(path=out/'RITM-Exact-Plus.pdf',prefer_css_page_size=True,print_background=True);browser.close()
for name,images in [('overview',[k for k in scenes if '/' not in k]),('references',list(refs))]:
 sheet=Image.new('RGB',(780,((len(images)+3)//4)*445),'#101113');dr=ImageDraw.Draw(sheet)
 for i,k in enumerate(images):
  file=out/(k+'.png') if name=='overview' else out/'refs'/(refs[k]+'.png')
  shot=Image.open(file).resize((195,422),Image.Resampling.LANCZOS);x=(i%4)*195;y=(i//4)*445;sheet.paste(shot,(x,y));dr.text((x+4,y+423),k,fill='#d5fc53')
 sheet.save(out/(name+'.jpg'),quality=92)
