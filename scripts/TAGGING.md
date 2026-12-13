# Etiketleme denetimi

Aktif veri: 416 kayıt (413 kadran, 3 uygulama). Yerel önizlemeler üzerinden
kadran türü incelemesi `display-review.json` dosyasında paket kimliği ve görsel
yoluyla saklanır. Analog, ibreli saati; Dijital, sayısal/yazılı saati; Hibrit,
analog ve dijital saat gösterimini ifade eder. Sayısal adım/tarih gibi ek
bilgiler tek başına bir analog kadranı hibrit yapmaz. Görselde seçili varyant
ürünün diğer seçeneklerini her zaman göstermez.

`python scripts/tag-faces.py` etiketleri yeniden üretir.
`python scripts/tag-faces.py --check` dosyaya yazmadan tutarlılığı denetler.
`python scripts/test-tag-faces.py` regresyon ve tüm aktif kayıtların kapsama
kontrollerini çalıştırır.

Özellikler açıklamada açıkça belirtilen kanıtlardan çıkarılır. Bir özelliğin
etiketinin bulunmaması, ürünün o özelliği desteklemediği anlamına gelmez.
Uyumluluk listesindeki Pixel Watch, Classic ve URL içindeki amoled ifadeleri
saat türü kanıtı değildir. Pil dostu tasarım da pil göstergesi kanıtı değildir.

Bu denetimde 143 kaydın etiketleri değişti. Son dağılım: 224 Dijital, 119 Analog,
70 Hibrit, 3 Uygulama. Tamamen etiketsiz aktif kayıt kalmadı.

Sınırlar: 391 açıklama kesilmiş metindir. Google Play bağlantısı bu ortamda
başarısız olduğu için tam açıklamalar indirilemedi; görünmeyen özellikler
varsayılmadı. İndirme betiği bundan sonraki başarılı indirmelerde kısa
`description` yanında `fullDescription` alanını da saklar; etiketleme tam metni
öncelikli kullanır. Yeni kayıtlar ve görsel yolu değişen kayıtlar için inceleme
güncellenmelidir. Aynı yoldaki görsel içeriği değişirse de yeniden incelenmelidir.

262 arşiv kaydı kaldırılmış/görselsiz kayıtlardır; bunlara doğrulanamayan ürün
özellikleri eklenmedi. Galeri arşiv durumunu ayrıca gösterir.
