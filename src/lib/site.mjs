// Site-wide constants shared by the pages and layouts.
export const SITE_NAME = 'नई–पुरानी धारा';

/** The act the landing page shows, and the first one in every list. Its overview's canonical URL is "/". */
export const LANDING_ACT = 'bnss';

/** Where each act's official Hindi text was downloaded from (see source/README.md). */
export const OFFICIAL_SOURCES = {
  bnss: 'https://bprd.mha.gov.in/page/new_criminal_laws',
  bns: 'https://bprd.mha.gov.in/page/new_criminal_laws',
  bsa: 'https://bprd.mha.gov.in/page/new_criminal_laws',
  crpc: 'https://crpf.mha.gov.in/writereaddata/images/pdf/crpc_1973_in_hindi.pdf',
  ipc: 'https://www.indiacode.nic.in/handle/123456789/4219',
  cpc: 'https://www.indiacode.nic.in/bitstream/123456789/2191/2/hH190805.pdf',
};

/** The MCP connector (mcp/, docs/MCP.md): the address AI assistants connect to. */
export const MCP_URL = 'https://advocate-mcp.manzill-surolia.workers.dev/mcp';

/** The public contact for readers and connector users: /connector/, /privacy/, and the Claude directory
 * listing's support contact. Not the owner's personal address. Empty, the pages say a contact is coming. */
export const SUPPORT_EMAIL = 'support@manzill.com';
