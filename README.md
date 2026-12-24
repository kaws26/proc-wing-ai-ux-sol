# ProcWing AR Agent: design mockup

A clickable mockup of how Meera, an accounts receivable executive, works with the ProcWing agent. It uses sample data, with the demo date set to 22 December 2026.

## Run it
`npm install`, then `npm run dev`. “Reset demo data” in the sidebar restores the starting state.

## Design idea
The agent does routine work. Meera makes decisions about money, disputes and anything unclear.

| The agent does | Meera decides |
| --- | --- |
| Sends follow-up steps | What happens after the final notice |
| Reads replies and logs clear promises | Disputes and unclear replies |
| Matches payments it is sure of | Unsure payers and how to split money |
| Suggests rules from corrections | Which rules to keep |

## Where to find each task
| Task | Screen |
| --- | --- |
| Start the day | Today, My queue |
| Start follow-ups | Customers & invoices |
| Change steps, timing, tone | Follow-up settings |
| Read replies | Replies |
| Identify and split payments | Payments |
| Manage what the agent learned | What ProcWing learned |
| Ask questions | Ask (Ctrl/⌘ K) |

## Choices worth explaining
- A promise is recorded as broken only if the customer gave a date and it passed.
- The December forecast counts money once: amounts already in the bank are removed from promises.
- The forecast assumes every remaining promise is kept, so treat it as an upper estimate of those promises.

## Limits of this mockup
- No email, bank or AI connection. Replies are pre-classified and Ask uses keyword matching.
- Learned rules are illustrative: pausing or deleting one does not change the agent’s suggestions, and usage counts are sample values.
- Overnight activity figures are sample text.
- “Today” and “My queue” overlap; merging them is the next step.
