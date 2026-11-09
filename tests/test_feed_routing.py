import sys,unittest
from unittest.mock import patch,MagicMock
sys.path.insert(0,'portable')
import feed
class Routing(unittest.TestCase):
 def test_domestic_only(self):
  for url,expected in [('https://qt.gtimg.cn/q=x',False),('https://vip.stock.finance.sina.com.cn/x',False),('https://www.okx.com/api',True),('https://qq.com.evil.example',True)]:
   with self.subTest(url=url),patch.object(feed.requests,'Session') as factory:
    session=factory.return_value.__enter__.return_value
    feed.fetch(url)
    self.assertEqual(session.trust_env,expected)
if __name__=='__main__':unittest.main()
