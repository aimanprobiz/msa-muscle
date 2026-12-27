"""Hand-checked corrections for the opening of Ar-Raheeq. Writes raheeq.fixes.json."""
import json, os, sys
T = """بِإِقَامَةٍ=بِإِقَامَةِ;عَلَيهِ=عَلَيْهِ;وَفَجَّرَ=وَفَجِّرْ;أَلْفَ=أَلْفُ;وَحُسْنٍ=وَحُسْنِ;الأَوَّلِينَ=الْأَوَّلِينَ;وَالآخِرِينَ=وَالْآخِرِينَ
وَيَغْفِرُ=وَيَغْفِرَ;وَأَدَرْت=وَأَدَرْتُ;خِفْت=خِفْتُ;رَأَيْت=رَأَيْتُ;أُثْبَتُ=أَثْبَتُّ;بِنَارِسِ=بَنَارِسُ;الْمُجْدَّبَةُ=الْمُجْدِبَةُ
قَطَّنُوا=قَطَنُوا;وَتُقَدِّرُ=وَتُقَدَّرُ;مِلْيُونٍ ميل=مِلْيُونِ;مِيلٌ=مِيلٍ;مُرَبَّعٌ=مُرَبَّعٍ;وَثَلَاثُمِائَةِ=وَثَلَاثِمِائَةِ
الدَّاخِلِيُّ=الدَّاخِلِيِّ;مُحَاطَّةٌ=مُحَاطَةٌ;وَالرِّمَالُ=وَالرِّمَالِ;لِقَارَةِ=لِقَارَّةِ;قَارَّةٍ أفريقية=قَارَّةِ;تُفْتَحُ=تَفْتَحُ;أَبْوَابُ=أَبْوَابَ
قَارَّةِ بالجزيرة=قَارَّةٍ;وَجُزْءٍ=وَجُزْءٌ;وَبِوَاخِرِهَا=وَبَوَاخِرَهَا"""
G = """حَمْد=praise;رَسُول=messenger;حَقّ=truth, right;أَظْهَرَ=make prevail, show;كُلّ=all, every;جَعَلَ=make, appoint;شَاهِد=witness
مُبَشِّر=bringer of good news;نَذِير=warner;إِذْن=permission;مُنِير=giving light;أُسْوَة=example, model;آخِر=last;كَثِير=much, many (كثيرًا: often)
اللَّٰهُمَّ=O Allah;صَلَّى=send blessings, pray;بَارَكَ=bless;آل=family;مَنْ=who, whoever;إِحْسَان=doing good, excellence;يَنْبُوع=spring, source
فَجَّرَ=make gush forth;تَفْجِير=gushing forth;دَاعِي=reason, cause;رَابِطَة=league, association;إِسْلَامِيّ=Islamic;عَقِب=right after
إِقَامَة=holding, setting up;بَحْث=research;حَوْل=about, around;صَلَاة=prayer, blessing;سَلَام=peace;جَهْد=effort;إِنَّ=indeed;رَأَى=see, think
عَمَل=work, deed;قِيمَة=value;أَحَاطَ=encompass, surround;وَصْف=description;بَيَان=clear expression;إِذَا=when, if;سَعَادَة=happiness;حُسْن=goodness, beauty
سَاهَمَ=take part, contribute;ذَٰلِكَ=that;هَٰذَا=this;لَٰكِنَّ=but;لَٰكِنْ=but;سَيِّد=master, chief;سَلَّمَ=grant peace, greet;نَفْس=self, soul;اِقْتَبَسَ=take light from, borrow
تَهَالَكَ=perish, collapse;بَلْ=rather;حَيِي=live;أُمَّة=nation, community;ذَنْب=sin;كَلِمَة=word;بَسِيط=simple;قَدَّمَ=present, put forward;مَنْهَج=method
قَبْل=before;أَخَذَ=begin, take;كِتَابَة=writing;مُتَوَسِّط=medium, middle;مُخِلّ=falling short, defective;مَصْدَر=source;اِخْتِلَاف=difference;كَبِير=big, great
وَقِيعَة=event;أَوْ=or;تَفْصِيل=giving details;مِثْل=like, such as;قَامَ=stand (قام بـ: carry out);تَحْقِيق=verification, investigation;بَالِغ=thorough, extreme
أَدَارَ=turn, direct;نَظَر=look, consideration (نظرًا إلى: in view of);جَانِب=side;صُلْب=core, main body;تَرَجَّحَ=seem more likely;لَدَى=with, in the view of
اِحْتَرَزَ=be careful to avoid;إِيرَاد=citing, mentioning;دَلِيل=evidence, proof;أَنَّ=that;أَفْضَى=lead to;طُول=length;مَطْلُوب=wanted, required
أَشَارَ=point to, indicate;حِين=when, time;خَافَ=fear;اِسْتِغْرَاب=finding strange, surprise;عَامّ=general (عامّة: most of);كَاتِب=writer;ذَهَبَ=go;خِلَاف=the opposite of, difference
خَيْر=good;وَدُود=loving;ذُو=owner of, possessing;مَجِيد=glorious;جُمْعَة=Friday;رَحْمَٰن=the Most Merciful;جَامِعَة=university;عِبَارَة=expression (عبارة عن: consists of)
حَقِيقَة=reality, truth;رِسَالَة=message;الَّذِي=who, which;حَمَلَ=carry;أَخْرَجَ=bring out;عِبَادَة=worship;عَبْد=servant, slave;إِذَنْ=therefore;أَمْكَنَ=be possible
إِحْضَار=presenting, bringing;صُورَة=picture, form;رَائِع=splendid;تَمَام=completeness;إِلَّا=except;خَلْفِيَّة=background;أَثَر=effect, trace;فَصْل=chapter;قَوْم=people, nation
تَطَوُّر=development;ظَرْف=circumstance;بَعَثَ=send;مُحَمَّد=Muhammad;قَفْر=wasteland;أَرْض=land, earth;مُجْدِب=barren;قَدْ=has already, indeed;أَطْلَقَ=apply (a name to), release
لَفْظ=word, term;مُنْذُ=since;أَقْدَم=oldest, most ancient;عَصْر=age, era;جَزِيرَة=island, peninsula;قَطَنَ=dwell, settle;اِتَّخَذَ=take, adopt;مَوْطِن=homeland;حَدَّ=border, limit
غَرْب=west;شِبْه=semi-, like (شبه جزيرة: peninsula);شَرْق=east;جُزْء=part;بَلَد=country, land;جَنُوبِيّ=southern;اِمْتِدَاد=extension;شَمَال=north;شَام=Greater Syria, the Levant
بَعْض=some;حَدّ=border, limit;قَدَّرَ=estimate;مِسَاحَة=area;مُرَبَّع=square;ثَلَاثَمِائَة=three hundred;حَيْثُ=where (من حيث: with regard to);أَمَّا=as for;اِعْتِبَار=consideration
وَضْع=position, situation;أَجْل=sake (من أجل: because of);حِصْن=fortress;سَمَحَ=allow;بَسَطَ=spread, extend;سَيْطَرَة=control;نُفُوذ=influence;شَأْن=affair, matter;مَع=with (مع أنّ: although)
لَمْ=did not;دَفْع=pushing back, repelling;هَجْمَة=attack;لَوْلَا=if not for;سَدّ=barrier, dam;نِسْبَة=relation (بالنسبة إلى: with regard to);خَارِج=outside;وَقَعَ=lie, be located
اِلْتَقَى=meet;بَرّ=land;نَاحِيَة=side, direction;شَمَالِيّ=northern;غَرْبِيّ=western;شَرْقِيّ=eastern;بَاب=door, gate;دُخُول=entering;مِفْتَاح=key;فَتَحَ=open;عَجَمِيّ=non-Arab
أَوْسَط=middle;أَدْنَى=nearer, lower;أَرْسَى=anchor;رَأْس=head (رأسًا: directly);مَهْبِط=landing place;مَرْكَز=centre;تِجَارَة=trade;دِيَانَة=religion;ثَقَافَة=culture;فَنّ=art
جُغْرَافِيّ=geographical;مُسَابَقَة=competition;تَنْشِيط=encouragement;تَنْسِيق=coordination;فِكْرِيّ=intellectual;اِسْتَحَقَّ=deserve;مَنْبَع=source;وَحِيد=only, sole;مُحَمَّدِيّ=of Muhammad
رِضْوَان=good pleasure;مُؤْتَمَر=conference;سِيرَة=biography;رُبَّمَا=perhaps;مُبَارَك=blessed;شَفَاعَة=intercession;مَقَالَة=essay, article;وَضَعَ=put, place;تَطْوِيل=lengthening
حُرّ=free;عَرَبِيّ=Arab;صَحْرَاء=desert;تَبِعَ=follow;أَيْنَ=where;سَلَفِيّ=Salafi;حَسَن=good;أَخ=brother;هِيَ=she, it;هُوَ=he, it;غَيْر=not, other than;صَارَ=become"""
W = "gloss root lemma wazn kind form".split()
def e(gloss, root=None, lemma=None, wazn=None, kind="noun", form=None, **k):
    return {"gloss": gloss, "root": root.split() if root else [], "lemma": lemma, "wazn": wazn, "kind": kind, "form": form, **k}
WA, FA, AL = ["وَ", "and"], ["فَ", "so, then"], ["الـ", "the"]
E = {
 "وَذَكَرَ": e("remember, mention", "ذ ك ر", "ذَكَرَ", "فَعَلَ", "past", 1, who="3ms", num=None, gen=None),
 "وَسَلِّمْ": e("grant peace", "س ل م", "سَلَّمَ", "فَعَّلَ", "command", 2, who="2ms"),
 "وَفَجِّرْ": e("make gush forth", "ف ج ر", "فَجَّرَ", "فَعَّلَ", "command", 2, who="2ms", before=[WA], after=[]),
 "وَدَاعِيًا": e("one who calls, caller", "د ع و", "دَاعِي", "فَاعِل", "ism-fail", 1),
 "وَصَحْبِهِ": e("companions", "ص ح ب", "صَحْب", "فَعْل", after=[["ه", "him, his, it"]], before=[WA]),
 "لَاحَظْنَاهَا": e("observe, look at", "ل ح ظ", "لَاحَظَ", "فَاعَلَ", "past", 3, who="1up"),
 "بِعَيْنِ": e("eye", "ع ي ن", "عَيْن", "فَعْل"),
 "حَظِّي": e("luck, fortune", "ح ظ ظ", "حَظّ", "فَعْل", after=[["ي", "me, my"]], before=[], who=None),
 "أُلْقِيَ": e("throw, cast", "ل ق ي", "أَلْقَى", "أَفْعَلَ", "present", 4, who="1us", passive=None, mood="nasb"),
 "ضَوْءًا": e("light", "ض و أ", "ضَوْء", "فَعْل"),
 "أَنَا": e("I", lemma="أَنَا", kind="pronoun", after=[]),
 "أَنْ": e("to, that", lemma="أَنْ", kind="harf"),
 "مُتَجَنِّبًا": e("avoiding", "ج ن ب", "مُتَجَنِّب", "مُتَفَعِّل", "ism-fail", 5, num="s"),
 "جُزْئِيَّاتِهَا": e("detail, particular", "ج ز أ", "جُزْئِيَّة", "فُعْلِيَّة"),
 "أَثْبَتُّ": e("set down, establish", "ث ب ت", "أَثْبَتَ", "أَفْعَلَ", "past", 4, who="1us", num=None, gen=None, mood=None),
 "نَعَمْ": e("yes", lemma="نَعَمْ", kind="harf", num=None, gen=None),
 "مِمَّنْ": e("from those who (مِنْ + مَنْ)", lemma="مِنْ", kind="harf-jarr"),
 "قَدِّرْ": e("decree, ordain", "ق د ر", "قَدَّرَ", "فَعَّلَ", "command", 2, who="2ms"),
 "الدُّنْيَا": e("this world", "د ن و", "دُنْيَا", "فُعْلَى"),
 "وَالْآخِرَةِ": e("the Hereafter", "أ خ ر", "آخِرَة", "فَاعِلَة"),
 "وَالْآخِرِينَ": e("last, later", "أ خ ر", "آخِر", "فَاعِل"),
 "صَفِيُّ": e("Safi, part of the author's name", kind="name", lemma="صَفِيّ", after=[]),
 "الْمُبَارَكُفُورِيُّ": e("al-Mubarakpuri, the author", kind="name", lemma="الْمُبَارَكْفُورِيّ"),
 "بَنَارِسُ": e("Benares (Varanasi)", kind="name", lemma="بَنَارِس"),
 "سَيْنَاءَ": e("Sinai", kind="name", lemma="سَيْنَاء", before=[], who=None),
 "أَفْرِيقِيَّةَ": e("Africa", kind="name", lemma="أَفْرِيقِيَّة"),
 "كَمَا": e("as, just as", kind="harf", lemma="كَمَا", before=[]),
 "الدَّاخِلِيِّ": e("internal", "د خ ل", "دَاخِلِيّ", "فَاعِلِيّ", "adjective"),
 "وَلِذَلِكَ": e("for that reason", kind="ism-ishara", lemma="ذَٰلِكَ"),
 "وَكَذَلِكَ": e("likewise", kind="ism-ishara", lemma="ذَٰلِكَ"),
 "وَإِنَّمَا": e("only, rather", kind="harf", lemma="إِنَّمَا"),
 "هـ": e("Hijri year (AH)", lemma="هـ"), "م": e("CE, the Western calendar", lemma="م"),
 "وَثَلَاثِمِائَةِ": e("three hundred", kind="number", lemma="ثَلَاثُمِائَة", before=[WA]),
 "مَعَ": e("with (مع أنّ: although)", kind="zarf", lemma="مَعَ"),
}
for w in ("كَبِيرَةٌ", "كَبِيرًا", "كَبِيرٌ"):
    E[w] = e("big, great", "ك ب ر", "كَبِير", "فَعِيل", "adjective")
for w in ("الْوَدُودُ", "الْمَجِيدُ"):
    E[w] = {"kind": "adjective"}
E["مُرَبَّعٍ"] = {"kind": "adjective"}
E["أَقْدَمِ"] = {"kind": "comparative"}
# read and found right, although the two models disagreed
OK = "الْمُبَارَكُفُورِيُّ وَسَلَامٍ الْمَجِيدُ النَّاسَ وَشِبْهُ وَالثَّقَافَةِ وَالدِّيَانَةِ وَالْفُنُونِ هَجَمَاتِهِمَا مَهْبِطًا وَمَرْكَزًا أَفْرِيقِيَّةَ".split()
E["هَجَمَاتِهِمَا"] = {}
# corrections that hold wherever the word appears
def by(root=None, **k): return {**({"root": root.split()} if root else {}), **k}
L = {
 "رِضْوَان": by("ر ض و"), "قِيمَة": by("ق و م"), "سَيِّد": by(wazn="فَيْعِل"), "سَنَة": by(wazn="فَعَلَة"),
 "يَنْبُوع": by(wazn="يَفَاعِيل"), "أَثَر": by(wazn="أَفْعَال"), "حَيِي": by("ح ي ي"),
 "هَجْمَة": by(wazn="فَعْلَة"), "هَجَم": by(wazn="فَعْلَة", lemma="هَجْمَة"),
 "مَاء": by("م و ه", chain=[["مَوَه", "pattern فَعَل"], ["مَاء", "the weak و becomes ا and the ه becomes ء"]]),
 "أَوَّل": by(chain=[["أَوْأَل", "pattern أَفْعَل"], ["أَوَّل", "the hamza melts into the و, which doubles"]]),
 "عَرَبِيّ": by(chain=[["عَرَب", "the word it comes from, pattern فَعَل"], ["عَرَبِيّ", "add يّ to make it an adjective"]]),
 "خَلْفِيَّة": by(chain=[["خَلْف", "the word it comes from, behind, pattern فَعْل"], ["خَلْفِيَّة", "add يَّة to make a new noun from it"]]),
 "أَهَمِّيَّة": by(chain=[["أَهْمَم", "more important, pattern أَفْعَل"], ["أَهَمّ", "مضاعف: the two matching letters join"], ["أَهَمِّيَّة", "add يَّة to make a new noun from it"]]),
 "مُنِير": by(chain=[["أَنْوَرَ", "Form IV: add أَ in front (أَفْعَلَ)"], ["أَنَارَ", "أجوف: the weak middle letter و changes"],
                     ["مُنْوِر", "اسم فاعل (the doer), pattern مُفْعِل"], ["مُنِير", "أجوف: the weak middle letter و changes"]]),
 "نَبَوِيّ": by(chain=[["نَبِيّ", "the word it comes from: prophet"], ["نَبَوِيّ", "add يّ to make it an adjective"]]),
}
L["مِلْيُون"] = L["جُغْرَافِيّ"] = {"root": [], "wazn": "", "loan": True}
E["دَوَاعِي"] = {"lemma": "دَاعِيَة"}
E["لِلْأُمَمِ"] = {"wazn": "فُعَل"}
E["الْجُمُعَةُ"] = {"lemma": "جُمُعَة", "wazn": "فُعُلَة"}
E["جَانِبٍ"] = {"kind": "noun", "form": None}
E["اللَّهُمَّ"] = {"kind": "noun", "chain": [["إِلَٰه", "pattern فِعَال: a god"], ["اللَّه", "with الـ, the hamza drops: God"], ["اللَّهُمَّ", "add مَّ to call on Him: O God"]]}
for w in ("الْعَرَبِ", "الْعَرَبُ", "الْعَجَمِ"):
    E[w] = {"lemma": "عَجَم" if "ج" in w else "عَرَب", "wazn": "فَعَل", "num": None, "chain": None}
E["يَحْيَا"] = {"lemma": "حَيِيَ", "root": ["ح", "ي", "ي"], "chain": [["حَيِيَ", "Form I: only the root letters, with vowels (فَعِلَ)"], ["يَحْيَا", "present tense, “he”"]]}
def pairs(s): return dict(x.split("=", 1) for l in s.splitlines() for x in l.split(";"))
json.dump({"tashkil": {**pairs(T), **{w: w for w in OK}}, "glosses": pairs(G), "entries": E, "lemmas": L}, open(sys.argv[1], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
