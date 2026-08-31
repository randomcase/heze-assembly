# heze-assembly

Admission voting for an assembly. Two files do the work and they are
deliberately not the same file:

| | |
|---|---|
| **`ballot.html`** | one member marks one ballot. **No script.** It cannot count and never will. |
| **`tally.mjs`** | the teller. Counts from the ballots and **prints its working.** |

That split is the whole design. A ballot that can see the running total is a
ballot you can vote *against the total*; a page that counts its own votes is a
page you have to trust. Marking and counting are two jobs. Everywhere they are
done by the same party in the same place, that is the finding — not an
implementation detail.

---

## Run it

```bash
node tally.mjs --demo
```

Counts the worked example, which deliberately contains one malformed ballot and
one duplicate seat. A demo with no bad ballots proves nothing about how bad
ballots are handled.

```bash
node tally.mjs ballots/                 # a folder of cast ballots
node tally.mjs ballots/ --html out.html # also write the published result
```

A cast ballot is one line: the query string `ballot.html` produced. A full URL
works too — the leading `…?` is trimmed.

```
member=M-004&c_vane=admit&c_brannock=abstain&c_okonkwo=admit&c_suttle=abstain
```

---

## The method, published before the vote and not after

Printed on the ballot, printed again with every result, and declared once in
`RULES` at the top of `tally.mjs`. A method you have to read the source to
discover is not a method anybody agreed to.

**Approval, not ranking.** Mark admit for everyone you would have in. No cost to
approving two, no advantage in withholding — the property that makes approval
hard to game with a single ballot.

**Quorum before threshold.** Roll of 30, quorum of 15. Below quorum *nothing* is
decided, whatever the marks say. A decision made by four people out of thirty is
not a decision the thirty made.

**Threshold of the decisive votes.** A candidate needs ⅔ of the admit-plus-reject
cast on *them* — not ⅔ of the room, and not ⅔ of the roll.

**Abstention is a real answer.** Counted and published as an abstention, never
folded into the noes. A method that reads silence as opposition rewards not
turning up.

**Sponsors recuse.** You do not vote on the candidate you put up. Without this
one member acts twice in one decision: they place the name and then supply the
vote that carries it. Cheapest anti-capture rule there is.

**Duplicates void both ways.** Two ballots from one seat and *both* are struck.
The teller cannot know which was real, and choosing is the moment a teller stops
being a teller.

**Malformed ballots are refused by name, never repaired.** A guessed vote is a
vote nobody cast.

**No single veto.** One member cannot blackball a candidate. The traditional club
rule is the opposite, and it is the most capturable rule in the whole of
committee practice: it hands absolute power to the most motivated person in the
room — permanently, anonymously, and with no need to persuade anybody.

---

## The loop

See [`NOTES.md`](NOTES.md). Short version: admittees keep a profile and vote.
The unseated fill in sheets and play the games between rounds, and a completed
sheet is their evidence at admission. Paper is how you get seated.

That is a gate, and whoever holds a gate holds everything — which is why it is
written down in the open rather than buried, and why every rule above exists to
make this particular gate expensive to capture.

---

## What is deliberately absent

- **No network.** Neither file makes a request. The ballot hands you a query
  string; you carry it to the teller.
- **No clock, no randomness.** `tally.mjs` is deterministic. Same ballots in,
  same result out, forever.
- **No names.** The ballot asks for a seat number, not a name. A tally that can
  see who voted which way is a tally that can be used against a voter.
- **No token, no funds, no trade, no asserted exchange rate.** Where a rate is
  ever needed here, the operator supplies it and names their source.

## Check it

Every number the teller prints is reproducible by hand from the ballots. That is
the only reason to print it.
