# Exact cadence and sample weights

Measure output index j from the anchor, not from the file number. For output tap p, use x = anchor + (j + p) * speed * sourceFPS / outputFPS. A positive speed advances source time. For integer x take exactly x. Otherwise let n = floor(x); allocate weights n + 1 - x to n and x - n to n + 1. Average the taps, adding contributions to the same frame. Check the total is one and retain every positive weight, however small.

For source 24000/1001 and output 25, the ratio is 960/1001. At anchor 1001, unit speed and taps -1/4, +1/4, output 0 straddles the anchor by 240/1001 on both sides. The resulting weights are 120/1001, 761/1001, 120/1001. Output 1 lands at 1001 + 720/1001 and 1002 + 199/1001. Its last frame carries 199/2002, not zero.

Keep frame rates as integer fractions. A 24/25 shortcut would hit source index 24 after 25 outputs from anchor zero. The exact centre is still between 23 and 24. A rounded centre can hide a missing source.
