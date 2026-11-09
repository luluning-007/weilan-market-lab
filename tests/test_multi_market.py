import sys, unittest
from unittest.mock import patch
sys.path.insert(0,'portable')
import feed

class MultiMarket(unittest.TestCase):
 def test_eastmoney_mapping_and_incomplete(self):
  pages=[{'data':{'total':1001,'diff':[{'f12':str(i).zfill(6),'f13':0,'f14':'股票','f2':10,'f3':2,'f5':10,'f6':10000,'f8':3,'f10':1.5,'f21':6000000000} for i in range(1001)]}}]
  class R:
   def json(self): return pages[0]
  with patch.object(feed,'fetch',return_value=R()):
   rows=feed.eastmoney_market()['rows'];self.assertEqual(len(rows),1001);self.assertEqual(rows[0]['cap'],60);self.assertEqual(rows[0]['amount'],10000);self.assertIsNone(rows[0]['quoteAt'])
  pages[0]['data']['total']=1002
  with patch.object(feed,'fetch',return_value=R()):
   with self.assertRaises(ValueError):feed.eastmoney_market()
 def test_explicit_provider_and_unknown(self):
  with patch.object(feed,'eastmoney_market',return_value={'rows':[1]}):self.assertEqual(feed.main({'market':'a','action':'universe','provider':'eastmoney'})['rows'],[1])
  with self.assertRaises(ValueError):feed.main({'market':'a','action':'universe','provider':'invalid'})
if __name__=='__main__':unittest.main()
