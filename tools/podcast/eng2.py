"""İngilizce C2 podcastleri ("Avesta's Corner" devamı), 4 bölüm. Anlamlar yalnızca Türkçe.
Her bölümde 3 soruluk anlama testi ve 2 gramer yap-boz sorusu (gram).
python3 eng2.py → /home/claude/kew_pod/eng2.json"""
import json, os
E = "Avesta"
EPS = [
 dict(id="eng-c2-01", lvl="C2", n=1, title="Not bad at all: the art of understatement", name="Hiç fena değil: hafife alma sanatı", sub="Üslup · understatement, ironi",
  lines=[
   ("Hello, and welcome back to Avesta's Corner. Today, a confession: it took me years to realise that the British rarely mean what they say.", "Merhaba, Avesta'nın Köşesi'ne yeniden hoş geldin. Bugün bir itiraf: İngilizlerin nadiren söylediklerini kastettiğini fark etmem yıllarımı aldı."),
   ("When my landlord described a burst pipe as a bit of a nuisance, I assumed it was a minor problem. My kitchen was underwater.", "Ev sahibim patlamış bir boruyu biraz can sıkıcı diye tarif ettiğinde küçük bir sorun sandım. Mutfağım sular altındaydı."),
   ("This is understatement, and it is practically a national sport. Disasters become not ideal; brilliant becomes not bad at all.", "Buna hafife alma denir ve neredeyse bir milli spordur. Felaketler pek ideal değil olur; muhteşem ise hiç fena değil olur."),
   ("Were you to take every phrase literally, you would spend your life thoroughly confused.", "Her ifadeyi kelimesi kelimesine alsaydın, hayatını tamamen kafan karışık geçirirdin."),
   ("Quite is a particular trap. Quite good can mean rather disappointing, depending on the tone.", "Quite özel bir tuzaktır. Quite good, ses tonuna bağlı olarak oldukça hayal kırıklığı yaratan anlamına gelebilir."),
   ("Why do people speak this way? Partly modesty, partly a horror of making a fuss, and partly, I suspect, sheer enjoyment of irony.", "İnsanlar neden böyle konuşur? Kısmen alçakgönüllülük, kısmen olay çıkarma korkusu ve kısmen de, sanırım, ironiden duyulan saf keyif."),
   ("In Amed, if the soup is excellent, you say so, loudly, and ask for seconds. Here, you might murmur that it is rather nice.", "Amed'de çorba harikaysa bunu yüksek sesle söyler ve bir tabak daha istersin. Burada ise oldukça güzel diye mırıldanabilirsin."),
   ("Neither way is better. But being fluent means hearing what lies beneath the words, not merely the words themselves.", "Hiçbir yol daha iyi değil. Ama akıcı olmak, sadece kelimelerin kendisini değil, altında yatanı da duymak demektir."),
   ("So, next time someone tells you your presentation was interesting, do ask a follow-up question. Just in case.", "Bu yüzden bir dahaki sefere biri sunumunun ilginç olduğunu söylediğinde bir soru daha sor. Ne olur ne olmaz."),
   ("This has been, I hope, not entirely useless. Until next time.", "Umarım bu bölüm tamamen faydasız olmamıştır. Bir dahaki sefere kadar."),
  ],
  words=[("understatement", "hafife alma"), ("a nuisance", "baş belası, can sıkıcı şey"), ("to make a fuss", "olay çıkarmak"), ("sheer", "saf, katıksız"), ("to murmur", "mırıldanmak")],
  quiz=[("Ev sahibinin biraz can sıkıcı dediği sorun aslında neydi?", ["Mutfak sular altında kalmıştı", "Küçük bir damlama", "Kırık bir pencere"]),
        ("Quite good neden bir tuzak olabilir?", ["Tona göre hayal kırıklığı anlamına gelebilir", "Her zaman mükemmel demektir", "Sadece yazıda kullanılır"]),
        ("Avesta'ya göre akıcılık nedir?", ["Kelimelerin altında yatanı duyabilmek", "Hiç hata yapmamak", "Çok deyim bilmek"])],
  gram=[("___ you to take every phrase literally, you would be confused.", "Were", ["If", "Had"], "Her ifadeyi kelimesi kelimesine alsaydın kafan karışırdı."),
        ("Neither way ___ better.", "is", ["are", "be"], "Hiçbir yol daha iyi değil.")]),
 dict(id="eng-c2-02", lvl="C2", n=2, title="Who am I in English?", name="İngilizcede ben kimim?", sub="Kimlik · cleft cümleler, devrik yapı",
  lines=[
   ("Welcome to Avesta's Corner. Today's question is one I have been circling for years: are we different people in different languages?", "Avesta'nın Köşesi'ne hoş geldin. Bugünkü soru yıllardır etrafında dolaştığım bir soru: farklı dillerde farklı insanlar mıyız?"),
   ("What I have noticed is that my voice changes. In Kurdish it drops; in English it rises, as if I were permanently asking for permission.", "Fark ettiğim şey sesimin değişmesi. Kürtçede alçalıyor; İngilizcede yükseliyor, sanki sürekli izin istiyormuşum gibi."),
   ("Researchers have found that bilinguals often describe themselves differently depending on the language of the questionnaire.", "Araştırmacılar iki dillilerin, ankete hangi dilde cevap verdiklerine bağlı olarak kendilerini çoğu zaman farklı tanımladıklarını bulmuş."),
   ("Not only do our words change, but so do our memories. Childhood surfaces in the language in which it was lived.", "Sadece kelimelerimiz değil, anılarımız da değişir. Çocukluk, yaşandığı dilde yüzeye çıkar."),
   ("When I dream of my grandmother, she never speaks English. It would be absurd; it simply would not be her.", "Ninemi rüyamda gördüğümde asla İngilizce konuşmaz. Bu saçma olurdu; o, o olmazdı."),
   ("And yet English has given me something too: a certain distance, a room in which I can say things I could never say at home.", "Yine de İngilizce bana bir şey de verdi: belli bir mesafe, evde asla söyleyemeyeceğim şeyleri söyleyebildiğim bir oda."),
   ("It is often easier to express anger, or even love, in a second language, precisely because it carries less weight.", "Öfkeyi, hatta sevgiyi ikinci bir dilde ifade etmek çoğu zaman daha kolaydır, tam da daha az yük taşıdığı için."),
   ("So am I two people? I would rather say I am one person with two windows, each looking out onto a slightly different street.", "Yani iki kişi miyim? Ben iki penceresi olan tek bir kişiyim demeyi tercih ederim; her biri biraz farklı bir sokağa bakan."),
   ("Which language do you dream in? Which one do you argue in? Think about it, and perhaps tell me.", "Sen hangi dilde rüya görüyorsun? Hangisinde tartışıyorsun? Bunu düşün ve belki bana anlat."),
   ("This is Avesta. Until next time, in whichever language you happen to be.", "Ben Avesta. Bir dahaki sefere kadar, hangi dilde olursan ol."),
  ],
  words=[("to circle", "etrafında dolaşmak"), ("bilingual", "iki dilli"), ("a questionnaire", "anket"), ("to surface", "yüzeye çıkmak"), ("absurd", "saçma")],
  quiz=[("Avesta'nın sesi İngilizcede nasıl değişiyor?", ["Yükseliyor, izin ister gibi", "Alçalıyor", "Hiç değişmiyor"]),
        ("Ninesi rüyada neden İngilizce konuşmuyor?", ["Bu saçma olurdu, o, o olmazdı", "Ninesi hiç rüyasına girmiyor", "İngilizceyi sevmiyor"]),
        ("Avesta kendini nasıl tanımlıyor?", ["İki penceresi olan tek bir kişi", "İki ayrı kişi", "Kimliği olmayan biri"])],
  gram=[("What I have noticed ___ that my voice changes.", "is", ["are", "was being"], "Fark ettiğim şey sesimin değişmesi."),
        ("Not only ___ our words change, but so do our memories.", "do", ["are", "have"], "Sadece kelimelerimiz değil, anılarımız da değişir.")]),
 dict(id="eng-c2-03", lvl="C2", n=3, title="Truth, lies and algorithms", name="Gerçek, yalan ve algoritmalar", sub="Eleştirel düşünme · hedging, edilgen",
  lines=[
   ("Hello, and welcome to Avesta's Corner. Today's episode is about something that affects all of us, whether we like it or not: how we decide what is true.", "Merhaba, Avesta'nın Köşesi'ne hoş geldin. Bugünkü bölüm, hoşumuza gitse de gitmese de hepimizi etkileyen bir şey hakkında: neyin doğru olduğuna nasıl karar verdiğimiz."),
   ("It is often claimed that we live in a post-truth era. I would be wary of such sweeping statements, but the concern is not unfounded.", "Sık sık hakikat sonrası bir çağda yaşadığımız iddia edilir. Böyle genellemelere temkinli yaklaşırım ama endişe de temelsiz değil."),
   ("Most of the information we consume is selected for us by algorithms designed to hold our attention, not to inform us.", "Tükettiğimiz bilgilerin çoğu bizi bilgilendirmek için değil, dikkatimizi tutmak için tasarlanmış algoritmalar tarafından bizim için seçiliyor."),
   ("Outrage, it would appear, is more engaging than nuance. And so outrage is what we are shown.", "Görünüşe göre öfke incelikten daha çok ilgi çekiyor. Bu yüzden bize gösterilen şey öfke oluyor."),
   ("So what can we do? First, notice how a piece of news makes you feel. Strong emotion is a signal to slow down, not to share.", "Peki ne yapabiliriz? Önce bir haberin sana ne hissettirdiğini fark et. Güçlü bir duygu, paylaşma değil yavaşlama sinyalidir."),
   ("Second, ask who benefits. Every claim is made by someone, for some reason.", "İkincisi, bundan kim fayda sağlıyor diye sor. Her iddia birileri tarafından, bir nedenle ortaya atılır."),
   ("Third, look for the original source. A quotation that has been shared a thousand times has often been altered along the way.", "Üçüncüsü, orijinal kaynağı ara. Bin kez paylaşılmış bir alıntı çoğu zaman yol boyunca değiştirilmiştir."),
   ("And finally, be prepared to be wrong. Changing one's mind in the light of evidence is a strength, not a weakness.", "Ve son olarak, yanılmaya hazır ol. Kanıtlar ışığında fikrini değiştirmek bir güçtür, zayıflık değil."),
   ("My grandfather used to say: a lie can cross the mountains before the truth has put on its shoes. He did not need the internet to know that.", "Dedem derdi ki: gerçek ayakkabılarını giyene kadar yalan dağları aşar. Bunu bilmek için internete ihtiyacı yoktu."),
   ("Thank you for listening, and for thinking twice. This is Avesta.", "Dinlediğin ve iki kez düşündüğün için teşekkürler. Ben Avesta."),
  ],
  words=[("sweeping", "genelleyici, kapsamlı"), ("unfounded", "temelsiz"), ("outrage", "öfke, infial"), ("nuance", "incelik, nüans"), ("to alter", "değiştirmek")],
  quiz=[("Algoritmalar Avesta'ya göre ne için tasarlanmış?", ["Dikkatimizi tutmak için", "Bizi bilgilendirmek için", "Bizi eğlendirmek için"]),
        ("Güçlü bir duygu neyin sinyalidir?", ["Yavaşlamanın", "Hemen paylaşmanın", "Haberin doğru olduğunun"]),
        ("Dedesinin sözüne göre ne olur?", ["Gerçek ayakkabısını giyene kadar yalan dağları aşar", "Gerçek her zaman kazanır", "Yalanın ayağı kısadır"])],
  gram=[("It is often ___ that we live in a post-truth era.", "claimed", ["claim", "claiming"], "Sık sık hakikat sonrası bir çağda yaşadığımız iddia edilir."),
        ("A quotation that ___ shared a thousand times is often altered.", "has been", ["has", "is being"], "Bin kez paylaşılmış bir alıntı çoğu zaman değiştirilmiştir.")]),
 dict(id="eng-c2-04", lvl="C2", n=4, title="Writing that breathes", name="Nefes alan yazı", sub="Edebî dil · mecaz, ritim, sadelik",
  lines=[
   ("Welcome to the final episode of this season of Avesta's Corner. Today, I want to talk about writing: not correct writing, but writing that breathes.", "Avesta'nın Köşesi'nin bu sezonunun son bölümüne hoş geldin. Bugün yazı hakkında konuşmak istiyorum: doğru yazı değil, nefes alan yazı."),
   ("At C2, grammar is no longer the problem. The challenge is choice: of all the correct sentences, which one sings?", "C2'de gramer artık sorun değil. Zorluk seçimde: bütün doğru cümleler arasında hangisi şarkı söylüyor?"),
   ("Consider: the rain fell. Then: the rain came down in grey ropes. The second sentence is not more correct, merely more alive.", "Şunu düşün: yağmur yağdı. Sonra: yağmur gri halatlar hâlinde indi. İkinci cümle daha doğru değil, sadece daha canlı."),
   ("Good writers vary their rhythm. A long sentence, winding through a landscape of ideas, can be followed by a short one. Like this.", "İyi yazarlar ritimlerini çeşitlendirir. Fikirlerden oluşan bir manzarada kıvrılan uzun bir cümlenin ardından kısa bir cümle gelebilir. Bunun gibi."),
   ("They also know when to stop. Clutter is the enemy: very unique, in my personal opinion, at this moment in time.", "Ne zaman duracaklarını da bilirler. Fazlalık düşmandır: çok eşsiz, kişisel görüşüme göre, zamanın bu anında."),
   ("Metaphor is powerful, but it must be earned. One fresh image is worth more than ten tired ones.", "Mecaz güçlüdür ama hak edilmelidir. Tek bir taze imge, on yorgun imgeden daha değerlidir."),
   ("My favourite exercise is this: write a paragraph, then cut it by a third without losing any meaning. It hurts. It works.", "En sevdiğim alıştırma şu: bir paragraf yaz, sonra hiçbir anlam kaybetmeden üçte birini kes. Acıtır. İşe yarar."),
   ("And read aloud. The ear catches what the eye forgives.", "Ve sesli oku. Kulak, gözün affettiğini yakalar."),
   ("When I first came to England, I wrote English the way one carries a borrowed coat: carefully, and slightly too large. Now, at last, it fits.", "İngiltere'ye ilk geldiğimde İngilizceyi ödünç alınmış bir palto taşır gibi yazıyordum: dikkatle ve biraz bol. Şimdi, nihayet, üstüme oturuyor."),
   ("Thank you for spending this season with me. Keep reading, keep writing, and keep breathing. This is Avesta, signing off.", "Bu sezonu benimle geçirdiğin için teşekkürler. Okumaya, yazmaya ve nefes almaya devam et. Ben Avesta, yayını kapatıyorum."),
  ],
  words=[("to wind", "kıvrılmak, dolanmak"), ("clutter", "dağınıklık, fazlalık"), ("to be earned", "hak edilmek"), ("aloud", "sesli olarak"), ("borrowed", "ödünç alınmış")],
  quiz=[("Avesta'ya göre C2'de asıl zorluk nedir?", ["Seçim: hangi doğru cümlenin şarkı söylediği", "Gramer kuralları", "Kelime ezberlemek"]),
        ("En sevdiği alıştırma ne?", ["Bir paragrafı anlam kaybetmeden üçte bir kısaltmak", "Her gün yeni bir deyim öğrenmek", "Uzun cümleler yazmak"]),
        ("İngilizce yazmayı neye benzetiyor?", ["Ödünç alınmış bir paltoya", "Bir şarkıya", "Bir köprüye"])],
  gram=[("The ear catches what the eye ___.", "forgives", ["forgive", "forgiving"], "Kulak, gözün affettiğini yakalar."),
        ("One fresh image is worth more ___ ten tired ones.", "than", ["then", "as"], "Tek bir taze imge, on yorgun imgeden daha değerlidir.")]),
]


def build():
    out = []
    for e in EPS:
        out.append({"id": e["id"], "course": "eng", "lvl": e["lvl"], "n": e["n"], "title": e["title"], "name": e["name"], "sub": e["sub"],
                    "audio": None, "cover": "https://gaffarokuyan.github.io/kew/pod/avesta.jpg", "lines": [{"s": E, "t": t, "m": m} for t, m in e["lines"]],
                    "words": [[w, m] for w, m in e["words"]],
                    "quiz": [{"q": q, "o": o, "a": 0} for q, o in e["quiz"]],
                    "gram": [{"s": s, "a": a, "o": [a] + o, "m": m} for s, a, o, m in e["gram"]]})
    return out


if __name__ == "__main__":
    os.makedirs("/home/claude/kew_pod/audio_dlg", exist_ok=True)
    json.dump({"episodes": build()}, open("/home/claude/kew_pod/eng2.json", "w"), ensure_ascii=False, indent=1)
    print(len(EPS), "episodes")
