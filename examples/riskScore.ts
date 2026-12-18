export function calculateTriageRiskScore(
  age: number,
  symptomCount: number,
  isCriticalFlag: boolean
): number {
  if (age < 0 || symptomCount < 0) {
    return 0;
  }

  let score = symptomCount * 12;

  if (age >= 65) {
    score += 30;
  } else if (age >= 40) {
    score += 15;
  }

  if (isCriticalFlag) {
    score *= 1.15;
  }

  return score >= 100 ? 100 : score;
}
