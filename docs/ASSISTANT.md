# The AI सहायक

The right rail's "AI सहायक — अपना मामला समझें": a reader asks in Hindi, Hinglish or English, and gets an answer in very simple Hindi with links to the sections it rests on. It is for lawyers and for people reading before they go to one, including rural readers.

The user's decisions (2026-12-10):
- **Gemini's free tier.** Google may use what the free tier receives to improve its products, and its reviewers may read it; the panel and `/privacy/` say so.
- **The law comes only through the MCP connector** ([MCP.md](MCP.md)), never a second copy of the data.

## How a question is answered

```
the rail's box ──POST /ask──▶ advocate-ask (ask/)
  question, page path,          1. Origin, rate limit (6 a minute per IP), size; numbers masked
  hints from /suggest.json,     2. the MCP connector, over a service binding (env.MCP → advocate-mcp):
  last turns                       fetch(topics) · fetch(earlier turns) · fetch(page) · fetch(hints) · search(question, 6) · fetch(hits) → ≤ 6 sections
                                3. one Gemini request: rules (ask/src/prompt.ts) + sections + question
  ◀── {answer, links, mode} ──  4. [[id]] markers kept only for the sections given; other ids dropped
```

- **On an Act's home page** (`ask/src/acts.ts`): a question about the Act's reach ("… किन मामलों पर लागू होता है?", the panel's own starter there) reads its section 1 (every Act's title and extent; the BNSS and CrPC also section 4), and a question no topic matches is searched in that Act only (the connector's `act`). Before this, "भारतीय नागरिक सुरक्षा संहिता, 2023 किन मामलों पर लागू होता है?" got six unrelated BNSS sections and no answer (2026-12-11).
- **A follow-up reads the conversation** (PR J; see Follow-ups below): "इसमें सज़ा कितनी है?" after "मेरे भाई ने मुझे सिर पर मारा" reads the sections the last answer cited.
- **Everyday situations first** (`ask/src/topics.ts`; see Topics below): the Acts rarely use the words readers do, so "पुलिस ने मेरी शिकायत नहीं लिखी" finds BNSS 173 through the table, not through search.
- **One Gemini request a question**, so the free quota goes furthest. The Worker chooses the sections itself, so the model makes no tool calls.
- **When Gemini doesn't answer, the reader still gets the matching sections** (`mode: "sections"`), with a one-line `reason`:
  - `quota`: the day's free limit is used up;
  - `nokey`: there is no key yet;
  - `location`, `error`, `blocked`: Gemini refused or failed;
  - `region`: the reader is in the EEA, Switzerland or the UK, where the free tier's terms don't allow serving users;
  - `none`: nothing was found, and the model isn't asked.
- **The rules** (`RULES` in `ask/src/prompt.ts`), in Hindi:
  - answer only from the sections given;
  - cite them as `[[id]]`;
  - make up no section, punishment or number;
  - short sentences, explaining every legal word;
  - under 200 words;
  - **advice on the reader's side** (the user's ask, 2026-12-11: the readers are rural and poor, and some have been strung along for years by lawyers' promises):
    - "सबसे पहले …, फिर …": what to do, who to go to (thana, SP, magistrate, the legal services authority), what to give in writing and what to keep (receipt, copy, date);
    - their rights and remedies first;
    - what the sections make clear said plainly, without "शायद";
    - where it turns on facts, which fact;
  - never a verdict, guilt, or a promised result or date; a warning about anyone who promises one for money;
  - a question in English or Roman Hindi is still answered in Hindi, and the answer's first line gives the question in simple Hindi ("आपका प्रश्न: मेरे भाई ने मेरे सिर पर मारा।"), so a reader who typed English sees what was understood; not for a question already in Devanagari (PR J, the user's choice: English stays as typed in the box). The line is asked for in the question's turn, only when the question has more words in Latin letters than in Devanagari (`roman()` in `prompt.ts`): told in the rules "not for Devanagari", the model wrote it for 16 of 20 Hindi questions in the live UAT, so since PR K the rules don't mention it, and the Worker drops such a line from a Hindi question's answer (`opening()`);
  - the section that applies directly comes first, a special case's after it with "अगर …" (rule 2, PR K: "मेरा मोबाइल चोरी हो गया" was answered from BNS 305, theft in a house or vehicle, though BNS 303 was given whole);
  - end with the advice to see a lawyer, and to call helpline 15100 for a free lawyer and legal aid (NALSA's, checked on nalsa.gov.in), or go to the जिला विधिक सेवा प्राधिकरण;
  - from the live audit of 2026-12-17 (rules 1, 2, 12–16): never talk to the reader about "the sections given" or ids (an answer had said "यहाँ दी गई धाराओं में इस बात की जानकारी नहीं है … धारा 498क (id: ipc/498A)"); where the sections don't settle a point, say to see a lawyer or call 15100, and what to do now; write `[[id]]` in place of the section's name, never "धारा [[bns/318]]" nor "(id: …)"; a civil dispute (land, a house, a tenancy, money, a contract) goes to the civil court, or the state's Rent Controller or Rent Tribunal, never to the magistrate or police unless a crime is told; BNS 80 is a dowry death only, a living woman beaten or harassed by her husband or his family is cruelty (BNS 85, 86) with the DV Act's orders; only the offences in BNSS 359's tables are compounded, any other settlement can at most lead the High Court to quash under BNSS 528, never promised; an anticipatory-bail answer brings in no BNSS 480 limits; "धारा" is feminine; an affidavit is हलफ़नामा, never "प्रमाण पत्र".
- **The answer is cleaned before it goes back** (`cite()` in `ask/src/links.ts`): an id the model writes out ("(id: ipc/498A)", "id: bns/85", "(id: arb/30, id: arb/73)", copied from the counterparts in the connector's text) becomes its `[[id]]` marker if that section was given and is dropped if not; a sentence about the prompt ("यहाँ दी गई धाराओं में … नहीं …", "prompt") is dropped, its bullet kept with what is left.
- **Nothing is stored.** The Worker logs only the mode, the reason, the model, the number of links and the time taken.

## Topics (`ask/src/topics.ts`)

Readers ask in their own words ("शिकायत", "FIR", "तलाक", "चेक बाउंस"), which the Acts rarely use: the statute says सूचना, इत्तिला, परिवाद, विवाह-विच्छेद, अनादरण. A word search on the reader's words then finds noise; on the live site, "पोलिक्के ने मेरी शिक्यायत नही लिखी" (as typed) found BSA 2 and Contract Act 185 by their "नहीं" (2026-12-11). So the Worker keeps a short table of the situations people ask about most, about 40 rows:

- **A row:** its triggers (words in Hindi, Hinglish and English, all of which must be in the question), its sections (the most useful first; a new-law section brings its old pair and what changed), the statute's words for the connector's search, and the question the panel suggests.
- **Matching** is loose on purpose for Devanagari: no nukta, anusvara, halant, long ई/ऊ; a word matches the start of a word ("गिरफ्तार" → गिरफ्तारी), and from five letters a word one letter away ("शिक्यायत" → शिकायत). A Roman or English trigger matches any word it starts ("complaints", "harassment", "cybercrime", "likhi", "dhamkaya", "bachche"), a last vowel changing before an ending ("injury" → injured, "divorce" → divorcing, "defame" → defamatory, "dhokha" → dhokhe), but never one a letter away (PR K): in English that found other words ("punishment" read as pulis, "right" as night, "chest" and "create" as cheat). English words that start with a trigger but are another word are listed in `NOT_A_TRIGGER` (gujarat, patient, policies, polish, facebook, handle, headache, stable, freedom, landscape …), found by matching every trigger against the 25,000 commonest English words and reading each match; rerun that scan when adding a Roman or English trigger. (PR K first matched Latin words only with a list of endings; the review of its final commit found Roman stems ("likhi", "dhamkaya", "bachche"), "cruelty", "injured", "collision", "cybercrime", "fraudster" lost, so the prefix came back.) A Roman word or number of up to three letters, or a Hindi word of two, must match exactly ("fir", "138", "ले"). A trigger never rests on a word every question has (नहीं, मेरी, पुलिस alone).
- **Attacks** (PR I, 2026-12-11: "मेरा भाई ने मुझ पर जान लेवा हमला किया" on `/bnss/14/` got no section and six unrelated links): जानलेवा हमला (BNS 109, 118, 117: "जानलेवा", "जान लेवा", "जान से मारने की कोशिश") and हथियार से हमला (BNS 118, 109, 115: हमला or मारा with चाकू, लाठी, गोली, तलवार …; "गोली चलाई"; firing); मारपीट also on हमला and attack, and on hitting with whom or where ("मुझे सिर पर मारा", "थप्पड़ मारा", "पीटा": the user's screenshot of 2026-12-11, "मेरे भाई ने मुझे सिर पेर मारा" on `/bnss/`, got BNSS 183); हत्या also on "मार डाला"; धमकी also on "जान को खतरा", and with BNSS 126 (an Executive Magistrate can bind the person to keep the peace: PR J's UAT found the answer citing 125, the same after a conviction). A topic's score is how many of its trigger words the question has, and the best topic's sections come first when it scores higher than the next (`scoredTopics`, `topicIds`), so the user's question reads BNS 109, 118, 117 in that order.
- **In the answer:** the best topic's sections first (at most 3 from topics, the best topic's first section, then the next topic's first, …), then the page, the hints and the search, which uses the topic's statute words in place of the reader's: 6 sections at most. A topic's section keeps up to 6,000 characters of the connector's text, the rest 3,000 (`PER_TOPIC_SOURCE`, `PER_SOURCE`), so a later clause such as BNSS 173(4) stays.
- **The page and the hints give way to a topic** (PR I): the page's own section is read only when no topic matched, or when the question points at it ("इस धारा", "यह धारा", "is dhara", "this section": `ABOUT_PAGE` in `ask/src/retrieve.ts`); the panel's hints only when no topic matched. A question asked on BNSS 14 about an attack is not about BNSS 14.
- **An AI answer that cites nothing lists nothing** (`cite()` in `ask/src/links.ts`, PR I): before, the sections it was given were listed under it even when none fitted. A sections-only answer (`mode: "sections"`) still lists its sections.
- **English triggers:** a topic's English words work in an English sentence ("my brother hit me on the head" → मारपीट: hit, with head, face … among its whom-or-where words).
- **Roman forms of a verb** are listed whole (PR K's review: "usne mujhe chaku maar diya" matched no topic): maar, maara, maarta, maarkar, mara, marta …; peet, peeta, peetkar …; sun, sunegi, sunenge …. "mar gaye" (a death) is none of them.
- **Exact words ("$"):** a trigger word ending in "$" matches that word only, never as a prefix or one letter away. The hitting words in Roman and English are exact ("mari$", "hit$", "hitting$", "kicked$", "punched$", "chest$", "mouth$"): as prefixes they found "marital", "marijuana", "kickbacks", "puncture", and one letter away "picked", "lunch", "sitting", "cheated", "months" (PR J's reviews: "Marital dispute going on for 6 months" was read as an assault). So is "sune$" in the FIR row, which as a prefix found "Suneel".
- **Road accidents:** a vehicle that struck someone ("ट्रक ने मुझे टक्कर मारी", "a truck knocked me down", "a car hit my son") is the accident topic (MV Act 166, 165, 140). In English it is read by the word order (`ROAD_HIT`, a topic's `phrases`, which score 3): the vehicle right before "hit", "knocked", "ran over" ("a truck hit me", "a bus suddenly hit my father", "car ne mujhe hit kiya"), right after "hit by" ("my son was hit by a car"), and "hit and run". A vehicle and "hit" anywhere else is no accident: "my husband hit me in the car", "I was hit by my husband in the car", "the bus driver hit me" are assaults (PR K's review: "driver" and "driving" had made them accidents). टक्कर, कुचल with a vehicle are the accident topic as before. Roman "car" and "bus" only, as Devanagari कार and बस begin other words.
- **"hit … by" a vehicle** (PR K, its ninth review): up to four words between "hit" and "by" ("hit and killed by a truck", "hit near the market by a bus"), up to six before the vehicle ("hit by a rashly and negligently driven truck"), none of them a person ("hit by my husband in the car" is no accident; "my husband's car" is).
- **Both readings** (PR K's ninth review): a vehicle, "hit" and "by" anywhere in a question (the live site's old trigger) score 2 (`near`), as much as मारपीट, so a question that reads both ways gets both topics' sections, the assault's first: "hit by my husband in the car", "hit by the auto driver after an argument". The word-order phrases (`ROAD_HIT`, score 3) still put the accident first: "a car driven by a drunk man hit my brother", "a truck coming at high speed hit my father", "hit by a man driving a car", "hit by a police vehicle".
- **A killing** ("maar diya", "मार डाला", "mara gaya": `KILLED`) beside a dowry or custody question brings मारपीट down to that topic's score (`under`), so the dowry death or the custody sections come first ("dahej ke liye meri behen ko maar diya": BNS 80, then BNS 115); a beating beside dowry keeps its place.
- **"घुसकर", "ghus kar"** (barged in) are read out before the triggers, so they don't find रिश्वत (घूस); "ghus ke paise", "ghuskhor" still do.
- **Died is not hit** (PR K): "मारा गया", "मारे गए", "mara gaya" (died, or was killed) are left out before the triggers are read (`DIED`), so "एक्सीडेंट में मेरे पिता मारे गए" is the accident topic, not मारपीट; but not when the question names the reader or "him", a part of the body or a weapon (`BEATEN`: मुझे, उसे, mujhe, usko, सिर पर, हाथ पर, munh par, चाकू, गोली, डंडे …): "मुझे सिर पर मारा गया", "मेरे भाई को चाकू मारा गया" are the passive of hitting, and so is "मारा जाता है", which `DIED` leaves alone. When someone "को" it was done to, it may be either: the question's other topics (dowry, custody, "chori ke shak me") and the beating, no higher than they score, so both are read ("दहेज के लिए मेरी बहन को मारा गया": BNS 80, then BNS 115); with no other topic, the beating ("mere bhai ko raste me rok kar mara gaya"); "मेरा बेटा मारा गया" alone finds none. Vehicles in `ROAD_VEHICLE` include gaadi and the plurals ("hit by two bikes"). "को" or "पर" alone isn't enough: "दहेज के लिए मेरी बहन को मारा गया" is a dowry death, "हाईवे पर एक्सीडेंट में मेरे पिता मारे गए" an accident, "हिरासत में मेरे भाई को मारा गया" a custody question.
- **The people of a vehicle** are no accident when they hurt someone: "hurt by the bus driver" is an assault (`NOT_PEOPLE` in `ROAD_HIT`); but "hit by a car driver while crossing the road" is an accident, unless the question tells of a quarrel ("hit by the auto driver after an argument": `FIGHT`), as is "truck ne mere papa ko maar diya" ("car wale ne mujhe maar diya", its driver, is not); "hit by a speeding red car", "hit by my neighbour's car", "hit by an over-speeding truck", "hit from behind by a truck" are accidents (up to three words before the vehicle, hyphens and apostrophes in them). **A vehicle as a place** is none either: "a man in the bus hit me", "people in the car hit me with rods" (a lookbehind for in, on, inside, into, from, of).
- **"file"** matches only file, files, filed in the FIR trigger: "filing a divorce case" is the divorce topic, not an FIR not registered.
- **A generic topic** (`generic`: मुकदमे की समय-सीमा) comes after every particular one, and its sections after theirs, with one place kept for its first section: "चेक बाउंस केस की समय सीमा" reads NI Act 138 and 142, then the Limitation Act's section 3; "दहेज का केस करने की मियाद" BNS 80, DPA 3, LA 3; "time limit to file FIR" only the FIR sections.
- **Whom:** the hitting rows' whom-or-where words include family members (भाई, बेटा, पत्नी …, bhai, beta …, son, brother, wife …), so "a man hit my son" is मारपीट; हथियार से हमला also takes hitting with a weapon ("he hit me with a stick", "the truck driver hit my brother with a rod").
- **The FIR topic** also takes "पुलिस … सुने / सुनता / सुनती" (and sun, sunegi, listening …), so the panel's follow-up "पुलिस न सुने तो क्या करें?" finds BNSS 173; not सुन alone, which begins सुनवाई (a bail hearing) and names (सुनील, Suneel).
- **Where a blow lands** includes the chest and the mouth, exact: "he kicked my chest" is मारपीट; "cheated" and "months" are not where a blow lands.
- **In the panel:** the topic's question is the first suggestion ("पुलिस FIR दर्ज न करे तो क्या करें?"), and no index hints are sent with a question a topic matched (`src/lib/ask-suggest.ts`, which imports the same table). Beside a topic, the index's questions are only about the topic's own sections, or a section the reader named by number, and family words (पति, सास, भाई, pati …) are left out of the words it looks up: "mere pati mujhe marte hai" had suggested "बीएनएस धारा 82 में सज़ा क्या है?" (bigamy, by its title's पति; the live audit, 2026-12-17).
- **The audit's rows** (2026-12-17):
  - **पति या ससुराल की क्रूरता** (was "ससुराल में क्रूरता"): the husband or his family (पति, सास, ससुर, देवर, जेठ, ननद, sasural, in-laws …) with a blow, harassment, taunts, abuse or throwing out → BNS 85, 86, DV Act 12, 18, then the next topic's first (BNS 115 for a beating, DPA 4 for dowry): `many: 6`. It comes before मारपीट, the DV Act's row and dowry (`over`), so "pati dahej ke liye marta hai" no longer leads with BNS 115 or reads BNS 80; its search leaves BNS 80 out (`skip`). Not when the husband is the one hurt ("मेरे पति को पुलिस ने मारा", "they beat my husband": `HUSBAND_HURT`), nor "hit by my husband's car". The Hindi forms of मार are whole words here: one letter away, "मारते" is "मांगते" ("ससुराल वाले दहेज मांगते हैं" is a dowry demand, DPA 4 first). A stranger's blow stays मारपीट.
  - **दहेज मृत्यु** (new) → BNS 80, BSA 118, BNS 85: dowry with a death, a suicide, burning, or a killing (`KILLED`, scored as मारपीट so "maar diya", which may be a blow, reads both); it reads "मर गई", "मारा गया" itself (`deaths`), which the other topics leave out, and comes before the cruelty row (`over`). **दहेज** without a death → DPA 4, 3, BNS 85.
  - **समझौता या राजीनामा** (new) → BNSS 359 (kept whole, its two tables of compoundable offences: `long: 10000`), 528, 360: समझौता, राजीनामा, compromise, settlement with a criminal-case word (केस, FIR, धारा, 498A, चोरी …), शमन or compoundable alone, or a case taken back (केस वापस, withdraw); not a civil matter with no crime word (CPC Order 23 is another thing), nor an agreement ("किराए का समझौता"). The offence the question names is read too (`refs`, `references()` in `retrieve.ts`): "498A" → the connector's search for "IPC 498A" → IPC 498A, then BNS 85; a bare number only with three digits or a letter, never an age, a year, a sum or a case number. The quashing row (FIR रद्द कराना) reads them too.
  - **किरायेदार से मकान खाली कराना** (new) → TPA 106, 111, 108, CPC 9, 26 (`many: 5`), before the land-grab row (its BNS 329): किरायेदार, tenant, evict, "मकान/दुकान … खाली", "किराया नहीं …".
  - **अग्रिम जमानत**: BNSS 482, 478, and no BNSS 480 from its search (`skip`).
- **Adding a row:** read the sections it names first; then `node scripts/export_mcp.mjs && cd ask && npm test`, which checks every id against the connector's data and the sample questions. The table is the site's own aid, not a statement of law, and the legal team can review it like the change lines.

## Follow-ups (`ask/src/retrieve.ts`, PR J)

The panel sends the last 4 turns with every question, and Gemini always read them; until PR J the sections were chosen from the new question alone, so "इसमें सज़ा कितनी है?" after the hitting question found no hurt section.

- **When:** a question that matches no topic of its own, or one that points back ("इसमें", "इस मामले", "उसे", "isme", "in this case", "him" …: `BACK`; not "use", an English verb now that English stays as typed), reads the conversation (`fromHistory`):
  1. the sections the last answer cited (its `[[id]]` markers, only well-formed ids; the connector answers only for real ones);
  2. the topic sections of the reader's latest earlier question;
  at most 4 (`MAX_HISTORY_SOURCES`), kept long like a topic's (`PER_TOPIC_SOURCE`).
- **A question that points back** reads them right after its own topics, before the page and the hints, which give way to it as they do to a topic: a follow-up asked on BNSS 14 is not about BNSS 14.
- **A question that matches no topic and doesn't point back** reads its page and hints first, then the conversation: "how can i use this" on BNS 80 reads BNS 80 first.
- **A new situation starts afresh:** a question with its own topic ("दहेज मांग रहे हैं") reads only its own, unless it points back (PR K):
  - it opens on a matter word (`BACK`: "इस मामले", "इसमें", "in this case" … in its first 4 words, `OPENING`), whatever its length: "इस मामले में पुलिस ने अभी तक कुछ नहीं किया, आगे मैं क्या करूं?";
  - or it has a matter word and is short (10 words at most, `SHORT`: "इस मामले में क्या उसे जमानत मिल सकती है?");
  - or it names the matter outright (`MATTER`: "इस मामले", "इस केस", "in this case") anywhere in 14 words or fewer (`MATTER_WORDS`): "क्या मेरे भाई को इस मामले में जमानत मिल सकती है?", where Hindi puts it after the subject;
  - or it has a pronoun (`PRONOUN`: उसे, उसकी, उन्हें, him, her …) and is very short (6 words at most, `SHORT_PRONOUN`: "क्या उसे जमानत मिलेगी?"); "my neighbour stole my bike, how do I report him?" is a new story.

  Then its own topic first, then the conversation's sections. A longer one tells its own story, where the same words point inside it ("मेरे पड़ोसी ने पहले मुझे गाली दी, इसके बाद लाठी से हमला किया …", "मेरे पति ने उसके घर पर दहेज के लिए …", "… what should I do in this situation?").
- **Nothing to point back at:** a first question, or a conversation with no section cited and no topic, isn't a follow-up, whatever its words: the panel's starter "इसमें सज़ा क्या है?" on a section's page reads that page and the hints.
- **The search** still runs on the reader's own words.
- Tested in `ask/test/ask.test.ts` ("a follow-up reads the conversation"), and live in the UAT ([UAT.md](UAT.md)).

## The panel (the site's side)

- **The box** (`src/components/AssistantPanel.astro`, `src/scripts/assistant.ts`, `src/styles/advocate.css`): the right pane's only card, filling its height (the drawer under 1280 px; the page's own cards are in the page, after its text, since PR H), a 17 px box of six lines that grows to about twelve; Enter sends, Shift+Enter makes a new line.
- **A conversation** (PR J, the user's ask of 2026-12-11, with a screenshot of an answer in a small scrolling box):
  - every answer is shown whole: the log has no height of its own and no scrollbar, and the pane (the right rail, the drawer, or the phone's `/` page) scrolls as one column;
  - after "पूछें" the question is scrolled to the top of the pane, and again when its answer comes if it is still in sight, so the answer reads from its start; a chat restored from `sessionStorage` comes back where the pane was;
  - once there is an answer the box continues the conversation: three lines, "आगे पूछें… जैसे: इसमें सज़ा कितनी है?", the empty box suggesting what usually comes next (इसमें सज़ा कितनी है? · क्या उसे जमानत मिलेगी? · पुलिस न सुने तो क्या करें? · कौन-से कागज़ संभालकर रखूं?), and on a desktop the focus back in it (not on touch screens, so the keyboard doesn't jump up), but only if the reader hasn't gone elsewhere meanwhile: not when another field has the focus (the topbar's search box) or text is selected;
  - a screen reader hears "उत्तर आ गया" when the answer comes, whether the question was sent with Enter or the पूछें button (the focus given back doesn't replace it);
  - "बातचीत मिटाएं" brings back the box of six lines, its first placeholder and its starters.
- **No introduction and no privacy line above the box** (removed on the user's word, 2026-12-11, desktop and phone): since PR T there is no notice before the first question either (the user's word, 2026-12-16): what goes to Google and what not to write is on `/privacy/#assistant` and `/about/#assistant`.
- **On phones, `/`** (`src/components/Landing.astro`, PR H): the panel is moved into the page under the site's counts and a big search box, not left in its drawer; on a wider screen it goes back to its pane. Without the script it stays in the drawer.
- **Typing:** the topbar box's Hindi, Hinglish and English typing, from the same code (`src/scripts/hinglish.ts` and `src/transliterate/`, [TRANSLITERATE.md](TRANSLITERATE.md): Roman words into Hindi as each ends, through the site's lists, Google's engine and the site's converter, with "did you mean" chips; on "पूछें" the last word is written before the question is sent; Backspace to undo, the shared "अ/A" switch; `src/scripts/suggest-data.ts`: one fetch of `/suggest.json` a page for both boxes).
- **Suggestions** (`src/lib/ask-suggest.ts`, tested by `src/lib/ask-suggest.test.ts` in the checks):
  - a phrase: the word or two being typed, completed with a title, term or phrase ("दहे" → दहेज मृत्यु); it replaces only those words;
  - a question: whole sentences about the best match, by its Act and kind ("दहेज मृत्यु की सज़ा क्या है?", "आईपीसी धारा 498क अब नए कानून में कौन-सी धारा है?"); a long title is named by its section;
  - starters in the empty box: about the page, then three common questions; after an answer, the follow-ups above;
  - in an English sentence (`isEnglishSentence`, [TRANSLITERATE.md](TRANSLITERATE.md)), only the English glossary's matches ("attempt to murder" → हत्या करने का प्रयत्न), never a Hindi completion of an English word read as Roman Hindi ("not" → नोट → बैंक नोट);
  - the list opens under the अ/A and पूछें row (the mic is an icon in the box's corner since PR T), in the page's flow, so the box, its text and पूछें stay in sight and clickable while it shows (PR J: it used to lie over the buttons); when it opens below what is in sight (after an answer the box sits at the bottom of the pane), the pane scrolls just enough to show it, the box staying in sight (`bringUp`, above a phone's keyboard too);
  - the list opens only for a box the reader is in: not while a question is being answered, not when the script gives the box the focus back after an answer, nor from an update that finishes after it, such as the suggestions' first load (the pane stays on the answer and "उत्तर आ गया" stays for a screen reader; the follow-ups show on a click or a key), and an update queued by the last keystroke is dropped when the question is sent;
  - ↑/↓ choose, Enter fills the box, Tab takes the first phrase, Esc closes.
- **What is sent:** the question with its numbers masked (`ask/src/mask.ts`, the same file the Worker uses), the page's path, up to 3 hints (the paths of the question's best matches in `/suggest.json`, so an English question reaches the statute's Hindi; none from a Hindi word of three letters or fewer, whose prefix finds too much: "मुज" found मुजरा) and the last 4 turns.
- **Answers:** `[[id]]` markers become links in the text, built with the DOM from `pieces()` (`ask/src/answer.ts`, tested with the Worker's tests); the cited sections are listed under it. `sections` mode shows its one-line reason. The green dot means an AI answer came back.
  - **Each section named once** (the live audit, 2026-12-17: "की धारा बीएनएस धारा 318", "आईपीसी धारा 420 आईपीसी धारा 420"): words right before a marker that already name its section become the link ("आईपीसी धारा 420 [[ipc/420]]" → आईपीसी + a link "धारा 420"; "IPC 420 [[ipc/420]]" → a link "IPC 420"; "धारा 173(4) [[bnss/173]]" → "बीएनएसएस धारा 173(4)"); "धारा [[bns/318]]" reads "धारा 318" after an Act's name ("भारतीय न्याय संहिता की"), the whole label without one ("चोरी की बीएनएस धारा 303"); a marker, or a run of them, standing alone at a sentence's or clause's end reads in brackets ("… दे सकते हैं (बीएनएसएस धारा 482)।"). "सुनें" reads the same words.
  - **Helplines** 15100, 1098, 1091 anywhere, 1930, 112, 181 beside a word for calling or a helpline in the same sentence, are `tel:` links; never a section's number ("धारा 112"), a year ("1930 में") or a case number ("15100/2024").
- **"सुनें":** the device's own Hindi voice (`speechSynthesis`), shown only where one exists; nothing leaves the device.
- **The mic:** an icon at the box's top right (`src/scripts/voice.ts`, shared with the topbar's box since PR T): the browser's speech recognition in Hindi (`SpeechRecognition`/`webkitSpeechRecognition`), shown only where there is one; Chrome sends the voice to Google, as `/privacy/#assistant` says. The browser asks for the microphone itself, once, on the first tap.
- **No notice before the first question** (the user's word, 2026-12-16, PR T; until then a one-time notice asked for an OK, `ask-consent`): a question goes at once. What is sent to Google, and not to write names, phone or Aadhaar numbers, is on `/privacy/#assistant` and `/about/#assistant`.
- **The address:** `ASK_URL` in `src/lib/site.mjs`; a build can point elsewhere with `PUBLIC_ASK_URL` (with `http://localhost:4321` in the Worker's `ALLOWED_ORIGINS`, as `.dev.vars` sets).

## The parts

| File | What |
|---|---|
| `ask/src/index.ts` | The Worker's entry: only the handler (a Worker's entry module may export nothing else) |
| `ask/src/ask.ts` | `handle()`: routes, CORS (`ALLOWED_ORIGINS`), the rate limit, `parse()`, `ask()`, the sections-only messages, the countries without AI |
| `ask/src/mcp.ts` | `callTool()`: one JSON-RPC `tools/call` POST to the connector (stateless, so no `initialize`), JSON or one server-sent event back; the reader's IP goes in `CF-Connecting-IP`, so the connector's limit stays per reader |
| `ask/src/retrieve.ts` | The sections: a matched topic's (up to 3, or its `many`; each cut to 6,000 characters, or its `long`), the sections the question names for a `refs` topic, the page, up to 2 hints, then search hits, at most 6, each cut to 3,000 |
| `ask/src/prompt.ts` | The rules, the question turn, the history (4 turns, 1,500 characters each) |
| `ask/src/gemini.ts` | `generate()`: `models/{model}:generateContent`, each model of `MODELS` in turn; Gemma gets the rules in the first turn (it takes no system instruction); a server error (500, 502, 503, 504) or a timeout is tried once more on the same model, 800 ms later; every failed attempt is logged as `{gemini, attempt, status, detail}` (Google's message, never the question), an empty answer as `{gemini, status, finish, block}` |
| `ask/src/links.ts` | `cite()`: `[[id]]` markers checked against the sections given (case aside), markdown dropped; a marker a bracket short (`[[bnss/173],`) or with a clause (`bnss/173(4)`) read as its section, never a bracket the text prints (`[भारत]`); ids written out ("(id: ipc/498A)") made markers or dropped; sentences about the prompt dropped |
| `ask/src/answer.ts` | `pieces()`: how an answer reads on the page (the site's script imports it): links named once, lone markers in brackets, helplines as `tel:` |
| `ask/src/mask.ts` | Phone numbers, emails, Aadhaar, PAN and any run of 9+ digits → "[हटाया]". The site's script uses it too, before a question leaves the page |
| `ask/wrangler.jsonc` | `advocate-ask` on workers.dev; `placement.region` `gcp:us-central1`; the service binding; the rate limit; `MODELS`, `ALLOWED_ORIGINS` |
| `ask/test/ask.test.ts` | `npm test`: connector and Gemini faked |
| `ask/test/smoke.mjs`, `ask/test/stub-gemini.mjs` | End to end through the real connector, locally with a stub Gemini, or live |
| `.github/workflows/deploy-ask.yml` | Deploys on a merge that touches `ask/`, then puts `GEMINI_API_KEY` from the repo secret on the Worker, and prints the models the key can call (`ask/scripts/check-models.mjs`): a warning for an id in `MODELS` that isn't among them |

## Settings

- **`MODELS`:** the models tried in order, from the free tier (`models.list` gives the ids; the deploy's log lists them and warns for a wrong one). A change is a one-line edit in `wrangler.jsonc` and a merge.
- **The key:** the repo secret `GEMINI_API_KEY`, from Google AI Studio (aistudio.google.com/apikey). The deploy puts it on the Worker. Without it, the Worker answers with the sections alone.
- **Paid tier:** turn billing on for the key's project in AI Studio. Limits rise, and Google no longer uses the questions to improve its products. No code changes.
- **Why `placement.region`:** in October 2026, developers in India reported Gemini answering "User location is not supported for the API use" to calls from some Cloudflare data centres in Asia. A placement hint runs the Worker next to a US Google Cloud region, so Gemini sees a supported location; the reader's own country still comes from `request.cf`.

## Trying it

```sh
cd ask && npm ci && npm test && npm run check
# Locally, through the real connector (needs build/mcp/data.txt: node scripts/export_mcp.mjs, and mcp/'s npm ci):
printf 'ALLOWED_ORIGINS=https://advocate.manzill.com,http://localhost:4321\nGEMINI_BASE=http://127.0.0.1:8799\nGEMINI_API_KEY=dev\n' > .dev.vars
node test/stub-gemini.mjs &        # a stand-in Gemini on :8799
npm run dev                          # advocate-ask and advocate-mcp together, on :8787
NO_PROXY=localhost,127.0.0.1 node test/smoke.mjs
# Live:
node test/smoke.mjs https://advocate-ask.manzill-surolia.workers.dev/ask
```

## When an answer fails

- **What the reader sees:** "AI सहायक अभी उत्तर नहीं दे पा रहा। ये धाराएं …": the matching sections, with links, and `reason` `error` (or `location`, `quota`, `blocked`) in the response.
- **Why:** each question logs one line, `{mode, reason, model, links, ms}`, and each failed Gemini attempt one more (above). Read them in the Cloudflare dashboard (Workers & Pages → advocate-ask → Logs; `observability` is on), with `npx wrangler tail advocate-ask` while it happens, or through the API (`POST /accounts/{id}/workers/observability/telemetry/query`, filter `$metadata.service` = `advocate-ask`).
- **Seen so far (2026-12-11):** one question in about 20 failed as `error` in 2.5 s, and the same question asked again was answered. That is how Gemini's free tier refuses when it is busy (503), so a server error now gets a second try. The deploy's first model list also showed that the second id in `MODELS`, `gemma-4`, didn't exist, so no fallback had ever answered; `MODELS` is now `gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemma-4-26b-a4b-it`, each with its own free quota.

## Limits

- **Gemini's free tier:** Google doesn't publish the daily cap. Developers report about 20–500 requests a day per project, depending on the model, reset at midnight Pacific time. AI Studio shows the project's own (Dashboard → Usage).
- **Cloudflare Free plan:** 100,000 requests a day for the whole account, and 10 ms of CPU a request. Waiting on the connector and Gemini isn't CPU; a question takes about 1–2 ms of it.
