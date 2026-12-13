# Outreach lists

Contact lists for telling advocates about the site. Not part of the site's build (Astro copies only `public/`), and the repo is private, so nothing here is published.

## jaipur-advocates.csv

Built by `python3 outreach/build.py` from the listings saved in `raw/` and `sources/` (third version, 2026-12-13): 21,702 rows, 21,512 with a mobile of their own, 1,071 with a number seen on two or more sources.

| Source | What it gave |
|---|---|
| Advocates' and firms' own websites, threebestrated.in, legalserviceindia.com (`raw/own-sites.csv`) | 28 rows with address, practice areas and website |
| The Rajasthan High Court Bar Association's list of designated senior advocates (`raw/rhcba-senior.txt`) | 33 senior advocates |
| merajaipur.com/lawyers, pages 1–56 and 81 of 81 (`raw/mj-*.txt`) | 1,221 rows: name, phones, locality and pin code |
| freelaw.in's Jaipur pages (`sources/freelaw-jaipur.csv`) | 167 listings the advocates opted into, with their courts |
| jaipuradvocates.com (`sources/jaipuradvocates.csv`) | 524 entries of an old directory: numbers may be out of date |
| The Bar Association's Members Directory (`sources/rhcba-members.csv`) | 20,940 members with a valid mobile, of 23,004; name (surname first) and enrolment number; postal addresses not copied |

The first 1,271 rows are the earlier list, in its order; the directories' rows follow (FreeLaw, jaipuradvocates.com, then the Bar Association's members). How each directory was read: [sources/README.md](sources/README.md).

- Only numbers printed openly for people looking for a lawyer. Nothing behind a login or a "show number" button, no personal or leaked data.
- **Mobile** is the advocate's own number. **Forwarding number** (9152…) is a call-forwarding line a directory puts in front of the advocate: it takes calls only, never SMS or WhatsApp.
- **Numbers seen on 2+ sources** lists the numbers found on two independent sources. Every other number was seen once and is unchecked: MeraJaipur is a directory, and some of its entries are years old.
- Accountants, registration agents and shops that the directory files under "lawyers" are left out by name (`NOT_LAW` in `build.py`); a few may remain, and nobody on the list is checked against the Bar Council's roll.
- One row per person or firm: listings that share a mobile number are merged, and the other names are in Notes ("Also listed as"). A row from the three directories joins another only by mobile number, never by name: thousands of members share a name.
- The Bar Association's members are High Court advocates enrolled at Jaipur; 5,549 of them give an address outside Jaipur or none, and their Notes say so.

## jaipur-advocates-more.csv

The second push (2026-12-13): merajaipur.com/lawyers pages 57–80 (`raw/more/mj-*.txt`), read after the main list went for checking. 562 listings on those pages once the pages' own repeats are set aside; most were already in the main list, mostly through the Bar Association's directory. The file holds the 157 that match no row of it by mobile or by name and pin code: 120 with a mobile, 37 with a landline only. Same columns and rules. With it, every page of that directory is read.

## sources/second-pass.csv

Detail on people mostly already in the main list, not folded into it: 592 rows (jaipuradvocates.com profile pages with office address, practice areas and enrolment; the Bar Association's office bearers and landlines; Bar Council of Rajasthan members). Only 18 mobiles are new. See [sources/README.md](sources/README.md).

### Gaps

- jaipur.idbf.in is not collected: it turns automated visitors away, and that check was not worked around.
- LawRato, RestTheCase, AdvocateKhoj, Vidhikarya, IndiaMART, Lawzana, Sulekha and Justdial hide numbers behind a contact button, and Google Maps' terms forbid bulk collection (its Places API with the owner's key is the allowed route).
- The High Court Legal Services Committee's pro bono panel (about 147 Jaipur advocates, with mobiles) is left out: those numbers were published for people seeking free legal aid.

### Before sending anything

- Promotional SMS and calls in India fall under TRAI's commercial communication rules (TCCCPR 2018, the DND registry), and bulk WhatsApp messages to strangers get an account banned. A personal message naming the free site, a few at a time, is the lighter route.
