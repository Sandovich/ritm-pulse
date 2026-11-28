from pathlib import Path
from playwright.sync_api import sync_playwright
from html import escape
import tempfile
from PIL import Image
root=Path.cwd();out=root/'proof'
names=['Сегодня','Выбор времени','PULSE','Создание CHOICE','Тренировки','Запись подхода','Питание','Дневник питания','Программы','RESET LEAGUE','Специалисты','Сопровождение','Арена']
body='<section><h1>RITM · Обзор для ChatGPT</h1><p>Просмотри все 13 кадров и архитектуру. Какие три дефекта сильнее всего мешают пользоваться приложением? Для каждого укажи номер кадра, видимый симптом и конкретное исправление. Раздели наблюдения по изображению и поведение, которое требует проверки на устройстве.</p>'+''.join('<p>'+escape(t)+'</p>' for t in (root/'ARCHITECTURE.md').read_text('utf-8-sig').splitlines() if t)+'</section>'
for i,n in enumerate(names,1):body+=f'<section><h2>{i:02} · {n}</h2><img src="{i:02}.png"></section>'
f=out/'review.html';f.write_text('<meta charset=utf-8><title>RITM · Визуальная проверка</title><style>@page{size:570px 960px;margin:30px}*{box-sizing:border-box}body{font:16px/1.4 Segoe UI,sans-serif;color:#16181b}section{break-after:page}section:last-child{break-after:auto}section:first-child{font-size:14px}h2{margin:0 0 12px}img{width:390px;height:844px;display:block;margin:auto}</style>'+body,'utf8')
with sync_playwright() as w:
 b=w.chromium.launch();p=b.new_page();p.goto(f.as_uri());p.pdf(path=str(out/'RITM-review.pdf'),prefer_css_page_size=True,print_background=True);b.close()
im=Image.open(out/'moodboard.jpg');im.thumbnail((800,1800));im.save(Path(tempfile.gettempdir())/'ritm_board_review.jpg')
