import importlib.util, unittest
spec=importlib.util.spec_from_file_location('feed','portable/intelligence_feed.py');feed=importlib.util.module_from_spec(spec);spec.loader.exec_module(feed)
class Fixtures(unittest.TestCase):
 def test_partial_null(self):
  def fixture(url):
   if 'funding-rate' in url:return {'code':'0','data':[{'fundingRate':None}]}
   if 'open-interest' in url:raise ValueError('fixture unavailable')
   return {'code':'0','data':[{'bids':[['10','2']],'asks':[['11','3']],'ts':'123'}]}
  feed.fetch=fixture;r=feed.coin('BTC');self.assertIsNone(r['fundingRate']);self.assertEqual(r['spread'],1);self.assertEqual(len(r['errors']),1);self.assertIsNone(r['marketCap'])
if __name__=='__main__':unittest.main()
