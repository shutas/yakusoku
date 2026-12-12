# Three-minute judging demo

## Before the clock

Start the live desk with `make dev` and open [Yakusoku](http://127.0.0.1:8023). Select **01 · Room outage** and choose **Reset demo**. Confirm that 301 is out of service, 102 is empty, and 101 and 201 are occupied. Check **Nebius ready** and **Neo4j ready** in the menu bar. Keep the room board and assignment check in view.

## Run of show

### 0:00 · Start at the front desk

Point first to **301** and then to the **Empty** label on **102**.

> It’s nearly check-in at Aoyama House. Room 301 has gone out of service, and Aya is about to arrive. Two rooms already have checked-in guests, but 102 is empty. Before I offer it to Aya, I need to know what the hotel promised her.

### 0:17 · Find the one valid move sequence

In **Assignment check**, choose **Check assignments**. Let the analysis run while you name both sponsors.

> I’ll check the original booking correspondence. Nebius reads the Japanese and English messages and identifies the hotel’s promises. Neo4j finds which available rooms can keep them.

When **Valid room plan** appears, point to **1 of 6**, the three moves, and the amber preference notice.

> Only one of six assignments keeps both guarantees. Aya goes to 302, Ben takes 202, and Chika takes 102. Ben still gets his guaranteed bathtub. The proposed move would cost Chika the bathtub she requested.

### 0:44 · Show the original promise

Open **Aya’s messages**. Point to the hotel’s reply on the right and its guarantee label. If the judge asks to see the Japanese, choose **Back to desk**, select **Japanese** in the top menu, and reopen Aya’s conversation. Close it and use the menu to return to English before continuing.

> Here’s the hotel’s reply. The language menu also lets us read the original Japanese. The hotel guaranteed Aya the third floor. Room 102 is on the first floor. That’s why the obvious move would break a promise.

### 0:58 · Change Chika’s reply

Open the amber **Chika’s bathtub preference is unmet in this plan** notice. Point to the availability condition in the hotel’s reply.

> Chika asked for a bathtub, too. The hotel said it depended on availability that day. That’s a preference the receptionist should see, even when there’s no room left that meets it.

> Let’s change just one sentence. Please choose Use guaranteed reply.

Leave a short pause for the judge to click **Use guaranteed reply**. If they leave it to you, select it yourself. Point to the new reply, **We guarantee a room with a bathtub.**

> The hotel now guarantees Chika a bathtub. The room inventory is exactly the same. I’ll check those same rooms again.

Choose **Check assignments** in the drawer. The desk closes the drawer and returns to the result.

### 1:32 · Explain the shortfall

Point to **Shortfall of 1** and the three assignments under **Best available plan**. Aya’s row highlights her unmet third-floor guarantee. Select room **201** on the room board to open the eligibility details when you mention the checked-in guest.

> Three guests need two qualifying rooms. Room 201 has a bathtub, but someone already checked in. If we offer Aya room 102, Ben and Chika keep their bathtub guarantees with just one move overall. The desk names Aya and the third-floor guarantee we’d need to apologize for.

### 1:51 · Reopen 301

> Maintenance has cleared room 301. I’ll switch it back on.

Turn on **Room 301 in service** on the room board. This starts a fresh live check.

Point to **2 of 24**, **3 guarantees kept**, and **0 room changes**.

> Two of twenty-four assignments work. The best option keeps everyone in their original room. All three guarantees are kept with zero moves.

### 2:09 · Close

> Yakusoku shows which promises the desk can keep and which guests need an apology. Staff can edit assignments in the room dropdowns or use Apply plan to update the whole board in one click.

Aim to finish around **2:24** and leave the reopened plan on screen for questions. For an apply-plan follow-up, select **Reset demo**, run **Check assignments**, then choose **Apply plan** and point to the three updated room dropdowns. For a graph follow-up, choose **View graph** and select Aya or a room. For a clarification follow-up, choose **06 · Ambiguous reply**. [Rehearsal timings](RESULTS.md#timed-live-judging-rehearsal)

If venue connectivity drops, use the backup screens.

## Backup screens

The screens show the same case 01 with a reply edit and then a room availability change. The provider indicators are visible in each capture.

| A · Recover | B · Challenge | C · Reopen |
| --- | --- | --- |
| [One valid assignment](a-recovery.png) | [Shortfall of one room](b-conflict.png) | [Zero changes](c-reopened.png) |

## Submission copy

Yakusoku helps hotel receptionists recover from room outages before check-in. It distinguishes promises from preferences in Japanese and English booking correspondence and traces each decision to the original message. In our demo, exactly one of six room assignments kept both guarantees. Adding one guarantee made the same inventory infeasible. Reopening one room restored all tentative bookings with zero moves.

**Verified sponsor use** · Nebius Token Factory extracted the booking commitments and supporting message indexes. All 24 thread classifications and evidence checks passed in an uncached run. Neo4j Aura matched guarantees to eligible rooms in all seven resolved cases and rolled back each graph run. [Verification report](RESULTS.md)

The team adds member details, an organizer-accessible repository URL and sponsor feedback to the submission. The organizers list a 16:00 JST cutoff and require at least one sponsor tool. [Event listing](https://luma.com/zw9ciuhc)
