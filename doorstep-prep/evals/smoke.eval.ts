import { defineEval } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  description: "A named door runs through assess-door before the brief.",
  async test(t) {
    await t.send(
      "Prep the door for Tandoori Taqueria. It is a restaurant in Salt Lake City. I rechecked the newest 20 Google reviews today: 18 counted unanswered after a 7-day lag, two 3-star reviews in that counted set, and the pattern is never replies. The owner is not named. One location on the listing. Not a chain. I have not met the signer. The agreement is not ready.",
    );
    t.succeeded();
    t.calledTool("assess-door", {
      input: {
        businessName: "Tandoori Taqueria",
        category: "restaurant",
      },
    });
  },
});
