import unittest,sqlite3,json,importlib.util
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import core

class TrainLogic(unittest.TestCase):
 def setUp(self):
  self.c=sqlite3.connect(':memory:');self.c.row_factory=sqlite3.Row;self.c.execute('PRAGMA foreign_keys=ON');self.c.executescript(core.SQL)
  self.t=1795867200.;self.n=0
  for who in ('u','v'):self.c.execute('INSERT INTO people(id,session_hash,name,goal) VALUES(?,?,?,?)',(who,who,who,'Регулярное движение'))
 def tearDown(self):self.c.close()
 def op(self,verb,who='u',at=None,**body):
  self.n+=1;body.setdefault('nonce',str(self.n));return core.operate(self.c,who,verb,body,self.t if at is None else at)
 def start(self,mode='timed',catalog='walk',at=None):return self.op('journal_start',title='Прогулка',mode=mode,catalog=catalog,minutes=30,steps=['Жим'] if mode=='sets' else [],at=at)['workout']
 def end(self,w,at=None):return self.op('journal_end',id=w,status='complete',at=at)
 def test_timed_clock_reload_repeat_private(self):
  w=self.start();self.assertEqual(self.start(),w)
  self.op('journal_clock',id=w,state='paused',at=self.t+70)
  self.op('journal_clock',id=w,state='paused',at=self.t+120)
  self.c.commit();blob=self.c.serialize();self.c.close();self.c=sqlite3.connect(':memory:');self.c.deserialize(blob);self.c.row_factory=sqlite3.Row;self.c.execute('PRAGMA foreign_keys=ON')
  self.op('journal_clock',id=w,state='running',at=self.t+200)
  self.op('journal_clock',id=w,state='running',at=self.t+210)
  out=self.end(w,at=self.t+250);self.assertEqual(out['status'],'partial')
  s=core.snapshot(self.c,'u',self.t+250);result=s['workouts'][0]
  self.assertEqual(result['elapsed_seconds'],120);self.assertEqual(result['planned_seconds'],1800)
  self.assertEqual(self.end(w,at=self.t+1000)['action'],out['action'])
  self.assertEqual(self.c.execute('SELECT count(*) FROM actions').fetchone()[0],1)
  self.assertEqual(s['actions'][0]['shared'],0);self.assertEqual(s['feed'],[])
  w2=self.start(at=self.t+260);self.assertNotEqual(w,w2);self.end(w2,at=self.t+320)
  self.assertEqual(self.c.execute('SELECT count(*) FROM actions').fetchone()[0],2)
 def test_sets_completion_and_owning(self):
  w=self.start('sets','strength');self.op('journal_set',id=w,title='Жим',kg=12,reps=10,rest=90)
  with self.assertRaises(ValueError):self.op('journal_end',who='v',id=w,status='complete')
  out=self.end(w,at=self.t+60);self.assertIn('action',out)
  result=core.snapshot(self.c,'u',self.t+60)['workouts'][0];self.assertEqual(result['sets'][0]['kg'],12)
  self.assertEqual(self.c.execute('SELECT count(*) FROM marks').fetchone()[0],0)
 def test_solo_cycle_and_one_day_cap(self):
  self.op('solo-select',plan='walk')
  first=core.journey.solo_state(self.c,'u')['walk']['enrollment_id']
  for day in (0,0,1,2):
   w=self.start(at=self.t+day*86400+1);self.end(w,at=self.t+day*86400+1801)
  state=core.journey.solo_state(self.c,'u')['walk'];self.assertEqual(state['days'],3)
  self.op('solo-select',plan='walk',restart=True,at=self.t+3*86400)
  new=core.journey.solo_state(self.c,'u')['walk'];self.assertNotEqual(new['enrollment_id'],first);self.assertEqual(new['days'],0);self.assertEqual(new['history'][0]['days'],3)
  self.end(w,at=self.t+3*86400+1);self.assertEqual(core.journey.solo_state(self.c,'u')['walk']['days'],0)
 def test_manual_independent_and_no_retroactive_cycle_credit(self):
  self.op('solo-select',plan='walk');active=self.start()
  out=self.op('journal_log',title='Вчерашняя прогулка',catalog='walk',day=str(core.day(self.t-86400)),minutes=17)
  self.assertNotEqual(out['workout'],active);self.assertEqual(core.journey.solo_state(self.c,'u')['walk']['days'],0)
  self.assertEqual(self.c.execute("SELECT id FROM workouts WHERE status='active'").fetchone()[0],active)
 def test_explicit_duel_credit_cap_no_publication(self):
  g=self.op('create',mode='duel',kind='walk')['game'];token=self.c.execute('SELECT token FROM games WHERE id=?',(g,)).fetchone()[0]
  self.op('join',who='v',token=token,kind='walk',at=self.t+1)
  for i in (0,1):
   w=self.start(at=self.t+10+i*2000);self.end(w,at=self.t+1810+i*2000)
   before=self.c.execute('SELECT count(*) FROM marks').fetchone()[0];self.assertEqual(before,i)
   credit=self.op('journal_credit',id=w,game=g,at=self.t+1811+i*2000)
   self.assertEqual(credit.get('credited'),i==0)
  self.assertEqual(self.c.execute('SELECT count(*) FROM actions').fetchone()[0],2)
  self.assertEqual(self.c.execute('SELECT count(*) FROM marks').fetchone()[0],1)
  self.assertEqual(self.c.execute('SELECT count(*) FROM hidden_actions').fetchone()[0],2)
 def test_done_before_join_no_reuse(self):
  old=self.op('done',kind='walk',minutes=10,task='walk',visibility='private')['action']
  g=self.op('create',mode='duel',kind='walk',at=self.t+1)['game'];token=self.c.execute('SELECT token FROM games WHERE id=?',(g,)).fetchone()[0]
  self.op('join',who='v',token=token,kind='walk',at=self.t+2)
  new=self.op('done',kind='walk',minutes=10,task='walk',visibility='private',game=g,at=self.t+3,nonce='stable')
  same=self.op('done',kind='walk',minutes=10,task='walk',visibility='private',game=g,at=self.t+4,nonce='stable')
  self.assertNotEqual(old,new['action']);self.assertEqual(new['action'],same['action'])
  self.assertEqual(self.c.execute('SELECT count(*) FROM marks').fetchone()[0],1)
 def test_choice_callback_new_after_vote(self):
  oldmodule=core.choices
  try:
   self.op('done',kind='walk',minutes=10,task='walk',visibility='private')
   out=self.op('choice_create',minutes=10,options=['walk','move'],at=self.t+10)['choice']
   voted=self.op('choice_vote',who='v',token=out['token'],option='walk',at=self.t+20)
   done=self.op('choice_complete',id=out['id'],at=self.t+30)
   self.assertEqual(self.c.execute('SELECT count(*) FROM actions').fetchone()[0],2)
   self.assertEqual(self.c.execute('SELECT count(*) FROM hidden_actions').fetchone()[0],2)
   self.assertEqual(self.c.execute('SELECT count(*) FROM marks').fetchone()[0],0)
  finally:core.choices=oldmodule
if __name__=='__main__':unittest.main(verbosity=2)
