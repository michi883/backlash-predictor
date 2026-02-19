/**
 * Audience archetype definitions and scoring weight configuration.
 * Modular and extensible — add/remove personas or adjust weights here.
 */

const PERSONAS = [
  {
    id: 'loyal_followers',
    name: 'Loyal Followers',
    description: 'Dedicated brand advocates who have followed and supported the brand for years.',
    psychographic: 'High emotional investment, forgiving of minor missteps, but feel betrayed by perceived dishonesty or major tone shifts.',
    evaluation_lens: 'Evaluate how this messaging might feel to someone who deeply trusts and identifies with the brand. Would it feel authentic and consistent, or would it feel like a departure that could erode loyalty?'
  },
  {
    id: 'skeptical_longtime',
    name: 'Skeptical Long-time Followers',
    description: 'People familiar with the brand who have grown increasingly critical of corporate messaging.',
    psychographic: 'Knowledgeable about the brand\'s history, quick to spot inconsistencies, values transparency over polish.',
    evaluation_lens: 'Evaluate through the lens of someone who knows the brand well and actively looks for gaps between messaging and reality. Would they call this out as performative or hypocritical?'
  },
  {
    id: 'first_time_viewers',
    name: 'First-time Viewers',
    description: 'People encountering the brand for the first time through this campaign.',
    psychographic: 'No prior context, forms immediate impressions, influenced heavily by tone and visual cues, may take claims at face value or find them suspicious.',
    evaluation_lens: 'Evaluate as someone with zero brand context. What first impression does this create? Could any claims seem too good to be true? Does the tone feel trustworthy or salesy?'
  },
  {
    id: 'industry_critics',
    name: 'Industry Critics',
    description: 'Journalists, analysts, and competitors who scrutinize campaigns professionally.',
    psychographic: 'Expert-level knowledge, evaluates claims against industry standards, looks for substantiation, low tolerance for vague superlatives.',
    evaluation_lens: 'Evaluate as a professional critic writing a review. Are claims substantiated? Are there logical gaps? Would this campaign become a case study in what not to do?'
  },
  {
    id: 'brand_safety_reviewers',
    name: 'Brand Safety Reviewers',
    description: 'Compliance officers, platform reviewers, and brand safety professionals.',
    psychographic: 'Risk-averse, regulatory-minded, evaluates for legal exposure, inclusivity gaps, and platform policy violations.',
    evaluation_lens: 'Evaluate for regulatory risk, inclusivity issues, potential for misinterpretation by diverse audiences, and whether disclaimers are adequate. Flag anything that could trigger a formal complaint.'
  }
];

/**
 * Risk dimension weights for computing overall backlash score.
 * Must sum to 1.0. Adjust to shift emphasis.
 */
const SCORING_WEIGHTS = {
  overclaim_risk: 0.30,
  tone_mismatch_risk: 0.25,
  authenticity_risk: 0.25,
  inclusivity_sensitivity: 0.20
};

module.exports = { PERSONAS, SCORING_WEIGHTS };
