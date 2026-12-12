# Three-minute judging demo

## Before the clock

Start the live desk with `make dev` and open [Yakusoku](http://127.0.0.1:5173). Select **01 · Room outage** and choose **Reset demo**. Confirm that 901 is out of service, 302 is empty, and the status shows **Live · Nebius Token Factory** and **Neo4j ready**. Keep the room board and decision panel in view.

## Run of show

### 0:00 · Start at the front desk

Point first to **901** and then to the **Empty** label on **302**.

> It’s nearly check-in at Aoyama House. Room nine-oh-one has gone out of service, and Aya is about to arrive. Room three-oh-two is empty. At a busy front desk, that looks like the obvious move. Before I offer it to Aya, I need to know what the hotel promised her.

### 0:17 · Find the one valid move sequence

In **Tonight’s decision**, choose **Run uncached**. Let the analysis run while you name both sponsors.

> I’ll check the original booking correspondence. Nebius reads the Japanese and English messages and identifies the hotel’s promises. Neo4j finds which available rooms can keep them.

When **Valid room plan** appears, point to **1 of 6**, the three moves, and the amber preference notice.

> Only one of six assignments keeps both guarantees. Aya goes to nine-oh-two, Ben takes three-oh-one, and Chika takes three-oh-two. Ben still gets his guaranteed bathtub, and Chika’s unmet bathtub preference stays visible.

### 0:44 · Show the original promise

Open **Aya’s messages**. Point to the hotel’s reply on the right and its guarantee label. Select **English translation · View original** if the judge asks to see the Japanese. Choose **英訳を表示** to return to English, then choose **Back to desk**.

> Here’s the hotel’s reply. We can switch to the original Japanese at any time. The hotel guaranteed Aya the ninth floor. Room three-oh-two is on the third floor. That’s why the obvious move would break a promise.

### 0:58 · Change Chika’s reply

Open the amber **Chika’s bathtub preference is unmet** notice. Point to the availability condition in the hotel’s reply.

> Chika asked for a bathtub, too. The hotel said it depended on availability that day. That’s a preference the receptionist should see, even when there’s no room left that meets it.

> Let’s change just one sentence. Please choose Use guaranteed reply.

Leave a short pause for the judge to click **Use guaranteed reply**. If they leave it to you, select it yourself. Point to the new reply, **We guarantee a room with a bathtub.**

> The hotel now guarantees Chika a bathtub. The room inventory is exactly the same. I’ll check those same rooms again.

Choose **Run uncached** in the drawer. The desk closes the drawer and returns to the decision.

### 1:32 · Explain the shortfall

Point to **Shortfall of 1**, the qualifying rooms, and the explanation for **302**.

> Now there is no valid plan. Aya can only use nine-oh-two. Ben and Chika both need a bathtub, so they can use three-oh-one or nine-oh-two. Three guests are competing for two qualifying rooms. The empty room is on the third floor and has a shower. It satisfies none of those guarantees.

### 1:51 · Reopen 901

> Maintenance has cleared room nine-oh-one. I’ll switch it back on.

Turn on **Room 901 in service** on the room board. The plan updates automatically.

> The desk already has the message evidence, so this time it only checks the rooms.

Point to **2 of 24**, **3 guarantees kept**, and **0 room changes**.

> Two of twenty-four assignments work. The best option keeps everyone in their original room. All three guarantees are kept with zero moves.

### 2:09 · Close

> Yakusoku gives the front desk a room plan they can explain, with the original message behind each promise. When the rooms can’t cover those promises, it shows exactly where the shortage is. This is a preview for tonight’s arrivals.

Aim to finish around **2:24** and leave the reopened plan on screen for questions. The timed rehearsal included an eight-second pause for the judge to choose Chika’s reply. For a graph follow-up, choose **View graph** and select Aya or a room to see its Neo4j connections. For a clarification follow-up, choose **06 · Ambiguous reply**. [Rehearsal timings](RESULTS.md#timed-live-judging-rehearsal)

If venue connectivity drops, use the backup screens or start `YAKUSOKU_ENV_FILE=.env.graph make dev` after `make graph`. That setup uses **Rehearsal · sample messages** with local Neo4j.

## Backup screens

The screens show the same case 01 with a reply edit and then a room availability change. The provider indicators are visible in each capture.

| A · Recover | B · Challenge | C · Reopen |
| --- | --- | --- |
| [One valid assignment](a-recovery.png) | [Shortfall of one room](b-conflict.png) | [Zero changes](c-reopened.png) |

## Submission copy

Yakusoku helps hotel receptionists recover from room outages before check-in. It distinguishes promises from preferences in Japanese and English booking correspondence and traces each decision to the original message. In our demo, exactly one of six room assignments kept both guarantees. Adding one guarantee made the same inventory infeasible. Reopening one room restored all tentative bookings with zero moves.

**Verified sponsor use** · Nebius Token Factory extracted the booking commitments and supporting message indexes. All 24 thread classifications and evidence checks passed in an uncached run. Neo4j Aura matched guarantees to eligible rooms in all seven resolved cases and rolled back each graph run. [Verification report](RESULTS.md)

The team adds member details, an organizer-accessible repository URL and sponsor feedback to the submission. The organizers list a 16:00 JST cutoff and require at least one sponsor tool. [Event listing](https://luma.com/zw9ciuhc)
