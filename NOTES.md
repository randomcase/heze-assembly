# Notes — jotted down, in the order they were said

Not a design document. A record of what was asked for, kept so the next
person (or the next model) can see the shape of the thing rather than
reconstruct it from the files.

## The gameplay loop

The whole thing is one loop with two classes of player in it.

```
   ADMITTEE                                    FREE PLAYER
   keeps a profile                             has no seat
   votes all day                               fills the sheets
        │                                           │
        ├── marks a ballot (ballot.html, no script)  │
        │                                           │
        │   ballot goes to the teller as a query     │
        │   string. It counts nothing itself.        │
        │                                           │
        ├── teller counts (tally.mjs) and PRINTS     │
        │   ITS WORKING. Quorum, then threshold.     │
        │   No single veto.                          │
        │                                           │
        ├── result is published, checkable by hand   │
        │                                           │
        │                                    plays the games and
        │                                    fills the forms in
        │                                    between rounds — the
        │                                    gate forms, the vault,
        │                                    the syndicate spot,
        │                                    the tower defence
        │                                           │
        │                                    a completed sheet is
        │                                    the free player's
        │                                    evidence at admission
        │                                           │
        └────────── admission ◄─────────────────────┘
                        │
                 new admittee keeps a profile
                 and votes all day. Loop closes.
```

Stated plainly, in the user's words: **"this will be how admittees vote,
keeping this profile and voting all day"** — *"for bitcoin"* — and *"the poor
will contend with your meagre filled-out HTML sheets or automated games in
between time."*

Two economies, one loop. The seated vote. The unseated produce paper and
play. Paper is how you get seated. That is the entire admission mechanic
and it is the thing worth criticising in it, so it is written here in the
open rather than buried: **a system where the unseated must produce work to
be admitted by the seated is a system with a gate in it, and whoever holds
the gate holds everything.** Every rule in `tally.mjs` exists to make the
gate expensive to capture — quorum before threshold, abstentions never
folded into noes, sponsors recused, and above all no single blackball.

## Free players fight with syndication

They do. That was said explicitly and it is not a flaw in the loop, it is
the loop.

A free player has no seat, so the only lever they have is the same lever
everything else in this work is about: **acting together on one narrow
thing.** Singular focus. That is what a syndicate is. The difference
between a syndicate you want and one you don't is never the coordination —
it is whether the thing it is focused on is stated out loud, and whether
anyone outside it can check the arithmetic.

So: free players syndicate, openly, and the counting program prints its
working so their syndicate can be seen doing it. A bloc that has to declare
itself is a bloc you can argue with. A bloc that cannot be seen is the
other kind.

## SPQR — the bundle of sticks

The fasces: sticks bound together, one stick is nothing, the bundle does
not break. It is the oldest picture of exactly this and it has been carried
by everything from the Republic to the worst regimes of the last century,
which is the whole lesson in one object. **Binding is not virtue. Binding
is only leverage.** What the bundle is pointed at is the entire question,
and the bundle itself will never tell you.

Which is why the target in this repo is deliberately a joke: a bundle of
sticks set up as target practice, for children to aim at early, so that for
the rest of their lives the shape reads as *something to aim at* rather
than something to salute. That is the single most useful thing that can be
taught here and it costs nothing to teach.

## What is not in this repo, and won't be

No token is issued. No funds move. No trade executes. No exchange rate
between anything here and real money is asserted by me — where a rate is
needed, the operator supplies it and names their source, and the program
refuses to run without one. See `ledger.mjs`, which is built exactly that
way and says so on every line of output.

The one rate that *is* hard-coded is the French franc: **1 EUR = 6.55957
FRF**, fixed by law at conversion and never a market price. It is safe to
print because it is a definition, not a quote.
