# Three-minute live demo

Start the desk with `make dev` and open [Yakusoku](http://127.0.0.1:5173). Use case **01 · Room outage**, leave 901 out of service, and reset before the clock starts. Check **Live · Nebius Token Factory** and **Neo4j ready**. For a graph-backed run without venue Wi-Fi, use `YAKUSOKU_ENV_FILE=.env.graph make dev` after `make graph`, then choose **Rehearsal · sample messages**. The screens below are a presentation backup.

| Clock | Show and say |
| --- | --- |
| 0:00–0:20 | Point to rooms 901 and 302. “It’s almost check-in. Aya’s room just went out of service. Room 302 is empty. Could we put her there?” |
| 0:20–0:50 | Choose **Run uncached** in live mode or **Find a plan** in rehearsal. Open Aya’s thread. Point to **9階のお部屋を確約いたします。** The hotel guaranteed the ninth floor. Open Chika’s thread and point to the original reply and its availability condition. |
| 0:50–1:25 | Point to the three moves. “The desk checked all six assignments. Exactly one keeps both guarantees. Aya takes 902, Ben takes 301, and Chika takes 302. Chika’s bathtub preference is still visible.” |
| 1:25–2:00 | In Chika’s thread let the judge choose **Use guaranteed reply**. Read the new sentence, **バスタブ付きのお部屋を確約いたします。** Select **Find a plan** in the drawer. |
| 2:00–2:30 | Show **No valid plan**. “Three guests need rooms, but only two rooms qualify for their guarantees.” Point to the 302 explanation. Select **Inspect promises** to open the original replies. |
| 2:30–2:50 | Return to the desk and turn room 901 back on. “Now two full assignments work. The desk keeps the original three room numbers, so there are zero moves.” |
| 2:50–3:00 | Name the modes shown on screen, then close. “Nebius extracts the promises. Neo4j matches them to eligible rooms. Live extraction took under 1.6 seconds per case in our uncached run. This preview covers one night.” |

For a follow-up, select **06 · Ambiguous reply**. Choose **Find a plan**. The desk asks whether the hotel confirmed the bathtub or breakfast and waits for clarification.

## Backup screens

The screens show the same case 01 with a reply edit and then a room availability change. The provider indicators are visible in each capture.

| A · Recover | B · Challenge | C · Reopen |
| --- | --- | --- |
| [One valid assignment](a-recovery.png) | [Shortfall of one room](b-conflict.png) | [Zero changes](c-reopened.png) |

## Submission copy

Yakusoku helps hotel receptionists recover from room outages before check-in. It distinguishes promises from preferences in Japanese and English booking correspondence and traces each decision to the original message. In our demo, exactly one of six room assignments kept both guarantees. Adding one guarantee made the same inventory infeasible. Reopening one room restored all tentative bookings with zero moves.

**Verified sponsor use** · Nebius Token Factory extracted the booking commitments and supporting message indexes. All 24 thread classifications and evidence checks passed in an uncached run. Neo4j Aura matched guarantees to eligible rooms in all seven resolved cases and rolled back each graph run. [Verification report](RESULTS.md)

The team adds member details, an organizer-accessible repository URL and sponsor feedback to the submission. The organizers list a 16:00 JST cutoff and require at least one sponsor tool. [Event listing](https://luma.com/zw9ciuhc)
