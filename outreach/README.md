# Outreach lists

Contact lists for telling advocates about the site. Not part of the site's build (Astro copies only `public/`), and the repo is private, so nothing here is published.

## jaipur-advocates.csv

Built by `python3 outreach/build.py` from the listings saved in `raw/` (second version, 2026-12-13).

| Source | What it gave |
|---|---|
| Advocates' and firms' own websites, threebestrated.in, legalserviceindia.com (`raw/own-sites.csv`) | 28 rows with address, practice areas and website |
| The Rajasthan High Court Bar Association's list of designated senior advocates (`raw/rhcba-senior.txt`) | 33 senior advocates |
| merajaipur.com/lawyers, pages 1–56 and 81 of 81 (`raw/mj-*.txt`) | the rest: name, phones, locality and pin code |

- Only numbers printed openly for people looking for a lawyer. Nothing behind a login or a "show number" button, no personal or leaked data.
- **Mobile** is the advocate's own number. **Forwarding number** (9152…) is a call-forwarding line a directory puts in front of the advocate: it takes calls only, never SMS or WhatsApp.
- **Numbers seen on 2+ sources** lists the numbers found on two independent sources. Every other number was seen once and is unchecked: MeraJaipur is a directory, and some of its entries are years old.
- Accountants, registration agents and shops that the directory files under "lawyers" are left out by name (`NOT_LAW` in `build.py`); a few may remain, and nobody on the list is checked against the Bar Council's roll.
- One row per person or firm: listings that share a mobile number are merged, and the other names are in Notes ("Also listed as").

### Gaps

- MeraJaipur pages 57–80 are not read yet (many of the later pages repeat earlier listings).
- The Bar Association's own Members Directory (rhcbajaipur.com) loads by script, and jaipur.idbf.in, freelaw.in and jaipuradvocates.com are blocked by this environment's network policy: they need the hosts allowed (Project settings → Cloud environment).
- LawRato, RestTheCase, AdvocateKhoj, Vidhikarya, IndiaMART, Lawzana, Sulekha and Justdial hide numbers behind a contact button, and Google Maps' terms forbid bulk collection (its Places API with the owner's key is the allowed route).
- The High Court Legal Services Committee's pro bono panel (about 147 Jaipur advocates, with mobiles) is left out: those numbers were published for people seeking free legal aid.

### Before sending anything

- Promotional SMS and calls in India fall under TRAI's commercial communication rules (TCCCPR 2018, the DND registry), and bulk WhatsApp messages to strangers get an account banned. A personal message naming the free site, a few at a time, is the lighter route.
