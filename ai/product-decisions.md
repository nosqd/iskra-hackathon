# Product direction and open questions

Status: team decisions confirmed on 4 December 2026. This note records product scope for implementation and presentation; it does not report completed functionality.

## Confirmed direction

- The first product is one connected system for catalog and orders, customer management, stock and production. WooCommerce, Bitrix24 and 1C are reference categories for these functions, not integrations or claims of equivalent coverage.
- The main demonstration is an order moving through the company with a resource shortage detected before fulfillment. The team chose this direction over a product centered on reading work chats and finding contradictions.
- AI, transcription and automatic interpretation of chats are later work. The first prototype and its presentation must work without them. The shared ChatGPT discussions and the broader Iskra Flow concept describe possible future directions, not the current MVP commitment.
- The team has not conducted the proposed research, analogue comparison or measured user experiments. It is not part of the current development focus. Do not describe planned measurements or hypothetical savings as completed evidence.
- The team intends to attempt both a physical kit purchase and a school workshop order. Neither has been selected as the sole defense scenario. Build and verify each against its actual supported constraints; a finished narrower path is preferable to claiming an unfinished broader one.
- Telegram Mini App and ready notifications are desirable for the demonstration. Their absence must not block a working browser Store, employee Workspace and order flow.
- The intended workflow is to agree on a product direction, express it as GitHub Issues, develop up to three independent tasks in parallel, and then integrate them into one working scenario. Shared contracts and ownership of writes must be agreed before parallel branches diverge; integration is part of the work, not a final cosmetic merge.

## Relationship to the hackathon case

The case allows the team to select a company process and build a working IT prototype. The order, stock and production path is grounded in the case's examples of lost agreements, late shortages and uncertain priorities. The case also asks for a defined user and problem, at least two sourced analogues, two substantially different approaches compared on common criteria, and three checks of the prototype (normal case, changed conditions, invalid or incomplete input). These deliverables remain open even though the team has chosen to focus development on the CRM and operations path.

The current inventory contract checks physical products only. For a workshop order, availability of staff, venue, calendar slots and equipment has not been verified. A shortage of physical kits can be shown as calculated; complete feasibility of the workshop cannot yet be claimed.

## Presentation boundary

Show the working path and state plainly which actions are implemented. The proposed full path is: public catalog or manager entry → one stored order → agreed terms → current stock check and reservation → production task for shortage → recorded completion → customer status and management overview. Each step becomes a demo claim only after an end-to-end run confirms it.

Use the case's illustrative numbers (100 kits on hand, 60 reserved, request for 50, shortage of 10) as synthetic demo data. Do not present them as observations from a real company. No real 1C, Bitrix24 or WooCommerce integration is planned in the first stage.

## Open decisions

- If time forces a smaller demonstration, which of the two order scenarios will be the fallback?
- What is the minimum accepted browser order flow before work starts on additional modules or Telegram delivery?
- Who will prepare the case's research and comparison deliverables, and at what minimum depth, if the team decides to address them before defense?

## Sources

- Organizer's seven-page case, supplied as `case-1.jpg` through `case-7.jpg`.
- `Iskra_Flow_Concept.docx` and `Iskra_Flow_Technical_MVP_P111lan.docx`, supplied with the project review request.
- [Concept discussion](https://chatgpt.com/share/6b127381-7400-83ed-adec-23ee7558cbfd) and [implementation discussion](https://chatgpt.com/s/t_6b127b23ba7c8191903e64cb1dea1ca9).
- [GitHub Issues](https://github.com/nosqd/iskra-hackathon/issues) and [domain contracts](domain-contracts.md).
