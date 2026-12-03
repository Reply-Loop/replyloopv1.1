import { defineAgent } from "@grok/agent-sdk";

export default defineAgent({
  name: "Doorstep Prep",
  description:
    "Prepares a ReplyLoop door visit from the Brain: what to gather, how to open, and how a month-to-month subscription becomes solid.",
  model: {
    id: "grok-4.7",
    params: [
      { id: "reasoning_effort", value: "high" },
      { id: "fast", value: "true" },
    ],
  },
});
