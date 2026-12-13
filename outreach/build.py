"""Build jaipur-advocates.csv from the listings saved in raw/.

raw/own-sites.csv     the first 28 rows, from advocates' own sites and listings
raw/rhcba-senior.txt  the High Court Bar Association's designated senior advocates
raw/mj-*.txt          merajaipur.com/lawyers, one listing a line: name|phones|locality, pin
sources/*.csv         one list per directory (FreeLaw, jaipuradvocates.com, the Bar
                      Association's members): matched to the rows above by mobile only

Run: python3 outreach/build.py
"""
import csv
import glob
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw")
MJ = "merajaipur.com/lawyers"
RHCBA = "rhcbajaipur.com/designated-senior-advocates.aspx"

# A "lawyers" directory also lists accountants, registration agents and shops.
NOT_LAW = re.compile(
    r"registration|certification|trade |trademark|fincorp|photostat|chartered|taxpride|"
    r"tax solution|tax consultant|accounting|eaccount|web solution|technolog|academy|"
    r"propert|real estate|tent house|farm house|computer|creations|food license|"
    r"company secretar|institute|loglugai|formation india|compliance|cache chief|"
    r"enterprises|technical gyan|foundation|relief society|inspector|helpclient|advisory|"
    r"consultant|proloans|recall solution|aapkasalahkar|vakilkro|business|srd and|"
    r"& co\b|& company|and company|^self$|lowear|verxux|e mitra|revenue decision|"
    r"^rajasthan high court$|^adv\. jaipur$|syncron|^code juris$|"
    r"questech|enix |^sai kripa$|^a k group$|website developer|^lawyer$", re.I)
LAW = re.compile(r"advocate|\badv\b|law|legal|attorney|solicitor|notery|notary", re.I)


def phone(raw):
    p = re.sub(r"\D", "", raw)
    if p.startswith("9101"):
        p = p[2:]
    elif p.startswith("911") and len(p) == 12 and p[2:5] in ("141", "142"):
        p = "0" + p[2:]
    elif p.startswith("91") and len(p) == 12:
        p = p[2:]
    elif p.startswith("141") and len(p) == 10:
        p = "0" + p
    if len(p) == 10 and p[0] in "6789":
        return p
    if len(p) == 11 and p.startswith("01"):
        return p[:4] + "-" + p[4:]
    return None


def name_key(name):
    name = re.sub(r"\b(sr|adv|advocate|ad|dr|mr|mrs|miss|smt|lawyer)\b\.?", "", name.lower())
    return re.sub(r"[^a-z]", "", name)


def words(name):
    """The name's words in any order: the members' directory prints the surname first."""
    name = re.sub(r"\b(sr|adv|advocate|ad|dr|mr|mrs|miss|smt|kum|lawyer)\b\.?", "", name.lower())
    return sorted(re.findall(r"[a-z]+", name))


rows, by_mobile, by_name, no_pin = [], {}, {}, {}


def add(name, phones, place, source, extra=None, by_name_too=True):
    phones = [p for p in (phone(x) for x in phones) if p]
    mobiles = [p for p in phones if len(p) == 10]
    pin = (re.findall(r"30\d{4}", place) or [""])[-1]
    k = next((by_mobile[m] for m in mobiles if m in by_mobile), None)
    if k is None and by_name_too:
        k = by_name.get((name_key(name), pin))
    if k is None and by_name_too:
        k = no_pin.get(name_key(name))  # the senior advocates' list gives no pin code
    if k is None:
        k = len(rows)
        rows.append({"name": name, "also": [], "phones": {}, "place": place,
                     "sources": [], "extra": extra or {}, "notes": []})
    row = rows[k]
    if by_name_too:
        by_name.setdefault((name_key(name), pin), k)
        if not pin:
            no_pin.setdefault(name_key(name), k)
    if words(name) != words(row["name"]) and name not in row["also"] and \
            all(words(name) != words(x) for x in row["also"]):
        row["also"].append(name)
    for p in phones:
        row["phones"].setdefault(p, set()).add(source)
        if len(p) == 10:
            by_mobile.setdefault(p, k)
    if source not in row["sources"]:
        row["sources"].append(source)
    if len(place) > len(row["place"]) and not row["extra"]:
        row["place"] = place
    return row


with open(os.path.join(RAW, "own-sites.csv"), encoding="utf-8-sig") as f:
    for o in csv.DictReader(f):
        row = add(o["Advocate / firm"], o["Phones"].split(";"), o["Address"], "own",
                  {"practice": o["Practice areas"], "web": o["Website"],
                   "links": o["Sources"], "note": o["Notes"]})
        check = o["Phone check"]
        for clause in check.split(";"):
            if "onfirmed" in clause:
                named = [phone(x) for x in re.findall(r"[\d-]{10,}", clause)]
                for p in row["phones"]:
                    if p in named or not any(named):
                        row["phones"][p].add("second listing")

for line in open(os.path.join(RAW, "rhcba-senior.txt"), encoding="utf-8"):
    if line.strip() and not line.startswith("#"):
        name, phones, place = line.rstrip("\n").split("|")
        add(name, phones.split(","), place, RHCBA)

for path in sorted(glob.glob(os.path.join(RAW, "mj-*.txt"))):
    for line in open(path, encoding="utf-8"):
        if line.strip() and not line.startswith("#"):
            name, phones, place = line.rstrip("\n").split("|")
            if NOT_LAW.search(name) and not LAW.search(name):
                continue
            add(name.strip(), phones.split(","), place.strip(), MJ)

# The big directories have thousands of people who share a name, so a row of theirs
# joins an earlier row only when a mobile number matches.
for fname in ("freelaw-jaipur.csv", "jaipuradvocates.csv", "rhcba-members.csv"):
    with open(os.path.join(HERE, "sources", fname), encoding="utf-8-sig") as f:
        for o in csv.DictReader(f):
            source = re.sub(r"^https?://(www\.)?", "", o["Sources"])
            row = add(o["Advocate / firm"].strip(), o["Phones"].split(";"), o["Address"],
                      source, by_name_too=False)
            note = re.sub(r"Mobile and office columns only; residence numbers left out; ",
                          "", o["Notes"])
            if "RHCBA" not in o["Courts"] and o["Courts"]:
                note = "; ".join(x for x in (note, "Courts: " + o["Courts"].replace(";", ",")) if x)
            if "old directory" in o["Phone check"]:
                note = "; ".join(x for x in (note, "old directory, number may be out of date") if x)
            if note and note not in row["notes"]:
                row["notes"].append(note)

def table(part):
    out = []
    for row in part:
        if not row["phones"]:
            continue
        mobiles = [p for p in row["phones"] if len(p) == 10]
        notes = [row["extra"].get("note", "")] + row["notes"]
        if re.search(r"30\d{4}", row["place"]):  # another source gives a Jaipur address
            notes = [n.replace("; address on source is not Jaipur or not given", "") for n in notes]
        if row["also"]:
            notes.append("Also listed as: " + ", ".join(row["also"]))
        if any(m.startswith("9152") for m in mobiles):
            notes.append("9152… is a directory's call-forwarding number, not the advocate's own: "
                         "calls only, no SMS or WhatsApp")
        links = [row["extra"].get("links", "")] + [s for s in row["sources"] if s != "own"]
        out.append([
            row["name"],
            "; ".join(m for m in mobiles if not m.startswith("9152")),
            "; ".join(m for m in mobiles if m.startswith("9152")),
            "; ".join(p for p in row["phones"] if len(p) != 10),
            "; ".join(p for p, s in row["phones"].items() if len(s) > 1),
            row["place"], row["extra"].get("practice", ""), row["extra"].get("web", ""),
            " | ".join(x for x in links if x), "; ".join(n for n in notes if n)])
    return out


HEAD = ["#", "Advocate / firm", "Mobile", "Forwarding number", "Landline",
        "Numbers seen on 2+ sources", "Address / locality", "Practice areas",
        "Website", "Sources", "Notes"]


def write(fname, out):
    with open(os.path.join(HERE, fname), "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(HEAD)
        for i, r in enumerate(out, 1):
            w.writerow([i] + r)
    print(fname, "| rows", len(out), "| own mobile", sum(1 for r in out if r[1]),
          "| forwarding only", sum(1 for r in out if r[2] and not r[1]),
          "| landline only", sum(1 for r in out if not r[1] and not r[2]),
          "| a number on 2+ sources", sum(1 for r in out if r[4]))


write("jaipur-advocates.csv", table(rows))

# The second file: MeraJaipur's pages 57-80, read after the list above went for checking.
# Only the listings that match no row of it, by mobile or by name and pin code.
first = len(rows)
for path in sorted(glob.glob(os.path.join(RAW, "more", "mj-*.txt"))):
    for line in open(path, encoding="utf-8"):
        if line.strip() and not line.startswith("#"):
            name, phones, place = line.rstrip("\n").split("|")
            if NOT_LAW.search(name) and not LAW.search(name):
                continue
            add(name.strip(), phones.split(","), place.strip(), MJ)
write("jaipur-advocates-more.csv", table(rows[first:]))
