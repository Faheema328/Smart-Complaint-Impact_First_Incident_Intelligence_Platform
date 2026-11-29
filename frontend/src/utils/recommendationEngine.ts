/**
 * Smart Incident Response Recommendation Engine for Dhaanish Chennai College of Engineering
 * Generates verified operational response checklists, responsible department routing,
 * and transparent reasoning grounded exclusively in real incident attributes.
 */

export interface ResponseRecommendation {
  responsibleTeam: string;
  recommendedSteps: string[];
  justification: string;
  requiredSafetyEquipment: string[];
  urgencyLevel: 'EMERGENCY_DISPATCH' | 'EXPEDITED_WORK' | 'SCHEDULED_MAINTENANCE' | 'ROUTINE';
}

export const generateResponseRecommendation = (
  categoryName?: string | null,
  priorityLevel?: string | null,
  locationName?: string | null,
  title?: string | null,
  description?: string | null
): ResponseRecommendation => {
  const cat = (categoryName || '').toUpperCase();
  const priority = (priorityLevel || 'LOW').toUpperCase();
  const loc = (locationName || 'Campus').toUpperCase();
  const fullText = `${title || ''} ${description || ''}`.toUpperCase();

  let responsibleTeam = 'Campus Estate & General Facilities Maintenance';
  let recommendedSteps: string[] = [
    'Inspect physical site and perform hazard assessment',
    'Verify affected population and coordinate temporary diversion if needed',
    'Complete technical repair and document photo proof of resolution',
    'Submit resolution summary with root cause for administrator sign-off'
  ];
  let justification = `Standard campus facilities protocol based on ${priority} priority triage.`;
  let requiredSafetyEquipment: string[] = ['Standard Campus Work Badge', 'Basic Hand Tool Kit'];
  let urgencyLevel: ResponseRecommendation['urgencyLevel'] = 'ROUTINE';

  if (priority === 'CRITICAL') {
    urgencyLevel = 'EMERGENCY_DISPATCH';
  } else if (priority === 'HIGH') {
    urgencyLevel = 'EXPEDITED_WORK';
  } else if (priority === 'MEDIUM') {
    urgencyLevel = 'SCHEDULED_MAINTENANCE';
  }

  // Domain-specific intelligence routing
  if (cat.includes('ELEC') || fullText.includes('POWER') || fullText.includes('SHOCK') || fullText.includes('WIRE') || fullText.includes('SHORT')) {
    responsibleTeam = 'Campus Electrical & Power Infrastructure Unit';
    requiredSafetyEquipment = ['Insulated Lineman Gloves (1000V rated)', 'Multimeter / Voltage Detector', 'Arc-Flash Face Shield', 'Lockout / Tagout (LOTO) Kit'];
    recommendedSteps = [
      'IMMEDIATE: Locate distribution feeder panel and safely de-energize circuit breaker',
      'Test for absence of nominal voltage using calibrated multimeter before touching conductors',
      'Cordon off immediate 3-meter zone with safety cones to prevent student / staff contact',
      'Isolate damaged conductor or terminal block and replace with rated specification',
      'Verify insulation resistance and re-energize circuit under supervised load'
    ];
    justification = `Identified as Electrical domain hazard. Severity is ${priority} with acute electrocution/fire risk. Location '${locationName || 'Campus'}' requires rapid electrical isolation.`;
  } else if (cat.includes('WATER') || cat.includes('PLUMB') || fullText.includes('LEAK') || fullText.includes('PIPE') || fullText.includes('OVERFLOW')) {
    responsibleTeam = 'Civil, Plumbing & Water Systems Unit';
    requiredSafetyEquipment = ['Waterproof Work Boots', 'Heavy-Duty Pipe Wrenches', 'Industrial Wet-Dry Vacuum', 'Submersible Sump Pump'];
    recommendedSteps = [
      'Locate and close secondary isolation ball-valve feeding the affected campus sector',
      'Deploy absorbent barriers or wet vacuum to arrest water migration into corridors/labs',
      'Inspect pipe joint for rupture, corrosion, or gasket failure and install replacement fitting',
      'Slowly restore main pressure and verify seal integrity under operational water pressure',
      'Ensure floor surfaces are thoroughly dried and treated to eliminate slip hazards'
    ];
    justification = `Water & Plumbing telemetry triggered. Rapid water shutoff prevents structural and moisture damage across '${locationName || 'Campus'}'.`;
  } else if (cat.includes('NET') || cat.includes('WIFI') || cat.includes('INTERNET') || fullText.includes('SWITCH') || fullText.includes('ROUTER') || fullText.includes('CABLE')) {
    responsibleTeam = 'Campus NOC & IT Network Operations Unit';
    requiredSafetyEquipment = ['Anti-Static ESD Wrist Strap', 'RJ45 Cable Tester / Fluke Certifier', 'Console Cable & Field Laptop'];
    recommendedSteps = [
      'Ping sector core distribution switch and check uplink interface status in NOC dashboard',
      'Inspect physical patch panel and PoE power injectors in local floor telecom rack',
      'Test cable continuity with RJ45 certifier; re-terminate damaged modular jacks if detected',
      'Verify DHCP pool headroom and VLAN assignment for academic/hostel subnet',
      'Confirm wireless access point broadcast and authenticate client test session'
    ];
    justification = `Categorized as IT & Network Infrastructure. Incident affects digital campus connectivity across '${locationName || 'Campus'}'.`;
  } else if (cat.includes('SAFE') || cat.includes('FIRE') || fullText.includes('HAZARD') || fullText.includes('SMOKE')) {
    responsibleTeam = 'Campus Safety, Fire & Hazard Rapid Response Unit';
    requiredSafetyEquipment = ['Class ABC Dry Powder Extinguisher', 'Emergency Evacuation Whistle / Megaphone', 'High-Visibility Safety Vest', 'Heavy Protective Gloves'];
    recommendedSteps = [
      'Trigger local building evacuation if fire or structural smoke threat is present',
      'Confirm fire suppression accessways and exit routes are completely unobstructed',
      'Deploy appropriate fire extinguisher or containment materials to eliminate active hazard',
      'Inspect fire alarm pull stations and smoke detector loop status in security console',
      'Coordinate with campus estate manager for formal safety clearance before re-entry'
    ];
    justification = `Safety hazard classification. Requires mandatory physical cordon and zero-tolerance emergency protocol at '${locationName || 'Campus'}'.`;
  } else if (cat.includes('SAN') || cat.includes('CLEAN') || fullText.includes('GARBAGE') || fullText.includes('WASTE')) {
    responsibleTeam = 'Campus Sanitation, Hygiene & Environmental Services';
    requiredSafetyEquipment = ['N95 Protective Respirator', 'Chemical-Resistant Nitrile Gloves', 'Hospital-Grade Disinfectant Sprayer', 'Biohazard Waste Bags'];
    recommendedSteps = [
      'Cordon off affected washroom or corridor facility with "Under Maintenance" signage',
      'Clear accumulated debris or blocked drainage using mechanical drain snake',
      'Apply hospital-grade antibacterial disinfectant across all contaminated surfaces',
      'Verify water flow and drainage gradient to prevent recurring waste backup',
      'Perform odor neutralization and reopen facility for general student use'
    ];
    justification = `Sanitation & Environmental health complaint. Proper decontamination prevents hygiene degradation at '${locationName || 'Campus'}'.`;
  } else if (cat.includes('FURN') || cat.includes('INFRA') || cat.includes('ROAD') || fullText.includes('DOOR') || fullText.includes('WINDOW')) {
    responsibleTeam = 'Campus Carpentry & Structural Infrastructure Unit';
    requiredSafetyEquipment = ['Safety Goggles', 'Heavy Duty Work Gloves', 'Steel-Toed Boots', 'Structural Fastener Kit'];
    recommendedSteps = [
      'Inspect damaged furniture or structural fixture for sharp edges or collapse hazards',
      'Safely remove broken components from classroom/corridor traffic path',
      'Fasten replacement hardware, hinges, or brackets using rated anchor screws',
      'Test load-bearing stability and verify smooth operation of hinges/locks',
      'Apply protective finishing and record asset maintenance log'
    ];
    justification = `Infrastructure & Physical Asset wear. Repair eliminates injury risks and restores classroom utility at '${locationName || 'Campus'}'.`;
  }

  // Location context refinement
  if (loc.includes('HOSTEL')) {
    justification += ' Note: Residential hostel location necessitates non-disruptive, expedited student welfare resolution.';
  } else if (loc.includes('BLOCK A') || loc.includes('BLOCK B')) {
    justification += ' Note: Academic complex location requires work scheduling around active lecture and laboratory hours.';
  } else if (loc.includes('CAFETERIA') || loc.includes('DINING')) {
    justification += ' Note: Dining sector location requires strict food-safety and non-toxic maintenance procedures.';
  }

  return {
    responsibleTeam,
    recommendedSteps,
    justification,
    requiredSafetyEquipment,
    urgencyLevel
  };
};

