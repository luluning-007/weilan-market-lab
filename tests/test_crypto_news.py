import unittest,sys
sys.path.insert(0,'portable')
from research_feed import parse_crypto_rss
class RSS(unittest.TestCase):
 def test_clean_date_link_and_category(self):
  xml='<rss><channel><item><title>ETH update</title><link>https://example.com/a</link><pubDate>Sat, 07 Nov 2026 14:22:00 +0000</pubDate><description>&lt;b&gt;News&lt;/b&gt;</description></item><item><title>unsafe</title><link>javascript:alert(1)</link></item></channel></rss>'
  rows=parse_crypto_rss(xml,'test','Test');self.assertEqual(len(rows),1);self.assertEqual(rows[0]['summary'],'News');self.assertIn('加密',rows[0]['tags']);self.assertEqual(rows[0]['publishedAt'],'2026-11-07T22:22:00+08:00')
 def test_missing_date_not_invented(self):
  rows=parse_crypto_rss('<rss><channel><item><title>News</title><link>https://example.com/a</link></item></channel></rss>','test','Test');self.assertIsNone(rows[0]['publishedAt'])
if __name__=='__main__':unittest.main()
