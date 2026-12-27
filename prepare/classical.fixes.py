"""Corrections found while checking three older works. Usage: python classical.fixes.py raheeq-fixes.json fixes.json

They are added to the corrections for Ar-Raheeq, because most of them hold in any classical text.
"""
import json, sys

GLOSSES = """خَلَا=pass, be empty;عَاشِر=tenth;ثَامِن=eighth;شَاذّ=irregular, going against the stronger report;فِيل=elephant;صَحِيح=correct, sound (hadith)
مُنْذِر=warner;خَلِيفَة=successor, caliph;غَيْر=other than, not;إِجْمَاع=consensus;أَب=father;وِلَادَة=birth;مَشْهُور=well known;اِبْن=son;حَلِيم=forbearing
إِسْنَاد=chain of narrators;رَوَى=narrate;أَقَامَ=stay, establish;نَحْو=about, like (نحوًا من: about);شَقَّ=split open;فُؤَاد=heart;رَدَّ=return, give back;أُمّ=mother
تَوَفَّى=take in full (تُوُفِّيَ: he died);رَاجِع=returning;عُمْر=age, life;سِتّ=six;رَبّ=Lord, master;مَرَّ=pass;فَتْح=opening, conquest;اِسْتَأْذَنَ=ask permission
قَبْر=grave;أَذِنَ=give permission;أَبْكَى=make weep;مُقَنَّع=covered (with armour);حَضَنَ=nurse, raise;مَوْلَى=master, protector, freed slave;جَدّ=grandfather
كَفَلَ=take care of, be guardian of;أَوْصَى=entrust, leave instructions;طَالِب=seeker, student;شَقِيق=full brother;حَاطَ=guard, look after;حِيَاطَة=guarding, care
نَصَرَ=help, support;مُسْتَمِرّ=continuing;شِرْك=worshipping others besides Allah;خَفَّفَ=lighten;حَدِيث=hadith, speech;صَحَّ=be authentic, be correct
لُطْف=gentleness, kindness;عَدَم=absence, lack;صَاحِب=companion;آيَة=sign, verse;زَادَ=increase;وَصَاة=counsel, instruction;حِرْص=eagerness, care
جَامِع=collector, comprehensive (الجامع: a hadith collection);ثِقَة=trustworthy person;ظِلّ=shade;مَيْل=leaning;تَبْشِير=giving good news;رُجُوع=returning
رَمَى=throw, shoot;سُوء=harm, evil;أَصْل=root, origin, basis;مَحْفُوظ=preserved;زِيَادَة=addition;رَضِي=be pleased;غُلَام=boy, servant boy;قِرَاض=trading with another's money for a share
بَهَرَ=amaze;سَيِّدَة=lady, mistress;رَغِبَ=desire (رغب إلى: ask);تَزَوَّجَ=marry;رَجَا=hope;جَمَعَ=gather;خَطَرَ=occur (to the mind);بَال=mind;بَشَر=human being
سُبْحَان=glory be to;صَانَ=protect;حَمَى=protect, guard;صِغَر=childhood, smallness;طَهَّرَ=purify;دَنَس=filth;جَاهِلِيَّة=the time of ignorance before Islam;عَيْب=fault
مَنَحَ=grant;خُلْق=character, manners;عَرَفَ=know;أَمِين=trustworthy;شَاهَدَ=see, witness;طَهَارَة=purity;صِدْق=truthfulness;أَمَانَة=trustworthiness, trust
بَنَى=build;كَعْبَة=the Kaaba;وَصَلَ=reach, arrive;مَوْضِع=place;اِشْتَجَرَ=quarrel;دَاخِل=one who enters, inside;رَضِيَ=be pleased, accept;ثَوْب=garment, cloth;وَسَط=middle
رَفَعَ=raise, lift;أَمَرَ=command;أَمْر=command, matter;فَرِيضَة=obligation;نَافِلَة=extra, voluntary act of worship;فَرْض=obligation;مَال=wealth, money
حَصَلَ=happen, be obtained;نَجَاة=salvation, escape;نَفْل=extra, voluntary worship;رِبْح=profit;فَوْز=winning, success;دَرَجَة=rank, degree;تَقَرَّبَ=draw near
أَدَاء=carrying out, performing;اِفْتَرَضَ=make obligatory;زَالَ=cease (لا يزال: still, keeps on);أَحَبَّ=love;بَصَر=sight;أَبْصَرَ=see;لِسَان=tongue;نَطَقَ=speak
بَطَشَ=seize, strike;رِجْل=leg, foot;مَشَى=walk;قِيَام=standing, carrying out;مُرَاقَبَة=watching over;قَلْب=heart;جَارِحَة=limb;لَحْظَة=glance, moment;نَفَس=breath
أَصْبَحَ=enter the morning, become;أَمْسَى=enter the evening;مُطَّلِع=aware, looking upon;ضَمِير=inner thoughts;مُشْرِف=overlooking, watching over;ظَاهِر=outer, visible
بَاطِن=inner, hidden;مُحِيط=surrounding, encompassing;خَطْرَة=passing thought;سَائِر=the rest of, all;سَكَنَة=stillness;حَرَكَة=movement;مُخَالَطَة=mixing with people
خَلْوَة=being alone;مُتَرَدِّد=going back and forth;سَكَنَ=be still, live in;مَلَكُوت=kingdom, the unseen realm;سَاكِن=one who is still;مُتَحَرِّك=moving;جَبَّار=the Compeller, mighty
سَمَاء=sky, heaven;خَائِن=treacherous;عَيْن=eye;أَخْفَى=hide;سِرّ=secret;تَأَدَّبَ=behave with good manners;مِسْكِين=poor, needy;ذَلِيل=humble, lowly;مُذْنِب=sinner
حَضْرَة=presence;مَلِك=king;قَهَّار=the Subduer;اِجْتَهَدَ=strive;رَأَى=see, think;نَهَى=forbid;فَقَدَ=miss, not find;قَدَرَ=be able to;وَقْت=time;رَتَّبَ=arrange
صَغَا=incline, lean towards;أَلْقَى=throw, deliver;مَنَام=sleep;رُجُوع=returning;مَضْجَع=bed, sleeping place;رَحِيم=the Especially Merciful;مُخْلِص=sincere
حَنِيف=turning to the truth, upright in faith;لَحْم=meat, flesh;نَالَ=reach, attain;تَقْوَى=mindfulness of Allah;حَجّ=pilgrimage;أَبْدَى=show, reveal;أَمِير=commander, prince
مُؤْمِن=believer;نِيَّة=intention;هِجْرَة=migration;أَصَابَ=strike, attain;نَكَحَ=marry;مُتَّفَق=agreed (متفق عليه: in both al-Bukhari and Muslim);صِحَّة=authenticity, correctness
مُحَدِّث=hadith scholar;مُصَنَّف=composed, written;أَصَحّ=most authentic;غَزَا=march to attack;جَيْش=army;بَيْدَاء=open desert;خَسَفَ=make (the earth) swallow;سُوق=market
اِسْتَنْفَرَ=call to go out and fight;نَفَرَ=go out to fight, flee;مَعْنَى=meaning;جِهَاد=striving, fighting for Allah;مُسْلِم=Muslim (also a name: Imam Muslim);بُخَارِيّ=al-Bukhari
آخِر=last;نَبِيّ=prophet;مَاتَ=die;رِجَال=men;أَصَابَ=strike, attain;سَبِيل=way, path;صِيَانَة=protection;مَيْسَرَة=ease (also a name);مَكَّة=Makkah;مَدِينَة=city (المدينة: Madinah)
إِسْمَاعِيل=Ismail;قَبِيلَة=tribe;أَتَى=come;آتَى=give;زَكَاة=zakah, giving charity;قَيِّم=upright, straight;بَيِّنَة=clear proof;عَلِمَ=know;حُسَيْن=al-Husayn;رَمَضَان=Ramadan"""


def e(gloss, root="", lemma=None, wazn=None, kind="noun", form=None, **more):
    return {"gloss": gloss, "root": root.split(), "lemma": lemma, "wazn": wazn, "kind": kind, "form": form, "who": None, "mood": None, "passive": None, **more}


AND, SO, THE = ["وَ", "and"], ["فَ", "so, then"], ["الـ", "the"]
name = lambda gloss, before=(): e(gloss, kind="name", num=None, gen=None, before=list(before), after=[], steps=None)
ENTRIES = {}
for v in "ُِِّ َ".replace(" ", "").replace("ّ", ""):
    ENTRIES["بْن" + v] = e("son (of)", "ب ن و", "اِبْن", before=[], after=[], num="s", gen="m")
    ENTRIES["ابْن" + v] = ENTRIES["بْن" + v]
for pre, before in (("", []), ("وَ", [AND]), ("فَ", [SO])):
    ENTRIES[pre + "لَمَّا"] = e("when, after (with the past)", lemma="لَمَّا", kind="harf", before=before, after=[], num=None, gen=None)
    ENTRIES[pre + "إِنْ"] = e("if", lemma="إِنْ", kind="harf", before=before, after=[])
    ENTRIES[pre + "أَبِي"] = e("father (of)", "أ ب و", "أَب", before=before, after=[], num="s", gen="m")
    ENTRIES[pre + "قُلْ"] = e("say", "ق و ل", "قَالَ", "فَعَلَ", "command", 1, before=before, after=[], num=None, gen=None) | {"who": "2ms"}
    ENTRIES[pre + "أَيُّهَا"] = e("O (calling someone)", lemma="أَيُّهَا", kind="harf", before=before, after=[], num=None, gen=None)
best = lambda gloss, root, lemma: e(gloss, root, lemma, "أَفْعَل", "comparative", before=[], after=[])
chest = lambda after, before: e("chest, heart", "ص د ر", "صَدْر", "فُعُول", "broken-plural", before=before, after=after, num="p", gen="m")
ENTRIES |= {
    "لِثِنْتَيْ": e("two", "ث ن ي", "اِثْنَانِ", kind="number", before=[["لِـ", "to, for"]], after=[]),
    "ثِنْتَيْ": e("two", "ث ن ي", "اِثْنَانِ", kind="number", before=[], after=[]),
    "بَكَّارٍ": name("Bakkar"), "السُّهَيْلِيُّ": name("as-Suhayli, a scholar of the Seerah", [THE]),
    "الْحِزَامِيُّ": name("al-Hizami", [THE]), "خَيَّاطٍ": name("Khayyat"), "السَّعْدِيَّةُ": name("as-Sa'diyyah, of the tribe of Sa'd", [THE]),
    "الْمُنْذِرِ": name("al-Mundhir", [THE]), "وَخَلِيفَةُ": name("Khalifah", [AND]), "سَعْدٍ": name("Sa'd, a tribe"), "حَلِيمَةُ": name("Halimah"), "حَلِيمَةُ": name("Halimah"),
    "الْبُخَارِيِّ": name("al-Bukhari", [THE]), "الْبُخَارِيُّ": name("al-Bukhari", [THE]), "أَيْمَنَ": name("Ayman"), "الْمُطَّلِبِ": name("al-Muttalib", [THE]), "بِالْأَبْوَاءِ": name("al-Abwa, a place", [["بِـ", "with, by"], THE]),
    "وَاسْتُرْضِعَ": e("seek a wet nurse for", "ر ض ع", "اِسْتَرْضَعَ", "اِسْتَفْعَلَ", "past", 10, before=[AND], after=[]) | {"who": "3ms", "passive": True},
    "وَشُقَّ": e("split open", "ش ق ق", "شَقَّ", "فَعَلَ", "past", 1, before=[AND], after=[], num=None, gen=None) | {"who": "3ms", "passive": True},
    "مَرَّ": e("pass", "م ر ر", "مَرَّ", "فَعَلَ", "past", 1, before=[], after=[], num=None, gen=None) | {"who": "3ms"},
    "زَادَ": e("increase", "ز ي د", "زَادَ", "فَعَلَ", "past", 1, before=[], after=[], num=None, gen=None) | {"who": "3ms"},
    "وَأَبْكَى": e("make weep", "ب ك ي", "أَبْكَى", "أَفْعَلَ", "past", 4, before=[AND], after=[], num=None, gen=None) | {"who": "3ms"},
    "مُقَنَّعٍ": e("covered (with armour)", "ق ن ع", "مُقَنَّع", "مُفَعَّل", "ism-maful", 2, before=[], after=[]),
    "أَتَمَّ": best("most complete", "ت م م", "أَتَمّ"), "أَعَزَّ": best("mightiest, strongest", "ع ز ز", "أَعَزّ"), "وَأَخْفَى": best("more hidden", "خ ف ي", "أَخْفَى") | {"before": [AND]},
    "أُخَرُ": e("other", "أ خ ر", "آخَر", "فُعَل", "broken-plural", before=[], after=[], num="p"),
    "تَظْلِيلِ": e("shading", "ظ ل ل", "تَظْلِيل", "تَفْعِيل", "masdar", 2, before=[], after=[]), "بَحِيرَا": name("Bahira, a monk"),
    "الْقِرَاضِ": e("trading with another's money for a share", "ق ر ض", "قِرَاض", "فِعَال", before=[THE], after=[]),
    "خُوَيْلِدٍ": name("Khuwaylid"), "مَيْسَرَةَ": name("Maysarah"), "مَيْسَرَةُ": name("Maysarah"), "طَالِبٍ": name("Talib (Abu Talib, the Prophet's uncle)"),
    "فِيمَنْ": e("about who (فِي + مَنْ)", lemma="فِي", kind="harf-jarr", before=[], after=[], num=None, gen=None),
    "فَرَضُوا": e("be pleased, accept", "ر ض و", "رَضِيَ", "فَعِلَ", "past", 1, before=[SO], after=[], num=None, gen=None) | {"who": "3mp"},
    "مَا": {"gloss": "what, that which, not"},
    "الْمُتَقَرِّبُونَ": e("one who draws near", "ق ر ب", "مُتَقَرِّب", "مُتَفَعِّل", "ism-fail", 5, before=[THE], after=[], num="p"),
    "الصُّدُورُ": chest([], [THE]), "صُدُورِكُمْ": chest([["كُمْ", "you all, your"]], []),
    "أَوْرَادَكَ": e("daily portion of worship", "و ر د", "وِرْد", "أَفْعَال", "broken-plural", before=[], after=[["كَ", "you, your"]], num="p"),
    "الْمُلْكِ": e("dominion, the visible realm", "م ل ك", "مُلْك", "فُعْل", before=[THE], after=[]),
    "وَالنَّفْلُ": e("extra, voluntary worship", "ن ف ل", "نَفْل", "فَعْل", before=[AND, THE], after=[]),
    "وَيُؤْتُوا": e("give", "أ ت ي", "آتَى", "أَفْعَلَ", "present", 4, before=[AND], after=[], num=None, gen=None) | {"who": "3mp", "mood": "nasb"},
    "الْقَيِّمَةِ": {"gloss": "upright, straight"}, "عِمْرَانَ": name("Imran"), "حَفْصٍ": name("Hafs"), "الْخَطَّابِ": name("al-Khattab", [THE]), "نُفَيْلِ": name("Nufayl"),
    "رِيَاحِ": name("Riyah"), "قُرْطِ": name("Qurt"), "رَزَاحِ": name("Razah"), "عَدِيِّ": name("Adiyy"), "كَعْبِ": name("Ka'b"), "لُؤَيِّ": name("Lu'ayy"), "غَالِبٍ": name("Ghalib"),
    "الْعَدَوِيِّ": e("of the clan of Adiyy", lemma="عَدَوِيّ", kind="adjective", before=[THE], after=[]), "الْبَيِّنَةُ": name("al-Bayyinah, a surah: the Clear Proof", [THE]), "الْحَجُّ": name("al-Hajj, a surah: the Pilgrimage", [THE]),
    "امْرِئٍ": e("man, person", "م ر أ", "اِمْرُؤ", before=[], after=[], num="s", gen="m"),
    "نَوَى": e("intend", "ن و ي", "نَوَى", "فَعَلَ", "past", 1, before=[], after=[], num=None, gen=None) | {"who": "3ms"},
    "لِدُنْيَا": e("this world, worldly gain", "د ن و", "دُنْيَا", "فُعْلَى", before=[["لِـ", "to, for"]], after=[]),
    "امْرَأَةٍ": e("woman", "م ر أ", "اِمْرَأَة", before=[], after=[], num="s", gen="f"),
    "الْمُحَدِّثِينَ": e("hadith scholar", "ح د ث", "مُحَدِّث", "مُفَعِّل", "ism-fail", 2, before=[THE], after=[], num="p", gen="m"),
    "الْمُغِيرَةِ": name("al-Mughirah", [THE]), "بَرْدِزْبَهْ": name("Bardizbah"), "الْجُعْفِيُّ": name("al-Ju'fi", [THE]), "الْحَجَّاجِ": name("al-Hajjaj", [THE]),
    "الْقُشَيْرِيُّ": name("al-Qushayri", [THE]), "النَّيْسَابُورِيُّ": name("an-Naysaburi, of Nishapur", [THE]), "عَائِشَةَ": name("A'ishah"), "الْكَعْبَةَ": name("the Kaaba", [THE]),
    "وَلَكِنْ": e("but", lemma="لَٰكِنْ", kind="harf", before=[AND], after=[], num=None, gen=None),
    "إِنَّمَا": e("only", lemma="إِنَّمَا", kind="harf", before=[], after=[], num=None, gen=None),
}
root = lambda letters, **more: {"root": letters.split(), **more}
ENTRIES |= {
    "التَّقْوَى": root("و ق ي"), "الْآيَاتِ": root("أ ي ي"), "النَّبِيُّ": root("ن ب أ"), "زِيَارَةِ": root("ز و ر"), "الْيَهُودُ": {"wazn": None, "chain": [["يَهُودِيّ", "one person"], ["يَهُود", "drop يّ to mean the whole people"]], "root": "ه و د".split()},
    "لِلَيْلَتَيْنِ": root("ل ي ل", gloss="night"), "حَمْلٌ": root("ح م ل", gloss="unborn child, being carried"),
    "عَشْرَةَ": {"gloss": "ten (in 11-19)", "lemma": "عَشْر", "wazn": "فَعْل"}, "وَعَشْرَةُ": {"gloss": "ten", "lemma": "عَشْر", "wazn": "فَعْل"}, "بِثَمَانِيَةٍ": {"wazn": "فَعَالِي"},
    "مَعَهُ": {"root": [], "wazn": None}, **dict.fromkeys(("يَنَالَ", "يَنَالُهُ"), {"root": "ن ي ل".split(), "chain": [["نَيِلَ", "Form I: only the root letters, with vowels (فَعِلَ)"], ["نَالَ", "أجوف: the weak middle letter ي changes"], ["يَنَالُ", "present tense"]]}),
    "الِاثْنَيْنِ": {"wazn": None, "chain": [["اِثْنَانِ", "two, so the second day"], ["اِثْنَيْنِ", "ـَيْنِ because it is not marfu"]]},
    "وَيُؤْتُوا": ENTRIES["وَيُؤْتُوا"] | {"chain": [["آتَى", "Form IV: add أَ in front (أَفْعَلَ)"], ["يُؤْتِي", "present tense"], ["يُؤْتُوا", "they all, and the last ن drops (mansub)"]]},
    "يَنْطِقُ": {"chain": [["نَطَقَ", "Form I: only the root letters, with vowels (فَعَلَ)"], ["يَنْطِقُ", "present tense"]]},
    "لَحَظَاتِكَ": {"wazn": "فَعْلَة"}, "وَخَطَرَاتِكَ": {"wazn": "فَعْلَة"}, "وَخُطُوَاتِكَ": {"wazn": "فُعْلَة", "lemma": "خُطْوَة", "gloss": "step"},
    "السَّمَوَاتِ": {"wazn": "فَعَال"}, "دِمَاؤُهَا": {"chain": [["دَم", "the singular: blood"], ["دِمَاء", "broken plural, pattern فِعَال"], ["دِمَاؤ", "ء is written ؤ before an ending"]]},
    "بَرْدِزْبَهِ": name("Bardizbah"), "الدِّينَ": root("د ي ن", gloss="religion"),
}
# Right in these sentences, but the same letters and vowels often mean something else, so the app's dictionary leaves them out.
ONLY_HERE = ["فَرَضُوا", "أَتَمَّ", "أَعَزَّ", "وَأَخْفَى", "حَمْلٌ", "صُدُورِكُمْ"]
for sure in ("الْعُمُرِ", "عُمُرِهِ"):  # the tools doubted these, but they are right
    ENTRIES.setdefault(sure, {})

fixes = json.load(open(sys.argv[1], encoding="utf-8"))
fixes["glosses"].update(x.split("=", 1) for line in GLOSSES.splitlines() for x in line.split(";"))
fixes["entries"].update(ENTRIES)
fixes["tashkil"] |= {"دَيْنُ": "دِينُ", "الدِّينَ": "الدِّينَ"}
fixes["only_here"] = ONLY_HERE
json.dump(fixes, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
