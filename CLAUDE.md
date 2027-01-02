# Quling — proje el kitabı (Claude için)

Bu dosya, projeye başka bir Claude oturumundan / hesabından devam edebilmek için yazıldı.
Önce bunu, sonra `AGENTS.md` (Expo kuralları) dosyasını oku. Kullanıcıyla **Türkçe**, kısa ve net konuş.

> **API anahtarları bu depoda yok ve hiçbir dosyaya yazılmamalı.** Kullanıcı anahtarları sohbette verir;
> onları depo dışında (ör. `~/.k4`) sakla, commit etme, silme (kullanıcı yeniden sormak istemiyor).

---

## 1. Proje nedir

**Quling** (önce Juji, sonra JujiLingo), Duolingo tarzı bir Kürtçe öğrenme uygulaması (maskot: Quling, turna). Arayüz dili Türkçe / İngilizce / Almanca.

| | |
|---|---|
| Ad | **Quling** (18 Aralık 2026, kullanıcının marka görseliyle; önce JujiLingo). Maskot: turna Quling (`src/ui/jujiArt.ts`, önden bakar, kısa gaga yüzün ortasında, lacivert kontur, ruh halleri idle/happy/excited/sad=düşünceli/blink). Koyu modda maskota açık mavi kenar (halo). `LiveJuji` göz kırpar, dokununca selam verir. **23 Aralık 2026'da uzun bacaklı yeni bir çizim denendi, kullanıcı eskisini tercih etti; geri alındı** (denenen çizim ve simge betiği commit `4c7c253`'te). Palet: Gökyüzü #CFE8F7, Kar Beyazı #FFFFFF, Gece Laciverti #1F2A5A, Tepe Kırmızısı #E5484D, Gaga Sarısı #F5A524; ana buton sarı + lacivert yazı (`th.cta`). **Kirpi Juji tamamen kalktı (23 Aralık 2026, kullanıcı kararı: "Juji geçen yere Quling yazalım"):** podcast sunucusu ve hikâyedeki konuşmacı da Quling; kirpi çizimi silindi. `x-juji-app`, Supabase tabloları, paket adı gibi teknik adlar DEĞİŞMEZ (yedekler ve lig bozulur). Podcast adı "Quling Podcast". Seviye renkleri: A1 Tepe Kırmızısı, A2 mavi, B1/B2/C1 eski kilim boyaları. Bileşen adları (`<Juji/>`, `jujiNodes`) kod içinde aynı kaldı |
| Paket | `com.okuyanstudio.jujilang` |
| Depo / dal | `gaffarokuyan/kew`, çalışma dalı **`b1-kilim-tasarim`** (main'e push yok) |
| Web sürümü | https://gaffarokuyan.github.io/kew/ (`gh-pages` dalı) |
| Sürüm | `app.json` → `version` / `android.versionCode` (şu an 1.1.0 / 11; anahtar yoksa `bundleRelease` imzasız AAB üretir, sonra `jarsigner` ile imzalanır) |
| Teknoloji | Expo SDK 58, React Native 0.88, Expo Router, expo-audio, Reanimated, react-native-svg, Hermes |

### Kurslar
| Kurs | Durum | Ses |
|---|---|---|
| **Kurmancî** (`kmr`) | A1–B2, 75 ünite (B2: `tools/kmr_b2.py`) | `assets/audio/` (ders kayıtları, **Rojda** sesi — bkz. §5) |
| **Zazakî** (`zza`) | A1 beta, Vate yazımı | yok (TTS desteklemiyor) |
| **Soranî** (`ckb`) | A1–B2 beta, **iki alfabe** (Arap / Latin / ikisi) | ders sesi yok; podcast sesli |
| **English** (`eng`) | A1–C1 beta, 68 ünite (B2/C1: 8'er ünite, Aralık 2026; ders sesi yok, cihaz sesi), **yalnızca Türkçe arayüzle** (`base: ["tr"]`) | ElevenLabs v4 kayıtları `assets/audio_en/` + `audioMap_eng.ts` (`tools/eng/voice.py`; hikâyede karakter başına ses). Kayıt yoksa cihaz sesi |
| **Deutsch** (`deu`) | A1–C1, 65 ünite (bkz. §7e), Türkçe ve İngilizce arayüzle | **ElevenLabs v4 kayıtları** `assets/audio_de/` + `audioMap_deu.ts` (anlatıcı **Lea Brandt** `pMrwpTuGOma7Nubxs5jo`, kullanıcı seçti; hikâyede karakter başına anadili Almanca sesler). Üretim MCP ile (karakter başına 0,5 kredi): `tools/deu/mcp/` — chunks.py → MCP generate → fetch.py → split.py (whisper ile kesme) → recheck.py → writemap.py. Kayıt yoksa cihaz sesi |

Yabancı dil kursları `course.ts` → `FOREIGN` (tts dili + örnek cümle) ve `isForeign()` ile tanımlanır; yeni dil = FOREIGN'a satır + `tools/<dil>/` içerik + `CourseBadge` kodu/rengi + i18n `to<Dil>` + lig sunucusundaki COURSES listesi.

---

## 2. Klasör yapısı

```
src/app/            Ekranlar (Expo Router). (tabs)/ = Öğren, Podcast (listen.tsx → PodcastShelf; yabancı dil kurslarında gizli, dinlenmemiş bölüm varsa kırmızı nokta), Pratik, Kelimeler, Profil
  lesson.tsx        Ders motoru (alıştırma türleri: seç, eşleştir, dinle, yaz, konuş, ses farkı…)
  story.tsx read.tsx  Hikâye ve "Oku ve dinle"
  podcasts.tsx      Podcast listesi (üstte seviye seçici A1/A2, seçim store.podLvl'de)
  episode.tsx       Podcast oynatıcı (oynat/duraklat, ±10 sn, hız, satır takibi, sonda 3 soru)
  cards.tsx         Kelime kartları (Aralık 2026): öğrenilen kelimelerden need() sırasıyla 12'lik deste; kartı çevir (lacivert-altın ön yüz, arkada anlam + örnek cümle), Biliyorum/Tekrar göster → markWord; kaçırılan kelime destenin sonuna bir kez daha gelir; sonda XP. Giriş: Kelimeler sekmesi (Hepsi/Zayıflar filtresi) ve Pratik
  scene.tsx         Sahneler (Aralık 2026): rol yapma (?role=id, NPC + 3 cevap, yanlışlar komik tepki verir, ilk denemede doğrular puan) ve seçmeli macera (?adv=id, dallanan düğümler, sonlar 1–3 yıldız, bulunan sonlar s.fun.ends). İçerik src/content/fun.json (kmr/eng/deu; kmr anlamları "tr|en|de", eng/deu Türkçe)
  kilim.tsx         «Kilimim» (Aralık 2026): her ünite bir dokuma sırası, en yeni üstte; sıraya dokununca motifin anlamı; «Kilimimi paylaş» 1080×1350 PNG üretir (KilimPoster, en yeni 20 sıra). Profil kartından, ünite sandığından açılır
  rain.tsx hang.tsx Kelime yağmuru (düşen 3 kelimeden doğruyu yakala, 3 can) ve Harf avı (öğrenilen kelimeyi harf harf bul, 6 hak, 5 kelime). Kelimeler fun.ts gameWords()
  shop.tsx          Mağaza (yalnızca elmas, gerçek para yok): çift XP 15 dk, sınırsız can 60 dk, can doldur, seri dondurma, Juji atkıları (art.tsx SCARVES), promosyon kodları (PROMO)
  onboarding.tsx    Karşılama (Juji, köşede 🌐 arayüz dili, Öğrenmeye başla / Giriş yap = yedek koduyla geri yükleme) → kurs → (Soranî alfabe) → Neden öğreniyorsun (store.why) → seviye → günlük hedef (dk) → hatırlatma (yalnız mobil) → başlangıç yeri → ilk ders
  plus.tsx          Juji Plus ekranı (ücretsiz/Plus tablosu, aylık/yıllık, 7 gün deneme). Fiyatlar yer tutucu; satın alma henüz bağlı değil
  settings.tsx _layout.tsx (ErrorBoundary burada)
src/lib/
  course.ts         Kurs yükleme: loadCourse(id, script) tabloları yerinde değiştirir; Soranî Latin dönüşümü (LAT)
  store.ts          Durum + AsyncStorage (anahtar "kew:v3"); kurs değişince ilerleme saved[] içine saklanır
  exercises.ts      Ders üretimi, SRS tekrar aralıkları
  audio.ts          speak(text): metni audioMap'te arar ve çalar; sfx
  speech.ts         Konuşma alıştırması: kayıt → Supabase "juji-stt" → kurdishtts STT (XHR ile, expo/fetch FormData göndermiyor)
  plus.ts           Juji Plus anahtarı: PLUS_ENABLED=false iken hiçbir şey kilitli değil ve Plus'a giriş noktası görünmez. Açmadan önce: Play ödeme hesabı, juji_plus_monthly/yearly (7 gün deneme) abonelikleri, RevenueCat (dev/EAS build), sunucu doğrulaması. Kilitler: sınırsız can (lesson.tsx), podcast indirme (episode.tsx)
  fun.ts            Oyun yardımcıları: günün meydan okuması (todayChal: rain≥10 / hang≥3 / role≥3, sırayla), funResult, openChest (15–40 elmas, %20 seri dondurma), geri dönüş hediyesi (2+ gün yoksa +30 elmas ve dolu can, src/ui/Comeback.tsx, sekmelerde)
  mywords.ts        Podcast'ten kaydedilen kelimeler: metni parçalara böler (chunks, Kurmancî/İngilizce ekleri tanır), saveWord/dropWord. Kayıtlar store.mine'da (bütün kurslar ortak, asıl yazım + lat); course.ts addMine() bunları WORD tablosuna unit:"" ile ekler, bu yüzden UNIT[w.unit] her yerde boş gelebilir
  example.ts        exampleFor(ku): kelimenin geçtiği en kısa örnek cümle (önce kendi ünitesi; Kurmancî ekleri -a/-ê/-ên/-an/-ek… kabul). Yeni kelime kartı ve kelime kartlarında
  podcast.ts        Podcast şeması + uzaktan manifest (gh-pages/podcasts.json, yüksek version kazanır)
  kilim.ts          8 motif (ilmek ilmek bitmap: göz, koçboynuzu, su yolu, muska, yıldız, tarak, bereket, pıtrak; ünite sırasına göre), bandPaths, unitPct, loom(). Durum saklamaz, s.done'dan türetilir
  share.ts          sharePng: web'de paylaş/indir; share.native.ts expo-sharing (yeni APK ister)
  script.ts i18n.ts nodes.ts
src/ui/             Tema, ikonlar, maskot çizimleri, ortak bileşenler, TopBar (kurs seçici), ScriptPicker
  CourseBadge.tsx   Kurs rozeti (renkli kilim baklavası + KU/SO/KI/EN/DE) ve CourseRow; üst bar, ayarlar, profil
  Kilim.tsx         KilimBand (from→pct dokuma animasyonu), Loom, KilimCard (profil), WovenNow (ders/hikâye sonu), KilimPoster
  Sky.tsx           Öğren yolunun arkası: saate göre güneş (koyu modda ay ve yıldız), dağlar, ara sıra uçan turnalar (hareketi azalt açıksa yok)
  LinePlayer.tsx    Podcast'te «Cümle cümle»: useLines (say = cümleden sonra durup kullanıcıyı bekler, loop = aynı cümleyi tekrarlar), TurnBar
  WordSheet.tsx     Podcast metninde dokunulan kelimenin anlamı + «Tekrar listeme ekle»
  Speaker.tsx       Ayakta duran konuşan karakterler (Person, CHARS renkleriyle) ve GlossText: kelimeye dokununca anlamı (WORD'den, en uzun 3 kelimelik ifade önce)
src/content/
  course.json course_zza.json course_ckb.json   Kurs içerikleri
  course_deu.json   ÜRETİLMİŞ: tools/deu/build.py (kaynak tools/deu/a1.txt; cevapta ä=ae, ö=oe, ü=ue, ß=ss kabul)
  course_eng.json   ÜRETİLMİŞ: tools/eng/build.py (kaynak: tools/eng/a1.txt a2.txt b1.txt b2.txt c1.txt, basit satır biçimi; anlamlar yalnızca Türkçe)
  strings.json      Arayüz metinleri "tr|en|de"
  audioMap.ts       ÜRETİLMİŞ: Kurmancî metin -> assets/audio/<hash>.mp3
  podcasts.json     ÜRETİLMİŞ: tools/podcast/build.py
supabase/functions/juji-stt/   STT köprüsü (deploy edilmiş; anahtar Supabase secret KURDISH_STT_KEY)
supabase/functions/juji-backup/ Bulut yedeği: 12 haneli yedek kodu (sunucuda yalnızca hash'i), save/load/delete; tablo juji_backup. İstemci: src/lib/backup.ts (otomatik: ilerleme değişince 2 dk sonra ve uygulamadan çıkarken), src/ui/BackupCard.tsx (Ayarlar + karşılamadaki Giriş yap)
supabase/functions/juji-league/ Haftalık lig + arkadaşlar (verify_jwt kapalı, başlık x-juji-app; tablolar juji_players/juji_week/juji_friends, yalnızca fonksiyon erişir)
tools/podcast/      İçerik ve ses üretim betikleri (bkz. §4–5)
arsiv/ses-eski/     Eski ses kayıtları (uygulamada kullanılmıyor; geri dönüş için README var)
```

İçerik metin alanları çoğunlukla `"Türkçe|English|Deutsch"` biçiminde tek dizedir (`M()` ile çözülür).

---

## 3. Çalıştırma, kontrol, yayın

```bash
npm install
npx tsc --noEmit && npx eslint src      # her değişiklikten sonra
```

### Web (gh-pages)
```bash
npx expo export -p web                  # app.json'da experiments.baseUrl = "/kew"
cp dist/index.html dist/404.html && touch dist/.nojekyll
cp src/content/podcasts.json dist/podcasts.json
# gh-pages dalındaki pod/*.mp3 (podcast sesleri) korunmalı: dist/pod/ içine kopyala
# sonra dist içeriğini gh-pages dalına koy, commit + push
```
Test için Playwright kullanılabilir (localStorage `kew:v3` içine durum yazıp sayfayı açmak pratik).

### Android
- Bulut: `npx eas-cli@latest build -p android --profile preview` (APK) / `production` (AAB).
- Yerel derleme yapıldıysa: `./gradlew --max-workers=1 assembleRelease bundleRelease`, `-Xmx2600m -XX:+UseSerialGC` (bellek az).
- İmza anahtarı (keystore) depoda **yok**; kullanıcıdan iste, asla commit etme. Play yükleme anahtarı = Expo Credentials'taki keystore (SHA-1 69:E9:D9:06…EB:7C); kullanıcı yedeğini zip olarak verir, `~/.k_juji/` içine açılır, şifreler `~/.gradle/gradle.properties` (JUJI_*). `android/` gitignore'da (yalnız app/build.gradle izleniyor): `npx expo prebuild -p android` sonrası build.gradle'ı geri koy. Bellek: --max-workers=1, -Xmx2600m, kotlin in-process.
- Kullanıcı APK'yı kendi telefonuna kurar; Play'den gelen kopyayla imza çakışırsa önce eskisini kaldırması gerekir.
- **Kullanıcı tercihi:** önce web güncellenir; APK'yı kullanıcı "go" deyince derle.

---

## 4. Podcast

- 66 bölüm (İngilizce 22, Almanca 12): Kurmancî 20 (A1×5, A2×6, B1×2, B2×4, C1×3), Soranî 12 (A1×4, A2×4, B1×2, B2×2).
- **İngilizce (Aralık 2026): "Avesta's Corner"**, 18 bölüm: A1/A2/B1 × 4, B2/C1 × 3 (eng-a1-01…eng-c1-03; A2-01 "A weekend in Amed", önce İstanbul), hepsi sesli, kapak `pod/avesta.jpg` (Canva ile üretildi; liste kartı `assets/podcast/avesta-hero.jpg`, profil resmi `avesta-face.jpg`). Sunucu Avesta: Amed'li, Bristol'da İngilizce öğretmeni (kullanıcı seçti; önce Emma). Metin `tools/podcast/eng.py` (anlamlar yalnızca Türkçe), ses `tools/podcast/avesta_pod.py` (ElevenLabs "Alice" `Xb7hH8MSUJpSbSDYk0k2`, İngiliz aksanı, eleven_v4, hız A1 0.9 / A2 0.95 / B1 1.0, anahtar `~/.secrets/elevenlabs`). "it's Avesta" kalıbı "Esther" gibi duyuluyor: "I'm Avesta" / "this is Avesta" yaz. İngilizce kursta Podcast sekmesi bölüm varsa görünür; sunucu `hostOf()` (podcast.ts).
- **Aralık 2026, Almanca "Kaffeepause mit Dilan":** 12 bölüm (deu-a1/a2/b1 × 4), sunucu Dilan (Amed'li, Berlin'de grafik tasarım öğrencisi), ses ElevenLabs "Emily" `I592VybgtSQDGgm2P1db` (de). İngilizce C2 × 4 (eng-c2-01…04, Avesta). Metin `tools/podcast/deu.py`, `eng2.py`; ses `tools/podcast/pod4.py` (genel betik: `SRC=deu LANG_CODE=de python3 pod4.py <voice> <id…>`, anahtar `~/.secrets/elevenlabs4`); sonra `add.py deu eng2`. Kapaklar `pod/<id>.jpg` (ElevenLabs seedream), gösteri kartı `assets/podcast/dilan-hero.jpg`, profil `dilan-face.jpg`. Yeni bölümlerde `gram` alanı var: bölüm sonu testinden sonra yap-boz (src/ui/PodPuzzle.tsx: cümle dizme + gramer boşluğu), bütün bölümlerde çalışır.
- **Aralık 2026, Rojda radyo programları (Dengê Rojê):** kmr-b2-03/04, kmr-c1-01/02/03 tek kişilik monolog. Metin `tools/podcast/kmr3.py`, ses `tools/podcast/rojda_pod.py` (ses `YfuUMLPNh4PiwLxNOlJZ`, eleven_v4, ckb, Arap harfi `kuar.py`, bütün metin TEK istek, with-timestamps ile satır başları; anahtar `~/.secrets/elevenlabs3`). `Level` tipi artık C1 içeriyor (İngilizce C1). Yeni bölüm eklemek: `tools/podcast/<kaynak>.py` → `dialog.py <id…>` → `add.py <kaynak>` (podcasts.json'a ekler, version'ı artırır). Özgün metinler, kelimeler ve 3 soruluk test.
- **Kapaklar (Aralık 2026):** her bölümün kapağı var. Juji'nin konuklu bölümleri: `pod/quling2-<konuk>.jpg` (12 görsel, turna önden ve gagası ortada; önceki yan gagalı hâller `pod/quling-<konuk>.jpg`, Canva, 3D animasyon tarzı, Quling renkli stüdyo; kullanıcı isteğiyle görsellerde kirpi yerine maskot Quling var; eski kirpili hâlleri `pod/juji-<konuk>.jpg`), eşleme `tools/podcast/covers.py`. Rojda radyo: `pod/cover-rojda.jpg`. Liste kartı `SHOWS` (podcasts.tsx): Kürtçe "Bi Quling re" (`assets/podcast/quling-hero.jpg`), İngilizce "Avesta's Corner". Listede küçük resimler seviye renginde kalır (`photo={false}`).
- **Bölüm başına kapak (1 Ocak 2027, v29):** kullanıcı aynı resmin her bölümde tekrarını istemedi. 52 yeni kapak `gh-pages pod/v2/k/<id>.jpg` (sunucu aynı yüz, sahne konuya göre); yöntem `tools/podcast/covers2.py`. Yeni bölüme de kendi kapağını üret.
- **Rehber düğmesi:** ünite başlığındaki kitap `src/ui/OpenBook.tsx` (sayfası çevrilir, yazı yok; kullanıcı "Guide" yazısını istemedi).
- **Isınma ve sesli sorular (1 Ocak 2027):** konu dersi puansız iki tahminle başlar (`warm` adımı, `WarmStep`; yanlış kırmızı olmaz), sonra Piko "Şimdi açıklamalara bakalım" der ve film açılır. Türkçe soru/yönergeleri Piko okur: metin → `ASK` (past.js) → `assets/konu/q*.mp3` (`sayAsk`). Yeni soru metni eklenince `ASK`a da ekle ve `anlat.py` çalıştır.
- **Tüyo (1 Ocak 2027):** yazılı gramer sorularında `helpOf`: düşünce → ilk harfler → «Cevabı göster». Can götürmez, kural daha erken geri gelir. Kaçırılan soru derste yalnız bir kez geri gelir (kimse takılmaz). 14 gün testinde tüyo yok.
- **Rehber penceresi (1 Ocak 2027, kullanıcı ekranı gösterip istedi):** konu kartı `TopicCard` (örnek cümle, geçmişi taşıyan kelime kırmızı taşta), not `TipTile` (kelime taşı, kaydı varsa dokununca okur). Konu filmi olan ünitede yazılı notlar gösterilmez.
- **Konuk yüzleri (Ocak 2027):** `assets/podcast/faces/<konuk>.jpg`, kapak `quling2-<konuk>.jpg`'den kesildi; `Avatar photo` yalnız podcast ekranında (hikâyeler çizim kalır). Kotlin'e taşınmadı.
- **Ses kuralı (1 Ocak 2027):** bütün Kurmancî podcast'ler Soranî kuralıyla (eleven_v4, ckb, Arap harfi). 15 karşılıklı bölüm + ckb-a1-01/b1-01 `tools/podcast/dialog_ckb.py` ile TEK istekte (text-to-dialogue) yeniden okutuldu; sesler o dosyada (Quling her bölümde Gökçe Deniz; Azad, Serhed, Hêvî yeni kütüphane sesleri, eskileri artık yok; bu iki Soranî bölümde Rojda = Ülgen). Dosyalar gh-pages `pod/v2/`, `podcasts.json` v29. Canlıdaki kök `podcasts.json` v27'de ve eski sesler `pod/`'da duruyor: kullanıcı onaylayınca güncel sürümü köke koy.
- Metinler: `tools/podcast/kmr.py`, `tools/podcast/ckb.py` (+ `ckb_lat.txt`: Mazdek ile Latin'e çevrilmiş satırlar).
- Sesler gh-pages'te: `https://gaffarokuyan.github.io/kew/pod/<id>.mp3`. Uygulama sesi internetten çeker,
  bu yüzden yeni ses / bölüm için APK gerekmez; `podcasts.json` içindeki `version` artırılmalı.
- `build.py <version>`: bölümleri birleştirir, ses varsa `audio` URL'si, `dur` ve satır başlangıçları (`at`) ekler.
- Yeni dil eklemek = yeni bölüm dosyası; kod değişmez (her bölüm kendi `course` alanını taşır).

### Karakter sesleri (ElevenLabs `eleven_v4`)
**Aralık 2026:** eski hesabın kotası bitti; `dialog.py` ve `el.py` artık `~/.secrets/elevenlabs2` kullanıyor. Eski hesabın özel klonları yeni hesapta yok, yeniden klonlandı:
Juji `FXS3fBVvI7yVKp6Mb7tt`, Rojda (Soranî) `HH9ubp9uAYdLPBMO6n2q`, Azad (Soranî) `2G9E0UrnyPqgqTkliuZa`, Şêrko `fe4xdBYsCMesuM8vo8y9`, Nazdar `jStyO6Z6ddGFDHfuzmdz`,
Serhed `o6DjmHKOpp1EIXr9c1sX`, Hêvî `Y0FL32HstFJujswqZkYq`, Bapîr (GASPAR) `nMvZRihyU408YNgNXHuX`. Güncel liste `dialog.py` içinde.
Not: Scribe bazı Kurmancî satırları Arap harfiyle yazıya döküyor; bu durumda puan düşük görünür ama içerik doğrudur (rapordaki "duyulan" satırına bak).
Eski tablo (ilk hesap):
| Karakter | Ses | voice_id |
|---|---|---|
| Juji | Gökçe Deniz | `oPC5I9GKjMReiaM29gjY` |
| Rojda, Berfîn | Ülgen | `9UoAU5im7Rl44J2IvBHU` |
| Azad | Yunus C | `aB3kjBYXGX3jTKxg1bsE` |
| Bapîr (dede) | Seyfullah Kartal | `mF7tIc9VLrznhGooGjaT` |
| Dapîr (nine, B1) | Grandma Titina | `UOxKeHS7lixzgw35mtAR` |
| Dayik (anne) | Belma | `KbaseEXyT9EE0CQLEfbB` |
| Bijîşk (doktor) | Buket | `FDs1ZX5J4e4f2c2erxtW` |
| Firoşkar (satıcı) | Murat Ekim | `TqNc7APmsiuh2GbDHtCn` |

`el.py` yöntemi (kullanıcının "SESLENDIRME" rehberine göre):
1. Her satırın başına İngilizce duygu etiketi: `[cheerful]`, `[old man, nostalgic]`…
2. Önce Latin harfle üret → ElevenLabs **Scribe** (`scribe_v1`, `kmr` / `ckb`) ile yazıya dök → benzerlik puanı.
3. Puan < 0.9 ise Arap harfli Kurmancî ile de üret (`to_arabic`), iyi olanı tut.
4. Zor kelimeler için `FIX` sözlüğünde heceleme ipucu (`xwiş-ka`); `best.py` zayıf satırlar için birden çok deneme üretip en iyisini `pick.json`a yazar.
5. Latin "Ax" → "eks" okunuyor; Arap harfiyle `ئاخ` yaz (dialog.py FIX).
6. "Juji" adı "Jûjî" diye okutulur. Aynı anda en fazla 3 istek.
Claude sesi **dinleyemez**; doğrulama yalnızca STT ile. Şüpheli satırları kullanıcıya liste olarak bildir.

---

## 5. Ders sesleri (Kurmancî)

- `assets/audio/*.mp3` + `src/content/audioMap.ts`. `audio.ts` metni noktalama silinmiş / küçük harf varyantlarıyla da arar.
- **Kasım 2026:** tüm kayıtlar Ülgen (`eleven_v4`) ile yeniden üretiliyor ve sesi hiç olmayan 546 B1 metni ekleniyor:
  `tools/podcast/lesson.py`. Kaldığı yerden devam eder (her kayıt için `.done` dosyası tutar), en sonda `audioMap.ts`'i yeniden yazar
  ve zayıf kayıtları `lesson_report.txt`'e döker. Bitip bitmediğini `audioMap.ts` başlığından anla
  ("ElevenLabs eleven_v4, Ülgen" yazıyorsa bitti).
- Eski sesler: `arsiv/ses-eski/dersler-kurdishtts/`.
- **Aralık 2026, ses Rojda'ya geçti (kullanıcı kararı):** bütün ders sesleri `tools/podcast/lesson_rojda.py` ile Rojda (`HH9ubp9uAYdLPBMO6n2q`), `language_code: ckb`, Arap harfli metin, eleven_v4 seed 11 (zayıfsa seed 23) ile okundu: 2338 kayıt (+9 Silav). Kısa i doğru okunuyor. Ülgen hâlleri `arsiv/ses-eski/ulgen/`, rapor `kew_pod/lesson_rojda_report.txt` (725 zayıf, çoğu tek kelime; Scribe tek kelimede güvenilmez). Yeni ders metni seslendirirken bu betiği kullan.
- **Silav (Aralık 2026):** Ülgen "Silav"ı "Si-lav" okuyordu ("Slav" gibi olmalı). Kullanıcı dinleyip seçti: "Silav" geçen 9 kayıt **Rojda (Soranî klonu `HH9ubp9uAYdLPBMO6n2q`), `language_code: ckb`, Arap harfli metin (`tools/icheck/arab.py` to_arabic)** ile okutuldu. Kısa i sorunu olan başka kelimelerde de önce bu yolu dene. Önceki hâller `arsiv/ses-eski/slav-oncesi/`.
- **Aralık 2026, v4 kuralı:** `tools/podcast/lesson_v4.py` ders seslerini podcast yöntemiyle (eleven_v4, seed 11, etiketsiz, <0.8 ise seed 23 ikinci deneme) yeniden okuttu; eski kayıt da Scribe ile puanlandı, yeni olan ancak 0.05'ten fazla kötü değilse kondu (1816 yeni, 450 eski kaldı; çok kelimeli ortalama 0.81 → 0.89). Elle düzeltilen 81 kayda dokunulmadı. Değişenlerin eski hâli `arsiv/ses-eski/v4-oncesi/`, rapor `kew_pod/lesson_v4_report.txt`.
- **Kısa i kontrolü (Kasım 2026):** Kurmancî `i` = Türkçe ı sesi. `tools/icheck/`: kısa i geçen 1319 kayıt `juji-stt` (Kurdish STT) ile tarandı, i→î duyulan 97 kayıt Ülgen ile i→ı yazılarak (olmazsa Arap harfiyle) yeniden okutuldu; 76 kayıt düzeldi (`duzelen.txt`; 5 tanesi Soranî kadın klonu sesiyle, Soranî dil ipucu + Arap harfi: ifix3.py), 21 kayıt `kalan.txt`te. Sonra kullanıcı listeyi kendi sesiyle okudu (kayıt sohbette); okuduğu 52 madde ElevenLabs speech-to-speech (`eleven_multilingual_sts_v2`) ile Ülgen sesine çevrilip yerine kondu (`tools/icheck/sts.py`, kullanıcı bu yolu dinleyerek seçti). Eski hâller `arsiv/ses-eski/i-duzeltme-oncesi/`. ElevenLabs anahtarı `~/.secrets/elevenlabs`.

> Betiklerdeki yollar ilk oturumun makinesine göre yazılmış (`/home/claude/kew_pod/`, anahtar dosyaları `~/.k3`, `~/.k4`…).
> Yeni ortamda bu yolları ve anahtar dosyalarını kendi ortamına göre ayarla.

---

## 6. Dış servisler

| Servis | Ne için | Not |
|---|---|---|
| ElevenLabs | Podcast ve ders sesleri, Scribe STT | Kredi biter: hata `quota_exceeded`. Anahtar izinleri: Text to Speech, Speech to Text, Voices Read, User Read |
| Kurdish TTS (kurdishtts.com) | Uygulama içi konuşma kontrolü (STT); eski ses üretimi | Ücretsiz kota ayda 20.000 karakter; TTS ve STT ayrı anahtar |
| Mazdek AI (MCP) | Yazım denetimi `kmr`/`ckb`/`zza` (ücretsiz), Soranî Arap⇄Latin (ücretsiz), çeviri (ücretli) | TTS yok |
| Supabase | `juji-stt`, `juji-league` edge function | Başlık `x-juji-app: juji-app-1`. Lig: takma ad + haftalık XP; cihazda gizli anahtar, sunucuda yalnızca hash'i. Haftalar Pazartesi 00:00 (TR saati); grup 30 kişi, 10 lig (Tov→Stêrk) |

---

## 7. Kurallar ve kullanıcı tercihleri

- Yalnızca `b1-kilim-tasarim` dalına push et (ve web için `gh-pages`). **main'e asla.** Etiket (tag) push'u bu ortamda reddediliyor.
- Kurmancî yazım: Hawar alfabesi; kontrol için Mazdek spellcheck. Soranî içerikte Latin karşılığı `LAT` haritasında.
- Tıklama sesi kaldırıldı (kullanıcı istemedi); `sfx("tap")` yalnızca titreşim.
- Kullanıcı kısa ve doğrudan yanıt sever. Uzun işlerde ilerlemeyi kısa notlarla bildir.
- İngilizce kursu: cevap karşılaştırmada kısaltmalar açılır (I'm = I am, doesn't = does not; exercises.ts `enNorm`). Konuşma alıştırması ve ses farkı pratiği bu kursta kapalı; köprü, kültür, podcast kartları gizli.
- Web yayınında `_expo/` klasörü silinmez (eski parçalar kalsın, açık sekmeler bozulmasın); ErrorBoundary eski parça hatasında bir kez yeniler.
- Tasarım: Quling paleti + kilim motifleri (sarı/kırmızı kilim ayraçları, köşesi küçük yuvarlatılmış kartlar). İkonlar `jujiSvg` ile üretilir (rsvg-convert).
- Karolar (Aralık 2026, kullanıcının siyah-altın sorusu üzerine): siyah yerine lacivert + altın kenar, alttan koyu altın gölge (`th.tile/tileInk/tileRim/tileEdge`). Yalnızca kelime/harf karolarında (cümle kurma, kelime kartı ön yüzü); ana butonlar sarı kalır.
- Aralık 2026 tasarım turu: alt barda seçili sekmenin arkasında kayan sarı baklava; üst barda beyaz sayaç kutuları; Öğren'de duraklar arası dokuma ip (altın = biten); Pratik gruplu (Oyna = renkli karolar; Tekrar et / Dinle ve oku / Keşfet = liste kartları); arayüzde emoji yerine `Icon`. Açılan bütün ekranların başlığı `ScreenHead` (kapat solda).
- **«Günün tekrarı» (Aralık 2026)** (`/lesson?practice=daily`, genDaily/dailyPlan): Pratik'in en üstünde; en çok 6 kelime (kaydedilip hiç çalışılmamışlar önce), 3 yanlış cümle, kısa dinleme, ~3 dk. Günde ilk kez bitince +10 elmas ve gün sayısı (`store.rev`); yapılmadıysa Pratik sekmesinde kırmızı nokta.
- «Söyle bakalım» (`/lesson?practice=speak`, genSpeak): yalnızca anlam görünür, kullanıcı Kürtçesini söyler; yalnız Kurmancî. "Anlıyorum ama konuşamıyorum" diyenler için.
- Kotlin'e geçiş soruldu; öneri: React Native'de kalınsın (animasyonlar zaten yerel iş parçacığında, tek kod Android/iPhone/web). Ana ekran widget'ı gerekirse yalnız o parça Kotlin.
- Profil: son 5 hafta takvimi (kilim baklavaları, hedefe yakınlığa göre altın dolgu).

---

## 7b. Konu formatı (Ocak 2027, deneme)

- Sesli film yalnız İngilizce `en_past` ve `en_irr` (öbür üniteler: §7d). Hangi ünitede hangi yeni durak var: `course.ts` `GRAM_PLAN`; içerik `src/lib/gram/past.js`, cümle motoru `engine.js`, alıştırma ve kural hafızası `index.ts`, ekran `src/ui/Gram.tsx`, «Kurallarım» `src/app/rules.tsx`. Plansız üniteler eskisi gibi çalışır.
- Yeni duraklar: `:k0…` konu (film + tahta + cümle kurma, can gitmez), `:w` yaz ve düzelt, `:t` 10 yeni cümle testi. Eski öğrenci geri düşmez (`store.ts` settle).
- İlk yanlışta neden gösterilir ve düzeltme şansı verilir; ikinci yanlışta can gider, aynı kural yeni cümleyle geri gelir. Kurallar 1/3/7/21 gün (`s.gram`), 14. gün testi Pratik'te.
- Türkçe anlatım sesi `assets/konu/`: ElevenLabs v4, **Piko** `TA7RCSTD5b2z14h1TDTX` (kullanıcı 6 ses içinden seçti, 1 Ocak 2027; üretim `tools/gram/anlat.py`). İngilizce yalnız uygulamanın kendi kayıtları.
- Test: `node tools/gram/test.mjs`. Kotlin'e taşınmadı; kullanıcı "go" deyince.
- Deneme sürümü: app.json baseUrl geçici `/kew/deneme`, `EXPO_PUBLIC_DENEME=1`, çıktı gh-pages `deneme/`. Kendi ilerleme kopyasını kullanır (`kew:deneme`). Bağlantı: `/kew/deneme/?unite=en_past`.
- Anlatım ortada durup tahmin sorar (`past.js` içindeki `ask` adımları).
- **Renk paletini ve ekran tasarımını değiştirme** (kullanıcı, 1 Ocak 2027: yeni palet, sohbet balonu ve durak biçimi denemeleri geri alındı).
- Yeni ekranlar uygulamanın kendi parçalarıyla kurulur (`src/ui/Ex.tsx`: Kind, Q, JujiSays, Opt; lacivert-altın kelime karoları; alttaki sonuç paneli). Kitap sayfası gibi uzun metin yok; açıklama Quling'in balonunda bir iki cümle.
- Dil seçici üst barda bayraklı (`src/ui/Flags.tsx`); Kurmancî, Soranî ve Kirmanckî aynı bayrağı KU/SO/KI etiketiyle paylaşır.

## 8. Açık işler

- Ders seslerinin Ülgen ile yeniden üretimi (§5) — bitince web'i güncelle, APK için kullanıcının "go"sunu bekle.
- Podcast'te şüpheli satırlar (kullanıcı dinleyip bildirecek).
- Zazakî ve Soranî içeriğin anadili konuşan biri tarafından gözden geçirilmesi.
- Soranî / Zazakî ders sesleri (Zazakî için TTS yok).
- İngilizce B2/C1 ders sesleri (ElevenLabs kotası yenilenince `tools/eng/voice.py`).
- Juji Plus'ı açmak (kullanıcı kararı: altyapı hazır, Play'de yayın ve ilk birkaç yüz kullanıcıdan sonra). Dersler her zaman ücretsiz kalacak.
- Play Console: gizlilik sayfası (mikrofon), Data safety formu, kapalı test için AAB yükleme — kullanıcı yapar.

---

## 9. Kotlin / Jetpack Compose sürümü (`kotlin/`, Aralık 2026)

Kullanıcının isteğiyle uygulamanın tamamı Kotlin'le de yazıldı. React Native uygulaması yerinde duruyor; web sürümü hâlâ ondan çıkar.

- Kendi Gradle projesi: `cd kotlin && ./gradlew :app:assembleDebug`. Yalnız Compose foundation (Material yok), ses için MediaPlayer/SoundPool, sürüm 2.0.0 / 11. Debug paketi `….jujilang.kotlin`, Play sürümünün yanına kurulur. Release imzası ayarlı **değil** (§3'teki anahtar gerekir).
- **İçerik kopyalanmaz:** `src/content/*.json`, `assets/` ve `audioMap*.ts` doğrudan depo kökünden okunur (`app/build.gradle.kts`). İçerik tek yerde değişir, iki uygulamaya da gider.
- Çizimler `node tools/kotlin/art.cjs` ile TS kaynağından (`jujiArt.ts`, `Icon`, `Speaker.tsx`…) `app/src/main/assets/art.json`a üretilir. Maskot veya ikon değişince yeniden çalıştır.
- `data/` mantık (Course, Store, Exercises, Sound, Podcasts, Net, Remind, Play), `ui/` tema ve parçalar (Kit, Art, Kilim), `screens/` ekranlar. Durum biçimi `kew:v3` ile aynı; aynı paket adıyla güncellenirse eski ilerlemeyi AsyncStorage'dan (RKStorage) alır, yedek kodları da ortaktır.
- Kotlin'de `fun f() = ifade; sonraki` aynı satırda derlenmez; `fun`dan sonra satır atla.
- Test: `./gradlew :app:recordRoborazziDebug` → `LogicTest` (kurslar, ders oturumu, seri, canlar, metin anahtarları) ve `ShotTest` (her ekran açık/koyu, `app/build/shots/`). Yeni ekran = `SHOTS`'a satır, dokunma gerekiyorsa `STEPS`.
- Maven Central 404/429 verirse: `~/.gradle/init.d/` içinde depo adresini `https://maven-central.storage-download.googleapis.com/maven2/` yap.
- **Gerçek telefonda henüz denenmedi:** mikrofonla konuşma, bildirim, paylaşma, podcast çalma/indirme, eski uygulamadan ilerleme aktarma.
- «Günün tekrarı», kelime kaydetme ve «Cümle cümle» iki uygulamada da var: `data/MyWords.kt`, `Gen.daily/plan`, `Pod` (LineMode). Durum alanları `mine` ve `rev` ortak; birine alan eklersen diğerine de ekle. Podcast'teki sahte çalar (ShadowMediaPlayer) sona yakınken seek+start yapılınca hemen biter; bu yalnızca testte olur.
- Henüz taşınmayan: Juji Plus ekranı (zaten kapalı).

## 7c. Bugün satırı, kaldığın yer, durak simgeleri (2 Ocak 2027, deneme)

- `src/ui/TodayRow.tsx` + `src/lib/today.ts`: Öğren'de ünite başlığının altında Ders / Tekrar / Podcast; yapılan yeşil tik olur. Tekrar, 4 kelimeden sonra görünür.
- Podcast kaldığı yerden açılır: `s.podAt` (id → saniye, süre, zaman); Podcast rafında «Devam et» kartı. Bölüm bitince silinir. Kotlin'de yok.
- Kilitli duraklarda kilit yerine durağın kendi simgesi (gri).

## 7d. Kural durağı: bütün diller, bütün seviyeler (2 Ocak 2027, deneme)

- Her ünitede kelime derslerinden sonra, «Cümleler»den önce bir «Kural» durağı (`:r`, `NodeT` "rule"). Kendi sesli konusu olan üniteler (`GRAM_PLAN`: en_past, en_irr) hariç. Eski öğrenci geri düşmez (settle).
- İçerik ünitenin kendi `tips` notları. Hangi cümlenin hangi kelimesi kuralı gösteriyor: `tools/rules/{kmr,zza,ckb,eng,deu}.txt` → `node tools/rules/pack.mjs` → `src/content/rules.json`. Ünite cümlesi değişirse yeniden çalıştır; bulunamayan işaret hata verir.
- Mantık `src/lib/gram/unit.ts`: ısınma (`guess`), kural (`rule`), sonra karo / yazmalı boşluk / dinle-yaz. Arap harfli Soranîde yazma yerine seçenek ve karo. Kural anahtarı `ünite#sıra`; aralıklı tekrar (1/3/7/21 gün) ve «Kurallarım» artık her dilde.
- Açıklamalar seslendirilmedi: Piko için ElevenLabs kredisi bitmişti (39.486 / 40.000). Kredi gelince `tips` açıklamaları için ses üretilip RuleStep'e bağlanabilir. Yalnızca örnek cümleler kayıtlı sesle okunur.

## 7e. Almanca: İngilizce üzerinden ve C1 (2 Ocak 2027, deneme)

- Almanca kursu artık Türkçe **ve** İngilizce arayüzde (`course.ts` base `["tr","en"]`); anlamlar «tr|en». A1–B2 İngilizcesi `tools/deu/en.json` (anahtar: Almanca⇥Türkçe), C1 doğrudan `tools/deu/c1.txt` içinde «Türkçe || English». Kurs: `python3 tools/deu/build.py` (İngilizcesi eksik metni «no English» diye bildirir). Podcast ve sahneler: `tools/deu/en_extra.py`.
- C1: 8 ünite (`de_laesst` … `de_rede`). Ses kayıtları 2 Ocak 2027'de üretildi (368 kayıt, Lea Brandt + hikâye sesleri): `EL_KEY=<depo dışı anahtar> python3 tools/deu/voice_new.py` yalnızca eksik metinleri seslendirir ve haritaya ekler. Eski `voice.py` farklı anlatıcı (Emily) kullanır ve haritayı baştan yazar; kullanma.
- `M()`: Almanca arayüzde Almancası olmayan metin Türkçe yerine İngilizceye düşer. Kotlin'de `turkishOnly` hâlâ açık; taşınırken değiştir.
