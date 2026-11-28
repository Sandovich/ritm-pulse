from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw,ImageFont
out=Path(__file__).resolve().parent/'proof';out.mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch();c=b.new_context(viewport=dict(width=390,height=844),record_video_dir=str(out/'raw'),record_video_size=dict(width=390,height=844));p=c.new_page();p.set_default_timeout(8000)
 p.on('pageerror',lambda e:print('ERROR',e,flush=True))
 p.goto('http://127.0.0.1:8796/docs/athletic/joined/?screen=today')
 def snap(key,title):
  p.wait_for_timeout(300);p.evaluate('scrollTo(0,0)');p.screenshot(path=str(out/(key+'.png')));shots.append((key,title));print(key,flush=True)
 def click(a):p.locator('[data-a="'+a+'"]').last.click()
 def nav(a):p.locator('#nav [data-a="go:'+a+'"]').click();assert p.locator('dialog[open]').count()==0
 shots=[]
 p.locator('body[data-screen="today"]').wait_for(timeout=120000);snap('01','Сегодня')
 click('quicktime');p.locator('dialog[open]').wait_for();snap('02','Выбор времени');p.keyboard.press('Escape')
 nav('pulse');snap('03','PULSE');click('choice-new');snap('04','Создание CHOICE')
 nav('train');snap('05','Тренировки');click('go:journalTrain')
 if p.locator('#jr-plan').count():p.locator('#jr-plan').fill('Приседание');click('jr-start')
 p.locator('#jr-kg').fill('10');p.locator('#jr-reps').fill('8');click('jr-set');p.locator('.jr-table').wait_for();snap('06','Запись подхода')
 p.reload();p.locator('#jr-kg').wait_for(timeout=60000);assert '10' in p.locator('.jr-table').inner_text();assert not p.locator('dialog[open]').count()
 nav('food');snap('07','Питание');click('go:journalFood');snap('08','Дневник питания')
 nav('store');snap('09','Программы');click('product:RESET');snap('10','RESET LEAGUE');p.go_back();click('go:experts');snap('11','Специалисты');click('expert:train');snap('12','Сопровождение')
 nav('today');p.go_back();p.locator('body[data-screen="expert"]').wait_for();nav('pulse');click('go:arena');snap('13','Арена');nav('today')
 for a in ['today','train','pulse','food','store']:
  nav(a);p.evaluate('scrollTo(0,document.documentElement.scrollHeight)');p.wait_for_timeout(250);assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 video=p.video;c.close();video.save_as(str(out/'route.webm'));b.close()
 font=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',22);cols=4;board=Image.new('RGB',(cols*410,((len(shots)+cols-1)//cols)*910),'#101113');d=ImageDraw.Draw(board)
 for i,(k,t) in enumerate(shots):
  x=i%cols*410+10;y=i//cols*910+8;d.text((x,y),k+'  '+t,font=font,fill='#d5fc53');board.paste(Image.open(out/(k+'.png')),(x,y+40))
 board.save(out/'moodboard.jpg',quality=90)
