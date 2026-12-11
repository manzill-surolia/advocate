// The MCP connector's 40 Acts, by the id its `search` takes as `act` and its pages use as their first
// path segment ("/bnss/" → "bnss"). The connector refuses an `act` it doesn't know, so a page's Act is
// passed on only when it is one of these. test/ask.test.ts checks the list against the connector's
// data (build/mcp/data.txt) in the checks.
export const ACTS = new Set(
  'arb arms bns bnss bsa cpc crpc dpa ea eca epa esa fssa gca gwa hma ibc ica iea ipc jj la mva mwpsca ndps nia pa pca pcma pdppa pmla poa pocso pwdva rega scst sma sra tpa uapa'.split(' '),
);

/** The Act whose home page this is ("/bnss/" → "bnss"), or undefined for any other page. */
export function homeAct(page?: string): string | undefined {
  const act = /^\/([a-z0-9]+)\/?$/.exec(page ?? '')?.[1];
  return act && ACTS.has(act) ? act : undefined;
}

/** A question about where an Act applies, whom it covers, when it began ("… किन मामलों पर लागू होता है?"). */
const REACH = /लागु|विस्तार|किन मामल|किस पर|किन पर|किस पे|apply|applies|applicable|extent|lagu/;

/** The sections that answer it: every Act's section 1 is its title, extent and commencement; the
 * procedure codes' section 4 says which law's offences they try. */
const SCOPE: Record<string, string[]> = { bnss: ['bnss/1', 'bnss/4'], crpc: ['crpc/1', 'crpc/4'] };

export function scopeIds(act: string, folded: string): string[] {
  return REACH.test(folded) ? (SCOPE[act] ?? [`${act}/1`]) : [];
}
