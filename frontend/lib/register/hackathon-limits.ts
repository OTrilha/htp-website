/** Character limits for the hackathon selection answers. Text past max is cut, below min is rejected. */
export const ANSWER_LIMITS = {
  achievement: { min: 300, max: 1000 },
  topProject: { min: 400, max: 1500 },
} as const;
