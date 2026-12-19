# مصادر محرك التسميع وتراخيصه

يستخدم تصحيح/تسميع التلاوة في هذا التطبيق — عند توفر المكتبة في البناء —
محرك التسميع المفتوح من Golden Quran:

- المشروع: https://github.com/Golden-Quran/tasmee-engine
- حزمة أندرويد: `org.goldenquran:tasmee-engine:0.4.7` (Maven Central)،
  وتشمل الكود وجدول مقاطع الكلمات والنموذج `assets/tasmee/model.tsm`
  (نحو ٢٥ ميغابايت) داخل ملف AAR؛ النموذج لا يُنسخ في هذا المستودع،
  بل يجلبُه `build.sh` وقت البناء.

## النسبة المطلوبة

Tasmee model by Golden Quran (https://github.com/Golden-Quran/tasmee-engine),
CC BY-SA 4.0

وهذه النسبة ظاهرة أيضًا في شاشة تصحيح التلاوة داخل التطبيق.

## التراخيص

- **كود المحرك**: ملكية عامة بموجب Unlicense
  (https://unlicense.org/) — بلا شروط.
- **أوزان النموذج** (`model.tsm`): Creative Commons
  Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)
  https://creativecommons.org/licenses/by-sa/4.0/
  يجوز استخدام النموذج كما هو في أي تطبيق، مجاني أو مدفوع، مع النسبة
  أعلاه وإبقاء نسب بيانات التدريب أدناه. وأي نموذج معدَّل أو معاد
  تدريبه ومشتق من هذه الأوزان يجب أن يبقى CC BY-SA 4.0.
- **بيانات الكلمات والمقاطع** (`tokens.txt` و`word_spans.json`):
  مشتقة من نص Tanzil Uthmani، CC BY 3.0:
  "Tanzil Quran Text (Uthmani, Version 1.1), Copyright (C) 2007-2026
  Tanzil Project, License: Creative Commons Attribution 3.0"
  (https://tanzil.net).

## نسب بيانات تدريب النموذج (من NOTICE في مشروع المحرك)

- تلاوات EveryAyah كما نشرها Tarteel AI
  (https://huggingface.co/datasets/tarteel-ai/everyayah)، CC BY 4.0.
- تسجيلات مستخدمي Tarteel كما نُشرت في
  https://huggingface.co/datasets/ashraf-ali/quran-data
  (بطاقة البيانات CC0-1.0؛ وسكربت التحميل CC BY-SA 4.0)،
  وأُصدرت الأوزان CC BY-SA 4.0 احترامًا للأشد منهما.

ملحوظة: إدراج النموذج دون تغيير داخل التطبيق تجميع (collection)
لا عمل مشتق، بحسب قراءة أصحاب المشروع للترخيص في `MODEL_LICENSE.md`؛
فلا يغيّر ترخيص كود هذا التطبيق نفسه.
