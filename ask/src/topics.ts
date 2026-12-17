// The situations readers ask about most, in their own words, and the sections each leads to. The
// Acts' text rarely uses everyday words ("शिकायत", "FIR", "तलाक", "चेक बाउंस"), so the connector's
// word search alone finds the wrong sections for them; a question that matches a topic gets the
// topic's sections first (src/retrieve.ts), and the panel suggests its question
// (src/lib/ask-suggest.ts). Shared by the Worker and the site's panel: keep it plain data.
//
// A row:
// - `when`: triggers. A trigger is a list of words, all of which must be in the question; a word is
//   alternatives joined by "|" (Hindi, Hinglish, English). A Hindi word matches a word of the question
//   that starts with it ("गिरफ्तार" → गिरफ्तारी), or, from five letters, one a letter away
//   ("शिकायत" → "शिक्यायत"); an English or Roman one matches itself with an ending ("complaint" →
//   complaints, "stab" → stabbed), never one letter away (`latinMatches`); one ending in "$" matches
//   itself only ("hit$"); a Roman word or number of three letters or less, or a Hindi word of two,
//   must match exactly ("fir", "ले"). Never a word every question has (नहीं, मेरी, पुलिस alone).
// - `phrases`: word order, where the words alone can't tell ("a truck hit me" from "my husband hit me
//   in the car").
// - `ids`: the connector's ids, the most useful first. A new-law section brings its old pair and
//   what changed with it, so the old law is rarely listed.
// - `search`: the statute's own words, sent to the connector's search in place of the reader's.
// - `question`: what the panel suggests when the topic matches.
//
// Every id is checked against the connector's data by test/ask.test.ts. Add a row only after reading
// the sections it names; docs/ASSISTANT.md, "Topics".

export interface Topic {
  name: string;
  when: string[][];
  /** Phrases whose word order says what happened ("a truck hit me", "hit by a bus"), each scoring
   * PHRASE, matched against the question in lower case. */
  phrases?: RegExp[];
  /** Weaker phrases, each scoring as a trigger of two words: as much as मारपीट, so a question that
   * reads both ways gets both topics' sections ("a car driven by a drunk man hit my brother"). */
  near?: RegExp[];
  /** Topics that, when they match too, bring this one's score down to theirs, and so come before it
   * (they come first in the table): "dahej ke liye meri behen ko maar diya" is a dowry death first. */
  under?: string[];
  /** A topic any more particular one comes before ("मुकदमे की समय-सीमा": the time limit for a cheque
   * bounce is the NI Act's, for an FIR none): it is listed after every other topic that matched. */
  generic?: boolean;
  ids: string[];
  /** The Act the search that tops up the topic's sections keeps to ("जमानत": the BNSS, not JJ 12's bail
   * of a child), when the best topic has one. */
  act?: string;
  /** The most this topic scores, for a topic that only narrows another (theft in a house → BNS 305): so
   * it never pushes a third topic's sections out ("गाड़ी चोरी का केस, जमानत" keeps the bail sections).
   * Leading another topic all the same (by `over`, or a higher score), it leaves its last place to it. */
  cap?: number;
  /** Sections the top-up search leaves out: a special case the question didn't name ("मेरा मोबाइल चोरी
   * हो गया": not BNS 305, theft in a house or vehicle, which the answer then led with). */
  skip?: string[];
  /** A question this topic never reads, whatever matched ("बालक की जमानत": a child who is the victim). */
  unless?: RegExp;
  /** Topics this one comes before when both match, its score raised above theirs: a husband who beats
   * his wife is cruelty first (BNS 85), not a stranger's blow (BNS 115) nor the DV Act alone. */
  over?: string[];
  /** How many sections this topic brings when it is the best (MAX_TOPIC_SOURCES otherwise, 3): the
   * cruelty topic's own four and the next topic's first (BNS 115 for a beating, DPA 4 for dowry). */
  many?: number;
  /** How much of each of its sections' text it keeps (PER_TOPIC_SOURCE otherwise, 6,000 characters):
   * BNSS 359's two tables of compoundable offences run to 9,000. */
  long?: number;
  /** Reads a death ("मर गई", "मारी गई") as its own: those words are left out for the other topics
   * (`DIED`), but a dowry death turns on them ("पति ने दहेज के लिए मारा, वह मर गई"). */
  deaths?: boolean;
  /** The sections the question names ("498A में समझौता", "IPC 323 me rajinama") are read too, through
   * the connector's search (ask/src/retrieve.ts, `references`): a settlement turns on the offence. */
  refs?: boolean;
  search: string;
  question: string;
}

const POLICE = 'पुलिस|पोलिस|थान|police|pulis|polis|thana|thane|दरोगा|daroga|sho';
const COMPLAINT = 'शिकायत|रिपोर्ट|रपट|मुकदमा|केस|shikayat|shikayt|report|riport|complaint|complain|case|mukadma';
const NOT_TAKEN = 'लिख|दर्ज|ले|सुन|likh|darj|register|registering|lodge|lodging|file$|files$|filed$|sun';
/** The Roman forms of मार that mean hitting, each a whole word ("$"): as prefixes or one letter away
 * they found "marital", "marijuana", "married" and "months", and as whole words alone they missed
 * "maar diya", "maarta hai". Not "mar" (मर गया, died), "marne" or "maarne" ("maarne ki dhamki"). */
const MAAR = 'maar$|maara$|maari$|maare$|maarta$|maarti$|maarte$|maarkar$|maaro$|mara$|mari$|mare$|marta$|marti$|marte$|markar$';
/** An attack, in the reader's words ("हमला किया", "सिर फोड़ दिया", "चाकू मार दिया"): with a weapon or
 * जानलेवा only, so "mar" (died, or "goli mar di") is safe here. */
const ATTACK = `हमला|हमले|मारा|मारी|मारे|मार$|फोड़|घोंप|hamla|hamle|${MAAR}|mar$|phod|fod|ghonp|attack|attacked|stab|stabbed`;
/** Hitting someone, in the reader's words ("मुझे मारा", "रोज़ मारता है", "थप्पड़ मारा", "पीटा"). Not "मार"
 * alone nor मारने ("मारने की धमकी"), nor "pita" (पिता). The Roman and English forms are whole words
 * ("$"), but "hitt" and "slap", which match only as prefixes ("hitting", "hitted", "slapped", "slaped";
 * not "sitting", "slipped"): as prefixes or one letter away the others found "kickbacks", "puncture",
 * "picked", "lunch". */
const HIT =
  `मारा|मारी|मारे|मारकर|मारता|मारती|मारते|पीट|थप्पड़|थप्पड|लात|घूंसा|घूँसा|मुक्का|${MAAR}|peet$|peeta$|peeti$|peete$|peetkar$|peetta$|peette$|thappad|thapad|laat$|laaten$|ghoonsa|ghusa$|mukka$|mukke$|hit$|hits$|hitt|slap|punch$|punches$|punched$|punching$|punchd$|kick$|kicks$|kicked$|kicking$|beat$|beats$|beaten$|beating$|beated$|thrash`;
/** Whom or where: the reader, someone close, a part of the body ("मुझे सिर पर मारा", "hit my son"). */
const WHOM =
  'मुझे|मुझको|हमें|हमको|उसे|उसको|भाई|बहन|बेटा|बेटे|बेटी|पिता|पापा|मां|माँ|पत्नी|पति|बच्चे|बच्चा|सिर|सर|हाथ|पैर|टांग|मुंह|मुँह|चेहरा|चेहरे|आंख|आँख|कान|पेट|पीठ|छाती|दांत|नाक|' +
  'mujhe|mujhko|hame|hume|humko|use|usko|bhai$|bhaiya$|behen$|bahan$|beta$|bete$|beti$|papa$|pita$|maa$|mummy$|pati$|patni$|bachche$|bacche$|baccha$|bachcha$|' +
  'sir|sar|haath|hath|pair|taang|munh|muh|chehra|chehre|aankh|ankh|kaan|pet|peeth|chhati|daant|naak|' +
  'me|him|her|son$|sons$|daughter$|brother$|sister$|father$|mother$|wife$|husband$|child$|children$|kid$|kids$|head|face|eye|ear|nose|hand|leg|stomach|chest$|mouth$|teeth';
/** A vehicle (Roman "car" and "bus" only: Devanagari कार and बस begin कारण and mean "enough"). */
const VEHICLE =
  'गाड़ी|गाडी|वाहन|ट्रक|बाइक|स्कूटर|स्कूटी|ट्रैक्टर|मोटरसाइकिल|gadi|gaadi|vehicle|truck|car|bus|bike|scooter|scooty|tractor|motorcycle';
/** What a vehicle does to someone: "ट्रक ने टक्कर मारी", "a truck knocked me down". Not "hit": a
 * vehicle and "hit" in one question are as often an assault in it ("my husband hit me in the car",
 * "the bus driver hit me"); `ROAD_HIT` reads the word order instead. */
const CRASH = 'टक्कर|ठोक|कुचल|takkar|thok|kuchal|knock|crash|collid|collision';
/** A vehicle that hit someone, by the word order: the vehicle right before "hit" ("a truck hit me", "a
 * bus suddenly hit my father", "car ne mujhe hit kiya"), or right after "hit by" ("hit by a speeding
 * bus"), and "hit and run"; not "my husband hit me in the car", "hit by my husband in the car", "the bus driver hit me". */
const ROAD_VEHICLE = '(?:cars?|bus|buses|trucks?|lorry|lorries|bikes?|motorbikes?|motorcycles?|scooters?|scooty|tractors?|vehicles?|jeeps?|vans?|tempos?|dumpers?|autos?|gadi|gaadi|gaadiyan|gadiyan)';
/** A quarrel: with one, a vehicle's driver who hit someone hit them himself. */
const FIGHT = '(?:argument|argued|arguing|quarrel|quarrelled|jhagda|jhagde|jhagra|ladai|abused|abusing|slapped|punched|beat|beaten)\\b';
/** A person, not his vehicle: "hit by my husband in the car" ("my neighbour's car" is the car). */
const PERSON = "(?:husband|wife|man|men|woman|women|boy|boys|guy|guys|people|person|father|mother|brother|sister|son|daughter|neighbour|neighbor|boss|policeman|goons?|relatives?|friend|landlord|someone|somebody)(?=\\s)(?!\\s+(?:driving|riding|on\\s+(?:a|an|the|his|her|their)\\s))";
/** Not the people of a vehicle: "hurt by the bus driver" is an assault. */
const NOT_PEOPLE = '(?!\\s+(?:driver|drivers|conductor|conductors|owner|owners|wala|wale|waala|waale|staff|mechanic|cleaner|helper|khalasi|passenger|passengers|keys?)\\b)';
const ROAD_HIT = [
  new RegExp(`(?<!\\b(?:in|on|inside|into|from|of)\\s+(?:(?:the|a|an|his|her|my|our|their|that|this)\\s+)?)\\b${ROAD_VEHICLE}\\s+(?:(?:being\\s+)?driven\\s+by\\s+(?:\\S+\\s+){1,4}?|(?:(?!${PERSON}|driver|drivers|wala|wale|conductor|owner)[\\w'’-]+\\s+){0,5}?)(?:hit|hits|knocked|ran\\s+over|run\\s+over|struck|rammed|crashed\\s+into|dashed)\\b`),
  // "hit by a car driver while crossing", "hit and killed by a truck", "hit by a rashly and negligently
  // driven truck" are accidents; "hit by my husband in the car" (a person before the vehicle: `PERSON`),
  // "hurt by the bus driver", "hit by the auto driver after an argument" (`FIGHT`) assaults.
  new RegExp(`\\b(?:hit|knocked(?:\\s+down)?|run\\s+over|ran\\s+over|struck|crushed)\\s+(?:\\S+\\s+){0,4}?by\\s+(?:(?!${PERSON})[\\w'’-]+\\s+){0,6}?${ROAD_VEHICLE}\\b(?!\\s+(?:driver|drivers|wala|wale|conductor|owner)\\b(?:\\s+\\S+){0,5}?\\s+${FIGHT})`),
  new RegExp(`\\b(?:injured|hurt)\\s+(?:from\\s+(?:the\\s+)?(?:behind|back|front|side)\\s+)?by\\s+(?:(?:a|an|the|one|some)\\s+)?(?:[\\w'’-]+\\s+){0,3}?${ROAD_VEHICLE}\\b${NOT_PEOPLE}`),
  new RegExp(`\\b${ROAD_VEHICLE}\\s+(?:wale\\s+)?ne\\s+(?:\\S+\\s+){0,2}?(?:hit|takkar|thok|kuchal)`),
  // "truck ne mere papa ko maar diya"; not "car wale ne …" (its driver).
  new RegExp(`\\b${ROAD_VEHICLE}\\s+ne\\s+(?:\\S+\\s+){0,6}?(?:maar|mar|maara|mara|maari|mari|maare|mare)\\b`),
  /\bhit(?:\s+|\s*-\s*)(?:and|n|&)(?:\s+|\s*-\s*)run\b/,
];
/** What it was done with. */
const WEAPON =
  'चाकू|छुरा|छुरी|गोली|बंदूक|कट्टा|तमंचा|पिस्तौल|तलवार|फरसा|लाठी|डंडा|डंडे|पत्थर|हथियार|रॉड|chaku|chaaku|chhura|chhuri|knife|knives|goli|bandook|banduk|gun|pistol|katta|tamancha|talwar|farsa|lathi|danda|dande|pathar|patthar|stone|stick$|sticks$|hathiyar|weapon|rod';

/** A killing, or a death: "maar diya", "मार डाला", "mara gaya". */
const KILLED = /(?<![\p{L}\p{M}])(?:मार|मारा|मारी|मारे|maar|mar|maara|mara|maari|mari|maare|mare)\s*(?:दिया|दी|दिए|डाला|डाली|डाले|गया|गई|गयी|गए|diya|di|diye|dala|daala|dali|daali|gaya|gayi|gai|gaye|gae)(?![\p{L}\p{M}])/iu;
const DOWRY = 'दहेज|dahej|dahez|dowry';
/** A dowry death in the reader's words: a death, a suicide, burning (BNS 80 is a death only). */
const DEATH =
  'मृत्यु|मौत|मर$|मरी$|मृत$|आत्महत्या|खुदकुशी|जलाकर|जला$|जलाया|फांसी|फंदा|mrityu|maut$|aatmhatya|atmahatya|khudkushi|jalakar|jala$|jalaya|death|deaths|died|dead$|killed|kill$|kills$|murder|burnt|burned|suicide|hanged';
/** The husband and his family (BNS 85: "पति या पति का नातेदार"): Roman "pati" and "saas" whole, not
 * patient or saasu-maa's cousins. Not a sister-in-law, who may be the reader's brother's wife. */
const KIN =
  'पति|ससुराल|सास|ससुर|जेठ|देवर|ननद|pati$|husband|husbands$|sasural|sasuraal|saas$|sasur|jeth$|devar$|dewar$|nanad$|inlaws|in-laws|mother-in-law|father-in-law';
/** Cruelty in the reader's words: a blow, harassment, abuse. The Hindi forms of मार whole ("$"): one
 * letter away, "मारते" is "मांगते" ("ससुराल वाले दहेज मांगते हैं" is a dowry demand, DPA 4 first). Not
 * निकाल alone: "पति के बैंक खाते से पैसे निकाल लिए" is no cruelty; being thrown out is `THROWN_OUT`. */
const CRUEL = `मारा$|मारी$|मारे$|मारकर$|मारता$|मारती$|मारते$|मारतीं$|मारतें$|${HIT.split('|').filter((w) => !w.startsWith('मार')).join('|')}|मारपीट|पिटाई|तंग|परेशान|ताने|ताना|क्रूर|प्रताड़|प्रताड|हिंसा|गाली|tang$|pareshan|pareshaan|taane$|tane$|harass|torture|cruel|abuse|abused|abusing|violence|violent|gaali$|gali$|maarpeet|marpeet|marpit|pitai`;
/** KIN as a regular expression, for phrases that need the husband or his family named. */
const KIN_NAMED = String.raw`(?:पति|ससुराल|सास|ससुर|जेठ|देवर|ननद|(?<![\p{L}\p{M}])(?:pati|husband|husbands|sasural|sasuraal|saas|sasur|jeth|devar|dewar|nanad|inlaws|in-laws|mother-in-law|father-in-law)(?![\p{L}\p{M}]))`;
/** A woman thrown out of the house: "घर से निकाल दिया", "मुझे निकाल दिया", "ghar se nikal diya", "threw me
 * out". */
const THROWN_OUT = String.raw`(?:(?:घर|मकान|ससुराल|ghar|makan|makaan|sasural)\s+(?:से|se)\s+(?:बाहर\s+|bahar\s+|baahar\s+)?(?:निकाल|निकला|निकल|nikal|nikaal|nikala)|(?:मुझे|मुझको|हमें|बहू\s+को|mujhe|mujhko|hame|bahu\s+ko)\s+(?:घर\s+से\s+|ghar\s+se\s+)?(?:बाहर\s+|bahar\s+)?(?:निकाल|nikal|nikaal)|thr[eo]wn?\s+(?:me\s+)?out|throw\s+me\s+out)`;
/** Told to leave it: "घर खाली करने को कहा", "घर छोड़कर जाने को कहते हैं", "asked me to leave the house". */
const TOLD_TO_LEAVE = String.raw`(?:(?:घर|मकान|ghar|makan|makaan)\s+(?:खाली|छोड़|छोड|khali|khaali|chhod|chod)|leave\s+the\s+(?:house|home))`;

/** The husband as the one hurt or threatened by someone else, not the one who hurt: someone ("ने", the
 * police, goons) acting on him in the same clause ("मेरे पति को पुलिस ने मारा", "पुलिस मेरे पति को उठा ले
 * गई", "pati ko kisi ne peeta"), a threat to kill him ("पति को मारने की धमकी"), or "they beat my
 * husband". Not "पति को शराब की लत है, रोज़ मारता है", "pati ko gussa aata hai to maarta hai": the
 * husband is the one who beats, "को" belongs to his drink or his temper. Never when the reader names
 * herself as the one hurt (मुझे, मुझसे, मेरे साथ, "beats me"; not a bare "me", which in Hinglish is में). */
const VICTIM = String.raw`(?:मुझे|मुझको|मुझपर|मुझ\s+पर|मुझसे|मुझ\s+से|मेरे\s+साथ|मेरे\s+संग|मेरी\s+पिटाई|(?<![\p{L}\p{M}])(?:mujhe|mujhko|mujhpe|mujhse|mujh\s+se|mere\s+saath|mere\s+sath)(?![\p{L}\p{M}])|\b(?:hit|hits|hitting|beat|beats|beating|slapped|slaps|kicked|kicks|harass\w*|abuses|abused|tortures|tortured|threatens|threatened|with|to)\s+me\b)`;
const AGENT = String.raw`(?:(?<![\p{L}\p{M}])(?:ने|ne|kisi|किसी|पुलिस|पोलिस|police|pulis|polis|दरोगा|daroga|गुंड|बदमाश|goons?|लोगों|logon)(?![\p{L}\p{M}])|गुंडों|गुंडे|बदमाशों)`;
/** What was done to him: not the habitual forms ("मारता", "maarte"), whose subject is the husband ("सास ने
 * पति को भड़काया और वो मारता है"). */
const HARM = String.raw`(?:मार|पीट|गिरफ्तार|गिरफ़्तार|पकड़|पकड|उठा|हमला|चोट|घायल|फंसा|फँसा|बंद|maar|mar|peet|pit|giraftar|arrest|pakad|utha|hamla|chot|ghayal|fansa|band)(?!त[ािीे]|t[aie](?![\p{L}\p{M}])|tt[aie])`;
const CLAUSE = String.raw`[^,।.?!\n]`;
const HUSBAND_HURT = new RegExp(
  String.raw`^(?![^]*${VICTIM})[^]*(?:` +
    // "मेरे पति को पुलिस ने मारा", "pati ko kisi ne peeta"
    String.raw`(?:पति|pati)\s+(?:को|ko)(?![\p{L}\p{M}])${CLAUSE}{0,40}?${AGENT}${CLAUSE}{0,30}?${HARM}` +
    // "पुलिस ने मेरे पति को मारा", "पुलिस मेरे पति को उठा ले गई"
    String.raw`|${AGENT}${CLAUSE}{0,40}?(?:पति|pati)\s+(?:को|ko)(?![\p{L}\p{M}])${CLAUSE}{0,30}?${HARM}` +
    // "पति को मारने की धमकी", "pati ko jaan se maarne ki dhamki"
    String.raw`|(?:पति|pati)\s+(?:को|ko)(?![\p{L}\p{M}])${CLAUSE}{0,30}?(?:धमकी|धमका|dhamki|dhamka|threat)` +
    String.raw`)|\b(?:hit|hits|beat|beats|beaten|attacked|slapped|kicked|arrested|harassed|threatened|took|picked\s+up)\s+(?:my\s+|her\s+)?husband|\bpolice\s+(?:\w+\s+){0,3}?(?:my|her)\s+husband`,
  'u',
);
/** A tenant or a landlord named outright ("किरायेदार", "मकान मालिक", "tenant", "landlord"). */
const TENANT_NAMED = String.raw`(?:किरायेदार|किराएदार|किरायदार|मकान[\s-]*मालिक|(?<![\p{L}\p{M}])(?:kirayedar|kirayedaar|kiraedar|kirayadar|kiraydar|tenants?|tenancy|landlord|landlady|makan\s*malik|makaan\s*malik)(?![\p{L}\p{M}]))`;
/** Old age, a senior citizen: the Maintenance and Welfare of Parents and Senior Citizens Act's. */
const OLD_AGE = String.raw`(?:बुजुर्ग|बुज़ुर्ग|वृद्ध|वरिष्ठ|बूढ़|बूढ|(?<![\p{L}\p{M}])(?:buzurg|bujurg|senior|elderly|old\s+age|budhe|boodhe|budha|boodha)(?![\p{L}\p{M}]))`;
/** What a house left empty or a hired vehicle is about, not a tenancy: a theft ("घर खाली था तब चोरी हो
 * गई"), a vehicle ("kiraye ki gaadi ka accident"), old age ("बेटा बहू घर खाली नहीं कर रहे, मैं बुजुर्ग
 * हूं"); the husband or his family, unless a tenant or a landlord is named ("ससुराल वाले किराया मांगते हैं
 * और घर खाली करने को कहते हैं" is the wife's right to live there). */
const NOT_TENANCY = new RegExp(
  String.raw`चोरी|चुरा|चोर(?![\p{L}\p{M}])|(?<![\p{L}\p{M}])(?:chori|chor|chura|churaya|theft|thief|thieves|stole|stolen|steal|burglary|burglar)(?![\p{L}\p{M}])` +
    String.raw`|गाड़ी|गाडी|वाहन|ट्रक|बाइक|स्कूटी|स्कूटर|टैक्सी|बीमा|(?<![\p{L}\p{M}])(?:gaadi|gadi|car|cars|bike|scooty|scooter|taxi|cab|truck|vehicle|insurance|accident)(?![\p{L}\p{M}])` +
    `|${OLD_AGE}|^(?![^]*${TENANT_NAMED})[^]*${KIN_NAMED}`,
  'iu',
);
/** A criminal case in the reader's words, for a settlement ("498A में समझौता", "chori ke case me
 * rajinama"): not "समझौता" alone, which is as often an agreement (किराए का समझौता). */
const CASE_WORDS =
  'केस|मुकदमा|मुकदमे|एफआईआर|धारा|अपराध|पुलिस|थाने|थाना|कोर्ट|अदालत|आईपीसी|बीएनएस|मारपीट|चोरी|धोखा|दहेज|रद्द|498|498a|498क|498ए|420|323|324|325|354|406|506|307|fir|case|cases$|mukadma|mukadme|dhara|section|offence|offense|crime|criminal|police|thana|court|ipc|bns|marpeet|chori|dhokha|fraud|cheating|dahej|dowry|quash';
/** A civil or family matter with no crime in it: a settlement of a suit (CPC Order 23), a divorce or a
 * maintenance case ("तलाक के केस में समझौता", "भरणपोषण केस में राजीनामा"), not a compounding. */
const CIVIL_ONLY =
  /^(?![^]*(?:fir|एफआईआर|पुलिस|police|थाने|thane|अपराध|crime|criminal|498|420|323|मारपीट|चोरी|धोखा|दहेज|dahej|dowry|ipc|bns|आईपीसी|बीएनएस|marpeet|chori))[^]*(?:जमीन|ज़मीन|मकान|प्लॉट|संपत्ति|बंटवारा|किराय|किराए|property|land|civil|सिविल|वसूली|loan|लोन|partition|tenant|zameen|jameen|makan|batwara|bantwara|तलाक|विवाह-विच्छेद|talaq|talak|divorce|भरणपोषण|भरण-पोषण|भरण\s+पोषण|गुजारा|गुज़ारा|bharan|gujara|guzara|maintenance|alimony)/u;
/** A cheque in the question: a cheque bounce is the NI Act's, compoundable by its own section 147. Not
 * the English verb "check". "138" alone is the NI Act's (the IPC's 138 is a soldier's insubordination). */
const CHEQUE = /चेक|cheque|(?<![\p{N}])138(?![\p{N}])|(?<![\p{L}\p{M}])chek(?![\p{L}\p{M}])|\bcheck\s*(?:bounce|bounced|bounse|dishono)|(?<![\p{L}\p{M}])(?:ni|एनआई)\s*act|एनआई\s*एक्ट|परक्राम्य/iu;

export const TOPICS: Topic[] = [
  {
    name: 'FIR दर्ज न होना',
    // [POLICE, सुने/सुनता …]: the panel's follow-up "पुलिस न सुने तो क्या करें?"; not सुन alone, which
    // begins सुनवाई (a hearing) and names (सुनील, Suneel).
    when: [['fir|एफआईआर|एफ़आईआर|ऍफ़आईआर'], ['प्रथम', 'इत्तिला|सूचना'], [COMPLAINT, NOT_TAKEN], [POLICE, COMPLAINT], [POLICE, 'सुने|सुनत|sun$|suna$|suni$|sune$|sunta$|sunti$|sunte$|sunega$|sunegi$|sunenge$|sunengi$|listen$|listens$|listening$|listened$'], ['zero|जीरो', 'fir|एफआईआर']],
    ids: ['bnss/173', 'bnss/175', 'bnss/174'],
    search: 'संज्ञेय मामलों में सूचना पुलिस थाने का भारसाधक अधिकारी',
    question: 'पुलिस FIR दर्ज न करे तो क्या करें?',
  },
  {
    name: 'अग्रिम जमानत',
    when: [['अग्रिम|agrim|anticipatory|advance', 'जमानत|ज़मानत|jamanat|zamanat|bail'], ['गिरफ्तारी|giraftari|arrest', 'आशंका|डर|dar|fear']],
    // Not BNSS 480 (regular bail in a non-bailable offence): its limits (death or life imprisonment …)
    // were brought into an anticipatory-bail answer as if they applied (the live audit, 2026-12-17).
    ids: ['bnss/482', 'bnss/478'],
    act: 'bnss',
    skip: ['bnss/480'],
    search: 'गिरफ्तारी की आशंका करने वाले व्यक्ति की जमानत',
    question: 'अग्रिम जमानत कैसे मिलती है?',
  },
  {
    // A child's bail is the JJ Act's (धारा 12), not the BNSS's: only where the words can mean nothing else
    // ("juvenile", "किशोर न्याय बोर्ड", "नाबालिग बेटे", "minor son"). Ages ("16 साल के बेटे") and bare child
    // words are left to the search: the four review rounds of PR U found every rule for them reading a
    // sentence, a date, a child victim or a child merely named as the accused (HANDOVER, the backlog).
    name: 'बालक की जमानत',
    when: [['juvenile|juveniles$', 'जमानत|ज़मानत|jamanat|zamanat|bail']],
    near: [
      /^(?=[^]*(?:जमानत|ज़मानत|jamanat|zamanat|bail))[^]*(?:किशोर न्याय|बाल न्यायालय|jj board|conflict with (?:the )?law|(?:नाबालिग|nabalig|naabalig)\s+(?:बेटे|बेटा|bete|beta)|minor\s+(?:son|accused))(?![\p{L}\p{M}])/u,
    ],
    ids: ['jj/12', 'jj/10'],
    act: 'jj',
    search: 'विधि का उल्लंघन करने वाले बालक की जमानत',
    question: 'नाबालिग बच्चे को जमानत कैसे मिलती है?',
  },
  {
    name: 'जमानत',
    when: [['जमानत|ज़मानत|jamanat|zamanat|bail']],
    ids: ['bnss/478', 'bnss/480', 'bnss/483'],
    act: 'bnss',
    search: 'जमानत जमानतीय अजमानतीय अपराध',
    question: 'जमानत कब और कैसे मिलती है?',
  },
  {
    name: 'महिला की रात में गिरफ्तारी',
    when: [['महिला|औरत|स्त्री|mahila|aurat|woman|women|lady', 'गिरफ्तार|giraftar|arrest', 'रात|सूर्यास्त|raat|rat|night|sunset']],
    ids: ['bnss/43', 'bnss/35'],
    search: 'महिला सूर्यास्त के पश्चात् गिरफ्तार',
    question: 'क्या किसी महिला को रात में गिरफ्तार किया जा सकता है?',
  },
  {
    name: 'गिरफ्तारी और उसके अधिकार',
    when: [['गिरफ्तार|गिरफतार|giraftar|giraftaar|arrest|arrested|हिरासत|hirasat|custody']],
    ids: ['bnss/35', 'bnss/47', 'bnss/58'],
    search: 'गिरफ्तारी के आधारों और जमानत के अधिकार की सूचना चौबीस घंटे',
    question: 'गिरफ्तारी पर मेरे क्या अधिकार हैं?',
  },
  {
    name: 'मुफ़्त वकील',
    when: [['मुफ्त|मुफ़्त|फ्री|निःशुल्क|सरकारी|muft|free|sarkari', 'वकील|अधिवक्ता|vakil|wakil|lawyer|advocate'], ['कानूनी|विधिक|kanooni|kanuni|legal', 'सहायता|मदद|sahayata|madad|aid|help']],
    ids: ['bnss/341'],
    search: 'अभियुक्त को राज्य के व्यय पर विधिक सहायता',
    question: 'मुफ़्त सरकारी वकील कैसे मिलता है?',
  },
  {
    // A husband or his family beating or harassing a woman, for dowry or not: cruelty (BNS 85, defined
    // in 86; the old IPC 498A), and the DV Act's protection; before a stranger's blow (मारपीट: BNS 115,
    // which comes after them for a beating) and the DV Act's row (the live audit of 2026-12-17: "pati
    // dahej ke liye marta hai" was answered from BNS 115 and 80, dowry death, and never 85). Not when
    // someone else did it to the husband ("मेरे पति को पुलिस ने मारा", "they beat my husband").
    name: 'पति या ससुराल की क्रूरता',
    when: [[KIN, CRUEL], ['क्रूरता|cruelty', KIN]],
    // Thrown out by the husband or his family ("पति ने घर से निकाल दिया"); told to leave alone is the
    // residence topic's ("ससुराल वालों ने घर खाली करने को कहा").
    phrases: [new RegExp(String.raw`^(?=[^]*${KIN_NAMED})[^]*${THROWN_OUT}`, 'iu')],
    // Nor a road accident in the husband's or his family's vehicle ("hit by my husband's car").
    unless: new RegExp(`${HUSBAND_HURT.source}|(?:husband|husbands|in-law|pati)(?:['’]s|\\s+ki|\\s+ke)\\s+(?:[\\w'’-]+\\s+)?${ROAD_VEHICLE}\\b`, 'u'),
    over: ['घरेलू हिंसा', 'मारपीट', 'दहेज', 'ससुराल के घर में रहने का अधिकार'],
    ids: ['bns/85', 'bns/86', 'pwdva/12', 'pwdva/18'],
    many: 6,
    // No death named: the search's BNS 80 (whose text speaks of cruelty too) is left out.
    skip: ['bns/80'],
    search: 'महिला के पति या पति के नातेदार द्वारा क्रूरता',
    question: 'पति या ससुराल वाले मारें या परेशान करें तो क्या करें?',
  },
  {
    // BNS 80 is a death only (the live audit: a beating for dowry was called "दहेज मृत्यु या गंभीर
    // क्रूरता"). "maar diya" may be a killing or a blow: scored as मारपीट is, so both are read.
    name: 'दहेज मृत्यु',
    when: [[DOWRY, DEATH]],
    deaths: true,
    // A death told beside a beating by the husband ("पति ने मारा, वह मर गई"): the death first.
    over: ['पति या ससुराल की क्रूरता'],
    near: [new RegExp(`^(?=[^]*(?:${DOWRY}))[^]*${KILLED.source}`, 'iu')],
    ids: ['bns/80', 'bsa/118', 'bns/85'],
    search: 'दहेज मृत्यु',
    question: 'दहेज के कारण मौत हो जाए तो क्या करें?',
  },
  {
    // Dowry asked for, given or taken (DPA 4, 3), and the harassment for it that is cruelty (BNS 85,
    // 86(ख)); no death named.
    name: 'दहेज',
    when: [[DOWRY]],
    ids: ['dpa/4', 'dpa/3', 'bns/85'],
    search: 'दहेज मांगने के लिए शास्ति दहेज देने या लेने',
    question: 'दहेज मांगने पर क्या कार्रवाई होती है?',
  },
  {
    name: 'घरेलू हिंसा',
    when: [['घरेलू|gharelu|domestic', 'हिंसा|hinsa|violence'], ['पति|pati|husband', 'मार|पीट|maar|mar|peet|beat|beats|hit']],
    unless: HUSBAND_HURT,
    ids: ['pwdva/12', 'pwdva/18', 'pwdva/19', 'pwdva/3'],
    search: 'घरेलू हिंसा संरक्षण आदेश मजिस्ट्रेट को आवेदन',
    question: 'घरेलू हिंसा होने पर कहाँ और कैसे आवेदन करें?',
  },
  {
    // A wife told to leave the house she shares with her husband or his family, or thrown out of it: her
    // right to live there (DV Act 17) and the Magistrate's residence order (19), then the application (12).
    // Not a tenant's house (the tenancy topic) nor an elder's (the next topic).
    name: 'ससुराल के घर में रहने का अधिकार',
    when: [['साझी|साझा|साझे|shared', 'गृहस्थी|घर|household|house|home']],
    phrases: [new RegExp(String.raw`^(?=[^]*${KIN_NAMED})[^]*(?:${THROWN_OUT}|${TOLD_TO_LEAVE})`, 'iu')],
    unless: new RegExp(String.raw`${OLD_AGE}|${TENANT_NAMED}`, 'iu'),
    ids: ['pwdva/17', 'pwdva/19', 'pwdva/12'],
    search: 'साझी गृहस्थी में निवास करने का अधिकार निवास आदेश',
    question: 'पति या ससुराल वाले घर से निकालें तो क्या करें?',
  },
  {
    name: 'माता-पिता और बुजुर्गों का भरणपोषण',
    when: [
      ['माता|पिता|मां|माँ|बाप|बुजुर्ग|बुज़ुर्ग|वरिष्ठ|parents|mata|pita|maa|baap|buzurg|bujurg|senior|elderly', 'भरण|खर्च|गुजारा|देखभाल|निकाल|bharan|kharcha|gujara|guzara|maintenance|care$|cares$|cared$|caring$|nikal'],
      // "बेटा बहू घर खाली नहीं कर रहे, मैं बुजुर्ग हूं"
      ['बुजुर्ग|बुज़ुर्ग|वरिष्ठ|वृद्ध|buzurg|bujurg|senior|elderly', 'घर|मकान|ghar$|makan|makaan|house|home', 'खाली|khali|khaali|vacate|evict'],
    ],
    ids: ['mwpsca/5', 'mwpsca/23', 'bnss/144'],
    search: 'वरिष्ठ नागरिक माता-पिता भरणपोषण के लिए आवेदन',
    question: 'बुजुर्ग माता-पिता बच्चों से खर्चा कैसे ले सकते हैं?',
  },
  {
    name: 'पत्नी और बच्चों का भरणपोषण',
    when: [['भरणपोषण|भरण-पोषण|गुजारा|गुज़ारा|खर्चा|bharan|gujara|guzara|kharcha|maintenance|alimony']],
    ids: ['bnss/144', 'hma/24', 'hma/25'],
    search: 'पत्नी संतान माता-पिता भरणपोषण के लिए आदेश',
    question: 'पत्नी और बच्चों को गुजारा भत्ता कैसे मिलता है?',
  },
  {
    name: 'तलाक',
    when: [['तलाक|talaq|talak|divorce|विवाह-विच्छेद']],
    ids: ['hma/13', 'hma/13B', 'hma/25'],
    search: 'विवाह-विच्छेद पारस्परिक सम्मति',
    question: 'तलाक किन कारणों से और कैसे मिलता है?',
  },
  {
    name: 'चेक बाउंस',
    when: [['चेक|cheque|check|chek', 'बाउंस|bounce|bounced|अनादर|वापस|return|returned|dishonour|dishonor'], ['138']],
    ids: ['nia/138', 'nia/142'],
    search: 'अपर्याप्त निधियों के कारण चेक का अनादरण',
    question: 'चेक बाउंस होने पर क्या करें?',
  },
  {
    name: 'धोखाधड़ी',
    when: [['धोखा|धोखाधड़ी|धोखाधडी|ठगी|ठग|dhokha|dhokhadhadi|thagi|thag|fraud|cheat|cheated|cheating|scam|420']],
    ids: ['bns/318', 'bns/319', 'bns/316'],
    search: 'छल बेईमानी से उत्प्रेरित',
    question: 'धोखाधड़ी होने पर कौन-सी धारा लगती है?',
  },
  {
    name: 'ऑनलाइन ठगी',
    when: [['ऑनलाइन|ओनलाइन|साइबर|online|cyber|upi|otp|ओटीपी|यूपीआई']],
    ids: ['bns/318', 'bns/319', 'bnss/173'],
    search: 'छल प्रतिरूपण द्वारा छल',
    question: 'ऑनलाइन ठगी होने पर क्या करें?',
  },
  {
    name: 'बिजली चोरी',
    when: [['बिजली|bijli|electricity|meter|मीटर', 'चोरी|chori|theft|छेड़छाड़|tamper']],
    ids: ['ea/135', 'ea/138'],
    search: 'बिजली की चोरी',
    question: 'बिजली चोरी का आरोप लगे तो क्या होता है?',
  },
  {
    name: 'झपटमारी',
    when: [['झपट|छीन|chheen|chhin|jhapat|snatch|snatched|snatching']],
    ids: ['bns/304', 'bns/303', 'bns/309'],
    search: 'झपटमारी',
    question: 'मोबाइल या चेन छीनने पर कौन-सी धारा लगती है?',
  },
  {
    // Theft by a household servant (BNS 306); before the place topic, which ties with it ("घर के नौकर ने
    // चोरी की" is 306, not 305). Whole words only (not नौकरी, a job; not लोक सेवक); an employee, staff or
    // worker is left to the search (the review rounds of PR U: "hotel staff stole my luggage" is no 306).
    name: 'नौकर द्वारा चोरी',
    when: [['चोरी|चुरा|chori|chura|theft|stolen|stole$|steal', 'नौकर$|नौकरों$|नौकरानी$|नौकरानियों$|कामवाली$|naukar$|naukaron$|naukrani$|kaamwali$|kamwali$|servant$|servants$|maid$|maids$|housemaid$|housemaids$']],
    ids: ['bns/306', 'bns/303', 'bnss/173'],
    act: 'bns',
    cap: 1,
    search: 'लिपिक या सेवक द्वारा चोरी',
    question: 'नौकर या कर्मचारी चोरी करे तो कौन-सी धारा लगती है?',
  },
  {
    // Theft in a house, a shop or a vehicle (BNS 305), when the question says so; before plain theft.
    name: 'घर या वाहन से चोरी',
    // The places whole words: "कार" is not कार्रवाई or कारण, "ghar" not gharelu, "shop" not shopping,
    // "दुकान" not दुकानदार (a shopkeeper's accusation is not a theft from a shop).
    when: [['चोरी|चुरा|चोर$|चोरों$|chori|chura|chor$|choron$|theft|thief|thieves$|stolen|stole$|steal', 'घर$|घरों$|मकान$|मकानों$|दुकान$|दुकानों$|गाड़ी$|गाडी$|गाड़ियां$|गाड़ियों$|वाहन$|वाहनों$|कार$|कारें$|कारों$|बाइक$|स्कूटी$|ghar$|gharon$|makan$|makaan$|dukan$|dukaan$|gadi$|gaadi$|gaddi$|vahan$|house$|houses$|home$|shop$|shops$|car$|cars$|vehicle$|vehicles$|bike$|bikes$|scooty$|scooter$']],
    ids: ['bns/305', 'bns/303', 'bnss/173'],
    act: 'bns',
    cap: 1,
    search: 'चोरी',
    question: 'घर या दुकान में चोरी हो जाए तो क्या करें?',
  },
  {
    name: 'चोरी',
    when: [['चोरी|चुरा|चोर$|चोरों$|chori|chura|chor$|choron$|theft|thief|thieves$|stolen|stole$|steal']],
    ids: ['bns/303', 'bnss/173', 'bns/304'],
    act: 'bns',
    skip: ['bns/305', 'bns/306', 'bns/307'],
    search: 'चोरी',
    question: 'चोरी होने पर क्या करें और सज़ा क्या है?',
  },
  {
    name: 'जानलेवा हमला',
    when: [
      ['जानलेवा|janleva|jaanleva|jaanlewa|janlewa'],
      ['जानलेवा|janleva|jaanleva|jaanlewa|janlewa', ATTACK],
      ['जान|jan|jaan', 'लेवा|leva|lewa'],
      ['जान|jan|jaan', 'मार|maar|mar', 'कोशिश|प्रयास|koshish|prayas|attempt'],
    ],
    ids: ['bns/109', 'bns/118', 'bns/117'],
    search: 'हत्या करने का प्रयत्न',
    question: 'जानलेवा हमला होने पर कौन-सी धारा लगती है?',
  },
  {
    name: 'हथियार से हमला',
    when: [[ATTACK, WEAPON], [HIT, WEAPON], ['गोली|goli', 'चला|chala|मार|maar|mar'], ['फायरिंग|फ़ायरिंग|firing$'], ['फायर|फ़ायर|fire', 'गोली|बंदूक|कट्टा|तमंचा|goli|bandook|banduk|gun|pistol|katta|tamancha']],
    ids: ['bns/118', 'bns/109', 'bns/115'],
    search: 'खतरनाक आयुधों या साधनों द्वारा स्वेच्छया उपहति',
    question: 'चाकू, लाठी या गोली से हमले पर कौन-सी धारा लगती है?',
  },
  {
    name: 'मारपीट',
    when: [['मारपीट|मार-पीट|पिटाई|चोट|हमला|हमले|marpeet|maarpeet|marpit|pitai|chot|hamla|hamle|assault|attack|attacked|beaten|hurt|injury|injured'], [HIT, WHOM]],
    // A dowry death, a death in custody: those first ("dahej ke liye meri behen ko maar diya"; `KILLED`).
    under: ['दहेज मृत्यु', 'दहेज', 'गिरफ्तारी और उसके अधिकार'],
    ids: ['bns/115', 'bns/117', 'bns/118'],
    search: 'स्वेच्छया उपहति कारित करना',
    question: 'मारपीट होने पर कौन-सी धारा लगती है?',
  },
  {
    name: 'धमकी',
    // "मारेंगे", "maar denge": a beating or a killing promised ("घर खाली करो वरना मारेंगे").
    when: [['धमकी|धमका|dhamki|dhamka|threat|threaten|threatened|threatening'], ['जान|jan|jaan', 'खतरा|ख़तरा|khatra|khatara|danger'], ['मारेंगे|मारेंगी|मारूंगा|मारूंगी|मार देंगे|maarenge$|marenge$|maarunga$|marunga$|maroonga$|maarungi$|marungi$']],
    // BNSS 126: the Executive Magistrate can bind the person over to keep the peace.
    ids: ['bns/351', 'bnss/126'],
    search: 'आपराधिक अभित्रास',
    question: 'जान से मारने की धमकी मिले तो क्या करें?',
  },
  {
    name: 'बदनामी',
    when: [['मानहानि|बदनाम|badnam|badnaam|defamation|defame|defamed']],
    ids: ['bns/356'],
    search: 'मानहानि',
    question: 'कोई बदनाम करे तो क्या करें?',
  },
  {
    name: 'बलात्कार',
    when: [['बलात्कार|बलात्संग|balatkar|rape|raped']],
    ids: ['bns/64', 'bns/63', 'bnss/184'],
    search: 'बलात्संग के लिए दंड',
    question: 'बलात्कार के मामले में क्या करें?',
  },
  {
    name: 'छेड़छाड़ और पीछा',
    when: [['छेड़|छेड|chhed|chhedchhad|molest|molested|molestation|eveteasing|harass|harassment|उत्पीड़न|utpidan'], ['पीछा|peecha|picha|stalk|stalking']],
    ids: ['bns/74', 'bns/75', 'bns/78', 'bns/79'],
    search: 'महिला की लज्जा भंग लैंगिक उत्पीड़न पीछा करना',
    question: 'छेड़छाड़ या पीछा करने पर कौन-सी धारा लगती है?',
  },
  {
    name: 'बच्चों से यौन अपराध',
    when: [['पॉक्सो|पोक्सो|pocso|poxo'], ['बच्च|बालक|बालिका|नाबालिग|लड़की|लडकी|bachch|bacch|bachi|nabalig|child|children|minor|girl', 'यौन|लैंगिक|गलत|बलात्कार|छेड़|छेड|yaun|sexual|rape|molest|abuse|touch']],
    ids: ['pocso/4', 'pocso/3', 'pocso/19'],
    search: 'प्रवेशन लैंगिक हमला बालक',
    question: 'बच्चे के साथ यौन अपराध हो तो क्या करें?',
  },
  {
    name: 'बाल विवाह',
    when: [['बाल|child|children|nabalig|नाबालिग', 'विवाह|शादी|shadi|shaadi|vivah|marriage']],
    ids: ['pcma/9', 'pcma/3', 'pcma/2'],
    search: 'बाल-विवाह',
    question: 'बाल विवाह पर क्या सज़ा है?',
  },
  {
    name: 'जाति के आधार पर अत्याचार',
    when: [['जाति|जातिसूचक|दलित|आदिवासी|jati|jaati|caste|dalit|adivasi|sc/st|scst|एससी/एसटी'], ['एससी|sc', 'एसटी|st']],
    ids: ['scst/3', 'scst/4', 'scst/18'],
    search: 'अत्याचार के अपराधों के लिए दंड',
    question: 'जाति के आधार पर अपमान या अत्याचार हो तो क्या करें?',
  },
  {
    name: 'सड़क दुर्घटना का मुआवज़ा',
    // A vehicle that struck the reader scores 3, above मारपीट's 2 for "टक्कर मारी … मुझे", and so does
    // a vehicle that hit someone by the word order ("a truck hit me", "hit by a bus": `ROAD_HIT`). A
    // vehicle and "hit" anywhere else is no accident ("my husband hit me in the car").
    when: [
      ['दुर्घटना|एक्सीडेंट|हादसा|accident|hadsa|haadsa'],
      ['मुआवज़ा|मुआवजा|muavza|muavja|compensation|claim', `${VEHICLE}|सड़क|road`],
      [VEHICLE, CRASH],
      [VEHICLE, CRASH, WHOM],
    ],
    phrases: ROAD_HIT,
    // A vehicle, "hit" and "by" in any order (as the live site read it): an accident or an assault, so
    // it ties with मारपीट and both are read.
    near: [new RegExp(`^(?=.*\\b${ROAD_VEHICLE}\\b)(?=.*\\bhit\\b|.*\\bhits\\b)(?=.*\\bby\\b)`)],
    ids: ['mva/166', 'mva/165', 'mva/140'],
    search: 'दावा अधिकरण प्रतिकर के लिए आवेदन',
    question: 'सड़क दुर्घटना में मुआवज़ा कैसे मिलता है?',
  },
  {
    name: 'काम पर चोट का मुआवज़ा',
    when: [['मजदूर|मज़दूर|कर्मचारी|श्रमिक|mazdoor|majdoor|worker|labour|labor|employee', 'चोट|दुर्घटना|मौत|मृत्यु|chot|accident|injury|death|died']],
    ids: ['eca/3'],
    search: 'प्रतिकर के लिए नियोजक का दायित्व',
    question: 'काम करते हुए चोट लगने पर मुआवज़ा कैसे मिलता है?',
  },
  {
    name: 'हत्या का प्रयत्न',
    when: [['हत्या|कत्ल|क़त्ल|जान|qatl|katl|jaan|jan|murder|kill', 'प्रयत्न|प्रयास|कोशिश|prayas|koshish|attempt|attempted']],
    ids: ['bns/109', 'bns/103'],
    search: 'हत्या करने का प्रयत्न',
    question: 'हत्या की कोशिश पर कौन-सी धारा लगती है?',
  },
  {
    name: 'हत्या',
    when: [['हत्या|कत्ल|क़त्ल|खून|qatl|katl|khoon|khun|murder|killed'], ['मार|maar', 'डाला|डाली|डाले|dala|daala|dali|daali']],
    ids: ['bns/103', 'bns/101', 'bns/105'],
    search: 'हत्या के लिए दंड',
    question: 'हत्या की सज़ा क्या है?',
  },
  {
    name: 'अपहरण',
    when: [['अपहरण|अगवा|apharan|agwa|kidnap|kidnapped|kidnapping|abduct|abducted']],
    ids: ['bns/137', 'bns/140'],
    search: 'व्यपहरण अपहरण',
    question: 'अपहरण होने पर कौन-सी धारा लगती है?',
  },
  {
    name: 'ज़मीन-मकान पर कब्ज़ा',
    when: [['जमीन|ज़मीन|मकान|प्लॉट|घर|संपत्ति|zameen|jameen|jamin|makan|plot|land|house|property|sampatti', 'कब्जा|कब्ज़ा|स्टे|रोक|विवाद|kabza|kabja|qabza|stay|injunction|dispute|vivad|occupy|occupied']],
    ids: ['cpc/order-39/rule-1', 'sra/6', 'bns/329'],
    search: 'अस्थायी व्यादेश स्थावर संपत्ति से बेकब्जा',
    question: 'ज़मीन पर कोई कब्ज़ा करे तो क्या करें?',
  },
  {
    name: 'रजिस्ट्री',
    when: [['रजिस्ट्री|रजिस्ट्रेशन|बैनामा|registry|registration|bainama|sale-deed|saledeed']],
    ids: ['rega/17', 'tpa/54'],
    search: 'दस्तावेजें जिनका रजिस्ट्रीकरण अनिवार्य है विक्रय',
    question: 'किन कागज़ों की रजिस्ट्री ज़रूरी है?',
  },
  {
    name: 'मुकदमे की समय-सीमा',
    when: [['समय-सीमा|समयसीमा|परिसीमा|मियाद|limitation|miyad|time-limit'], ['time|समय|samay', 'limit|सीमा|seema|sima', 'case|suit|claim|mukadma|मुकदमा|केस|दावा']],
    generic: true,
    ids: ['la/3'],
    search: 'परिसीमा द्वारा वर्जन',
    question: 'मुकदमा कितने समय के भीतर करना होता है?',
  },
  {
    name: 'नशीले पदार्थ',
    when: [['ड्रग|गांजा|अफीम|चरस|स्मैक|नशीले|नशा|एनडीपीएस|drug|drugs|ganja|afeem|charas|smack$|ndps|nasha']],
    ids: ['ndps/20', 'ndps/21', 'ndps/8'],
    search: 'स्वापक ओषधि कैनेबिस उल्लंघन के लिए दंड',
    question: 'नशीले पदार्थ रखने पर क्या सज़ा है?',
  },
  {
    name: 'हथियार',
    when: [['बंदूक|पिस्तौल|हथियार|कट्टा|रिवॉल्वर|bandook|banduk|pistol|hathiyar|katta|gun|weapon|revolver|arms']],
    ids: ['arms/3', 'arms/25'],
    search: 'अग्न्यायुधों के अर्जन और कब्जे के लिए अनुज्ञप्ति',
    question: 'बिना लाइसेंस हथियार रखने पर क्या सज़ा है?',
  },
  {
    name: 'रिश्वत',
    when: [['रिश्वत|घूस|rishwat|rishvat|ghoos|ghus$|ghuskhor|ghooskhor|bribe|bribery|corruption|भ्रष्टाचार']],
    ids: ['pca/7', 'pca/8'],
    search: 'लोक सेवक द्वारा परितोषण लिया जाना',
    question: 'रिश्वत मांगने पर क्या करें?',
  },
  {
    name: 'मिलावटी खाना',
    when: [['मिलावट|milawat|milavat|adulteration|adulterated']],
    ids: ['fssa/59'],
    search: 'असुरक्षित खाद्य के लिए दंड',
    question: 'खाने में मिलावट की शिकायत कैसे करें?',
  },
  {
    name: 'अपील',
    when: [['अपील|appeal']],
    ids: ['bnss/415', 'bnss/413'],
    search: 'दोषसिद्धि से अपील',
    question: 'सज़ा के ख़िलाफ़ अपील कैसे करें?',
  },
  {
    // A bounced cheque settled: every offence under the NI Act is compoundable (NI Act 147), whatever BNSS
    // 359's tables say; before the cheque-bounce row and the general settlement row (which leaves cheques
    // to this one).
    name: 'चेक बाउंस में समझौता',
    when: [
      ['चेक|cheque|chek', 'समझौता|समझौते|समझोता|राजीनामा|राज़ीनामा|samjhauta|samjhota|samjhaute|samjhote|rajinama|razinama|raazinama|compromise|compound|settlement|settle$|settled$|शमन|शमनीय'],
      ['check', 'bounce|bounced|bounse|dishonour|dishonor|dishonoured', 'समझौता|samjhauta|samjhota|rajinama|razinama|compromise|compound|settlement|settle$|settled$'],
      ['138', 'समझौता|समझौते|समझोता|राजीनामा|राज़ीनामा|samjhauta|samjhota|samjhaute|samjhote|rajinama|razinama|raazinama|compromise|compound|settlement|settle$|settled$|शमन|शमनीय'],
    ],
    over: ['चेक बाउंस'],
    ids: ['nia/147', 'nia/138'],
    act: 'nia',
    search: 'अपराध का शमनीय होना',
    question: 'चेक बाउंस केस में समझौता कैसे होता है?',
  },
  {
    // A settlement of a criminal case (the live audit, 2026-12-17: "498A में समझौता हो सकता है?" found the
    // Arbitration Act and the MV Act, leaked their ids and cited nothing). Only the offences in BNSS 359's
    // two tables can be compounded (some with the court's leave); for any other (BNS 85, the old 498A) a
    // settlement can at most lead the High Court to quash the case (BNSS 528), which it decides; a
    // prosecution is withdrawn only by the Public Prosecutor (BNSS 360). The offence the question names
    // is read too (`refs`). A civil suit's compromise (CPC Order 23) is not this: no civil word without a
    // criminal one.
    name: 'समझौता या राजीनामा',
    when: [
      ['शमन|शमनीय|compoundable|compounding'],
      ['समझौता|समझौते|समझोता|राजीनामा|राज़ीनामा|samjhauta|samjhota|samjhaute|samjhote|rajinama|razinama|raazinama|compromise|compound$|compounded$|settlement|settle$|settled$', CASE_WORDS],
      ['केस|मुकदमा|मुकदमे|एफआईआर|शिकायत|fir|case|mukadma|mukadme|complaint', 'वापस|wapas|vapas|vaapas|withdraw'],
    ],
    unless: new RegExp(`${CIVIL_ONLY.source}|${CHEQUE.source}`, 'iu'),
    ids: ['bnss/359', 'bnss/528', 'bnss/360'],
    many: 4,
    long: 10000,
    refs: true,
    act: 'bnss',
    search: 'अपराधों का शमन',
    question: 'किस केस में समझौता (राजीनामा) हो सकता है?',
  },
  {
    // A tenant who won't leave (the live audit, 2026-12-17: the landlord was sent to a magistrate): the
    // lease ends by notice (TPA 106, 111), the tenant must give the house back (108(q)), and the landlord
    // sues in the civil court (CPC 9, 26), or before the Rent Controller or Rent Tribunal where the
    // state's rent law applies (not on this site; the rules say so). Before a land-grab's row (BNS 329).
    name: 'किरायेदार से मकान खाली कराना',
    // Every trigger names a tenancy (a tenant, a landlord, the rent): "घर खाली था" and "घर खाली करो वरना
    // मारेंगे" are not one.
    when: [
      ['किरायेदार|किराएदार|किरायदार|किरायेदारों|किराएदारों|kirayedar|kirayedaar|kiraedar|kirayadar|kiraydar|tenant|tenancy|landlord|landlady'],
      ['मकान|घर|दुकान|कमरा|फ्लैट|makan|makaan|ghar$|dukan|dukaan|kamra|room|house|shop|flat$|premises', 'खाली|khali|khaali|vacate|vacating|evict', 'किराय|किराए|किराये|kiraya|kiraye|kiraaya|kiraye|rent$|rented$|rental$|tenant|landlord'],
      ['मकान|makan|makaan', 'मालिक|malik|maalik', 'खाली|khali|khaali|किराय|किराए|किराये|kiraya|kiraye'],
      ['किराया|किराये|किराए|kiraya|kiraye|kiraaya|rent$', 'नहीं|nahi|nahin|not$|na$', 'दे|देत|देता|देती|दिया|चुका|de$|deta$|deti$|dete$|diya$|pay|paid|paying'],
      ['किराया|किराये|किराए|kiraya|kiraye|kiraaya|rent$', 'बकाया|baki|baaki|arrears|unpaid|due$|dues$'],
    ],
    unless: NOT_TENANCY,
    // A threat or a beating in a tenancy dispute keeps a place beside the tenancy's sections: two words
    // at most, as much as such a topic scores.
    cap: 2,
    over: ['ज़मीन-मकान पर कब्ज़ा'],
    ids: ['tpa/106', 'tpa/111', 'tpa/108', 'cpc/9', 'cpc/26'],
    many: 5,
    search: 'पट्टे का पर्यवसान सूचना पट्टेदार कब्जा',
    question: 'किरायेदार मकान खाली न करे तो क्या करें?',
  },
  {
    name: 'FIR रद्द कराना',
    when: [['रद्द|खारिज|quash|cancel', 'fir|एफआईआर|केस|मुकदमा|case']],
    ids: ['bnss/528'],
    refs: true,
    search: 'उच्च न्यायालय की अन्तर्निहित शक्तियों की व्यावृत्ति',
    question: 'झूठी FIR रद्द कैसे होती है?',
  },
  {
    // A remand (BNSS 187: custody beyond 24 hours). How long police custody lasts in other words is left to
    // the search and the arrest topic (the review rounds of PR U: every rule for it caught a beating, a
    // death, bail or a child's custody; HANDOVER, the backlog).
    name: 'पुलिस हिरासत',
    when: [['रिमांड|remand']],
    ids: ['bnss/187', 'bnss/58'],
    act: 'bnss',
    search: 'चौबीस घंटे के भीतर अन्वेषण अभिरक्षा',
    question: 'पुलिस हिरासत (रिमांड) कितने दिन की हो सकती है?',
  },
  {
    name: 'बच्चे की कस्टडी',
    when: [['कस्टडी|संरक्षक|custody|guardian|guardianship']],
    // Police or judicial custody is not a child's ("पुलिस कस्टडी कितने दिन की होती है").
    unless: /(?:पुलिस|पोलिस|न्यायिक|police|pulis|judicial)\s+(?:की\s+|ki\s+)?(?:कस्टडी|custody|हिरासत|hirasat)/u,
    ids: ['gwa/7', 'gwa/17', 'hma/26'],
    act: 'gwa',
    search: 'संरक्षकता के बारे में न्यायालय की आदेश करने की शक्ति',
    question: 'बच्चे की कस्टडी किसे मिलती है?',
  },
];

// ---------------------------------------------------------------------------------------------
// Matching.

/** A word as matching compares it: lower case, no nukta, no anusvara or candrabindu, no halant,
 * long ई and ऊ as short. Loose on purpose: readers type "शिक्यायत", "नही", "गिरफतार". */
export function fold(word: string): string {
  return word
    .normalize('NFC')
    .toLowerCase()
    .replace(/[‌‍़ंँ्]/g, '')
    .replace(/ी/g, 'ि')
    .replace(/ू/g, 'ु')
    .replace(/ई/g, 'इ')
    .replace(/ऊ/g, 'उ');
}

/** The question's words, folded; a word with "-" or "/" also as its parts ("बाल-विवाह", "sc/st"). */
const tokens = (text: string) =>
  (text.normalize('NFC').match(/[\p{L}\p{M}\p{N}/-]+/gu) ?? [])
    .flatMap((w) => (/[-/]/.test(w) ? [w, ...w.split(/[-/]+/)] : [w]))
    .map(fold)
    .filter(Boolean);

/** At most one letter added, dropped or changed. */
function nearby(a: string, b: string): boolean {
  const x = [...a];
  const y = [...b];
  if (Math.abs(x.length - y.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < x.length && j < y.length) {
    if (x[i] === y[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (x.length > y.length) i++;
    else if (y.length > x.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (x.length - i) + (y.length - j) <= 1;
}

/** English words that begin with a trigger word but are another word ("patient" is not pati, "policy"
 * is not police, "career" is not care): found by matching every trigger against the 25,000 commonest
 * English words and reading each match (docs/ASSISTANT.md, "Topics"). */
const NOT_A_TRIGGER = new Set<string>(
  (
    // Names and places
    'casey bailey beatles beatrice beatty hathaway gujarat goliath levant armstrong dalai hamlet ' +
    // pati, police, polis, free, check, bail, steal, stab
    'patient patients patience patiently patio policies polish polished polishing freedom freedoms freeze ' +
    'freezes freezing freezer freeman freestyle freelance freeway checkout checklist checkpoint checkpoints ' +
    'bouncer bailout stealth stable stables stability stabilize stabilized stabilizing stabilization stoner ' +
    // Where a blow lands: head, face, hand
    'heading headed headquarters headquartered headline headlines headache headaches header headers ' +
    'headphone headphones headset headlights headmaster facebook facet facets handle handles handled ' +
    'handling handler handlers handed handedly handing handsome handful handy handbook handmade handicap ' +
    'handicapped handwriting handwritten handbag handbags handheld handshake handgun handcuffs handkerchief ' +
    'handouts ' +
    // fire, night, tang, seema, suit, child, minor, girl, sexual, touch, shadi
    'fireworks firefighter firefighters fireplace firefox firewall fireman firemen fireball firewood firefly ' +
    'nightmare nightmares nightingale tangible tango tangled tangent seemed seemingly seeming suitable ' +
    'suitably suitability suitcase suite suites suited childish childbirth childcare minority minorities ' +
    'girlfriend girlfriends girly sexuality touchdown touchdowns touchy shading ' +
    // road, knock, labor, plot, land, house, occupy
    'roadmap knockout laboratory laboratories plotting plotted landing landings landscape landscapes ' +
    'landscaping landmark landmarks landslide landfill lander housewife housewives housekeeper housekeeping ' +
    'occupational casing casting castor castillo'
  ).split(/\s+/),
);
const LATIN = /^[a-z0-9/]+$/;

/** An English or Roman word of four letters or more: any word it starts, with its endings ("complaints",
 * "harassment", "cybercrime", "fraudster"; "likhi", "dhamkaya", "bachche", "pareshani"), but those of
 * `NOT_A_TRIGGER`; a last vowel may change before an ending ("injury" → injured, "divorce" →
 * divorcing, "defame" → defamatory, "dhokha" → dhokhe, "hadsa" → hadse). Never one letter away: in
 * English that finds other words ("chest" for "cheat", "punishment" for "pulis", "right" for "night"). */
function latinMatches(alt: string, token: string): boolean {
  if (NOT_A_TRIGGER.has(token)) return false;
  if (token.startsWith(alt)) return true;
  // "file" → filing, "lodge" → lodging: a final "e" dropped before "ing".
  if (alt.endsWith('e') && /^(ing|ings)$/.test(token.slice(alt.length - 1)) && token.startsWith(alt.slice(0, -1))) return true;
  if (alt.length < 5 || !/[aey]$/.test(alt)) return false;
  const stem = alt.slice(0, -1);
  return token.length > stem.length && token.startsWith(stem) && /[aeiou]/.test(token[stem.length]!);
}

export function wordMatches(alternatives: string[], token: string): boolean {
  return alternatives.some((alt) => {
    // "hit$": this word only.
    if (alt.endsWith('$')) return token === alt.slice(0, -1);
    const n = [...alt].length;
    // An English or Roman word: of three letters or less, itself only ("fir", "sc/st"); longer, as
    // `latinMatches` reads it.
    if (LATIN.test(alt)) return n <= 3 ? token === alt : latinMatches(alt, token);
    // A Hindi word of two letters or less, itself only ("ले"); longer, any word it starts
    // ("गिरफ्तार" → गिरफ्तारी), or from five letters one a letter away, at the whole word or at the
    // start of a longer one ("शिकायत" → "शिक्यायत").
    if (n <= 2) return token === alt;
    if (token.startsWith(alt)) return true;
    return n >= 5 && (nearby(token, alt) || nearby([...token].slice(0, n).join(''), alt) || nearby([...token].slice(0, n + 1).join(''), alt));
  });
}

/** "मारा गया", "मारे गए", "mara gaya": died or was killed, not hit ("एक्सीडेंट में मेरे पिता मारे गए" is an
 * accident, not मारपीट): left out before the triggers are read, unless the question names who was hit
 * or where (`BEATEN`): "मुझे सिर पर मारा गया", "मेरे भाई को चाकू मारा गया" are the passive of hitting, and
 * so is "मारा जाता है" (beaten every day), which this leaves alone. */
const DIED =
  /(?<![\p{L}\p{M}])(?:मारा|मारी|मारे|मर|maara|maari|maare|mara|mari|mare|mar)\s+(?:गया|गई|गयी|गए|गये|gaya|gayi|gai|gaye|gae|gya|gyi|gye)(?![\p{L}\p{M}])/giu;
/** The reader or "him" hit, a part of the body hit, or a weapon: with one of these, "मारा गया" is "was beaten" or "was
 * attacked". Not "को" or "पर" alone: "दहेज के लिए मेरी बहन को मारा गया", "हाईवे पर एक्सीडेंट में मेरे पिता
 * मारे गए", "हिरासत में मेरे भाई को मारा गया" are deaths, read with their own topics. */
const BEATEN = new RegExp(
  `(?<![\\p{L}\\p{M}])(?:मुझे|मुझको|हमें|हमको|उसे|उसको|उन्हें|उनको|mujhe|mujhko|hame|hamein|humein|hume|use|usko|unhe|unhen|unko|(?:सिर|हाथ|पीठ|पैर|टांग|चेहरे|चेहरा|मुंह|मुँह|आंख|आँख|कान|पेट|छाती|गाल|sir|sar|hath|haath|peeth|pith|pair|taang|chehre|chehra|munh|muh|mooh|aankh|ankh|kaan|pet|chhati|gaal)\\s+(?:पर|पे|par|pe|per)|${WEAPON.replace(/\$/g, '')})(?![\\p{L}\\p{M}])`,
  'iu',
);

/** "घुसकर", "ghus kar": barged in, not a bribe (घूस). */
const BARGED = /(?<![\p{L}\p{M}])(?:घुसकर|घुस\s+कर|घुस\s+आए|घुस\s+आये|ghuskar|ghus\s+kar|ghus\s+kr|ghus\s+aaye|ghus\s+aaya|ghus\s+aye|ghus\s+gaye|ghus\s+gaya|ghus\s+gye)(?![\p{L}\p{M}])/giu;

/** What a matching phrase scores: as much as a trigger of three words. */
const PHRASE = 3;
/** What a near phrase scores. */
const NEAR = 2;

const prepared = TOPICS.map((topic) => ({ topic, when: topic.when.map((trigger) => trigger.map((word) => word.split('|').map(fold))) }));

/** The topics a question matches, the best first: the one whose matching trigger has the most words,
 * each with that number. */
export function scoredTopics(text: string): { topic: Topic; score: number }[] {
  const nfc = text.normalize('NFC').replace(BARGED, ' ');
  // "मारा गया" without the reader, a part of the body or a weapon is a death, read with its own topic
  // (dowry, an accident, custody); with none, and someone "को" it was done to, a beating ("mere bhai ko
  // raste me rok kar mara gaya").
  if (!BEATEN.test(nfc) && DIED.test(nfc)) {
    DIED.lastIndex = 0;
    const without = scoreText(nfc.replace(DIED, ' '));
    // A topic that reads the death itself (a dowry death) keeps it.
    const own = scoreText(nfc).filter((t) => t.topic.deaths && !without.some((w) => w.topic === t.topic));
    const died = [...own, ...without].sort(order);
    // "मेरा बेटा मारा गया" (no "को"): died, and no topic says more.
    if (!/(?<![\p{L}\p{M}])(?:को|ko)(?![\p{L}\p{M}])/iu.test(nfc)) return died;
    // With "को" it may be either: the topics the question has without it ("chori ke shak me", "दहेज के
    // लिए", "हिरासत में") and the beating, no higher than they score, so both are read.
    if (died.length) {
      const cap = Math.max(...died.map((d) => d.score));
      const names = new Set(died.map((d) => d.topic.name));
      return scoreText(nfc)
        .map((t) => (names.has(t.topic.name) ? t : { ...t, score: Math.min(t.score, cap) }))
        .sort(order);
    }
  }
  return scoreText(nfc);
}

/** Particular topics before a generic one, then the best score, then the table's order. */
const order = (a: { topic: Topic; score: number }, b: { topic: Topic; score: number }) =>
  Number(!!a.topic.generic) - Number(!!b.topic.generic) || b.score - a.score || TOPICS.indexOf(a.topic) - TOPICS.indexOf(b.topic);

function scoreText(nfc: string): { topic: Topic; score: number }[] {
  const words = tokens(nfc);
  if (!words.length) return [];
  const lower = nfc.toLowerCase();
  const scored: { topic: Topic; score: number; order: number }[] = [];
  prepared.forEach(({ topic, when }, order) => {
    if (topic.unless?.test(lower)) return;
    let score = 0;
    for (const trigger of when) {
      if (trigger.every((alternatives) => words.some((token) => wordMatches(alternatives, token)))) score = Math.max(score, trigger.length);
    }
    if (topic.phrases?.some((re) => re.test(lower))) score = Math.max(score, PHRASE);
    if (topic.near?.some((re) => re.test(lower))) score = Math.max(score, NEAR);
    if (topic.cap) score = Math.min(score, topic.cap);
    if (score) scored.push({ topic, score, order });
  });
  // Only for a killing ("maar diya", "मार डाला", "mara gaya"): "my husband beat me, I want dahej back"
  // is a beating.
  for (const s of KILLED.test(nfc) ? scored : []) {
    const over = scored.filter((o) => s.topic.under?.includes(o.topic.name));
    if (over.length) s.score = Math.min(s.score, Math.max(...over.map((o) => o.score)));
  }
  // A topic that comes before others when both match ("पति दहेज के लिए मारता है": cruelty before मारपीट,
  // the DV Act's row and dowry), in the table's order, so a chain holds (a dowry death over cruelty).
  for (const s of scored) {
    const below = scored.filter((o) => s.topic.over?.includes(o.topic.name));
    if (below.length) s.score = Math.max(s.score, Math.max(...below.map((o) => o.score)) + 1);
  }
  return scored
    .sort((a, b) => Number(!!a.topic.generic) - Number(!!b.topic.generic) || b.score - a.score || a.order - b.order)
    .map(({ topic, score }) => ({ topic, score }));
}

/** The topics a question matches, the best first. */
export const topicsFor = (text: string): Topic[] => scoredTopics(text).map((s) => s.topic);

/** The sections for a question's topics, at most `max`: the best topic's first, then each next
 * topic's first, and so on. A topic that matched more of the question's words than any other
 * (`scores`: "जान लेवा हमला" over "हमला") gives all its sections first. */
export function topicIds(topics: Topic[], max: number, scores: number[] = []): string[] {
  // A generic topic's sections come after every particular one's ("चेक बाउंस केस की समय सीमा": NI Act 138
  // and 142, then the Limitation Act).
  // One place is kept for the generic topic's first section ("दहेज का केस करने की मियाद": BNS 80, DPA 3,
  // then LA 3).
  if (topics.some((t) => t.generic) && topics.some((t) => !t.generic)) {
    const generic = topics.filter((t) => t.generic).flatMap((t) => t.ids);
    const out = topicIds(topics.filter((t) => !t.generic), max - 1, scores.filter((_, i) => !topics[i]!.generic));
    for (const id of generic) if (out.length < max && !out.includes(id)) out.push(id);
    return out;
  }
  const out: string[] = [];
  if (topics.length > 1 && (scores[0] ?? 0) > (scores[1] ?? 0)) {
    // A capped topic leaves its last place to the next one ("मकान मालिक घर खाली करने के लिए धमकी दे रहा है":
    // the tenancy's sections, then BNS 351).
    for (const id of topics[0]!.ids.slice(0, topics[0]!.cap ? max - 1 : max)) out.push(id);
    for (const id of topicIds(topics.slice(1), max)) if (out.length < max && !out.includes(id)) out.push(id);
    return out;
  }
  const longest = Math.max(0, ...topics.map((t) => t.ids.length));
  for (let k = 0; k < longest && out.length < max; k++) {
    for (const topic of topics) {
      const id = topic.ids[k];
      if (id && !out.includes(id)) out.push(id);
      if (out.length >= max) break;
    }
  }
  return out;
}
