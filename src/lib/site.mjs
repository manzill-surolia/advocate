// Site-wide constants shared by the pages and layouts.
export const SITE_NAME = 'Advocate';

/** The front page's title (`/`; the user's ask, 2026-12-12). */
export const HOME_TITLE = 'Advocate Manzill | हिंदी में सभी धाराएं';

/** Other names the site goes by, for Google's site-name markup (WebSite.alternateName on `/`). The first
 * Hindi working title, नई–पुरानी धारा, stays here so it still finds the site. */
export const SITE_ALT_NAMES = ['advocate.manzill.com', 'Advocate Manzill', 'नई–पुरानी धारा'];

/** The front page's "मुख्य कानून" (src/components/Landing.astro): the Acts readers ask about most. */
export const MAJOR_ACTS = ['bns', 'bnss', 'bsa', 'ipc', 'crpc', 'iea', 'cpc', 'ndps', 'pocso', 'pwdva', 'dpa', 'mva', 'nia', 'scst', 'hma'];

/** Where each act's official Hindi text was downloaded from (see source/README.md). */
export const OFFICIAL_SOURCES = {
  bnss: 'https://bprd.mha.gov.in/page/new_criminal_laws',
  bns: 'https://bprd.mha.gov.in/page/new_criminal_laws',
  bsa: 'https://bprd.mha.gov.in/page/new_criminal_laws',
  crpc: 'https://crpf.mha.gov.in/writereaddata/images/pdf/crpc_1973_in_hindi.pdf',
  // The IPC's and the CPC's India Code addresses (indiacode.nic.in/handle/123456789/4219 and
  // …/bitstream/123456789/2191/2/hH190805.pdf) now open India Code's home page: left out until a working
  // address is known (src/lib/data.ts, DEAD_SOURCE; docs/GAPS.md).
};

/** The MCP connector (mcp/, docs/MCP.md): the address AI assistants connect to. */
export const MCP_URL = 'https://advocate-mcp.manzill-surolia.workers.dev/mcp';

/** The AI सहायक's Worker (ask/, docs/ASSISTANT.md): the right rail's box sends its questions here. A
 * build for trying it locally can point elsewhere with PUBLIC_ASK_URL. */
export const ASK_URL = 'https://advocate-ask.manzill-surolia.workers.dev/ask';

/** NALSA's free legal aid helpline (nalsa.gov.in), named by the assistant and the pamphlets. */
export const LEGAL_AID_HELPLINE = '15100';

/** The public contact for readers and connector users: /connector/, /privacy/, and the Claude directory
 * listing's support contact. Not the owner's personal address. Empty, the pages say a contact is coming. */
export const SUPPORT_EMAIL = 'support@manzill.com';

/** The special Acts (acts/*.json, from advocate1, विशेष अधिनियम): what they are, for their catalogue page. */
export const SPECIAL_NAME = 'विशेष अधिनियम';
export const SPECIAL_LEDE =
  'भारत के विशेष अधिनियमों की हर धारा का आधिकारिक हिंदी पाठ, एक धारा एक पृष्ठ पर, संशोधन टिप्पणियों और उल्लिखित धाराओं के लिंक के साथ।';

/** Every Act on the site (/acts/; the user's word, 2026-12-17: "सभी कानून देखें" had opened the special Acts alone). */
export const ALL_NAME = 'सभी कानून';
export const ALL_LEDE =
  'नए आपराधिक कानून (बीएनएस, बीएनएसएस, बीएसए), उनके पुराने रूप (आईपीसी, सीआरपीसी, साक्ष्य अधिनियम), सिविल प्रक्रिया संहिता और विशेष अधिनियम: हर धारा का आधिकारिक हिंदी पाठ, एक धारा एक पृष्ठ पर।';

/** Who publishes the site, for structured data. */
export const PUBLISHER = { name: 'Manzill', url: 'https://manzill.com/' };

export const DISCLAIMER_HI =
  'यह वेबसाइट केवल जानकारी के लिए है, कानूनी सलाह नहीं। किसी भी अंतर की स्थिति में भारत के राजपत्र में प्रकाशित आधिकारिक पाठ ही मान्य होगा।';
