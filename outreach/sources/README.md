# Per-source advocate lists

One CSV per source, same columns as `outreach/jaipur-advocates.csv`. Collected 2026-12-13 from pages open to anyone, with no login. Nobody on these lists has been contacted. Not deployed: `outreach/` is outside `public/` and `src/`.

| File | Source | Rows | Notes |
|---|---|---|---|
| `rhcba-members.csv` | https://www.rhcbajaipur.com/members-directory.aspx | 20,940 | The Rajasthan High Court Bar Association's public members directory (name, enrolment number, mobile). One row per mobile number; 1,435 entries without a valid 10-digit mobile left out. The directory's postal addresses are not copied: the Address column says "Jaipur" when the listed address names Jaipur, and the note says so when it does not (5,549 rows). |
| `jaipuradvocates.csv` | http://www.jaipuradvocates.com/nsearch.asp | 524 | An old directory, so numbers may be out of date. Mobile and office numbers only; the residence column is left out. |
| `freelaw-jaipur.csv` | https://www.freelaw.in/advocates-in-jaipur, its Jaipur district page and 12 locality pages | 167 | Listings the advocates opted into. The numbers printed on the cards; nothing from the callback form. |

The three files hold 21,267 different mobile numbers between them. They are not deduped against each other or against `outreach/jaipur-advocates.csv`: match a person across files by 10-digit mobile.

Not collected: https://jaipur.idbf.in/advocates. The site answers scripts with a check that turns automated visitors away, and that check was not worked around.

Before any bulk message: TRAI's rules on promotional calls and SMS (DND registry, registered headers) apply to these numbers.
