# Annual Report

Five questions. The board publishes your 2026 annual report.

Type your first name and the cover reads "Priya plc". Four taps later the board has written up your year: three key figures against 2025, a chair's statement, the principal risks, an outlook for 2027 and an auditor who doubts one thing you keep telling yourself. Each report gets its own unlisted link, and the person who filed it can delete it.

It's at https://your-annual-report.netlify.app. I made it for week 2 of Netlify Unwrapped (year in review).

## How it's built

[netlify/functions/file-report.ts](netlify/functions/file-report.ts) sends the answers to Claude Haiku 5.5 through Netlify AI Gateway and streams the reply to the page line by line, so the report is typeset while the board writes it. The house style is in [shared/prompt.ts](shared/prompt.ts): a set of rules and eight worked examples, of which each report sees two that share none of its answers. Each report also gets two small props drawn from its answers, a date, an opening for the chair's statement and one of five audit forms, so two people who tap the same answers still get different reports. A report that invents people the answers never mentioned is redrafted once.

Every report is written once and stored in Netlify Blobs, then served from storage and Netlify's cache, never regenerated. Deleting one purges it from the cache. A daily cap, a cap for each credit cycle and a per-connection limit, kept in Blobs with conditional writes, hold the AI spend to a fixed ceiling.

```
npm install
npm test
netlify deploy
```

AI Gateway only answers requests from a deployed site on the free plan, so try changes on a draft deploy.

## Credits

Fonts: Newsreader, Hanken Grotesk and Mrs Saint Delafield, under the SIL Open Font License (copies in [public/fonts](public/fonts)).
