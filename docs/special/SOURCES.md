# Sources: where each Act's official Hindi PDF is

> **The special Acts** (`acts/*.json`: the MV Act, NDPS, POCSO and 30 more), brought in from advocate1 (विशेष अधिनियम) in December 2026. Their text is rebuilt from the PDFs' own text layer, not by OCR; their gate is `sh scripts/gate_special.sh`. The seven codes' pipeline is in [../TEXT-PIPELINE.md](../TEXT-PIPELINE.md) and [../ADDING-AN-ACT.md](../ADDING-AN-ACT.md).

Direct links to the Hindi PDF of every Act in [STATUS.md](../STATUS.md), so nobody has to search for them again. Download from here, then follow [ADDING-AN-ACT.md](ADDING-AN-ACT.md).

## Two sources per Act

- **विधायी विभाग:** the Legislative Department's own file server, `cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/` (the same bucket holds its Manual and its lists of Central Acts). Its Hindi texts look like the MV Act's PDF, which the text pipeline already reads, so **take this one first**.
- **India Code:** the Hindi PDF in the Act's India Code record, `www.indiacode.nic.in/bitstream/123456789/<handle>/…/H….pdf`. Its text layer is often different (search engines read it as "अधिधियम"), so it may need a new glyph table. Use it when the Legislative Department has no copy, or has an older one.

## How to download

- **Take the newer copy.** If both exist, compare the last amending Act their footnotes cite.
- **Upload it** to `source/<id>/<name>.pdf`, with an ASCII name. GitHub's website takes files up to 25 MB.
- **Note the link** in [source/README.md](SOURCE-FILES.md) and in `acts/<id>.json` (`source.url`), and tick "Opened" below.

## How these links were found

- **By web search, on 2026-10-30.** The same day, with the environment's network access set to Full, every `cdnbbsr` link above downloaded as a valid PDF; "Opened" gives its page count.
- **India Code's PDFs don't download from this environment:** its server resets the connection. Download them from a phone or computer, and upload them to `source/<id>/`.
- **The first version of this file** linked to the Legislative Department's Hindi year lists (`lddashboard.legislative.gov.in/hi/centralact/<year>`) and to India Code record pages. The owner found that none of them opened, so they were replaced by these direct PDF links.
- **‡ court site:** a copy on another government site (its file server looks like a court's), found where neither main source had one. Prefer an official copy if one turns up.
- **— :** no copy found. Six Acts have none: the Consumer Protection Act 2019, POSH 2013, the three Labour Codes of 2020, and the Commercial Courts Act. Their Hindi texts may not be published yet; search again later, or check egazette.gov.in (Part II, Section 1A).

A session downloads the `cdnbbsr` PDFs itself with `curl` (the environment's network access is Full).

## The table

### Next 10

| # | Act | Act no. | विधायी विभाग | India Code | Opened |
|---|---|---|---|---|---|
| 1 | परक्राम्य लिखत अधिनियम, 1881 | 26/1881 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/03/2023030692.pdf) | — || ✅ 23 pp. |
| 2 | घरेलू हिंसा से महिला संरक्षण अधिनियम, 2005 | 43/2005 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021777-1.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2021/2/H2005-43.pdf) || ✅ 12 pp. |
| 3 | स्वापक औषधि और मन:प्रभावी पदार्थ अधिनियम, 1985 (NDPS) | 61/1985 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021740-2.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1791/3/H1985-61.pdf) || ✅ 42 pp. |
| 4 | लैंगिक अपराधों से बालकों का संरक्षण अधिनियम, 2012 (POCSO) | 32/2012 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021080-2.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2079/2/H2012-32.pdf) || ✅ 14 pp. |
| 5 | अनुसूचित जाति और अनुसूचित जनजाति (अत्याचार निवारण) अधिनियम, 1989 | 33/1989 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021779-2.pdf) | — || ✅ 6 pp. |
| 6 | दहेज प्रतिषेध अधिनियम, 1961 | 28/1961 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/03/2023030337-3.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1679/3/H1961-28.pdf) || ✅ 4 pp. |
| 7 | उपभोक्ता संरक्षण अधिनियम, 2019 | 35/2019 | — | — | |
| 8 | सूचना का अधिकार अधिनियम, 2005 | 22/2005 | — | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2065/2/H2005.pdf) | |
| 9 | आयुध अधिनियम, 1959 | 54/1959 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/03/2023030354.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1398/2/H1959-54.pdf) || ✅ 18 pp. |
| 10 | हिंदू विवाह अधिनियम, 1955 | 25/1955 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/03/2023030310-1.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1560/2/H1955-25.pdf) || ✅ 11 pp. |

### Special criminal

| # | Act | Act no. | विधायी विभाग | India Code | Opened |
|---|---|---|---|---|---|
| 11 | भ्रष्टाचार निवारण अधिनियम, 1988 | 49/1988 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021724-1.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1558/2/HH198849.pdf) || ✅ 9 pp. |
| 12 | सूचना प्रौद्योगिकी अधिनियम, 2000 | 21/2000 | — | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1999/2/H2000-21.pdf) | |
| 13 | किशोर न्याय (बालकों की देखरेख और संरक्षण) अधिनियम, 2015 | 2/2016 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021024.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2148/2/HH2016-2.pdf) || ✅ 49 pp. |
| 14 | अपराधी परिवीक्षा अधिनियम, 1958 | 20/1958 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/03/2023030376-3.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1507/3/H1958-20.pdf) || ✅ 5 pp. |
| 15 | अनैतिक व्यापार (निवारण) अधिनियम, 1956 | 104/1956 | — | [PDF](https://www.indiacode.nic.in/bitstream/123456789/19243/3/H1956-104.pdf) | |
| 16 | विद्युत अधिनियम, 2003 | 36/2003 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021748.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2058/5/H2003-36.pdf) || ✅ 63 pp. |
| 17 | धन-शोधन निवारण अधिनियम, 2002 (PMLA) | 15/2003 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021751.pdf) | — || ✅ 48 pp. |
| 18 | विधिविरुद्ध क्रियाकलाप (निवारण) अधिनियम, 1967 (UAPA) | 37/1967 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023022073-1.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1470/4/H_1967-37.pdf) || ✅ 22 pp. |
| 19 | विस्फोटक पदार्थ अधिनियम, 1908 | 6/1908 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/03/2023030679.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2342/3/H1908-6.pdf) || ✅ 2 pp. |
| 20 | लोक संपत्ति नुकसान निवारण अधिनियम, 1984 | 3/1984 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021797-4.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1770/3/H1984-3.pdf) || ✅ 2 pp. |

### Family and welfare

| # | Act | Act no. | विधायी विभाग | India Code | Opened |
|---|---|---|---|---|---|
| 21 | हिंदू उत्तराधिकार अधिनियम, 1956 | 30/1956 | — | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1713/3/H1956-30.pdf) | |
| 22 | हिंदू दत्तक तथा भरण-पोषण अधिनियम, 1956 | 78/1956 | — | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1638/2/H1956-78.pdf) | |
| 23 | विशेष विवाह अधिनियम, 1954 | 43/1954 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/03/2023030327-4.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1387/2/HH1954-43H.pdf) || ✅ 19 pp. |
| 24 | संरक्षक और प्रतिपाल्य अधिनियम, 1890 | 8/1890 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/03/2023030644.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2318/3/H1890-8.pdf) || ✅ 12 pp. |
| 25 | कुटुंब न्यायालय अधिनियम, 1984 | 66/1984 | [court site‡](https://cdnbbsr.s3waas.gov.in/s3ec03b848edae25876384476f8970b849/uploads/2024/10/2024101676.pdf) | — || ✅ 6 pp. |
| 26 | बाल विवाह प्रतिषेध अधिनियम, 2006 | 6/2007 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021067-3.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2055/3/H2007-06.pdf) || ✅ 4 pp. |
| 27 | माता-पिता और वरिष्ठ नागरिकों का भरण-पोषण तथा कल्याण अधिनियम, 2007 | 56/2007 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021027-2.pdf) | — || ✅ 7 pp. |
| 28 | महिलाओं का कार्यस्थल पर लैंगिक उत्पीड़न (निवारण, प्रतिषेध और प्रतितोष) अधिनियम, 2013 (POSH) | 14/2013 | — | — | |

### Labour

| # | Act | Act no. | विधायी विभाग | India Code | Opened |
|---|---|---|---|---|---|
| 29 | कर्मचारी प्रतिकर अधिनियम, 1923 | 8/1923 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/03/2023030375-1.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/19236/3/H1923-8.pdf) || ✅ 32 pp. |
| 30 | मजदूरी संहिता, 2019 | 29/2019 | — | [PDF](https://www.indiacode.nic.in/bitstream/123456789/15793/2/H2019-29OCR.pdf) | |
| 31 | औद्योगिक संबंध संहिता, 2020 | 35/2020 | — | — | |
| 32 | सामाजिक सुरक्षा संहिता, 2020 | 36/2020 | — | — | |
| 33 | व्यावसायिक सुरक्षा, स्वास्थ्य और कार्यदशा संहिता, 2020 (OSH) | 37/2020 | — | — | |

### Commerce

| # | Act | Act no. | विधायी विभाग | India Code | Opened |
|---|---|---|---|---|---|
| 34 | माध्यस्थम् और सुलह अधिनियम, 1996 | 26/1996 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021774.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1978/2/h199626.pdf) || ✅ 28 pp. |
| 35 | दिवाला और शोधन अक्षमता संहिता, 2016 (IBC) | 31/2016 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021058-1.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2154/2/H2016-31.pdf) || ✅ 94 pp. |
| 36 | वित्तीय आस्तियों का प्रतिभूतिकरण और पुनर्गठन तथा प्रतिभूति हित का प्रवर्तन अधिनियम, 2002 (SARFAESI) | 54/2002 | — | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2006/3/H2002-54.pdf) | |
| 37 | भारतीय भागीदारी अधिनियम, 1932 | 9/1932 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/03/2023030372-5.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2394/2/h193209.pdf) || ✅ 14 pp. |
| 38 | माल-विक्रय अधिनियम, 1930 | 3/1930 | — | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2390/3/H1930-3.pdf) | |
| 39 | वाणिज्यिक न्यायालय अधिनियम, 2015 | 4/2016 | — | — | |

### Courts

| # | Act | Act no. | विधायी विभाग | India Code | Opened |
|---|---|---|---|---|---|
| 40 | अधिवक्ता अधिनियम, 1961 | 25/1961 | — | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1631/3/H1961-25.pdf) | |
| 41 | न्यायालय अवमान अधिनियम, 1971 | 70/1971 | — | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1514/2/hH1971-70.pdf) | |
| 42 | विधिक सेवा प्राधिकरण अधिनियम, 1987 | 39/1987 | [court site‡](https://cdnbbsr.s3waas.gov.in/s3ec011706f191d760c78dfcec5012e43b/uploads/2023/02/2023022030.pdf) | — || ✅ 15 pp. |
| 43 | साधारण खंड अधिनियम, 1897 | 10/1897 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/03/2023030691.pdf) | — || ✅ 11 pp. |

### General civil

| # | Act | Act no. | विधायी विभाग | India Code | Opened |
|---|---|---|---|---|---|
| 44 | भारतीय संविदा अधिनियम, 1872 | 9/1872 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2022/12/2022122843.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2187/3/H1872-09.pdf) || ✅ 41 pp. |
| 45 | संपत्ति-अंतरण अधिनियम, 1882 | 4/1882 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/03/2023030621.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2338/2/H1882-04.pdf) || ✅ 38 pp. |
| 46 | विनिर्दिष्ट अनुतोष अधिनियम, 1963 | 47/1963 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023022034.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1583/3/H1963-47.pdf) || ✅ 12 pp. |
| 47 | परिसीमा अधिनियम, 1963 | 36/1963 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023022094-1.pdf) | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1565/2/H1963-36.pdf) || ✅ 20 pp. |
| 48 | रजिस्ट्रीकरण अधिनियम, 1908 | 16/1908 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/03/2023030623.pdf) | — || ✅ 26 pp. |
| 49 | भारतीय स्टाम्प अधिनियम, 1899 | 2/1899 | — | [PDF](https://www.indiacode.nic.in/bitstream/123456789/15510/2/H1899-02.pdf) | |
| 50 | भारतीय उत्तराधिकार अधिनियम, 1925 | 39/1925 | — | [PDF](https://www.indiacode.nic.in/bitstream/123456789/2385/3/H1925-39.pdf) | |

### Environment and food

| # | Act | Act no. | विधायी विभाग | India Code | Opened |
|---|---|---|---|---|---|
| 51 | पर्यावरण (संरक्षण) अधिनियम, 1986 | 29/1986 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021793.pdf) | — || ✅ 7 pp. |
| 52 | खाद्य सुरक्षा और मानक अधिनियम, 2006 | 34/2006 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021029-3.pdf) | — || ✅ 40 pp. |

### Already on the site

| Act | Act no. | विधायी विभाग | India Code | Notes |
|---|---|---|---|---|
| मोटर यान अधिनियम, 1988 | 59/1988 | [PDF](https://cdnbbsr.s3waas.gov.in/s380537a945c7aaa788ccfcdf1b99b5d8f/uploads/2023/02/2023021734-1.pdf) ✅ | [PDF](https://www.indiacode.nic.in/bitstream/123456789/1798/2/Hh198859.pdf) | The Legislative Department's copy is byte for byte ours (md5 `1ebaa09680016b0e51d0b5c5f6ab689c`): that is our source. India Code's may be newer (post-2019); it doesn't download from here. |
