import type { Passage } from '../types';

const BASE_TIME = 1700000000000;

export const SAMPLE_PASSAGES: Passage[] = [
  {
    id: 'sample-1',
    title: 'عَادَةُ الْقِرَاءَةِ الْيَوْمِيَّة — Daily Reading Habit',
    category: 'Everyday',
    rawText:
      'يَحْرِصُ الطَّالِبُ عَلَى قِرَاءَةِ نَصٍّ عَرَبِيٍّ كُلَّ صَبَاحٍ، حَتَّى يَكْتَسِبَ مُفْرَدَاتٍ جَدِيدَةً وَيَفْهَمَ الْجُذُورَ اللُّغَوِيَّةَ دُونَ الِاعْتِمَادِ عَلَى التَّرْجَمَةِ الْفَوْرِيَّةِ.',
    translation:
      'The student makes a point of reading an Arabic text every morning in order to acquire new vocabulary and understand linguistic roots without relying on instant translation.',
    createdAt: BASE_TIME,
    lastOpenedAt: BASE_TIME,
  },
  {
    id: 'sample-2',
    title: 'الْمُدُنُ الذَّكِيَّةُ وَالْخَدَمَاتُ الْحَدِيثَةُ — Smart Cities & Services',
    category: 'News',
    rawText:
      'تَتَوَسَّعُ الْمُدُنُ الْحَدِيثَةُ فِي تَوْفِيرِ خَدَمَاتٍ ذَكِيَّةٍ تُسَهِّلُ حَيَاةَ السُّكَّانِ وَتُقَلِّلُ الِانْتِظَارَ فِي الْأَمَاكِنِ الْعَامَّةِ وَالسَّكَنِيَّةِ.',
    translation:
      'Modern cities are expanding smart services that make residents’ lives easier and reduce waiting times in public and residential spaces.',
    createdAt: BASE_TIME - 1000,
    lastOpenedAt: BASE_TIME - 1000,
  },
  {
    id: 'sample-3',
    title: 'رِحْلَةُ الْبَحْثِ عَنْ مَكْتَبَةٍ قَدِيمَةٍ — Searching for an Old Library',
    category: 'Literature',
    rawText:
      'دَخَلَ الْكَاتِبُ الْمَكْتَبَةَ الْقَدِيمَةَ وَبَحَثَ بَيْنَ الرُّفُوفِ عَنْ كِتَابٍ نَادِرٍ يَجْمَعُ بَيْنَ الْأَدَبِ وَالتَّارِيخِ.',
    translation:
      'The writer entered the old library and searched among the shelves for a rare book combining literature and history.',
    createdAt: BASE_TIME - 2000,
    lastOpenedAt: BASE_TIME - 2000,
  },
];
