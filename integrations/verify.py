"""Check a Google Forms CSV export without printing student contact details."""
import csv
import hashlib
import hmac
import json
import os
import sys

fields = ["Registration reference", "College", "Contact phone", "Event choices",
          "Participants by event", "Unique participants", "Fee estimate (INR)", "Payment status"]


def audit(rows, secret):
    seen = set()
    for number, row in enumerate(rows, 2):
        ref = row[fields[0]]
        values = [row[k].replace("\r\n", "\n") for k in fields[1:]]
        payload = json.dumps(values, ensure_ascii=False, separators=(",", ":")).encode()
        expected = "AF27-" + hmac.new(secret, payload, hashlib.sha256).hexdigest()[:24].upper()
        if not hmac.compare_digest(ref.encode(), expected.encode()):
            print(number, "Unverified")
        elif ref in seen:
            print(number, ref, "Duplicate")
        else:
            print(number, ref, "Verified · unpaid")
            seen.add(ref)


if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8-sig", newline="") as source:
        audit(csv.DictReader(source), os.environ["FORM_SECRET"].encode())
