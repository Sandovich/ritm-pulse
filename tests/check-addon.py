"""Check the additive order path through the pilot HTTP API against a legacy database."""
import json
import sqlite3
import sys
import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / 'web'), str(ROOT / 'analysis')]
import sales
import server
import season


def check_orders(directory):
    db = str(Path(directory) / 'synthetic.sqlite')
    old_table = season.BOOKINGS_TABLE.replace('person TEXT NOT NULL REFERENCES visitors',
         'person TEXT NOT NULL UNIQUE REFERENCES visitors').replace(', UNIQUE(person,sku)', '')
    with closing(sqlite3.connect(db)) as c, c:
        c.executescript(server.SQL.replace(season.BOOKINGS_TABLE, old_table))
    http = ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
    http.db = db
    thread = threading.Thread(target=http.serve_forever, daemon=True)
    thread.start()
    root = 'http://127.0.0.1:' + str(http.server_port)

    def request(path, cookie='', **data):
        req = Request(root + path, data=json.dumps(data).encode() if data else None,
                      headers={'Cookie': cookie, 'Content-Type': 'application/json'})
        with urlopen(req) as response:
            return json.load(response), response.headers.get('Set-Cookie', '').split(';')[0]

    try:
        state, owner = request('/api/me')
        person = state['profile']['id']
        request('/api/action', owner, verb='exposure', nonce='view-offers', step='offers')
        with closing(sqlite3.connect(db)) as c, c:
            c.execute('INSERT INTO bookings VALUES(?,?,?,?,?,?)', ('legacy', person, 'RESET', 3490, 1, 100))
            c.commit()
            sales.record(c, 'legacy', 'first-payment', 'paid', 349000, 101, 'direct')

        def book(nonce):
            return request('/api/action', owner, verb='book', nonce=nonce, sku='TRAIN')[0]['result']['ref']

        with ThreadPoolExecutor(max_workers=3) as pool:
            refs = list(pool.map(book, ('second-order', 'second-order', 'same-product')))
        assert len(set(refs)) == 1 and refs[0] != 'legacy'
        with closing(sqlite3.connect(db)) as c, c:
            sales.record(c, refs[0], 'addon-payment', 'paid', 499000, server.now(), 'direct')
            sales.record(c, refs[0], 'addon-refund', 'refund', 499000, server.now(), 'direct')
            assert c.execute('PRAGMA foreign_key_check').fetchall() == []
        me = request('/api/me', owner)[0]
        orders = {o['sku']: o for o in me['bookings']}
        assert me['booking']['ref'] == 'legacy' and len(orders) == 2
        assert (orders['RESET']['paid_kopeks'], orders['RESET']['refunded_kopeks']) == (349000, 0)
        assert (orders['TRAIN']['paid_kopeks'], orders['TRAIN']['refunded_kopeks']) == (499000, 499000)
        assert request('/api/me')[0]['bookings'] == []
    finally:
        http.shutdown()
        thread.join()
        http.server_close()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as directory:
        check_orders(directory)
    print('PASS: HTTP checkout, old reservation and receipt, concurrent retries, separate refund, account isolation')
