# PDF से Mint भवन डाउनलोड

`data/mint-building-sources.json` में PDF के सभी 23 व्यक्तिगत Mint मॉडल, 4 संग्रह और 13 अन्य लाइब्रेरी/खोज लिंक दर्ज हैं। PDF का लक्ष्य 96 घर, 65 दुकानें, 30 अपार्टमेंट, 24 वेयरहाउस है। ये लिंक तैयार 215 अलग भवनों का प्रमाण नहीं हैं। दूसरी साइटों के लिंक खोज के लिए हैं; यह स्क्रिप्ट उन्हें डाउनलोड नहीं करती। मौजूदा Poly Haven स्क्रिप्ट अलग है।

इंटरनेट वाले कंप्यूटर पर Python 3 से:

```sh
python3 scripts/download_mint_buildings.py
python3 scripts/download_mint_buildings.py --download --plan-file downloads/mint-buildings/plan.json --start 0 --limit 20
python3 scripts/download_mint_buildings.py --download --plan-file downloads/mint-buildings/plan.json --start 20 --limit 20
```

पहला आदेश सूची/कमी `downloads/mint-buildings/plan.json` में बनाता है; अगले आदेश उसी स्थिर सूची से अधिकतम 20 फ़ाइल प्रति बैच डाउनलोड करते हैं। हर बैच में start 20 बढ़ाएँ। `manifest.json` में URL, SHA-256, आकार, CC0, तारीख और त्रुटियाँ हैं; मॉडल-पेज पर CC0 और व्यावसायिक उपयोग का उल्लेख न मिलने पर फ़ाइल छोड़ी जाती है। GLB हेडर/मेश जाँच पूर्ण Khronos validation नहीं है। एक जैसे SHA-256 हटते हैं, लेकिन समान दिखने वाले बदले हुए मॉडल नहीं। संग्रह पृष्ठों से निकले सभी लिंक **सिर्फ उम्मीदवार** हैं; interiors, छोटे props, गलत प्रकार या भारतीय नक्शे के लिए अनुपयुक्त दृश्य हो सकते हैं। हर मॉडल की अलग से दृश्य, अधिकार, स्रोत, गुणवत्ता और मोबाइल प्रदर्शन जाँच करें; सत्यापित प्रमाण/लाइसेंस स्थानीय रूप से सहेजें। कुछ मॉडल AI-generated हो सकते हैं।

GitHub Actions में **Stage Mint building candidates** एक स्थिर योजना से सभी उम्मीदवारों को डाउनलोड करके सात दिन का artifact बनाता है। यह workflow वर्तमान branch पर संबंधित स्क्रिप्ट या workflow फ़ाइल बदलने पर भी चलता है; `workflow_dispatch` का उपयोग तभी संभव है जब GitHub इसे default branch पर उपलब्ध माने। कोई मॉडल स्वतः गेम में नहीं जुड़ता और यह पूरी map uniqueness की गारंटी नहीं है।
