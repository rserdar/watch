"""Regression checks for misleading compatibility/marketing text and tag coverage."""
import importlib.util
import json
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('tag_faces', Path(__file__).with_name('tag-faces.py'))
tags = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tags)

class TaggingTests(unittest.TestCase):
    def test_compatibility_and_urls_do_not_classify_display(self):
        for text in ('amoledwatchfaces.com', 'Google Pixel Watch 4', 'Galaxy Watch 6 Classic', 'Classic styling', '12/24 saat AM/PM'):
            with self.subTest(text=text):
                self.assertIsNone(tags.classify_display('Watch Face', text))

    def test_explicit_hybrid_beats_classic_title(self):
        self.assertEqual(tags.classify_display('Classic Watch', 'Analog ve dijital ekran'), 'Hibrit')

    def test_turkish_features(self):
        self.assertEqual(tags.feature_tags('Pilinizi izleyin\nKalp atış hızı\nHer Zaman Açık Ekran Modu\nTarihi görüntüleyin'), ['Pil', 'Nabız', 'AOD', 'Tarih'])
        self.assertIn('AOD', tags.feature_tags('Her zaman ekranda'))

    def test_efficiency_is_not_battery_indicator(self):
        self.assertNotIn('Pil', tags.feature_tags('Pil dostu\nBattery-friendly design'))
        self.assertNotIn('AOD', tags.feature_tags('AOD desteklenmez'))

    def test_full_description_and_app(self):
        face = {'key': 'test', 'title': 'Digital', 'description': 'Short', 'fullDescription': 'Battery indicator'}
        self.assertIn('Pil', tags.tags_for(face, {}))
        face['confidence'] = 'app'
        self.assertEqual(tags.tags_for(face, {}), ['Uygulama'])

    def test_all_active_records_are_reviewed_and_reproducible(self):
        data = json.loads(tags.DATA_PATH.read_text(encoding='utf-8'))
        reviews = json.loads(tags.REVIEW_PATH.read_text(encoding='utf-8'))
        keys = [f['key'] for f in data['faces']]
        self.assertEqual(len(keys), len(set(keys)))
        for face in data['faces']:
            with self.subTest(key=face['key']):
                self.assertEqual(face['tags'], tags.tags_for(face, reviews))
                self.assertEqual(len(face['tags']), len(set(face['tags'])))
                if face['confidence'] != 'app':
                    self.assertEqual(len(set(face['tags']) & tags.DISPLAY_TAGS), 1)
                    self.assertEqual(reviews[face['key']]['evidence'], face['thumb'])
                    self.assertTrue((tags.ROOT / 'public' / face['thumb']).is_file())

if __name__ == '__main__':
    unittest.main()
