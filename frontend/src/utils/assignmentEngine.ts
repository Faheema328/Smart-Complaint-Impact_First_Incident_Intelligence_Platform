import { StaffUserResponse, IncidentSummaryResponse } from '../types';

export interface OperatorRecommendation {
  operator: StaffUserResponse;
  suitabilityScore: number;
  matchReasons: string[];
  activeWorkload: number;
  isDomainMatch: boolean;
}

export const recommendOperatorForIncident = (
  operators: StaffUserResponse[],
  incident: IncidentSummaryResponse,
  allIncidents: IncidentSummaryResponse[] = []
): OperatorRecommendation | null => {
  if (!operators || operators.length === 0) return null;

  const cat = (incident.categoryName || (typeof incident.category === 'object' ? incident.category?.name : undefined) || '').toUpperCase();
  const contextText = `${cat} ${incident.title || ''} ${incident.description || ''}`.toUpperCase();

  // Compute live active workload per operator from real incidents list
  const workloadMap: Record<string, number> = {};
  allIncidents.forEach(inc => {
    const isUnresolved = inc.currentStatus !== 'RESOLVED' && inc.currentStatus !== 'CLOSED';
    if (isUnresolved && inc.assignedUser?.id) {
      const opId = String(inc.assignedUser.id);
      workloadMap[opId] = (workloadMap[opId] || 0) + 1;
    }
  });

  const scoredOperators: OperatorRecommendation[] = operators.map(op => {
    const opId = String(op.id);
    const activeWorkload = workloadMap[opId] ?? (op.activeAssignmentsCount ?? 0);
    const opText = `${op.fullName || ''} ${op.username || ''} ${op.email || ''}`.toUpperCase();

    let score = 50; // base score
    const matchReasons: string[] = [];
    let isDomainMatch = false;

    // 1. Workload factor (up to +35 pts for low workload)
    if (activeWorkload === 0) {
      score += 35;
      matchReasons.push('Optimal availability (0 active complaints in queue)');
    } else if (activeWorkload === 1) {
      score += 20;
      matchReasons.push('Low workload (1 active complaint in queue)');
    } else if (activeWorkload === 2) {
      score += 10;
      matchReasons.push('Moderate workload (2 active complaints in queue)');
    } else {
      score -= 15;
      matchReasons.push(`Elevated backlog (${activeWorkload} active complaints)`);
    }

    // 2. Domain Specialty factor (+25 pts for domain match)
    if (contextText.includes('ELEC') && (opText.includes('ELEC') || opText.includes('POWER') || opText.includes('TECH'))) {
      score += 25;
      isDomainMatch = true;
      matchReasons.push('Specialized in Electrical & Power infrastructure systems');
    } else if ((contextText.includes('WATER') || contextText.includes('LEAK') || contextText.includes('PLUMB')) && (opText.includes('PLUMB') || opText.includes('CIVIL') || opText.includes('WATER'))) {
      score += 25;
      isDomainMatch = true;
      matchReasons.push('Specialized in Civil, Water & Plumbing systems');
    } else if ((contextText.includes('NET') || contextText.includes('WIFI') || contextText.includes('LAN')) && (opText.includes('NET') || opText.includes('IT') || opText.includes('SYS'))) {
      score += 25;
      isDomainMatch = true;
      matchReasons.push('Specialized in Campus IT & Network Operations');
    } else if ((contextText.includes('SAFE') || contextText.includes('FIRE') || contextText.includes('HAZ')) && (opText.includes('SAFE') || opText.includes('SEC') || opText.includes('FIRE'))) {
      score += 25;
      isDomainMatch = true;
      matchReasons.push('Certified Campus Safety & Hazard Responder');
    } else if ((contextText.includes('SAN') || contextText.includes('WASTE') || contextText.includes('CLEAN')) && (opText.includes('SAN') || opText.includes('CLEAN') || opText.includes('HYG'))) {
      score += 25;
      isDomainMatch = true;
      matchReasons.push('Specialized in Campus Hygiene & Sanitation operations');
    }

    // If general operator with active account
    if (op.isActive) {
      score += 10;
    }

    // If no domain match, record general operational qualification
    if (!isDomainMatch) {
      matchReasons.push('General Operations resolver on duty with active triage credentials');
    }

    return {
      operator: op,
      suitabilityScore: Math.min(100, Math.max(10, score)),
      matchReasons,
      activeWorkload,
      isDomainMatch
    };
  });

  // Sort by suitability score descending, then active workload ascending
  scoredOperators.sort((a, b) => b.suitabilityScore - a.suitabilityScore || a.activeWorkload - b.activeWorkload);

  return scoredOperators[0] || null;
};
