# Hash Table Diagram Builder

A small browser tool for drawing separate-chaining hash table diagrams step by step. Built for CSC 108 (Algorithms and Complexity), Lecture 8: Hashing.

**Live site:** https://n-shovel.github.io/hashing-visualizer/

## What it does

- Pick a hash function:
  - `h(x) = x mod n`
  - `h(x) = (a·x + b) mod n`
  - `h(x) = ((a·x + b) mod p) mod n` (universal family; warns if p is not prime or a, b are out of range)
  - first digit / last digit of the key
- Insert keys one at a time. Each insertion is saved as its own diagram, with the new key in green.
- Look up a key: only the selected bucket is searched, and the inspected nodes are labelled 1st, 2nd, ...
- Delete a key: shows the "before" diagram with the pointer change drawn as a red dashed arrow (for example `2.next: 7 → NIL`), then the "after" diagram.
- Every step shows its full working (for example `13 · 7 + 2 = 93`, `93 = 18 · 5 + 3`).
- Table stats: load factor m/n, longest chain, empty buckets, colliding pairs, and the expected chain bound `1 + (m − 1)/n` for the universal family.
- Occupancy vs chain length: draws every outcome of the "pick one bucket at random and put all n keys in it" counterexample, with the expected-occupancy and chain-length working.
- Quick calculator, with an option to show the wrong result you get when the mod p step is skipped.
- Download any diagram as PNG or SVG, or copy its working as text.
- Built-in examples from the lecture: the "all keys end in 2" table, `(13x + 2) mod 5`, the universal demo with p = 11, a = 3, b = 2, the three universal variants, the first-digit / last-digit family with keys 101 and 111, and the one-random-bucket counterexample.

## Run it

No build step and no dependencies. Open `index.html` in a browser, or use the live site above.

## Files

```
index.html      page layout
css/style.css   styles
js/app.js       hashing, table operations, SVG drawing, UI
```

The hashing and drawing functions in `js/app.js` do not touch the page, so they can also be run from Node (`require("./js/app.js")`) to generate diagrams from a script.
