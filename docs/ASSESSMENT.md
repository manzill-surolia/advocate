# Assessment before starting (October 2026)

## The idea
A clean Hindi website: BNSS 2023 section by section, each page shown next to the matching CrPC 1973 text, with a chapter index on the left.

**Scope decision:** BNSS ↔ CrPC only.
- The Code of Civil Procedure, 1908 has **not** been replaced, so it has nothing to compare against.
- The right column shows the old text exactly as published, with no change notes. Readers judge the difference themselves. An AI "discuss the difference" feature may come later.

## Is there a government site that already does this? No.

| Official source | What it has | What it lacks |
|---|---|---|
| [India Code](https://www.indiacode.nic.in/handle/123456789/21180?locale=hi) | Official BNSS and CrPC texts. Hindi interface available. | No side-by-side view. Mostly one PDF per Act. |
| [BPRD comparison PDF](https://bprd.nic.in/uploads/pdf/Comparison%20summary%20BNSS%20to%20CrPC.pdf) (also on [keralaprisons.gov.in](https://keralaprisons.gov.in/userfiles/act-and-rules/comparison_summary_BNSS_to_CrPC.pdf)) | BNSS → CrPC section map with summaries. **This is the best free mapping source.** | English only. A static PDF. No full text. |
| [PIB comparative analysis](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2024/may/doc2024522337501.pdf) | Summary of the main changes | Not section by section |
| [NCRB "Sankalan" app](https://www.newsonair.gov.in/ncrb-launches-mobile-app-ncrb-sankalan-of-criminal-laws-new-criminal-laws-to-come-into-force-from-july-1) | Free, works offline, old ↔ new comparison charts, search. **This is the closest government competitor.** | App only, not a website. Hindi content not confirmed. |
| [PRS Hindi](https://hi.prsindia.org/files/bills_acts/bills_parliament/2023/Hindi_Bill_Summary-Bharatiya_Nagarik_Suraksha_Sanhita_2023.pdf) | Hindi summaries and the bill text | Bill stage only. Not a reference tool. |

## Private competition
- **Per-section mapping pages:** [vakeel360.com](https://vakeel360.com/crpc-to-bnss/section-41a-notice-of-appearance) has CrPC → BNSS pages with some Hindi. This is the most direct competitor found.
- **English-first section indexes:** [freelaw.in/bnss](https://www.freelaw.in/bnss), courtbook.in, devgan.in and Indian Kanoon.
- **Hindi bare act:** [vidhijudicial.com](https://vidhijudicial.com) has a Hindi BNSS bare act, but no old-law column.
- **Paid print:** Taxmann sells a [Hindi–English diglot](https://bharatlawhouse.in/shop/bare-acts-rules-central-manuals/bharatiya-nagarik-suraksha-sanhita-2023-diglot-edition-by-taxmann-edition-2024/) edition.

**The gap:** nobody found offers *full Hindi text of both laws, side by side, one section per page*. The gap is real but narrow. The advantage has to be quality — accurate text, clean reading, fast pages on mobile — not the idea itself.

## Is it worth it?
**Yes, as a low-cost credibility and service project. Probably not as a business on its own.**

- **Demand lasts for years.** BNSS s.531 (savings) keeps CrPC governing cases that were pending on 1 July 2024. For years, lawyers will need both texts.
- **Hindi is the working language of district courts and police** in UP, MP, Rajasthan, Bihar, Haryana, CG, Jharkhand, Uttarakhand and Delhi. English sites serve them poorly.
- **Running cost is tiny.** About ₹1,000 a year for a domain. Hosting is free on Cloudflare Pages or GitHub Pages.
- **Ads earn little.** Hindi legal pages have low ad rates. Count on reputation, not revenue.
- **Growth path:** IPC → BNS gets far more searches than CrPC → BNSS. The same template can add BNS ↔ IPC and BSA ↔ Evidence Act later.

## Effort (estimates, solo, part-time)

| Work | Estimate |
|---|---|
| Site design and build | ~1 weekend. The skeleton is done. |
| Getting text out of the Hindi PDFs | 1–3 days if the PDFs contain real Unicode text. 1–2 weeks if they need OCR (scanned pages or old fonts like Kruti Dev). |
| **Proofreading about 1,050 sections** (BNSS 531, plus CrPC ~484 + lettered sections like 41A) | **40–80 hours. The biggest cost, and it needs a lawyer's eye.** |
| Mapping table (digitise the BPRD PDF, then verify) | 10–15 hours |
| Schedules (the large offence-classification tables) | 10–20 hours |
| Launch (domain, hosting, Search Console) | 1 day |
| Ongoing (amendments, fixes) | 2–4 hours a month |
| **Total** | **About 100–150 hours, or 2–3 months at 10–12 hours a week** |

## Strengths and risks
- **Edge:** an advocate can spot a wrong mapping and knows which sections lawyers actually use. SEO content farms can't do that.
- **Main risk:** this project is about 70% proofreading and data entry and 30% tech. Projects like this usually stall in proofreading.
- **Mitigation:** launch first with the ~50 most-used sections, then fill in the rest. The "अभी सत्यापित नहीं" (not yet verified) badge lets pages go live before proofreading is finished. Sections to start with:
  - 173 FIR
  - 35 arrest
  - 180/183 statements and confessions
  - 187 remand
  - 193 police report
  - 144 maintenance
  - 480/482/483 bail
  - 528 inherent powers

## Risks to plan for
1. **Accuracy.** Put a disclaimer on every page (done) and link each section to its official source PDF.
2. **Copyright.**
   - Use only the **official** Hindi texts (Gazette or India Code). Never copy private publishers' translations.
   - Copyright Act s.52(1)(q)(ii) allows reproducing an Act when it comes with original matter. The index, mapping and layout should count, but verify this.
3. **Bar Council Rule 36** (no soliciting work). Keep the site informational and don't add a "hire me" call to action.
4. **The mapping is not 1:1.**
   - One BNSS section can match several CrPC sections.
   - Some BNSS sections are new and have no old counterpart.
   - Some CrPC sections were dropped.

   `content/mapping/bnss-crpc.csv` handles all three cases.

## Next steps
1. Upload the official Hindi PDFs to `source/bnss/`, `source/crpc/` and `source/mapping/`.
2. Check whether the PDFs contain real Unicode text or need OCR, then build the extraction script.
3. Fill in the top ~50 sections, proofread them, and launch.
4. Fill in the remaining sections, then the schedules.
5. Later: BNS ↔ IPC, BSA ↔ Evidence Act, and AI discussion of the differences.
