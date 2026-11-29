import unittest, sqlite3,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'docs/athletic/exact-plus'))
import core,season
class OrdersLogic(unittest.TestCase):
 def db(self,legacy=False):
  c=sqlite3.connect(':memory:');c.row_factory=sqlite3.Row;c.execute('PRAGMA foreign_keys=ON')
  sql=core.SQL
  if legacy:sql=sql.replace(season.BOOKINGS_TABLE,season.BOOKINGS_TABLE.replace('at REAL NOT NULL);','at REAL NOT NULL, UNIQUE(person,sku));'))
  c.executescript(sql);c.execute("INSERT INTO people(id,session_hash,name)VALUES('u','u','Саша')")
  c.execute("INSERT INTO visitors VALUES('u','benefit','RESET,FOOD,DUO','direct',1)")
  c.execute("INSERT INTO exposures VALUES('u','offers',1)")
  return c
 def book(self,c,sku,t):return season.operate(c,'u','book',{'sku':sku},t)['ref']
 def receipt(self,c,ref,kind,t):
  amount=c.execute('SELECT price FROM bookings WHERE ref=?',(ref,)).fetchone()[0]*100
  c.execute('INSERT INTO receipts VALUES(?,?,?,?,?,?)',(f'{ref}-{kind}',ref,kind,amount,t,'direct'))
 def scenario(self,legacy):
  c=self.db(legacy)
  r=self.book(c,'RESET',2);self.receipt(c,r,'paid',3)
  n=self.book(c,'NUTRI',4);self.receipt(c,n,'paid',5)
  self.assertEqual(r,self.book(c,'RESET',6))
  self.receipt(c,r,'refund',7)
  r2=self.book(c,'RESET',8);self.assertNotEqual(r,r2)
  self.assertEqual(r2,self.book(c,'RESET',9))
  self.receipt(c,r2,'paid',10)
  orders=season.product_orders(c,'u',11)
  self.assertEqual(3,len(orders));self.assertEqual(0,len(c.execute('PRAGMA foreign_key_check').fetchall()))
  self.assertTrue(next(o for o in orders if o['ref']==n)['paid_kopeks']>0)
  self.assertEqual(next(o for o in orders if o['ref']==r)['paid_kopeks'],next(o for o in orders if o['ref']==r)['refunded_kopeks'])
  self.assertEqual(3,len(c.execute('SELECT * FROM receipts WHERE kind IN (\'paid\',\'refund\') AND ref IN (?,?)',(r,r2)).fetchall()))
 def test_new_schema(self):self.scenario(False)
 def test_migrate_unique_per_product(self):self.scenario(True)
if __name__=='__main__':unittest.main()
