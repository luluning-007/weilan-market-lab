import unittest,sys
from unittest.mock import patch
sys.path.insert(0,'portable')
import feed
class AfternoonData(unittest.TestCase):
 def test_daily_and_minute_units(self):
  class R:
   def __init__(self,minute):self.minute=minute
   def json(self):return {'data':{'klines':[('2026-11-09 14:30' if self.minute else '2026-11-09')+',10,11,12,9,123,135300']}}
  for minute in [False,True]:
   with patch.object(feed,'fetch',return_value=R(minute)) as fetch:
    d=feed.afternoon_data('600000.SH',minute)
    self.assertEqual(d['bars'][0]['volume'],12300)
    self.assertEqual(d['bars'][0]['amount'],135300)
    self.assertEqual(d['adjusted'],not minute)
    self.assertEqual(fetch.call_args.args[1]['fqt'],0 if minute else 1)
    self.assertTrue(d['bars'][0]['time'].endswith('+08:00'))
 def test_no_empty_or_bad_symbol(self):
  class R:
   def json(self):return {'data':None}
  with patch.object(feed,'fetch',return_value=R()):
   with self.assertRaises(ValueError):feed.afternoon_data('600000.SH')
   with self.assertRaises(ValueError):feed.afternoon_data('../../secret')
if __name__=='__main__':unittest.main()
