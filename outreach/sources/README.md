# Per-source advocate lists

One CSV per source, same columns as `outreach/jaipur-advocates.csv`. Collected 2026-12-13 from pages open to anyone, with no login. Nobody on these lists has been contacted. Not deployed: `outreach/` is outside `public/` and `src/`.

| File | Source | Rows | Notes |
|---|---|---|---|
| `rhcba-members.csv` | https://www.rhcbajaipur.com/members-directory.aspx | 20,940 | The Rajasthan High Court Bar Association's public members directory (name, enrolment number, mobile). One row per mobile number; 1,435 entries without a valid 10-digit mobile left out. The directory's postal addresses are not copied: the Address column says "Jaipur" when the listed address names Jaipur, and the note says so when it does not (5,549 rows). |
| `jaipuradvocates.csv` | http://www.jaipuradvocates.com/nsearch.asp | 524 | An old directory, so numbers may be out of date. Mobile and office numbers only; the residence column is left out. |
| `freelaw-jaipur.csv` | https://www.freelaw.in/advocates-in-jaipur, its Jaipur district page and 12 locality pages | 167 | Listings the advocates opted into. The numbers printed on the cards; nothing from the callback form. |
| `second-pass.csv` | The same sites, second pass | 592 | Detail rather than new people (18 mobiles not in the files above): 532 jaipuradvocates.com profile pages (office address, chamber, practice areas, enrolment number, email where shown; father's name, residence address and residence phone left out), 17 RHCBA office bearers, 24 Bar Council of Rajasthan members (many outside Jaipur), and 19 RHCBA members whose landline is printed without its leading 0. |

The first three files hold 21,267 different mobile numbers between them. `outreach/build.py` folds the first three into `outreach/jaipur-advocates.csv`, matching a person across files by 10-digit mobile; `second-pass.csv` is detail on people already there and is not folded in.

Not collected: https://jaipur.idbf.in/advocates. The site answers scripts with a check that turns automated visitors away, and that check was not worked around.

Before any bulk message: TRAI's rules on promotional calls and SMS (DND registry, registered headers) apply to these numbers.
