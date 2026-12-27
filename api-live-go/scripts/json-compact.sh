#!/usr/bin/env python3

import re
import sys

text = sys.stdin.read()

number = r"-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?"
pattern = rf"\[\s*{number}(?:\s*,\s*{number})*\s*\]"

text = re.sub(
    pattern,
    lambda m: "[" + ", ".join(re.findall(number, m.group())) + "]",
    text,
)

sys.stdout.write(text)
