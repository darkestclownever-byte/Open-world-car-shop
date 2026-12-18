# Poly Haven मॉडल डाउनलोड

यह downloader **सिर्फ Poly Haven** की public API के लिए है। API श्रेय: **Powered by Poly Haven**। Poly Haven अपने assets को CC0 बताता है: https://polyhaven.com/license । हर मॉडल के साथ `MANIFEST.json` में स्रोत, लेखक, लाइसेंस, फाइलों के hashes और तारीख रखी जाती है। मॉडल/लाइसेंस तथा दूसरे अधिकार उपयोग से पहले फिर जाँचें।

## GitHub Actions

1. इस branch के बदलाव पहले GitHub पर push होने चाहिए। Workflow को Actions सूची में दिखने के लिए GitHub की आवश्यकता के अनुसार इसका default branch पर मौजूद होना भी जरूरी हो सकता है।
2. GitHub पर **Actions → Download Poly Haven models → Run workflow** खोलें और branch चुनें।
3. `Asset IDs` में comma-separated IDs रखें, जैसे `modular_urban_apartments_facade,modular_factory_facade`। Run करें।
4. सफल run खोलकर **Artifacts → polyhaven-models** डाउनलोड करें। कुछ मॉडल facades या modular parts हैं, पूरे घर नहीं।

## कंप्यूटर / Codespaces terminal

Python 3.9+ से, repository root पर:

```bash
python3 scripts/download_polyhaven.py modular_urban_apartments_facade modular_factory_facade
```

Windows पर जरूरत हो तो `python3` की जगह `python` लिखें। फाइलें `downloads/polyhaven/` में आएँगी। `downloads/` Git में ignore है, ताकि बड़े मॉडल गलती से commit न हों। उदाहरण के लिए अलग format चाहिए तो:

```bash
python3 scripts/download_polyhaven.py modular_urban_apartments_facade --format fbx --resolution 1k
```

हर asset का ID उसके Poly Haven पेज के URL में `/a/` के बाद होता है। एक बार में अधिकतम 20 IDs और एक asset पर 300 MiB की सीमा है। हर चयनित model file और उसके textures डाउनलोड होकर size/MD5 से verify होते हैं; SHA-256 भी manifest में है। डाउनलोड असफल होने पर script error देती है; अधूरा मॉडल उपयोग न करें। पहले से उपलब्ध नाम की फाइलें overwrite हो सकती हैं।

**सीमाएँ:** `.blend`/`.fbx` फाइलें सीधे game में install नहीं होतीं—उन्हें जाँचना, आवश्यक हो तो GLB में बदलना, optimize और map में लगाना अलग काम है। मॉडल अधिक होने से वे अलग-अलग दिखें, भारतीय शैली के हों, या map में repetition खत्म हो, यह अपने आप सुनिश्चित नहीं होता। स्क्रिप्ट Sketchfab, BlenderKit या दूसरी साइटों से डाउनलोड नहीं करती। Sketchfab के आधिकारिक Download API को अलग Sketchfab sign-in/OAuth integration चाहिए: https://sketchfab.com/developers/download-api । कोई login, token या password इस repository या chat में न डालें।
