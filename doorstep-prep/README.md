# Doorstep Prep

ReplyLoop agent for the stop before a door-to-door visit. It uses the ReplyLoop Brain: the seven red lines, the decided $499 setup and $350-per-location month-to-month offer, and a pre-knock checklist. It also applies a short set of selling methods so a subscription is solid only after the signer, the logins, and the agreement are real.

The Brain snapshot in `bot/skills/replyloop-brain.md` is dated 2026-12-03. Drive remains the source of truth.

## Check

```bash
npx --yes "@grok/agent-sdk@0.7.6" validate --dir .
npx tsc --noEmit -p .
npx --yes "@grok/agent-sdk@0.7.6" tool call assess-door --dir . --input '{"businessName":"Tandoori Taqueria","category":"restaurant","reviewsRecheckedToday":true,"replyPattern":"never_replies","sampleSize":20,"countedUnanswered":18,"hasCountedLowStar":true,"agreementReady":false}'
```

## Run locally

```bash
npx --yes "@grok/agent-sdk@0.7.6" dev .
```

The playground is at http://127.0.0.1:3000/playground . A model turn needs a Cursor login.
