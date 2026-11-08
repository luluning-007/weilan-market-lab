import unittest,sys,datetime
from unittest.mock import patch
sys.path.insert(0,'portable')
from chart_history import history
class Response:
 def __init__(self,data):self.data=data
 def json(self):return self.data
class HistoryTests(unittest.TestCase):
 def test_crypto_older_is_exclusive_and_complete_preserved(self):
  raw=[['1700000000000','10','12','9','11','100','1000','1100','1'],['1699999940000','10','12','9','11','100','1000','1100','1']]
  with patch('chart_history.fetch',return_value=Response({'code':'0','data':raw})) as request:
   r=history('crypto','BTC-USDT','1m',1700000000000)
  self.assertEqual(len(r['bars']),1);self.assertTrue(r['bars'][0]['complete']);self.assertEqual(request.call_args[0][1]['after'],'1700000000000')
 def test_daily_cursor_moves_end_date_before_oldest(self):
  with patch('chart_history.fetch',return_value=Response({'code':0,'data':{'sh600519':{'day':[['2024-01-01','10','11','12','9','100']]}}})) as request:
   r=history('a','600519.SH','1D',1704178800000)
  self.assertIn('2024-01-01',request.call_args[0][1]['param']);self.assertEqual(r['bars'][0]['volume'],10000);self.assertFalse(r['hasMore'])
 def test_invalid_input_never_reaches_network(self):
  with patch('chart_history.fetch') as request:
   for m,c,p,b in [('a','../../secret','1D',None),('crypto','BTC-USDT','bad',None),('a','600519.SH','1D','bad')]:
    with self.assertRaises(ValueError):history(m,c,p,b)
   request.assert_not_called()
if __name__=='__main__':unittest.main()
