# Words: web copy and microcopy

Load this file for any page with marketing copy, docs or UI text.

## 1. The 6 copy checks

| Check | Rule | Bad | Good |
|---|---|---|---|
| `no-ai-slop-vocabulary` (HARD) | Do not use filler words such as delve, tapestry, testament, pivotal, realm, vibrant, intricate, multifaceted. | "Delve into a vibrant realm of insights." | "See which pages lost traffic this week." |
| `no-hype-copy` | Do not use hype such as revolutionary, game-changing, supercharge, seamless, unlock. | "Supercharge your workflow." | "Ship a release in 4 steps." |
| `no-generic-microcopy` | A control label must name the result. A whole label of "Submit", "Learn more", "Get started" or "Click here" fails. | "Submit" | "Send invoice" |
| `no-negative-parallelism-tic` | Do not frame a claim as "not X, it's Y". Say what it is. | "It's not just a tool, it's a partner." | "It drafts your weekly report." |
| `no-throat-clearing-opener` | Do not start a paragraph with Moreover, Furthermore, Additionally, Crucially or "It is worth noting". | "Moreover, sync is fast." | "Sync takes under 2 seconds." |
| `no-self-answered-question` | Do not ask a question just to answer it. | "Tired of slow builds? We fixed that." | "Builds finish in 40 seconds." |

## 2. Honesty

Do not invent metrics, quotes, customers, logos, ratings or awards. Before you write, sort the material into three lists:
- **Real:** facts, numbers and quotes the user gave you. Use them as given.
- **Pictures:** images and media the user gave you. Use them with real alt text.
- **Absent:** everything else. Show it as a labelled slot, for example `[Customer quote: to come]` or "Placeholder: product photo goes here".

Never fill a slot with plausible fake content. A labelled gap is better than a lie.

## 3. Buttons and links

- Name the outcome: verb + object. "Schedule a demo", "Export CSV", "Reserve a table".
- Keep the same word for the same action everywhere. If the button says "Archive", the toast says "Archived".
- A link names where it goes: "Read the pricing guide", not "here".
- Keep one main action per view.

## 4. Errors, empty states and confirmations

- An error says what happened and how to fix it. "Card declined. Try another card." Never "Oops!" or "Something went wrong" alone.
- An empty state says what will appear and gives the first action.
- A destructive confirm names the object and the result: "Delete 3 files? You cannot undo this." The button says "Delete files".

## 5. Voice

- Use short sentences, plain words and active voice.
- Keep a tagline to 6 words or fewer. A rival must not be able to print it unchanged.
- Write 3 candidate headline claims. Keep the one only this product could say. Never echo the prompt or the category cliche.
- Make each h2 a specific claim or scene. Never an eyebrow plus a slogan.
- Use real punctuation: curly quotes, an en dash for ranges, the x sign for dimensions.
