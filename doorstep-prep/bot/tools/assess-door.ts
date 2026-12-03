import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";

const category = z.enum([
  "home_care",
  "dental",
  "therapy",
  "clinic",
  "chiropractic",
  "physical_therapy",
  "restaurant",
  "other_local",
  "unknown",
]);

const replyPattern = z.enum([
  "never_replies",
  "skips_hard",
  "stopped",
  "replies_consistently",
  "not_checked",
]);

const role = z.enum([
  "owner",
  "administrator",
  "front_desk",
  "other",
  "unknown",
]);

type DoorAssessment = {
  businessName: string;
  fit: "walk_away" | "gather_first" | "pursue" | "operator_choice";
  fitReasons: string[];
  responseMode:
    | "unknown"
    | "trouble"
    | "no_reply_gap"
    | "sparse";
  healthProtocol: boolean;
  baaOpen: boolean;
  outsideFirstSlice: boolean;
  missingBeforeTheDoor: string[];
  buyingInfluencesStillOpen: string[];
  subscriptionReady: boolean;
  subscriptionBlockers: string[];
  singleSalesObjective: string;
  decidedOffer: {
    setupUsd: 499;
    monthlyUsdPerLocation: 350;
    monthlyFloorUsd: 350;
    term: "month to month";
    oneLocationPerMonthlyFee: true;
    source: string;
    sayInPrivate: string;
    keepOffPublicPagesAndSocial: string;
    trial: string;
    retiredPrices: string;
  };
  doNotSay: string[];
};

const HEALTH = new Set([
  "home_care",
  "dental",
  "therapy",
  "clinic",
  "chiropractic",
  "physical_therapy",
]);

const FIRST_SLICE = new Set(["home_care"]);
const SECOND_SLICE = new Set([
  "dental",
  "therapy",
  "clinic",
  "chiropractic",
  "physical_therapy",
]);

const decidedOffer: DoorAssessment["decidedOffer"] = {
  setupUsd: 499,
  monthlyUsdPerLocation: 350,
  monthlyFloorUsd: 350,
  term: "month to month",
  oneLocationPerMonthlyFee: true,
  source:
    "Offer and Pricing (D-025, updated D-028 and D-029) and ReplyLoop Pricing and Service Rules, 2026-11-24.",
  sayInPrivate:
    "Setup is $499 once, before any audit or interview. The monthly work is $350 per location, month to month. Websites and owner videos are priced once, separately, and only if the operator decides this business needs them.",
  keepOffPublicPagesAndSocial:
    "Leave prices off the website, flyers, and social posts (D-044). The live site says price is discussed on the intro call.",
  trial:
    "A private trial exists (D-033): the next 10 Google reviews free within 30 days, owner approves every trial reply, then the bundle or a no-charge walk-away. At most 5 trial spots. Do not open with it.",
  retiredPrices: "Do not quote $159, $189, $250, or $80.",
};

export default defineTool({
  description:
    "Score one door against ReplyLoop red lines and the decided subscription. Call before any visit brief. Pass only facts the operator supplied or a dated source already states. Omit unknowns.",
  effect: "read",
  inputSchema: z.object({
    businessName: z.string().min(1),
    category: category.default("unknown"),
    inServiceArea: z.boolean().optional(),
    isChainOrFranchise: z.boolean().optional(),
    locationCountKnown: z.number().int().min(0).optional(),
    spokeToRole: role.default("unknown"),
    ownerNamed: z.boolean().optional(),
    sampleSize: z.number().int().min(0).optional(),
    countedUnanswered: z.number().int().min(0).optional(),
    lagExcluded: z.number().int().min(0).optional(),
    hasCountedLowStar: z.boolean().optional(),
    replyPattern: replyPattern.default("not_checked"),
    reviewsRecheckedToday: z.boolean().optional(),
    wantsIncentives: z.boolean().optional(),
    wantsOnlyHappyAsks: z.boolean().optional(),
    wantsPatientConfirmation: z.boolean().optional(),
    wantsToBuryReviews: z.boolean().optional(),
    accessOwnerKnown: z.boolean().optional(),
    approverKnown: z.boolean().optional(),
    signerInRoom: z.boolean().optional(),
    agreementReady: z.boolean().optional(),
  }),
  execute(input): DoorAssessment {
    const fitReasons: string[] = [];
    const missingBeforeTheDoor: string[] = [];
    const buyingInfluencesStillOpen: string[] = [];
    const subscriptionBlockers: string[] = [];
    const doNotSay = [
      "No scripture in a visit, email, or text.",
      "No promise of rankings, calls, covers, or review volume.",
      "No incentive, gift, discount, or favor for a review.",
      "No plan to ask only happy customers.",
      "No claim that ReplyLoop is HIPAA compliant or that a business associate agreement is unnecessary.",
      "For a health business, no confirmation that a reviewer is a patient or client, and no care, visit, diagnosis, treatment, staff, billing, or insurance detail.",
      decidedOffer.retiredPrices,
      decidedOffer.keepOffPublicPagesAndSocial,
    ];

    const walkAway =
      input.wantsIncentives === true ||
      input.wantsOnlyHappyAsks === true ||
      input.wantsPatientConfirmation === true ||
      input.wantsToBuryReviews === true ||
      input.isChainOrFranchise === true;

    if (input.wantsIncentives) fitReasons.push("They want a reward for reviews. Red line 5.");
    if (input.wantsOnlyHappyAsks) fitReasons.push("They want only happy customers asked. Red line 4.");
    if (input.wantsPatientConfirmation) {
      fitReasons.push("They want a public reply to confirm a patient. Red line 7.");
    }
    if (input.wantsToBuryReviews) {
      fitReasons.push("They want an honest negative review buried or removed.");
    }
    if (input.isChainOrFranchise) {
      fitReasons.push("Chain or franchise. GTM v5 says skip these.");
    }

    const healthProtocol = HEALTH.has(input.category);
    const outsideFirstSlice = !FIRST_SLICE.has(input.category);
    const reviewsChecked =
      input.reviewsRecheckedToday === true && input.replyPattern !== "not_checked";

    if (!reviewsChecked) {
      missingBeforeTheDoor.push(
        "Recheck the newest 10 Google reviews the day of the visit. Drop reviews younger than 7 days from the unanswered count. Record the date checked.",
      );
    }
    if (input.sampleSize !== undefined && input.countedUnanswered !== undefined) {
      if (input.countedUnanswered > input.sampleSize) {
        missingBeforeTheDoor.push(
          "The unanswered count is larger than the sample. Recount before the visit.",
        );
      }
    }
    if (input.ownerNamed !== true) {
      missingBeforeTheDoor.push(
        "Owner or signer name, from the site or the listing. If it is not printed, write not found. Do not infer a name.",
      );
      buyingInfluencesStillOpen.push("Economic buyer: the person who can sign and pay the $499 setup.");
    }
    if (input.locationCountKnown === undefined || input.locationCountKnown === 0) {
      missingBeforeTheDoor.push(
        "How many locations this legal entity runs. $350 covers one location. Another location is a separate quote.",
      );
    } else if (input.locationCountKnown > 1) {
      subscriptionBlockers.push(
        "More than one location. Quote each location at $350. Do not invent a multi-location discount.",
      );
    }
    if (input.inServiceArea === false) {
      fitReasons.push("Outside the Utah service area on the live site.");
    }
    if (input.category === "unknown") {
      missingBeforeTheDoor.push(
        "Business type: home care, dental, therapy, clinic, chiropractic, physical therapy, restaurant, or another local business.",
      );
    }

    const signerKnown =
      input.signerInRoom === true ||
      input.spokeToRole === "owner" ||
      input.spokeToRole === "administrator";
    if (!signerKnown) {
      buyingInfluencesStillOpen.push(
        "You have not confirmed the owner or administrator is the person in front of you.",
      );
      subscriptionBlockers.push("The signer is not confirmed in the room. Ask for them. Do not close with the front desk.");
    }
    if (input.accessOwnerKnown !== true) {
      buyingInfluencesStillOpen.push(
        "Technical buyer: who holds the Google Business Profile, Facebook, and Instagram logins.",
      );
      subscriptionBlockers.push("The person who can grant account access is not named.");
    }
    if (input.approverKnown !== true) {
      buyingInfluencesStillOpen.push(
        "User buyer: who approves held reviews and each month's posts, and by which channel.",
      );
      subscriptionBlockers.push("The approver for held reviews and monthly posts is not named.");
    }
    if (input.agreementReady !== true) {
      subscriptionBlockers.push(
        "The agreement is not confirmed ready. Do not ask for a signature or the setup fee until an attorney has reviewed it and every blank is filled.",
      );
    }
    if (!reviewsChecked) {
      subscriptionBlockers.push("The review sample has not been rechecked today.");
    }

    let responseMode: DoorAssessment["responseMode"] = "unknown";
    if (!reviewsChecked) responseMode = "unknown";
    else if (input.replyPattern === "replies_consistently") responseMode = "no_reply_gap";
    else if (
      input.sampleSize !== undefined &&
      input.sampleSize > 0 &&
      input.countedUnanswered === 0 &&
      input.replyPattern !== "skips_hard"
    ) {
      responseMode = "no_reply_gap";
    } else if (
      input.sampleSize !== undefined &&
      input.countedUnanswered !== undefined &&
      input.sampleSize >= 10 &&
      input.countedUnanswered <= 1
    ) {
      responseMode = "sparse";
    } else responseMode = "trouble";

    let fit: DoorAssessment["fit"];
    if (walkAway) fit = "walk_away";
    else if (!reviewsChecked || input.category === "unknown") fit = "gather_first";
    else if (input.inServiceArea === false) fit = "gather_first";
    else if (FIRST_SLICE.has(input.category) || SECOND_SLICE.has(input.category)) fit = "pursue";
    else fit = "operator_choice";

    if (fit === "pursue" && input.category === "home_care") {
      fitReasons.push("Home care in the service area is the first slice in GTM v5.");
    }
    if (fit === "pursue" && SECOND_SLICE.has(input.category)) {
      fitReasons.push(
        "This is the second slice: dental, therapy, clinic, chiropractic, or physical therapy. Health replies stay on the fixed-wording protocol.",
      );
    }
    if (fit === "operator_choice") {
      fitReasons.push(
        "This business is outside the home-care-first slice. Prep the visit because the operator named it. Red lines 1 through 6 still bind.",
      );
    }
    if (responseMode === "no_reply_gap") {
      fitReasons.push(
        "They already reply. Do not invent a reply gap. Lead with the monthly posts, the profile, and the workbook if those are actually quiet.",
      );
    }
    if (responseMode === "trouble") {
      fitReasons.push(
        "The checked sample shows an owner-reply gap. Use that gap only if it was rechecked today.",
      );
    }
    if (input.hasCountedLowStar) {
      fitReasons.push(
        "A counted review of 3 stars or lower has no owner reply. Mention the stars and the age. Do not read the review aloud.",
      );
    }

    const subscriptionReady = fit !== "walk_away" && subscriptionBlockers.length === 0;

    let singleSalesObjective: string;
    if (fit === "walk_away") {
      singleSalesObjective =
        "Thank them and leave. Do not book a follow-up to sell work that breaks a red line.";
    } else if (fit === "gather_first") {
      singleSalesObjective =
        "Finish the public recheck and learn who the owner is. Do not ask for the subscription on this stop.";
    } else if (!signerKnown) {
      singleSalesObjective =
        "Leave with a time to meet the owner or administrator. The front desk is not the sale.";
    } else if (input.agreementReady !== true) {
      singleSalesObjective =
        "Confirm locations, name the Google admin and the approver, and book the voice interview. The signature waits until the agreement is ready.";
    } else if (!subscriptionReady) {
      singleSalesObjective =
        "Name the signer, the approver, and the person who holds the logins, and book the voice interview.";
    } else {
      singleSalesObjective =
        "Sign the agreement and the scope, take the $499 setup before any audit or interview, and put the voice interview on the calendar. The first $350 is due when the first content batch is delivered, after the interview and account access are both done.";
    }

    if (healthProtocol) {
      doNotSay.push(
        "A public reply for this business uses general thanks and public facts only. A 3-star-or-lower reply stays unpublished until the owner has seen it.",
      );
    }

    return {
      businessName: input.businessName,
      fit,
      fitReasons,
      responseMode,
      healthProtocol,
      baaOpen: healthProtocol,
      outsideFirstSlice,
      missingBeforeTheDoor,
      buyingInfluencesStillOpen,
      subscriptionReady,
      subscriptionBlockers,
      singleSalesObjective,
      decidedOffer,
      doNotSay,
    };
  },
});
