# Adult clothing and shoe sizing standards in Venezuela and Latin America (applied to a public-sector HR uniform catalog)

**Method note / limitation:** the `WebSearch` tool returned HTTP 403 for every query; DuckDuckGo, Brave, Startpage, Mojeek and MercadoLibre blocked automated access. Research therefore relied on (a) Bing HTML results for English-language technical queries, (b) direct access to the **SENCAMER / COVENIN documentation centre (Koha OPAC)**, which is the official Venezuelan standards repository, and (c) direct downloads of the standards records themselves (including the scanned text of COVENIN 1214-77). No Venezuelan retailer size chart could be opened, and no public-sector uniform tender document was retrieved. Those are recorded as gaps rather than filled by assumption.

**Context of the catalog under review (from the repo):** `NextJS/src/shared/schemas/employees/update/schema-physical_profile.ts` defines `tallaCamisa`, `tallaPantalon`, `tallaZapatos`, `tallaChaqueta` as plain numbers (no unit, no system, no min/max). The values under discussion are XS–3XL (shirts/jackets), 28–40 (pants), 16–46 (shoes).

---

## 1. Is there an official Venezuelan (COVENIN/FONDONORMA) or Latin American standard for adult clothing and shoe sizes?

### Takeaway
Yes, but only one narrow, very old one: **COVENIN 1214-77 "Tallas para camisas de hombre"** is the sole Venezuelan national standard on garment sizing in the official catalogue, and it sizes men's shirts by **neck circumference in inches (13¾, 14, 15¾, 16, 17¾, 18)**, not by XS–3XL letters. There is **no current COVENIN norm for adult trousers, overall clothing sizing, or adult shoe sizing**, and no regional (LATAM-wide) size standard.

### Cited Findings
- The official Venezuelan standards catalogue (SENCAMER Centro de Documentación e Información, Koha OPAC) contains exactly **one** record matching "tallas": *Tallas para camisas de hombres*, **Norma Venezolana COVENIN 1214:1977**, Caracas, FONDONORMA, 1977, 11 pp., elaborated by Subcomité SC3 Etiquetado of Comité CT1 Textil; abstract: "La presente Norma Venezolana contempla las tallas para camisas basadas en las medidas del cuerpo humano" — [SENCAMER OPAC record 3883](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-detail.pl?biblionumber=3883) (retrieved 2026-12-09).
- The scanned text of COVENIN 1214-77 confirms the sizing logic: it classifies sizes by **user body type** ("esbelto, normal, corpulento, gordo") and by **use** ("de vestir, deportivas"), states that measurements must be given "en pulgadas o cm", and explicitly refers to sizes written as **13-3/4, 15-3/4, 17-3/4**, noting these "no son medidas corrientes informalmente fabricadas dado que en la práctica vienen englobadas en las tallas 14, 16, 18" — i.e. **neck/collar inch sizes 14, 16, 18**, with body-type variants — [COVENIN 1214-77 full text (PDF via SENCAMER)](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-retrieve-file.pl?id=be1e59c0cb4202b7c8e5edb3f8963870); record: [OPAC 3883](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-detail.pl?biblionumber=3883).
- A full catalogue search for **"calzado"** returns **17 records** — safety/protective footwear (COVENIN 39 series), leather terminology, moulded PVC boots, and labelling regulations — **none of which is a footwear size-designation standard** — [SENCAMER OPAC search "calzado"](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-search.pl?q=calzado) (retrieved 2026-12-09).
- A search for **"prendas de vestir"** returns 25 records, all about **labelling** (fibre content, care symbols, "Reglamento Técnico de etiquetado de prendas de vestir"), not size designation — [SENCAMER OPAC search "prendas de vestir"](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-search.pl?q=prendas+de+vestir) (retrieved 2026-12-09).
- Venezuela does regulate footwear **labelling** but not size numbering: *Reglamento Técnico de Etiquetado de Calzado*, Resolución S/N, **Gaceta Oficial N° 6.695 of 22/04/2022**, whose purpose is to "establecer los requisitos de información mínima obligatoria que debe contener el etiquetado de todo tipo de calzado" — [SENCAMER OPAC record 2479](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-detail.pl?biblionumber=2479).
- Same pattern for apparel: *Reglamento Técnico de etiquetado de prendas de vestir (Textil)*, Resolución 037/2022, **Gaceta Oficial N° 42.419 of 15/07/2022** (replaces the 2002 joint resolutions) — mandatory label information, no size system defined — [SENCAMER OPAC record 84](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-detail.pl?biblionumber=84).
- Internationally, the reference standards do exist but are voluntary and definitional: **ISO 8559-1:2017** "Size designation of clothes — Part 1: Anthropometric definitions for body measurement" (published 2017-03, **confirmed 2026-06-30**, 80 pp., ISO/TC 133) — [ISO](https://www.iso.org/standard/61686.html). It provides measurement definitions for building size systems; it does **not** impose a letter catalogue.
- For footwear, the conversion reference is **ISO/TS 19407** (Footwear — Sizing — Conversion of sizing systems), maintained by ISO/TC 137, with **ISO 9407:2019** defining the Mondopoint system — [Wikipedia: Shoe size, §ISO 19407](https://en.wikipedia.org/wiki/Shoe_size#ISO_19407_and_shoe_size_conversion) (secondary but explicit about the standard numbers and formulas).
- Even Spanish-language reference material documents only **European** national norms for sizing (Spain's UNE-EN 13402-1-2-3 and UNE 59850:1998 for continental shoe sizes) and says nothing about a Venezuelan or Latin American equivalent — [Wikipedia ES: Talla (medida)](https://es.wikipedia.org/wiki/Talla_(medida)) (retrieved 2026-12-09).

### Inferences
- Any claim that "Venezuela has an official adult size standard" for uniforms would be **false as of 2026**. The only national garment-size norm is a 1977 men's-shirt norm built on collar inches and somatotype, structurally incompatible with an XS–3XL dropdown and effectively obsolete for procurement purposes (no evidence of revision or of use in current tenders).
- Because no size standard exists, a public-sector uniform system is free to adopt a commercial convention — but it must **document which convention** (EU shoe numbering, US waist inches, letter sizes with a stated chest/waist table) or the data are not comparable across suppliers.
- Harmonised regional practice does not exist either; each country's market follows whichever import channel dominates. This is why the catalog must be self-defining rather than "LATAM standard"-based.

### Gaps
- No LATAM-wide (Mercosur/Andean/CAN) technical norm on apparel or footwear sizing was found; searches for regional harmonisation returned nothing usable.
- Contents of the 2022 labelling regulations were not read page-by-page (only their abstracts/scope), so it is not confirmed whether they require the size to appear on the label in a specific system.
- COVENIN 39:2023 (safety/protective/work footwear) presumably specifies size ranges (European-style, as ISO 20345 does), but this was **not verified**; it would be the best local anchor for "work shoe" numbering if the uniform includes safety shoes.
- No Venezuelan public-sector uniform tender/orden de compra specifying sizes was retrieved (MercadoLibre and search engines blocked), so "what the State actually orders" is unconfirmed.

---

## 2. What shoe size system does Venezuela use in practice? Are 16–30 children's sizes? What is the realistic adult range?

### Takeaway
Venezuela has **no national shoe-numbering standard**, so retail follows imported goods: predominantly the **continental European (Paris-point) scale** (36–46 for men, 34/35–41 for women), with **US numbering** appearing on imported sportswear. On the European scale — the only scale in which "16…46" is even coherent as a single series — **sizes 16–30 are infant/child sizes (foot ≈ 95–200 mm), not adult sizes**. A realistic adult unisex range is **≈ 35/36 to 46**, i.e. **the catalog's "16" is almost certainly a truncated "36"**.

### Cited Findings
- In the continental European system the size is the last length in Paris points (2/3 cm); the system is used in Spain, Germany, France, Italy, Portugal, Brazil (with −2 adjustment) and "most other continental European countries", and children's and adults' sizes share one continuous series — [Wikipedia: Shoe size, §Continental Europe](https://en.wikipedia.org/wiki/Shoe_size#Continental_Europe).
- Under ISO/TS 19407, **adult** sizing effectively begins at a foot length of **210 mm ≈ EUR 33.5** (US men 2 / US women 3–4), and adult tables run to 320 mm / EUR 50 — [Wikipedia: Shoe size, adult equivalence table](https://en.wikipedia.org/wiki/Shoe_size#Size_equivalence_table,_adult).
- The ISO/TS 19407 **children's** table maps foot lengths **118–210 mm to EUR 19.5–33.5**, and the Soviet/GOST Mondopoint table (same family of numbers) maps **95 mm → size 16, 140 mm → 22.5, 170 mm → 27, 200 mm → 31.5**, explicitly labelling 16–22.5 as "infants" (I), 23+ as "pre-school" (P) and 32–44 as school-age — [Wikipedia: Shoe size, children's table](https://en.wikipedia.org/wiki/Shoe_size#Size_equivalence_table,_children); [§Soviet Union table](https://en.wikipedia.org/wiki/Shoe_size#Soviet_Union_(Russia,_Commonwealth_of_Independent_States)).
- Therefore, on a European-style scale **16 = toddler (≈95 mm foot)**, 22–24 ≈ age 3–5, 28–30 ≈ age 8–10 (≈180–190 mm), and the first plausibly adult sizes start around **35–36 (women) / 39–40 (men)**.
- Typical adult bands derivable from the same ISO table: **men EUR 39–46 (US 6.5–12.5; foot 247–293 mm)**, **women EUR 35–42 (US 5–10.5; foot 220–270 mm)**; EUR 47–50 exists but is a specialty/large-size tail — [Wikipedia: Shoe size, adult equivalence table](https://en.wikipedia.org/wiki/Shoe_size#Size_equivalence_table,_adult).
- Two independent signals that Venezuela's market numbering is European-style: (a) Brazilian/continental numbering is what the region's shoe industry uses, with Brazil explicitly on the Paris-point method −2 — [Wikipedia: Shoe size, §Continental Europe](https://en.wikipedia.org/wiki/Shoe_size#Continental_Europe); (b) the Venezuelan footwear offer indexed by Bing is dominated by EU-numbered fashion/sport retail (Zara Venezuela men's and women's footwear catalogues) — [Zara VE — Zapatos Hombre](https://www.zara.com/ve/es/hombre-zapatos-l769.html) (result surfaced 2026-12-09; page itself not rendered, so treat as indicative only).

### Inferences
- **16–30 in a single numeric field is a data defect, not a size policy.** Under EU numbering it silently offers toddler-to-child sizes to adult workers; under US numbering "16" would be an extreme large size (US 16 ≈ EUR 49–50), which no public-sector uniform catalog needs as a floor. Both readings are implausible; the truncation hypothesis (16 → 36) is the most parsimonious.
- Recommended adult unisex range for Venezuelan uniforms: **35 or 36 to 46 (EU)**, optionally extended to 47–48 with special order; if women are included separately, **34/35–42**. Add a cm foot-length column (22.5–30 cm) so suppliers cannot re-interpret the numbers.
- Whatever is chosen, the field must carry an explicit system label (e.g. "Talla calzado (EUR)") in the UI and in export/report outputs; otherwise the same integer means three different things to three suppliers.

### Gaps
- No Venezuelan retailer size chart could be opened (Sport Center, MercadoLibre VE, Traki all blocked/JS-only), so "Venezuela uses EU in practice" rests on regional/industry evidence plus the coherence of the 36–46 range, not on a VE price-list.
- No Venezuelan official document states which numbering must appear on footwear labels (the 2022 labelling regulation's full text was not read).
- No anthropometric data for the Venezuelan adult population (foot length distribution) was found; the recommended range is therefore a retail-convention range, not a population percentile.

---

## 3. Are XS–3XL shirts/jackets and 28–40 pants plausible adult unisex ranges in Venezuela/LATAM?

### Takeaway
**XS–3XL is a plausible adult letter range** for shirts/jackets (it is the de-facto international retail span), but it is **under-specified without a measurement table** and it **does not match the only Venezuelan norm** (which used collar inches). **28–40 for pants is plausible only as US waist inches**, and as such it is a *narrow* adult range: it fits roughly 71–102 cm waists and excludes both very slim workers and the large-size tail that 3XL shirts imply.

### Cited Findings
- ISO 8559-1:2017 exists precisely because letter sizes are not self-describing: it standardises *how to measure* the body (and provides a pictogram in Annex A) so that national or company size systems can be built on it — [ISO 8559-1:2017](https://www.iso.org/standard/61686.html).
- The Venezuelan state's own historical approach to shirt sizing was **numeric and measurement-based** (collar inches 14/16/18 plus body type), not letter-based — [COVENIN 1214-77, §5.3](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-retrieve-file.pl?id=be1e59c0cb4202b7c8e5edb3f8963870) (see also [OPAC 3883](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-detail.pl?biblionumber=3883)).
- European practice after EN 13402 pairs a **letter size with body measurements in cm** (and a pictogram) rather than using the letter alone — the Spanish UNE-EN 13402-1-2-3 is the reference cited for Spain — [Wikipedia ES: Talla (medida)](https://es.wikipedia.org/wiki/Talla_(medida)).
- No Venezuelan or LATAM norm defines what "M" or "XXL" means, and no Venezuelan retailer chart could be retrieved to fix numeric equivalents (see gaps in §1).
- For pants, the only widely used adult numeric convention in the Americas is the **US waist-in-inches** system (waist × inseam), which is why 28–40 reads as a waist range rather than a body length or a European size — [Wikipedia: Shoe size](https://en.wikipedia.org/wiki/Shoe_size) documents the US customary system as inch-based for footwear; the analogous inch-based waist convention for trousers is standard US apparel practice, but **no primary source was retrieved to cite for it** (see gaps).

### Inferences
- XS–3XL as *labels* is fine and probably the most supplier-friendly choice in Venezuela today; XS–3XL as *data* is not, because the letters carry no numbers. A GATH catalog should store the letter **and** display the corresponding chest/waist in cm (e.g. M = chest 96–100 cm), mirroring EN 13402 logic.
- 28–40 pants: keep the numbers but **state the system ("waist, inches")** and consider extending to **44–46**, because a worker wearing a 3XL jacket commonly needs a 42–46 waist. Conversely 28 is a legitimate adult size (women's US 6 / men's slim), so the floor is not the problem — the **ceiling** is.
- If the intent is a genuinely unisex catalog, women's letter sizes must not be conflated with men's: a women's "M" is roughly a men's "S". Either store sex-specific mappings or use measurement-based selection.
- Practical recommendation (inference): shirts/jackets **XS–3XL with cm table**, extend to **4XL/5XL on request**; pants **28–46 in inches** (or 71–117 cm), or switch to cm; shoes **36–46 EU** (+ optional 47–48), with cm foot length.

### Gaps
- No source fixes the numeric equivalent of XS–3XL in Venezuelan retail; the mapping is supplier-dependent and was not verifiable here.
- No Venezuelan procurement document was found showing which ranges the State actually orders (e.g. whether 44/46 trousers are routinely requested).
- The claim "28–40 = waist inches" is a convention inference, not a cited fact; treat as such if the report states it.

---

## 4. How do LATAM/Venezuelan sizes map to US and EU sizes?

### Takeaway
There is **no LATAM mapping** to cite — Venezuela has no local numbering, so mappings are only **EU ↔ US/UK ↔ Mondopoint (cm)**, as published in ISO/TS 19407. For clothing, only letter ↔ body-measurement mappings exist, and they are brand-specific.

### Cited Findings
- ISO/TS 19407 adult equivalence (foot length mm ↔ Mondopoint ↔ EUR ↔ UK ↔ US men / US women), e.g. **245 mm = EUR 39 = UK 6 = US men 7 = US women 8**; **270 mm = EUR 42.5 = UK 9 = US men 10 = US women 11**; **280 mm = EUR 44 = UK 10 = US men 11 = US women 12**; **293 mm = EUR 46 = UK 11.5 = US men 12.5** — [Wikipedia: Shoe size, adult equivalence table](https://en.wikipedia.org/wiki/Shoe_size#Size_equivalence_table,_adult).
- Conversion formulas: `EUR = 3/20 × L + 2` and `UK = 3/25.4 × L − 23`, with L = foot length in mm; sizes assume a 13–25 mm allowance over foot length for adults — [Wikipedia: Shoe size, §Shoe sizing](https://en.wikipedia.org/wiki/Shoe_size#Shoe_sizing).
- US women's sizing is offset from men's by **+1 (FIA scale) to +1.5 (common scale)**; UK adult and US men differ by ~1 size — [Wikipedia: Shoe size, §United States](https://en.wikipedia.org/wiki/Shoe_size#United_States).
- Brazil uses the European/Paris-point method but **subtracts 2** from the result (foot-based rather than last-based), so a Brazilian 40 ≈ European 42 — [Wikipedia: Shoe size, §Continental Europe](https://en.wikipedia.org/wiki/Shoe_size#Continental_Europe). This matters for Brazilian-made uniform shoes, which are common in the region.
- Mondopoint (ISO 9407:2019) expresses size directly as foot length in mm (e.g. 280/110 = 280 mm long, 110 mm wide), which is the only system that is unambiguous across borders — [Wikipedia: Shoe size, §Mondopoint](https://en.wikipedia.org/wiki/Shoe_size#Mondopoint).
- For garments, ISO 8559-1:2017 supplies the measurement vocabulary but **no conversion table**; national systems (e.g. EN 13402) must state their own measurement intervals — [ISO 8559-1:2017](https://www.iso.org/standard/61686.html).

### Inferences
- The safest data model for GATH is to store the **canonical measurement (cm)** and treat EU/US/letter as display aliases. That is exactly what ISO/TS 19407 (shoes) and EN 13402 (clothes) do, and it removes the ambiguity that produced the 16–46 defect.
- If a single system must be chosen for a Venezuelan public-sector catalog: **EU shoe numbers** (matches what workers see in shops) and **letter sizes + cm** for garments, with pants in **cm waist** (or inches, labelled).

### Gaps
- No Latin American (as opposed to European/US) official conversion table exists to cite.
- Clothing letter ↔ cm mappings vary by brand; no Venezuelan brand chart was retrievable, so any table in the final report must be presented as "typical retail", not standard.

---

## 5. What sources are authoritative or credible enough to support a data-cleanup decision?

### Takeaway
For the **absence of a Venezuelan standard**, the authoritative source is the **SENCAMER/COVENIN official catalogue** (primary, government). For **what adult sizes mean numerically**, the authoritative sources are **ISO 8559-1:2017**, **ISO/TS 19407 / ISO 9407** (via a secondary but accurate rendition). Nothing short of a **supplier size chart or a procurement specification** can justify specific catalog values — and that document was not found, so the cleanup should be justified on standard-coherence grounds, not on "the law says so".

### Cited Findings
- Primary / government: SENCAMER's Centro de Documentación e Información OPAC is the official index of Normas Venezolanas COVENIN and Reglamentos Técnicos, with full-text PDFs for many records (e.g. COVENIN 1214-77 scanned in full) — [SENCAMER OPAC](https://sigbs.sencamer.gob.ve/) ; [record 3883](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-detail.pl?biblionumber=3883).
- Primary / regulatory: Gaceta Oficial citations give the legal status — Calzado labelling **GO 6.695 (22/04/2022)**; apparel labelling **GO 42.419 (15/07/2022)**; footwear raw material **GO 43.102 (04/04/2025)**; safety footwear **GO 43.029 (16/12/2024)** — all indexed at [SENCAMER OPAC search "calzado"](https://sigbs.sencamer.gob.ve/cgi-bin/koha/opac-search.pl?q=calzado).
- Primary / international: ISO catalogue pages give status and dates — **ISO 8559-1:2017** (confirmed 2026-06-30) [iso.org/standard/61686.html](https://www.iso.org/standard/61686.html); **ISO/TS 19407** [iso.org/standard/83106.html](https://www.iso.org/standard/83106.html) (cited from the Wikipedia article; the ISO page itself was not opened).
- Secondary but reliable for conversion maths: Wikipedia's *Shoe size* article reproduces the ISO/TS 19407 formulas and both adult and children's tables, and flags the known defects of web conversion tables ("Conversion tables available on the Web often contain obvious errors") — [Wikipedia: Shoe size](https://en.wikipedia.org/wiki/Shoe_size).
- Weak / not usable as authority: Spanish Wikipedia's *Talla (medida)* is unreferenced and only names Spanish norms — [Wikipedia ES](https://es.wikipedia.org/wiki/Talla_(medida)); retailer pages found via Bing (Zara VE, Multimax, Volpe, Shoe Box) are commercial and were not rendered.

### Inferences
- Justification chain that will survive audit: (1) no Venezuelan adult size standard exists today — provable from the SENCAMER catalogue; (2) therefore the catalog must adopt an explicit commercial system; (3) ISO/TS 19407 shows 16–30 are child sizes on any European-coherent scale; (4) hence 16–46 is internally inconsistent and must be replaced by ~36–46.
- Do **not** cite "COVENIN" as endorsing XS–3XL: the 1977 norm used collar inches. Cite it only as evidence that the State historically sized by body measurement, and that nothing newer exists.
- For the final report, the strongest single artefact to attach is a screenshot/PDF of the SENCAMER "tallas" search returning only COVENIN 1214:1977 — that is the negative proof.

### Gaps
- The SENCAMER catalogue search interface indexes only what the documentation centre holds; a repealed norm could be absent. Absence in the OPAC is strong but not conclusive evidence of no standard.
- No Venezuelan ministry/department uniform specification (e.g. a "pliego de condiciones" for dotaciones) was obtainable; such a document would be the ideal authority for the *actual* ranges used by the State.
- No price-list or size-chart PDF from a Venezuelan uniform manufacturer was retrieved.

---

## Consolidated bottom line for the report writer

1. **No Venezuelan or LATAM adult size standard exists in force.** The only COVENIN clothing-size norm is COVENIN 1214:1977 for men's shirts, based on collar inches (14/16/18) and body type; the state regulates *labelling* of textiles (GO 42.419/2022) and footwear (GO 6.695/2022), not size numbering.
2. **Shoes 16–46 is a defect.** On any European-coherent scale 16–30 are infant/child sizes (16 ≈ 95 mm foot). Realistic adult unisex range: **36–46 EU** (women 34/35–42, men 39–46); "16" is most plausibly a truncated "36".
3. **Shirts/jackets XS–3XL is acceptable as a label range** but must be paired with a cm measurement table (ISO 8559-1 / EN 13402 logic); it does not correspond to any Venezuelan norm.
4. **Pants 28–40 is plausible only as US waist inches**, and the ceiling is low for a 3XL population — extend to ~44–46 or convert to cm.
5. **Recommended data model:** store canonical measurements (cm) and expose EU/US/letter as labelled aliases; never store a bare integer size without a system tag.
