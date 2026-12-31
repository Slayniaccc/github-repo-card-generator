/**
 * Every number the rating uses. The "How ratings are worked out" panel is generated from this object,
 * so the explanation can't drift from the maths. Weights must add up to 1.
 */
export const SCOUTING_RULES = {
  repoPoints: {
    tests: 25,
    ci: 20,
    recent: 20,
    readme: 15,
    licence: 10,
    descriptionAndTopic: 10,
  },
  recentDays: 90,
  readmeMinBytes: 300,
  consistencyWeeks: 26,
  rangeShareThreshold: 0.05,
  /** Rating for 1, 2, 3, 4 and 5+ languages above the threshold. */
  rangeScores: [40, 60, 75, 88, 99],
  impact: { multiplier: 25, forkWeight: 2 },
  weights: {
    quality: 0.3,
    consistency: 0.2,
    docs: 0.15,
    shipping: 0.15,
    range: 0.1,
    impact: 0.1,
  },
  ratedWithoutToken: 10,
  ratedWithToken: 100,
  ratedOnLowQuota: 6,
  lowQuota: 25,
} as const;

export type AttributeKey = keyof typeof SCOUTING_RULES.weights;
export type CheckKey = keyof typeof SCOUTING_RULES.repoPoints;

export const ATTRIBUTE_ORDER: AttributeKey[] = ['quality', 'consistency', 'docs', 'shipping', 'range', 'impact'];

export const ATTRIBUTE_INFO: Record<AttributeKey, { label: string; short: string; explains: string }> = {
  quality: { label: 'Quality', short: 'QUA', explains: 'Average repo score from the checks on each repo' },
  consistency: {
    label: 'Consistency',
    short: 'CON',
    explains: `Weeks with at least one commit in the last ${SCOUTING_RULES.consistencyWeeks}, across rated repos`,
  },
  docs: { label: 'Docs', short: 'DOC', explains: 'Share of README, description and topic points earned' },
  shipping: {
    label: 'Shipping',
    short: 'SHP',
    explains: 'Share of rated repos with a homepage, Pages site or deploy setup',
  },
  range: {
    label: 'Range',
    short: 'RNG',
    explains: `Languages above ${SCOUTING_RULES.rangeShareThreshold * 100}% of your code: 1 → 40, 2 → 60, 3 → 75, 4 → 88, 5 or more → 99`,
  },
  impact: {
    label: 'Impact',
    short: 'IMP',
    explains: 'Stars plus twice the forks, on a log scale, so one popular repo doesn’t decide everything',
  },
};

export const CHECK_INFO: Record<CheckKey, { label: string; missing: string }> = {
  tests: { label: 'Tests', missing: 'No tests' },
  ci: { label: 'CI', missing: 'No CI' },
  recent: { label: `Pushed in ${SCOUTING_RULES.recentDays} days`, missing: 'Quiet lately' },
  readme: { label: 'README', missing: 'Thin README' },
  licence: { label: 'Licence', missing: 'No licence' },
  descriptionAndTopic: { label: 'Description and topics', missing: 'No description or topics' },
};

export const CHECK_ORDER: CheckKey[] = ['tests', 'ci', 'recent', 'readme', 'licence', 'descriptionAndTopic'];
