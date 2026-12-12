# One-minute judging demo

## Before the clock

Open [Yakusoku](http://127.0.0.1:8023) in English. Run **Check assignments** once and confirm **Nebius live** and **Neo4j matching**. Choose **Reset demo** to start with 301 out of service and 102 empty.

## Run of show

### 0:00 · Check the outage

Point to **301** and click **Check assignments**. Speak while it runs.

> Room 301 is out of service. Aya was promised the third floor and asked for a bathtub. Nebius reads the messages. Neo4j matches the guarantees to rooms.

### 0:15 · Turn a preference into a guarantee

Point to Aya’s move to **302**. Open the amber notice for Chika, choose **Use guaranteed reply**, and click **Check assignments**.

> One plan keeps both guarantees. Aya gets her bathtub. Chika would lose hers. Let’s guarantee her a bathtub and recheck.

### 0:30 · Name the missed promise

Point to Aya’s row in **Best available plan**. Then turn **301** back on at its room card and click **Check assignments**.

> Now we’re one qualifying room short. Aya would get 102. Her floor guarantee is flagged so staff know who needs an apology.

### 0:45 · Recover and show the graph

Point to **3 guarantees kept** and **0 room changes**. Open **View graph**, select **Aya**, and point to her green guarantee and blue preference.

> With 301 back, all three guarantees hold with zero moves. The graph traces Aya’s floor guarantee and bathtub preference to the original messages.

For a follow-up, stop on **Best available plan** and select **Apply best available plan**. Point to room 301 clearing and Aya’s missed guarantee beside her new room. Use the backup screens if the venue connection drops. [Rehearsal timings](RESULTS.md#timed-live-judging-rehearsal)

## Backup screens

The screens follow the outage, Chika’s guarantee, and the reopening. The service indicators are visible in each capture.

| A · Recover | B · Challenge | C · Reopen |
| --- | --- | --- |
| [One valid assignment](a-recovery.png) | [Shortfall of one room](b-conflict.png) | [Zero changes](c-reopened.png) |

## Submission copy

Yakusoku helps hotel receptionists recover from room outages before check-in. It distinguishes promises from preferences in Japanese and English booking correspondence and traces each decision to the original message. Aya’s booking contains both a third-floor guarantee and a bathtub preference. One of six room assignments kept both original guarantees. Adding Chika’s guarantee produced a shortfall. Reopening one room kept all three guarantees with zero moves.

**Verified sponsor use** · Nebius Token Factory extracted the booking commitments and supporting message indexes. All 24 thread classifications and evidence checks passed in an uncached run. Neo4j Aura matched guarantees to eligible rooms in all seven resolved integration cases and rolled back each graph run. [Verification report](RESULTS.md)

The team adds member details, an organizer-accessible repository URL and sponsor feedback to the submission. The organizers list a 16:00 JST cutoff and require at least one sponsor tool. [Event listing](https://luma.com/zw9ciuhc)
