import sys, unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'portable'))
import market
class Frame:
    empty=False
    columns={'code','zxj','zdf','lb','hsl','ltsz'}
    def __len__(self): return 20
class Push2RateLimitError(Exception): pass
class ProbeTest(unittest.TestCase):
    def test_partial_and_stop_same_source(self):
        with patch.object(market.ak,'stock_zh_a_spot_tx',return_value=Frame()),patch.object(market,'minutes',side_effect=Push2RateLimitError),patch.object(market,'daily') as daily:
            r=market.probe()
            self.assertEqual(r['status'],'partial')
            self.assertTrue(r['checks'][0]['ok'])
            self.assertFalse(r['checks'][1]['ok'])
            self.assertTrue(r['eastmoneyLimited'])
            daily.assert_not_called()
    def test_all_sources_fail(self):
        with patch.object(market.ak,'stock_zh_a_spot_tx',side_effect=RuntimeError),patch.object(market,'minutes',side_effect=Push2RateLimitError):
            self.assertEqual(market.probe()['status'],'unavailable')
if __name__=='__main__':unittest.main()
