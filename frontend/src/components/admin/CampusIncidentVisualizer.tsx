import React, { useState, useEffect, useMemo } from 'react';
import {
  LucideIcon, Compass, Radio, Building2, Cpu, Home, Coffee, Car, Eye,
  AlertTriangle, Users, FileText, CheckCircle2, ChevronRight, Activity, X,
  GraduationCap, Info, Clock, ArrowLeft
} from 'lucide-react';
import { IncidentSummaryResponse } from '../../types';
import { PriorityBadge } from '../common/PriorityBadge';
import { StatusBadge } from '../common/StatusBadge';
import { formatIncidentId } from '../../utils/formatters';

export interface CampusIncidentVisualizerProps {
  incidents?: IncidentSummaryResponse[];
  isLoading?: boolean;
  error?: string | null;
  onSelectIncident?: (incidentId: any) => void;
}

interface CampusSector {
  id: string;
  name: string;
  code: string;
  category: string;
  description: string;
  icon: LucideIcon;
  defaultAccent: 'cyan' | 'blue' | 'violet' | 'emerald' | 'amber' | 'red';
  // Isometric coordinates for 3D projection (SVG canvas: 960x480)
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  departments?: { name: string; code: string }[];
  facilityHighlights?: string[];
}

// Exactly the 6 canonical campus locations arranged strictly according to DACE Campus Layout
const CANONICAL_SECTORS: CampusSector[] = [
  {
    id: 'loc-block-a',
    name: 'Block A',
    code: 'ZONE-A',
    category: 'Main Academic Complex',
    description: 'Central Administrative & Main Academic Complex (Ganesh College Structure)',
    icon: Building2,
    defaultAccent: 'cyan',
    x: 480,
    y: 310,
    width: 132,
    height: 74,
    depth: 54,
    departments: [
      { name: 'Artificial Intelligence and Data Science', code: 'AI & DS' },
      { name: 'Artificial Intelligence and Machine Learning', code: 'AI & ML' },
      { name: 'Robotics', code: 'Robotics' },
      { name: 'Computer Science and Business Systems', code: 'CSBS' }
    ],
    facilityHighlights: [
      'Main Academic & Administration Secretariat',
      'Principal Wing & Deans\' Offices',
      'Advanced AI & Machine Learning Research Centers',
      'Central Smart Lecture Theatres & Conference Auditorium'
    ]
  },
  {
    id: 'loc-block-b',
    name: 'Block B',
    code: 'ZONE-B',
    category: 'Engineering Dept',
    description: 'Engineering Departments & Advanced Laboratories (Directly Opposite Block A)',
    icon: Cpu,
    defaultAccent: 'blue',
    x: 480,
    y: 165,
    width: 122,
    height: 68,
    depth: 48,
    departments: [
      { name: 'Computer Science and Engineering', code: 'CSE' },
      { name: 'Electronics and Communication Engineering', code: 'ECE' },
      { name: 'Electrical and Electronics Engineering', code: 'EEE' }
    ],
    facilityHighlights: [
      'Core Computing Facilities & HPC Server Grid',
      'Embedded Systems, IoT & VLSI Testing Suites',
      'Power Electronics & Microprocessor Labs',
      'Engineering Hardware & Robotics Innovation Bay'
    ]
  },
  {
    id: 'loc-girls-hostel',
    name: 'Girls Hostel',
    code: 'ZONE-GH',
    category: 'Residential Complex',
    description: 'Girls Student Housing & Living Quarters (Right side, between Block A and Block B)',
    icon: Home,
    defaultAccent: 'violet',
    x: 750,
    y: 235,
    width: 104,
    height: 60,
    depth: 42,
    facilityHighlights: [
      'Girls Residential Hostel Complex',
      'Private Study Rooms & Library Lounges',
      'Dedicated Resident Dining Commons',
      '24/7 Monitored Security Gate & Healthcare Station'
    ]
  },
  {
    id: 'loc-garden-cafeteria',
    name: 'Garden Cafeteria',
    code: 'ZONE-GC',
    category: 'Central Dining',
    description: 'Campus Dining Commons & Open Garden Hub (Behind Block B, side-by-side with Boys Hostel)',
    icon: Coffee,
    defaultAccent: 'emerald',
    x: 430,
    y: 80,
    width: 88,
    height: 52,
    depth: 32,
    facilityHighlights: [
      'Central Campus Dining Commons & Open Garden Hub',
      'Multi-cuisine Food Court & Refreshment Bar',
      'Landscaped Outdoor Patio with Shaded Dining Umbrellas',
      'Open Green Commons & Gathering Plaza'
    ]
  },
  {
    id: 'loc-boys-hostel',
    name: 'Boys Hostel',
    code: 'ZONE-BH',
    category: 'Residential Complex',
    description: 'Boys Student Housing & Residential Quarters (Left side of academic blocks)',
    icon: Home,
    defaultAccent: 'amber',
    x: 230,
    y: 130,
    width: 108,
    height: 62,
    depth: 44,
    facilityHighlights: [
      'Boys Residential Hostel Complex',
      'Twin Resident Dormitory Towers with Elevated Skybridge',
      'Student Gymnasium & Indoor Sports Center',
      'Resident Warden Office & Collaborative Common Rooms'
    ]
  },
  {
    id: 'loc-parking-area',
    name: 'Parking Area',
    code: 'ZONE-PK',
    category: 'Transportation',
    description: 'Main Campus Exterior Vehicle Parking (Outside main campus area)',
    icon: Car,
    defaultAccent: 'cyan',
    x: 160,
    y: 360,
    width: 96,
    height: 54,
    depth: 22,
    facilityHighlights: [
      'Main Campus Exterior Vehicle & Logistics Parking Hub',
      'Open-air Striped Bays for Two-Wheelers & Four-Wheelers',
      'College Bus Depot & Logistics Staging Apron',
      'Perimeter Security Guardhouse, Barrier Arm & EV Stations'
    ]
  }
];

// Normalize real incident locationName strictly to canonical names
const normalizeToCanonicalLocation = (rawLocation?: string): string | null => {
  if (!rawLocation) return null;
  const trimmed = rawLocation.trim().toLowerCase();
  if (trimmed === 'block a' || trimmed.includes('block a')) return 'Block A';
  if (trimmed === 'block b' || trimmed.includes('block b')) return 'Block B';
  if (trimmed === 'girls hostel' || trimmed.includes('girls hostel')) return 'Girls Hostel';
  if (trimmed === 'boys hostel' || trimmed.includes('boys hostel')) return 'Boys Hostel';
  if (trimmed === 'garden cafeteria' || trimmed.includes('garden cafeteria') || trimmed.includes('cafeteria')) return 'Garden Cafeteria';
  if (trimmed === 'parking area' || trimmed.includes('parking')) return 'Parking Area';
  return null;
};

// Priority weight lookup strictly for highest-priority aggregation
const PRIORITY_WEIGHTS: Record<string, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1
};

// Aqua-Sentinel accent colors for campus sector secondary text
const SECTOR_SUBTITLE_ACCENTS: Record<string, string> = {
  cyan: '#7DD3FC',
  blue: '#93C5FD',
  violet: '#C4B5FD',
  emerald: '#6EE7B7',
  amber: '#FDBA74',
  red: '#FDA4AF'
};

// Aqua-Sentinel rectangular tinted badge styling for campus sector names
interface CampusLocationBadgeTheme {
  bg: string;
  border: string;
  text: string;
  dot: string;
}

const CAMPUS_LOCATION_BADGES: Record<string, CampusLocationBadgeTheme> = {
  'Block A': {
    bg: 'rgba(56, 189, 248, 0.12)',
    border: 'rgba(56, 189, 248, 0.35)',
    text: '#7DD3FC',
    dot: '#38BDF8'
  },
  'Block B': {
    bg: 'rgba(96, 165, 250, 0.12)',
    border: 'rgba(96, 165, 250, 0.35)',
    text: '#93C5FD',
    dot: '#60A5FA'
  },
  'Girls Hostel': {
    bg: 'rgba(139, 124, 255, 0.12)',
    border: 'rgba(139, 124, 255, 0.35)',
    text: '#C4B5FD',
    dot: '#8B7CFF'
  },
  'Garden Cafeteria': {
    bg: 'rgba(16, 185, 129, 0.12)',
    border: 'rgba(16, 185, 129, 0.40)',
    text: '#6EE7B7',
    dot: '#10B981'
  },
  'Boys Hostel': {
    bg: 'rgba(251, 146, 60, 0.12)',
    border: 'rgba(251, 146, 60, 0.38)',
    text: '#FDBA74',
    dot: '#FB923C'
  },
  'Parking Area': {
    bg: 'rgba(0, 210, 240, 0.12)',
    border: 'rgba(0, 210, 240, 0.35)',
    text: '#67E8F9',
    dot: '#00D2F0'
  }
};

const DEFAULT_LOCATION_BADGE: CampusLocationBadgeTheme = {
  bg: 'rgba(56, 189, 248, 0.12)',
  border: 'rgba(56, 189, 248, 0.35)',
  text: '#7DD3FC',
  dot: '#38BDF8'
};

const getSeverityTheme = (priority?: string | null) => {
  switch (priority) {
    case 'CRITICAL':
      return {
        color: '#FB7185',
        bg: 'rgba(251, 113, 133, 0.14)',
        border: 'rgba(251, 113, 133, 0.40)',
        label: 'CRITICAL',
        dot: '#FB7185'
      };
    case 'HIGH':
      return {
        color: '#FB923C',
        bg: 'rgba(251, 146, 60, 0.14)',
        border: 'rgba(251, 146, 60, 0.40)',
        label: 'HIGH',
        dot: '#FB923C'
      };
    case 'MEDIUM':
      return {
        color: '#FBBF24',
        bg: 'rgba(251, 191, 36, 0.14)',
        border: 'rgba(251, 191, 36, 0.40)',
        label: 'MEDIUM',
        dot: '#FBBF24'
      };
    case 'LOW':
      return {
        color: '#60A5FA',
        bg: 'rgba(96, 165, 250, 0.14)',
        border: 'rgba(96, 165, 250, 0.40)',
        label: 'LOW',
        dot: '#60A5FA'
      };
    default:
      return {
        color: '#94A3B8',
        bg: 'rgba(148, 163, 184, 0.12)',
        border: 'rgba(148, 163, 184, 0.25)',
        label: 'OPTIMAL',
        dot: '#34D399'
      };
  }
};

const formatIncidentTime = (iso?: string | null): string => {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
};

const getIncidentDepartment = (incident: IncidentSummaryResponse, sector?: CampusSector | null): string | null => {
  if (!sector || !sector.departments || sector.departments.length === 0) return null;
  const text = `${incident.title} ${incident.description || ''} ${incident.categoryName || ''}`.toLowerCase();
  for (const dept of sector.departments) {
    if (text.includes(dept.code.toLowerCase()) || text.includes(dept.name.toLowerCase())) {
      return dept.name;
    }
  }
  return null;
};

// Stable, deterministic offset calculation for multi-incident positioning
const getBeaconOffset = (index: number, total: number): { dx: number; dy: number } => {
  if (total <= 1) return { dx: 0, dy: -6 };
  if (total === 2) return { dx: index === 0 ? -16 : 16, dy: -6 };
  if (total === 3) return { dx: (index - 1) * 18, dy: index === 1 ? -12 : -4 };
  if (total === 4) {
    const offsets = [
      { dx: -18, dy: -10 },
      { dx: 18, dy: -10 },
      { dx: -14, dy: -2 },
      { dx: 14, dy: -2 }
    ];
    return offsets[index] || { dx: 0, dy: -6 };
  }
  const angle = (index / total) * Math.PI * 2;
  return { dx: Math.cos(angle) * 24, dy: -6 + Math.sin(angle) * 12 };
};

// Calculate radius strictly based on priorityLevel, with subtle population impact nuance
const getBeaconRadius = (pLevel: string, affectedPop?: number): number => {
  let base = 5.0;
  if (pLevel === 'CRITICAL') base = 10.5;
  else if (pLevel === 'HIGH') base = 8.5;
  else if (pLevel === 'MEDIUM') base = 6.5;
  else if (pLevel === 'LOW') base = 5.0;

  if (typeof affectedPop === 'number') {
    if (affectedPop >= 50) base += 1.5;
    else if (affectedPop >= 20) base += 1.0;
    else if (affectedPop >= 5) base += 0.5;
  }
  return base;
};

const getReportRingProps = (reportCount?: number): { strokeWidth: number; opacityMultiplier: number; strokeDasharray: string } => {
  const count = typeof reportCount === 'number' ? reportCount : 1;
  if (count >= 5) {
    return { strokeWidth: 1.8, opacityMultiplier: 1.25, strokeDasharray: '4 2' };
  }
  if (count >= 2) {
    return { strokeWidth: 1.4, opacityMultiplier: 1.1, strokeDasharray: '3 3' };
  }
  return { strokeWidth: 1.0, opacityMultiplier: 1.0, strokeDasharray: '3 4' };
};

// Network pathway segments between canonical sectors (matching new spacious canvas)
interface CampusPathwaySegment {
  id: string;
  fromSectorId: string;
  toSectorId: string;
  pathD: string;
}

const CAMPUS_PATHWAY_SEGMENTS: CampusPathwaySegment[] = [
  // Central Academic Promenade: Block A to Block B
  { id: 'path-a-b', fromSectorId: 'loc-block-a', toSectorId: 'loc-block-b', pathD: 'M 480 310 L 480 165' },
  // Behind Block B to Garden Cafeteria
  { id: 'path-b-gc', fromSectorId: 'loc-block-b', toSectorId: 'loc-garden-cafeteria', pathD: 'M 480 165 L 430 80' },
  // Boys' Hostel to Garden Cafeteria (side-by-side connector)
  { id: 'path-bh-gc', fromSectorId: 'loc-boys-hostel', toSectorId: 'loc-garden-cafeteria', pathD: 'M 230 130 L 430 80' },
  // Boys' Hostel to Block B (left side to academic block)
  { id: 'path-bh-b', fromSectorId: 'loc-boys-hostel', toSectorId: 'loc-block-b', pathD: 'M 230 130 L 480 165' },
  // Girls' Hostel to Block A (right side connector)
  { id: 'path-gh-a', fromSectorId: 'loc-girls-hostel', toSectorId: 'loc-block-a', pathD: 'M 750 235 L 480 310' },
  // Girls' Hostel to Block B (right side connector)
  { id: 'path-gh-b', fromSectorId: 'loc-girls-hostel', toSectorId: 'loc-block-b', pathD: 'M 750 235 L 480 165' },
  // Outside Parking to Main Campus Entrance at Block A
  { id: 'path-pa-a', fromSectorId: 'loc-parking-area', toSectorId: 'loc-block-a', pathD: 'M 160 360 L 480 310' },
  // Outside Parking to Boys' Hostel Perimeter Road
  { id: 'path-pa-bh', fromSectorId: 'loc-parking-area', toSectorId: 'loc-boys-hostel', pathD: 'M 160 360 L 230 130' }
];

export const CampusIncidentVisualizer: React.FC<CampusIncidentVisualizerProps> = ({
  incidents = [],
  isLoading = false,
  error = null,
  onSelectIncident
}) => {
  const [selectedSectorId, setSelectedSectorId] = useState<string | null>(null);
  const [hoveredSectorId, setHoveredSectorId] = useState<string | null>(null);
  const [hoveredIncident, setHoveredIncident] = useState<IncidentSummaryResponse | null>(null);
  const [beaconTooltipPos, setBeaconTooltipPos] = useState<{ x: number; y: number } | null>(null);

  // Accessibility: detect and respect prefers-reduced-motion
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // Responsive state for desktop side-by-side tooltip vs mobile stacked tooltip
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.innerWidth > 860;
  });
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(min-width: 861px)');
    setIsDesktop(mql.matches);
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  // Keyboard accessibility: dismiss popups and HUD on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHoveredIncident(null);
        setBeaconTooltipPos(null);
        setSelectedSectorId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Dynamic smart tooltip placement based on beacon coordinates (viewBox 960x480)
  const tooltipPlacement = useMemo(() => {
    if (!beaconTooltipPos) return null;

    if (isDesktop) {
      // Desktop: Place tooltip BESIDE the building to never cover the 3D architecture
      // For Block A: Move tooltip 115px to the left of the beacon into open terrain so its right edge
      // is at 365px, completely clear of Block A's building footprint (left edge 414px) and label plaque (left edge 408px).
      // ty is set to -58% so the lower edge sits well above the Parking Area label plaque (y: 307-333px),
      // keeping the Parking Area label fully visible and unobstructed while maintaining horizontal connector alignment.
      if (hoveredSectorId === 'loc-block-a') {
        const gap = 115;
        return {
          side: 'left' as const,
          tx: `calc(-100% - ${gap}px)`,
          txStart: `calc(-100% - ${gap - 10}px)`,
          ty: '-58%',
          tyStart: '-58%',
          arrowSide: 'right' as const,
          arrowTop: '58%',
          connectorWidth: gap
        };
      }

      // Girls' Hostel: Placed to the left of the beacon into the quadrangle lawn
      if (hoveredSectorId === 'loc-girls-hostel' || beaconTooltipPos.x > 640) {
        const gap = 64;
        return {
          side: 'left' as const,
          tx: `calc(-100% - ${gap}px)`,
          txStart: `calc(-100% - ${gap - 8}px)`,
          ty: '-50%',
          tyStart: '-50%',
          arrowSide: 'right' as const,
          arrowTop: '50%',
          connectorWidth: gap
        };
      }

      const ty = hoveredSectorId === 'loc-garden-cafeteria' ? '-15%' :
                 hoveredSectorId === 'loc-parking-area' ? '-65%' : '-50%';

      const arrowTop = hoveredSectorId === 'loc-garden-cafeteria' ? '25%' :
                       hoveredSectorId === 'loc-parking-area' ? '65%' : '50%';

      return {
        side: 'right' as const,
        tx: '22px',
        txStart: '14px',
        ty,
        tyStart: ty,
        arrowSide: 'left' as const,
        arrowTop
      };
    }

    // Mobile: Exact unchanged mobile tooltip positioning from Phase 2.1
    const isBelow = beaconTooltipPos.y < 360;
    let tx = '-50%';
    let arrowLeft = '50%';

    if (beaconTooltipPos.x < 280) {
      // Near left boundary (Parking x=160, Boys Hostel x=230): flow to the right
      tx = '-10%';
      arrowLeft = '14%';
    } else if (beaconTooltipPos.x > 680) {
      // Near right boundary (Girls Hostel x=750): flow to the left
      tx = '-90%';
      arrowLeft = '86%';
    }

    const ty = isBelow ? '14px' : 'calc(-100% - 14px)';
    const tyStart = isBelow ? '6px' : 'calc(-100% - 6px)';

    return {
      side: 'bottom' as const,
      isBelow,
      tx,
      txStart: tx,
      ty,
      tyStart,
      arrowSide: isBelow ? ('top' as const) : ('bottom' as const),
      arrowLeft
    };
  }, [beaconTooltipPos, hoveredSectorId, isDesktop]);

  const effectiveIncidents = (typeof window !== 'undefined' && (window as any).__MOCK_EMPTY_RADAR__) ? [] : incidents;

  // Map real incidents by canonical location
  const incidentsBySector = React.useMemo(() => {
    const map: Record<string, IncidentSummaryResponse[]> = {
      'Block A': [],
      'Block B': [],
      'Girls Hostel': [],
      'Boys Hostel': [],
      'Garden Cafeteria': [],
      'Parking Area': []
    };

    const unmapped: IncidentSummaryResponse[] = [];

    effectiveIncidents.forEach(inc => {
      const canonicalName = normalizeToCanonicalLocation(inc.locationName || (inc as any).location?.name);
      if (canonicalName && map[canonicalName]) {
        map[canonicalName].push(inc);
      } else {
        unmapped.push(inc);
      }
    });

    return { map, unmapped, unmappedCount: unmapped.length };
  }, [effectiveIncidents]);

  // Aggregate stats strictly per sector from real incident data
  const sectorMetrics = React.useMemo(() => {
    const metrics: Record<string, {
      sectorIncidents: IncidentSummaryResponse[];
      activeIncidents: IncidentSummaryResponse[];
      resolvedIncidents: IncidentSummaryResponse[];
      activeCount: number;
      resolvedCount: number;
      totalCount: number;
      highestPriority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | null;
      highestScore: number;
      totalPopulation: number;
      totalReports: number;
      hasActiveIncident: boolean;
      beaconColor: string;
      beaconRadius: number;
    }> = {};

    CANONICAL_SECTORS.forEach(sec => {
      const secIncidents = incidentsBySector.map[sec.name] || [];
      const active = secIncidents.filter(inc => {
        const st = (inc.currentStatus || inc.status || '').toUpperCase();
        return st !== 'RESOLVED' && st !== 'DUPLICATE' && st !== 'CLOSED';
      });
      const resolved = secIncidents.filter(inc => {
        const st = (inc.currentStatus || inc.status || '').toUpperCase();
        return st === 'RESOLVED' || st === 'CLOSED';
      });

      let highestPri: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | null = null;
      let highestWeight = 0;
      let highestScore = 0;
      let totalPop = 0;
      let totalRep = 0;

      // Note: calculate priority metrics strictly over active incidents so resolved records never pollute live metrics
      active.forEach(inc => {
        const pLevel = inc.priorityLevel ? (inc.priorityLevel.toUpperCase() as 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW') : 'LOW';
        const weight = PRIORITY_WEIGHTS[pLevel] || 1;
        if (weight > highestWeight) {
          highestWeight = weight;
          highestPri = pLevel;
        }
        const score = typeof inc.priorityScore === 'number' ? inc.priorityScore :
                      typeof inc.currentPriorityScore === 'number' ? inc.currentPriorityScore : 0;
        if (score > highestScore) {
          highestScore = score;
        }
        totalPop += typeof inc.totalAffectedPopulation === 'number' ? inc.totalAffectedPopulation : 0;
        totalRep += typeof inc.reportCount === 'number' ? inc.reportCount : 1;
      });

      const beaconColor =
        highestPri === 'CRITICAL' ? '#FB7185' :
        highestPri === 'HIGH' ? '#FB923C' :
        highestPri === 'MEDIUM' ? '#FBBF24' :
        highestPri === 'LOW' ? '#60A5FA' : 'var(--text-muted)';

      const beaconRadius =
        highestPri === 'CRITICAL' ? 10 :
        highestPri === 'HIGH' ? 8 :
        highestPri === 'MEDIUM' ? 6 : 5;

      metrics[sec.id] = {
        sectorIncidents: secIncidents,
        activeIncidents: active,
        resolvedIncidents: resolved,
        activeCount: active.length,
        resolvedCount: resolved.length,
        totalCount: secIncidents.length,
        highestPriority: highestPri,
        highestScore,
        totalPopulation: totalPop,
        totalReports: totalRep,
        hasActiveIncident: active.length > 0,
        beaconColor,
        beaconRadius
      };
    });

    return metrics;
  }, [incidentsBySector]);

  // Data-driven active pathway relationships: illuminated only when supported by active incident data
  const activePathways = useMemo(() => {
    return CAMPUS_PATHWAY_SEGMENTS.map(seg => {
      const fromStats = sectorMetrics[seg.fromSectorId];
      const toStats = sectorMetrics[seg.toSectorId];

      const fromActive = fromStats?.hasActiveIncident;
      const toActive = toStats?.hasActiveIncident;

      if (!fromActive && !toActive) {
        return null;
      }

      const isCorrelated = fromActive && toActive;
      const isSelectedIncident = (selectedSectorId === seg.fromSectorId && fromActive) || 
                                 (selectedSectorId === seg.toSectorId && toActive) ||
                                 (hoveredSectorId === seg.fromSectorId && fromActive) ||
                                 (hoveredSectorId === seg.toSectorId && toActive);

      if (!isCorrelated && !isSelectedIncident) {
        return null;
      }

      const pLevel = (fromActive ? fromStats?.highestPriority : toStats?.highestPriority) || 'LOW';
      const color =
        pLevel === 'CRITICAL' ? '#FB7185' :
        pLevel === 'HIGH' ? '#FB923C' :
        pLevel === 'MEDIUM' ? '#FBBF24' : '#60A5FA';

      const strokeWidth = pLevel === 'CRITICAL' ? 1.8 : pLevel === 'HIGH' ? 1.5 : 1.2;
      const opacity = isSelectedIncident ? 0.85 : isCorrelated ? 0.72 : 0.45;
      const dur = pLevel === 'CRITICAL' ? '3.5s' : pLevel === 'HIGH' ? '4.5s' : '5.5s';
      const dashArray = pLevel === 'CRITICAL' ? '8 24' : '6 28';

      return {
        ...seg,
        color,
        strokeWidth,
        opacity,
        dur,
        dashArray
      };
    }).filter(Boolean) as (CampusPathwaySegment & {
      color: string;
      strokeWidth: number;
      opacity: number;
      dur: string;
      dashArray: string;
    })[];
  }, [sectorMetrics, selectedSectorId, hoveredSectorId]);

  const activeSectorId = selectedSectorId || hoveredSectorId;
  const activeSector = CANONICAL_SECTORS.find(s => s.id === activeSectorId) || null;
  const activeSectorStats = activeSector ? sectorMetrics[activeSector.id] : null;

  const totalActiveIncidents = effectiveIncidents.filter(i => {
    const st = (i.currentStatus || i.status || '').toUpperCase();
    return st !== 'RESOLVED' && st !== 'DUPLICATE' && st !== 'CLOSED';
  }).length;

  const isCompactEmpty = !isLoading && !error && totalActiveIncidents === 0 && selectedSectorId === null;

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid var(--border-color)' }}>
      <style>{`
        @keyframes tooltipFadeIn {
          from {
            opacity: 0;
            transform: translate(var(--tt-tx-start, var(--tt-tx, -50%)), var(--tt-ty-start, var(--tt-ty, 0px))) scale(0.96);
          }
          to {
            opacity: 1;
            transform: translate(var(--tt-tx, -50%), var(--tt-ty, 0px)) scale(1);
          }
        }
        .campus-radar-canvas g[role="button"]:focus-visible {
          outline: 2px solid #00D2F0 !important;
          outline-offset: 4px;
        }
        .campus-radar-canvas g[role="button"]:focus:not(:focus-visible) {
          outline: none;
        }
        .card-interactive:focus-visible {
          outline: 2px solid #00D2F0 !important;
          outline-offset: 2px;
        }
        .campus-view-main {
          display: flex;
          flex-direction: row;
          align-items: stretch;
          position: relative;
          background-color: #030712;
          background-image:
            radial-gradient(circle at 50% 50%, rgba(0, 210, 240, 0.08) 0%, transparent 70%),
            radial-gradient(circle at 80% 25%, rgba(139, 124, 255, 0.07) 0%, transparent 55%),
            radial-gradient(circle at 20% 75%, rgba(96, 165, 250, 0.07) 0%, transparent 55%),
            linear-gradient(rgba(255, 255, 255, 0.015) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255, 255, 255, 0.015) 1px, transparent 1px);
          background-size: 100% 100%, 100% 100%, 100% 100%, 40px 40px, 40px 40px;
          min-height: 480px;
          transition: all 0.25s ease;
        }
        .campus-view-main.campus-view-compact-empty {
          min-height: 320px;
        }
        .campus-canvas-col {
          flex: 1 1 0%;
          min-width: 0;
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          justifyContent: center;
          padding: 0.75rem 1rem;
        }
        .campus-view-compact-empty .campus-canvas-col {
          padding: 0.5rem 1rem;
        }
        .campus-radar-canvas {
          width: 100%;
          max-width: 1020px;
          height: auto;
          max-height: 520px;
          display: block;
          overflow: visible;
          transition: max-height 0.25s cubic-bezier(0.16, 1, 0.3, 1), max-width 0.25s ease;
        }
        .campus-view-compact-empty .campus-radar-canvas {
          max-height: 340px;
        }
        .campus-canvas-hint {
          position: absolute;
          bottom: 0.75rem;
          left: 50%;
          transform: translateX(-50%);
          background-color: rgba(10, 15, 29, 0.90);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          border: 1px solid rgba(0, 210, 240, 0.25);
          border-radius: 20px;
          padding: 0.35rem 0.85rem;
          font-size: 0.72rem;
          color: var(--text-muted);
          display: flex;
          align-items: center;
          gap: 0.45rem;
          pointer-events: none;
          z-index: 5;
          white-space: nowrap;
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4);
        }
        .campus-incident-tooltip {
          min-width: min(220px, calc(100vw - 3rem));
          max-width: min(300px, calc(100vw - 2rem));
          padding: 0.75rem 1rem;
        }
        .campus-inspector-panel {
          flex: 0 0 350px;
          max-width: 380px;
          width: 350px;
          background-color: rgba(10, 15, 29, 0.96);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border-left: 1px solid var(--border-color);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          box-shadow: -8px 0 24px rgba(0, 0, 0, 0.45);
          z-index: 8;
          animation: inspectorSlideIn 0.22s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes inspectorSlideIn {
          from {
            opacity: 0;
            transform: translateX(18px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
        .campus-inspector-header {
          padding: 0.85rem 1rem;
          border-bottom: 1px solid var(--border-light);
          background-color: rgba(15, 23, 42, 0.85);
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
          flex-shrink: 0;
        }
        .campus-inspector-body {
          padding: 0.85rem 1rem;
          flex: 1 1 auto;
          overflow-y: auto;
          overscroll-behavior: contain;
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .campus-inspector-body::-webkit-scrollbar {
          width: 4px;
        }
        .campus-inspector-body::-webkit-scrollbar-track {
          background: transparent;
        }
        .campus-inspector-body::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.16);
          border-radius: 4px;
        }
        .campus-inspector-body::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.28);
        }
        .campus-inspector-panel button:focus-visible,
        .campus-inspector-panel [role="button"]:focus-visible {
          outline: 2px solid #00D2F0 !important;
          outline-offset: 2px;
        }
        @media (max-width: 1080px) and (min-width: 861px) {
          .campus-inspector-panel {
            flex: 0 0 310px;
            max-width: 320px;
            width: 310px;
          }
        }
        @media (max-width: 860px) {
          .campus-view-main {
            flex-direction: column !important;
            min-height: auto !important;
          }
          .campus-view-main.campus-view-compact-empty {
            min-height: auto !important;
          }
          .campus-canvas-col {
            flex: 0 0 auto !important;
            min-height: auto !important;
            padding: 0.35rem 0.25rem !important;
            width: 100% !important;
            box-sizing: border-box !important;
          }
          .campus-radar-canvas {
            max-height: none !important;
            width: 100% !important;
            height: auto !important;
            aspect-ratio: 2 / 1 !important;
            display: block !important;
          }
          .campus-canvas-hint {
            position: static !important;
            transform: none !important;
            margin: 0.4rem auto 0.2rem !important;
            max-width: calc(100% - 1rem) !important;
            white-space: normal !important;
            text-align: center !important;
            font-size: 0.6875rem !important;
            padding: 0.25rem 0.65rem !important;
          }
          .campus-inspector-panel {
            flex: 0 0 auto !important;
            width: 100% !important;
            max-width: 100% !important;
            border-left: none !important;
            border-top: 1px solid var(--border-color) !important;
            max-height: 380px !important;
            animation: inspectorSlideUp 0.22s cubic-bezier(0.16, 1, 0.3, 1);
          }
        }
        @media (max-width: 480px) {
          .campus-canvas-col {
            padding: 0.25rem 0 !important;
          }
          .campus-inspector-panel {
            max-height: 340px !important;
          }
          .campus-inspector-header {
            padding: 0.75rem 0.85rem !important;
          }
          .campus-inspector-body {
            padding: 0.75rem 0.85rem !important;
          }
          .campus-incident-tooltip {
            min-width: 170px !important;
            max-width: min(240px, calc(100vw - 1.5rem)) !important;
            padding: 0.5rem 0.65rem !important;
            gap: 0.25rem !important;
          }
        }
        @keyframes inspectorSlideUp {
          from {
            opacity: 0;
            transform: translateY(18px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @media (max-width: 680px) {
          .campus-radar-legend-bar {
            order: 3;
            width: 100%;
            justify-content: space-around;
            flex-wrap: wrap;
            gap: 0.5rem;
            margin-top: 0.25rem;
          }
        }
        @media (max-width: 420px) {
          .campus-radar-legend-bar {
            justify-content: center;
            gap: 0.4rem 0.65rem;
            padding: 0.35rem 0.5rem !important;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .campus-radar-canvas animate,
          .campus-radar-canvas animateTransform {
            dur: 0s !important;
            repeatCount: 1 !important;
          }
          .campus-radar-canvas * {
            animation: none !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>

      {/* Visualizer Command Header */}
      <div className="window-bar" style={{ padding: '0.75rem 1.125rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
          <div className="window-dots">
            <span className="window-dot window-dot-red" />
            <span className="window-dot window-dot-amber" />
            <span className="window-dot window-dot-emerald" />
          </div>
          <div className="campus-radar-title-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Compass size={16} style={{ color: 'var(--accent-cyan)', flexShrink: 0 }} />
            <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#F0F9FF', letterSpacing: '0.04em', whiteSpace: 'nowrap' }}>
              CAMPUS DIGITAL TWIN
            </span>
            <span className="campus-radar-title-sub" style={{ fontSize: '0.72rem', color: '#7DD3FC', fontWeight: 500, marginLeft: '0.25rem' }}>
              // Dhaanish Chennai College of Engineering (DACE)
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Beacon Priority Legend Integrated directly in Toolbar */}
          <div
            className="campus-radar-legend-bar"
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.65rem',
              backgroundColor: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid var(--border-light)',
              borderRadius: '6px',
              padding: '0.25rem 0.6rem',
              fontSize: '0.6875rem',
              fontWeight: 600,
              letterSpacing: '0.03em'
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', whiteSpace: 'nowrap' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#FB7185', boxShadow: '0 0 6px #FB7185', flexShrink: 0 }} />
              <span style={{ color: '#FECDD3' }}>CRITICAL</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', whiteSpace: 'nowrap' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#FB923C', boxShadow: '0 0 6px #FB923C', flexShrink: 0 }} />
              <span style={{ color: '#FED7AA' }}>HIGH</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', whiteSpace: 'nowrap' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#FBBF24', boxShadow: '0 0 6px #FBBF24', flexShrink: 0 }} />
              <span style={{ color: '#FDE68A' }}>MEDIUM</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', whiteSpace: 'nowrap' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#60A5FA', boxShadow: '0 0 6px #60A5FA', flexShrink: 0 }} />
              <span style={{ color: '#BFDBFE' }}>LOW</span>
            </span>
          </div>

          {isLoading ? (
            <span className="badge badge-secondary" style={{ fontSize: '0.68rem' }}>
              ACQUIRING TELEMETRY...
            </span>
          ) : totalActiveIncidents > 0 ? (
            <span className="badge badge-critical" style={{ fontSize: '0.68rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span className="pulse-dot" style={{ width: '6px', height: '6px', backgroundColor: '#FB7185', boxShadow: '0 0 6px #FB7185' }} />
              {totalActiveIncidents} ACTIVE INCIDENT{totalActiveIncidents > 1 ? 'S' : ''} DETECTED
            </span>
          ) : (
            <span className="badge badge-success" style={{ fontSize: '0.68rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span className="pulse-dot" style={{ width: '6px', height: '6px' }} />
              ALL 6 SECTORS CLEAR · 0 ACTIVE INCIDENTS
            </span>
          )}

          {incidentsBySector.unmappedCount > 0 && (
            <span className="badge badge-secondary" style={{ fontSize: '0.68rem' }} title="Incidents without a valid campus facility name">
              {incidentsBySector.unmappedCount} UNMAPPED
            </span>
          )}
        </div>
      </div>

      {/* Main Campus Visualization Area: 3D Isometric Canvas + Dedicated Inspector Side Panel */}
      <div className={`campus-view-main ${isCompactEmpty ? 'campus-view-compact-empty' : ''}`}>
        {/* Left Column: 3D Isometric Canvas */}
        <div className="campus-canvas-col">
        {/* Loading Overlay */}
        {isLoading && (
          <div style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(3, 7, 18, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10,
            color: 'var(--accent-cyan)',
            fontSize: '0.84rem',
            fontWeight: 600,
            gap: '0.5rem'
          }}>
            <Radio size={16} className="animate-spin" /> Acquiring live incident telemetry...
          </div>
        )}

        {/* Error Overlay */}
        {error && !isLoading && (
          <div style={{
            position: 'absolute',
            top: '1rem',
            left: '1rem',
            right: '1rem',
            zIndex: 9,
            backgroundColor: 'var(--accent-red-bg)',
            border: '1px solid var(--accent-red-border)',
            borderRadius: '8px',
            padding: '0.625rem 1rem',
            color: 'var(--accent-red)',
            fontSize: '0.78rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <AlertTriangle size={14} style={{ color: 'var(--accent-red)' }} /> Telemetry notice: {error}
          </div>
        )}

        {/* SVG Isometric Canvas (Spacious 960 x 480) */}
        <svg
          className="campus-radar-canvas"
          viewBox="0 0 960 480"
          onClick={() => {
            setHoveredIncident(null);
            setBeaconTooltipPos(null);
          }}
          style={{
            overflow: 'visible'
          }}
        >
          <defs>
            {/* Dedicated Priority-Tuned Glow Filters */}
            <filter id="beacon-glow-critical" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="6" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <filter id="beacon-glow-high" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="4.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <filter id="beacon-glow-medium" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <filter id="beacon-glow-low" x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>

            {/* Hover-Strengthened Beacon Glow Filters */}
            <filter id="beacon-glow-hover-critical" x="-70%" y="-70%" width="240%" height="240%">
              <feGaussianBlur stdDeviation="9.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <filter id="beacon-glow-hover-high" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="7.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <filter id="beacon-glow-hover-medium" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="6" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <filter id="beacon-glow-hover-low" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="4.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>

            {/* Vertical Light Beam Gradients */}
            <linearGradient id="beam-grad-red" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#FB7185" stopOpacity="0.8" />
              <stop offset="40%" stopColor="#FB7185" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#FB7185" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="beam-grad-amber" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#FB923C" stopOpacity="0.65" />
              <stop offset="50%" stopColor="#FB923C" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#FB923C" stopOpacity="0" />
            </linearGradient>

            {/* Shading & Edge Filters */}
            <filter id="shadow-soft" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
            <filter id="subtle-edge-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="1.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <filter id="tree-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="1" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>

            {/* Digital Terrain Podium Gradients */}
            <linearGradient id="grad-terrain-top" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#081426" stopOpacity="0.96" />
              <stop offset="50%" stopColor="#0a192e" stopOpacity="0.94" />
              <stop offset="100%" stopColor="#050e1c" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="grad-terrain-bevel-l" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0b223d" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#030914" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="grad-terrain-bevel-r" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#07172b" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#02060e" stopOpacity="0.98" />
            </linearGradient>

            {/* Roadway & Pavement Gradients */}
            <linearGradient id="grad-road-asphalt" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0f1f33" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#081220" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="grad-walkway" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#142c47" stopOpacity="0.75" />
              <stop offset="100%" stopColor="#0d1f33" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient id="grad-lawn-emerald" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0d3627" stopOpacity="0.88" />
              <stop offset="60%" stopColor="#08241b" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#04140f" stopOpacity="0.94" />
            </linearGradient>

            {/* Facade Glass & Wall Gradients */}
            <linearGradient id="grad-glass-cyan" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.25" />
            </linearGradient>
            <linearGradient id="grad-glass-blue" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#2563eb" stopOpacity="0.22" />
            </linearGradient>
            <linearGradient id="grad-glass-violet" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.40" />
              <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.20" />
            </linearGradient>
            <linearGradient id="grad-glass-amber" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#d97706" stopOpacity="0.18" />
            </linearGradient>
            <linearGradient id="grad-glass-emerald" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0.22" />
            </linearGradient>

            {/* Solar Panel & Canopies */}
            <linearGradient id="grad-solar-array" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1e3a5f" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#132742" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#0a1728" stopOpacity="0.98" />
            </linearGradient>

            {/* Tree Foliage */}
            <linearGradient id="tree-canopy-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#065f46" stopOpacity="0.95" />
            </linearGradient>

            {/* Wall Shading Gradients */}
            <linearGradient id="grad-wall-left-inactive" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#162740" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#101c2e" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#08101a" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="grad-wall-left-selected" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#1c3658" stopOpacity="0.98" />
              <stop offset="45%" stopColor="#132740" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0a1728" stopOpacity="0.98" />
            </linearGradient>

            <linearGradient id="grad-wall-right-inactive" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0e1828" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#080f1a" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#040810" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="grad-wall-right-selected" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#14233a" stopOpacity="0.98" />
              <stop offset="45%" stopColor="#0c1626" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#060c16" stopOpacity="0.98" />
            </linearGradient>

            {/* Inactive Roof Gradients */}
            <linearGradient id="grad-roof-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#193852" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#122538" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#0a1622" stopOpacity="0.96" />
            </linearGradient>
            <linearGradient id="grad-roof-blue" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1a3458" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#12233e" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#0a1526" stopOpacity="0.96" />
            </linearGradient>
            <linearGradient id="grad-roof-violet" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#281e52" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#1b143a" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#100b24" stopOpacity="0.96" />
            </linearGradient>
            <linearGradient id="grad-roof-emerald" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#123d35" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#0d2924" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#071a17" stopOpacity="0.96" />
            </linearGradient>
            <linearGradient id="grad-roof-amber" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3d2c16" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#281c0e" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#181108" stopOpacity="0.96" />
            </linearGradient>
            <linearGradient id="grad-roof-red" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3d1b28" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#28111a" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#180a10" stopOpacity="0.96" />
            </linearGradient>

            {/* Selected Roof Gradients */}
            <linearGradient id="grad-roof-selected-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1b4d75" stopOpacity="0.98" />
              <stop offset="50%" stopColor="#133856" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0b2236" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="grad-roof-selected-blue" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#204680" stopOpacity="0.98" />
              <stop offset="50%" stopColor="#15325c" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0c1e38" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="grad-roof-selected-violet" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3e2e80" stopOpacity="0.98" />
              <stop offset="50%" stopColor="#2a1f59" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#191238" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="grad-roof-selected-emerald" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#17554b" stopOpacity="0.98" />
              <stop offset="50%" stopColor="#103c35" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0a2521" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="grad-roof-selected-amber" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#583e1a" stopOpacity="0.98" />
              <stop offset="50%" stopColor="#3d2a11" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#261a09" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="grad-roof-selected-red" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#552030" stopOpacity="0.98" />
              <stop offset="50%" stopColor="#3a1420" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#220b12" stopOpacity="0.98" />
            </linearGradient>
          </defs>

          {/* =========================================================================
              1. ACTUAL DACE CAMPUS DIGITAL TERRAIN & ENVIRONMENT (EXPANDED FOOTPRINT)
             ========================================================================= */}
          <g className="campus-terrain-environment">
            {/* Soft Podium Ground Shadow */}
            <polygon
              points="70,250 480,470 890,250 890,262 480,482 70,262"
              fill="rgba(0, 0, 0, 0.78)"
              filter="url(#shadow-soft)"
            />

            {/* 3D Elevated Terrain Podium Bevel Edges */}
            <polygon
              points="60,240 60,254 480,458 480,444"
              fill="url(#grad-terrain-bevel-l)"
              stroke="rgba(0, 210, 240, 0.16)"
              strokeWidth="0.8"
            />
            <polygon
              points="480,444 480,458 900,254 900,240"
              fill="url(#grad-terrain-bevel-r)"
              stroke="rgba(0, 210, 240, 0.14)"
              strokeWidth="0.8"
            />

            {/* Elevated Holographic Campus Top Slab */}
            <polygon
              points="60,240 480,26 900,240 480,444"
              fill="url(#grad-terrain-top)"
              stroke="rgba(0, 210, 240, 0.3)"
              strokeWidth="1.2"
            />

            {/* Subtle Isometric Spatial Coordinate Grid */}
            <g stroke="rgba(0, 210, 240, 0.04)" strokeWidth="0.8" fill="none">
              <line x1="140" y1="200" x2="560" y2="400" />
              <line x1="220" y1="160" x2="640" y2="360" />
              <line x1="300" y1="120" x2="720" y2="320" />
              <line x1="380" y1="80" x2="800" y2="280" />
              <line x1="220" y1="320" x2="640" y2="120" />
              <line x1="300" y1="360" x2="720" y2="160" />
              <line x1="380" y1="400" x2="800" y2="200" />
            </g>

            {/* Landscaped Green Courtyards & Grounds */}
            {/* 1. Grand Academic Quadrangle Lawn (Directly between Block A and Block B) */}
            <polygon
              points="400,238 480,198 560,238 480,278"
              fill="url(#grad-lawn-emerald)"
              stroke="rgba(16, 185, 129, 0.45)"
              strokeWidth="1"
            />
            {/* Quadrangle Central Emblem Ring & Fountain */}
            <ellipse cx="480" cy="238" rx="26" ry="13" fill="#0b291d" stroke="rgba(16, 185, 129, 0.6)" strokeWidth="0.9" />
            <ellipse cx="480" cy="238" rx="14" ry="7" fill="#064e3b" stroke="#34d399" strokeWidth="0.8" />
            <circle cx="480" cy="238" r="2.8" fill="#67e8f9" filter="url(#subtle-edge-glow)" />

            {/* 2. Garden Cafeteria Park (Behind Block B) */}
            <polygon
              points="360,82 430,46 500,82 430,118"
              fill="url(#grad-lawn-emerald)"
              stroke="rgba(16, 185, 129, 0.45)"
              strokeWidth="1"
            />

            {/* 3. Girls' Hostel Residential Lawn (Right side, between Block A & Block B) */}
            <polygon
              points="680,235 750,198 820,235 750,272"
              fill="url(#grad-lawn-emerald)"
              stroke="rgba(16, 185, 129, 0.35)"
              strokeWidth="0.8"
            />

            {/* 4. Boys' Hostel Courtyard Lawn (Left side) */}
            <polygon
              points="160,130 230,94 300,130 230,166"
              fill="url(#grad-lawn-emerald)"
              stroke="rgba(16, 185, 129, 0.35)"
              strokeWidth="0.8"
            />

            {/* Campus Roadways & Pathways - Refined Visual Weight */}
            <g fill="none">
              {/* Loop Road Ribbon (Circling through Campus) - Subtle Infrastructure */}
              <path
                d="M 100,320 C 120,230 150,160 190,95 C 220,55 420,38 480,38 C 540,38 780,68 820,118 C 860,170 850,285 790,355 C 730,415 530,420 480,420 C 400,420 240,390 150,355"
                stroke="url(#grad-road-asphalt)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 100,320 C 120,230 150,160 190,95 C 220,55 420,38 480,38 C 540,38 780,68 820,118 C 860,170 850,285 790,355 C 730,415 530,420 480,420 C 400,420 240,390 150,355"
                stroke="rgba(56, 189, 248, 0.12)"
                strokeWidth="11"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Roadway Centerline Dashes */}
              <path
                d="M 100,320 C 120,230 150,160 190,95 C 220,55 420,38 480,38 C 540,38 780,68 820,118 C 860,170 850,285 790,355 C 730,415 530,420 480,420 C 400,420 240,390 150,355"
                stroke="rgba(0, 210, 240, 0.35)"
                strokeWidth="0.8"
                strokeDasharray="4 8"
                strokeLinecap="round"
              />

              {/* Central Spine Avenue (Block A to Block B) */}
              <path
                d="M 480,360 L 480,165"
                stroke="url(#grad-road-asphalt)"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M 480,360 L 480,165"
                stroke="rgba(0, 210, 240, 0.28)"
                strokeWidth="0.8"
                strokeDasharray="3 5"
              />

              {/* Rear Avenue: Block B & Cafeteria to Boys' Hostel */}
              <path
                d="M 230,130 L 430,80 L 480,165"
                stroke="url(#grad-road-asphalt)"
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              <path
                d="M 230,130 L 430,80 L 480,165"
                stroke="rgba(0, 210, 240, 0.2)"
                strokeWidth="0.75"
                strokeDasharray="3 5"
              />

              {/* Right Avenue to Girls' Hostel */}
              <path
                d="M 480,238 L 750,235"
                stroke="url(#grad-road-asphalt)"
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              <path
                d="M 480,238 L 750,235"
                stroke="rgba(0, 210, 240, 0.2)"
                strokeWidth="0.75"
                strokeDasharray="3 5"
              />
            </g>

            {/* Paved Inter-Building Walkways */}
            <g stroke="rgba(0, 210, 240, 0.22)" strokeWidth="1" strokeDasharray="3 4" fill="none">
              <path d="M 480 310 L 480 165" />
              <path d="M 480 165 L 430 80" />
              <path d="M 230 130 L 430 80" />
              <path d="M 230 130 L 480 165" />
              <path d="M 750 235 L 480 310" />
              <path d="M 750 235 L 480 165" />
              <path d="M 160 360 L 480 310" />
              <path d="M 160 360 L 230 130" />
            </g>

            {/* Campus Security Perimeter Boundary Line separating Outside Parking Area */}
            <g className="campus-perimeter-boundary">
              <line x1="80" y1="290" x2="230" y2="400" stroke="#00D2F0" strokeWidth="1.2" strokeDasharray="4 4" opacity="0.65" />
              {/* Perimeter Posts */}
              <circle cx="80" cy="290" r="2" fill="#00D2F0" opacity="0.8" />
              <circle cx="120" cy="320" r="2" fill="#00D2F0" opacity="0.8" />
              <circle cx="230" cy="400" r="2" fill="#00D2F0" opacity="0.8" />
              {/* Security Gatehouse & Barrier */}
              <rect x="162" y="342" width="28" height="16" rx="3" fill="#081426" stroke="#00D2F0" strokeWidth="1" />
              <text x="176" y="353.5" textAnchor="middle" fill="#67E8F9" fontSize="6.5" fontWeight="800" fontFamily="var(--font-mono, monospace)" letterSpacing="0.04em">MAIN GATE</text>
              {/* Boom Barrier */}
              <line x1="156" y1="350" x2="162" y2="350" stroke="#EF4444" strokeWidth="1.8" />
              {/* External Zone Demarcation */}
              <text x="110" y="380" fill="#94A3B8" fontSize="6" fontWeight="600" fontFamily="var(--font-mono, monospace)" letterSpacing="0.05em">EXTERIOR ZONE</text>
            </g>

            {/* Stylized Isometric Foliage Trees */}
            {[
              { tx: 410, ty: 238 },
              { tx: 550, ty: 238 },
              { tx: 420, ty: 198 },
              { tx: 540, ty: 198 },
              { tx: 480, ty: 268 },
              { tx: 360, ty: 78 },
              { tx: 500, ty: 78 },
              { tx: 390, ty: 110 },
              { tx: 470, ty: 110 },
              { tx: 680, ty: 230 },
              { tx: 820, ty: 230 },
              { tx: 750, ty: 195 },
              { tx: 750, ty: 275 },
              { tx: 160, ty: 130 },
              { tx: 300, ty: 130 },
              { tx: 230, ty: 95 },
              { tx: 230, ty: 165 },
              { tx: 340, ty: 350 },
              { tx: 620, ty: 350 }
            ].map((tree, tIdx) => (
              <g key={tIdx} transform={`translate(${tree.tx}, ${tree.ty})`}>
                <ellipse cx="0" cy="2" rx="6" ry="3" fill="rgba(0, 0, 0, 0.45)" />
                <line x1="0" y1="2" x2="0" y2="-5" stroke="#1e293b" strokeWidth="1.4" />
                <polygon
                  points="0,-16 7,-8 0,-5 -7,-8"
                  fill="url(#tree-canopy-grad)"
                  stroke="rgba(52, 211, 153, 0.6)"
                  strokeWidth="0.6"
                  filter="url(#tree-glow)"
                />
                <polygon
                  points="0,-20 4.5,-13 0,-11 -4.5,-13"
                  fill="#34d399"
                  opacity="0.85"
                />
              </g>
            ))}

            {/* Geographic Orientation & Spatial Telemetry Header */}
            <g transform="translate(68, 62)">
              <circle cx="0" cy="0" r="14" fill="rgba(10, 19, 36, 0.9)" stroke="rgba(0, 210, 240, 0.4)" strokeWidth="1" />
              <circle cx="0" cy="0" r="11" fill="none" stroke="rgba(0, 210, 240, 0.15)" strokeWidth="0.8" strokeDasharray="2 3" />
              <polygon points="0,-10 3,0 0,2 -3,0" fill="#00D2F0" />
              <polygon points="0,2 3,0 0,10 -3,0" fill="rgba(255, 255, 255, 0.25)" />
              <text x="0" y="-12" textAnchor="middle" fill="#00D2F0" fontSize="7.5" fontWeight="800" fontFamily="var(--font-mono, monospace)">N</text>
              <text x="22" y="-2" fill="#7DD3FC" fontSize="7.5" fontWeight="700" fontFamily="var(--font-mono, monospace)" letterSpacing="0.05em">
                DACE // DIGITAL TWIN
              </text>
              <text x="22" y="8" fill="rgba(255, 255, 255, 0.45)" fontSize="6.5" fontFamily="var(--font-mono, monospace)">
                DHAANISH CHENNAI COLLEGE OF ENGINEERING · 12.8719° N, 80.0822° E
              </text>
            </g>
          </g>

          {/* =========================================================================
              2. ACTIVE TELEMETRY HIGHLIGHTS ON PHYSICAL CONNECTED PATHWAYS
             ========================================================================= */}
          {activePathways.length > 0 && (
            <g fill="none">
              {activePathways.map((seg) => (
                <g key={seg.id}>
                  <path
                    d={seg.pathD}
                    stroke={seg.color}
                    strokeWidth={seg.strokeWidth + 2.5}
                    strokeDasharray={seg.dashArray}
                    strokeLinecap="round"
                    opacity={seg.opacity * 0.35}
                    filter="url(#subtle-edge-glow)"
                  >
                    {!prefersReducedMotion && (
                      <animate
                        attributeName="stroke-dashoffset"
                        from="48"
                        to="0"
                        dur={seg.dur}
                        repeatCount="indefinite"
                      />
                    )}
                  </path>
                  <path
                    d={seg.pathD}
                    stroke={seg.color}
                    strokeWidth={seg.strokeWidth}
                    strokeDasharray={seg.dashArray}
                    strokeLinecap="round"
                    opacity={seg.opacity}
                  >
                    {!prefersReducedMotion && (
                      <animate
                        attributeName="stroke-dashoffset"
                        from="48"
                        to="0"
                        dur={seg.dur}
                        repeatCount="indefinite"
                      />
                    )}
                  </path>
                </g>
              ))}
            </g>
          )}

          {/* =========================================================================
              3. SIX ARCHITECTURALLY DETAILED 3D CAMPUS BUILDINGS (DEPTH SORTED)
             ========================================================================= */}
          {[...CANONICAL_SECTORS]
            .sort((a, b) => a.y - b.y)
            .map((sector) => {
              const stats = sectorMetrics[sector.id];
              const isHovered = hoveredSectorId === sector.id;
              const isSelected = selectedSectorId === sector.id;
              const isHighlighted = isHovered || isSelected;

              const { x, y, width: w, height: h, depth: d } = sector;

              const sectorAccentColor = stats?.hasActiveIncident ? stats.beaconColor :
                sector.defaultAccent === 'cyan' ? '#00D2F0' :
                sector.defaultAccent === 'blue' ? '#60A5FA' :
                sector.defaultAccent === 'violet' ? '#8B7CFF' :
                sector.defaultAccent === 'emerald' ? '#34D399' :
                sector.defaultAccent === 'amber' ? '#FB923C' : '#FB7185';

              const roofFill = isSelected
                ? `url(#grad-roof-selected-${sector.defaultAccent})`
                : `url(#grad-roof-${sector.defaultAccent})`;

              const leftWallFill = isSelected ? 'url(#grad-wall-left-selected)' : 'url(#grad-wall-left-inactive)';
              const rightWallFill = isSelected ? 'url(#grad-wall-right-selected)' : 'url(#grad-wall-right-inactive)';

              const baseFootprint = `${x},${y + h / 2} ${x + w / 2},${y} ${x},${y - h / 2} ${x - w / 2},${y}`;
              const shadowPoints = `${x + 6},${y + h / 2 + 10} ${x + w / 2 + 14},${y + 8} ${x + 6},${y - h / 2 + 8} ${x - w / 2},${y + 10}`;

              return (
                <g
                  key={sector.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Campus sector: ${sector.name} (${sector.code}). ${stats?.activeCount || 0} active incidents. ${isSelected ? 'Selected. Press Enter to deselect.' : 'Press Enter to select.'}`}
                  aria-pressed={isSelected}
                  style={{
                    cursor: 'pointer',
                    transform: isSelected ? 'translateY(-4px)' : isHovered ? 'translateY(-2px)' : 'translateY(0)',
                    transition: 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), filter 0.22s ease'
                  }}
                  onMouseEnter={() => setHoveredSectorId(sector.id)}
                  onMouseLeave={() => setHoveredSectorId(null)}
                  onClick={() => setSelectedSectorId(sector.id === selectedSectorId ? null : sector.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedSectorId(sector.id === selectedSectorId ? null : sector.id);
                    }
                  }}
                >
                  {/* Projected Soft Ground Shadow */}
                  <polygon
                    points={shadowPoints}
                    fill="rgba(0, 0, 0, 0.58)"
                    filter="url(#shadow-soft)"
                  />

                  {/* Ground Footprint Pedestal */}
                  <polygon
                    points={baseFootprint}
                    fill={isSelected ? `${sectorAccentColor}18` : 'rgba(56, 189, 248, 0.02)'}
                    stroke={isSelected ? sectorAccentColor : isHovered ? 'rgba(56, 189, 248, 0.3)' : 'rgba(56, 189, 248, 0.12)'}
                    strokeWidth={isSelected ? '2' : '1'}
                    strokeDasharray={isSelected ? 'none' : '3 3'}
                    filter={isSelected ? 'url(#subtle-edge-glow)' : undefined}
                  />

                  {/* Selected Pedestal Accent */}
                  {isSelected && (
                    <polygon
                      points={`${x},${y + h / 2 + 5} ${x + w / 2 + 8},${y} ${x},${y - h / 2 - 5} ${x - w / 2 - 8},${y}`}
                      fill="none"
                      stroke={sectorAccentColor}
                      strokeWidth="1.2"
                      strokeDasharray="4 6"
                      opacity="0.65"
                      filter="url(#subtle-edge-glow)"
                    />
                  )}

                  {/* Multi-incident Ground Ambient Glow */}
                  {stats && stats.activeCount >= 2 && (
                    <ellipse
                      cx={x}
                      cy={y + h / 2 + 10}
                      rx={w * 0.72}
                      ry={h * 0.38}
                      fill={stats.beaconColor}
                      opacity="0.14"
                      filter="blur(8px)"
                    />
                  )}

                  {/* =========================================================================
                      ARCHITECTURAL BUILDING MODELS
                     ========================================================================= */}

                  {/* -------------------------------------------------------------------------
                      BUILDING 1: BLOCK A (MAIN ACADEMIC COMPLEX - GANESH COLLEGE / DACE STRUCTURE)
                     ------------------------------------------------------------------------- */}
                  {sector.id === 'loc-block-a' && (
                    <g className="building-block-a">
                      {/* Flanking West Wing (4 Stories with Windows, Balconies & Cornices) */}
                      <g transform="translate(-46, 14)">
                        <polygon
                          points={`${x},${y + 22} ${x - 34},${y} ${x - 34},${y - 36} ${x},${y + 22 - 36}`}
                          fill="url(#grad-wall-left-inactive)"
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.14)'}
                          strokeWidth="1"
                        />
                        <polygon
                          points={`${x},${y + 22} ${x + 30},${y} ${x + 30},${y - 36} ${x},${y + 22 - 36}`}
                          fill="url(#grad-wall-right-inactive)"
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.08)'}
                          strokeWidth="1"
                        />
                        <polygon
                          points={`${x},${y - 20 - 36} ${x + 30},${y - 36} ${x},${y + 22 - 36} ${x - 34},${y - 36}`}
                          fill={roofFill}
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(56, 189, 248, 0.35)'}
                          strokeWidth="1.2"
                        />
                        {/* West Wing Classroom Windows & Louvers (4 Floors) */}
                        {[8, 16, 24, 32].map((dyOffset, wIdx) => (
                          <g key={wIdx}>
                            <line
                              x1={x - 30}
                              y1={y - dyOffset}
                              x2={x - 4}
                              y2={y + 16 - dyOffset}
                              stroke={stats?.hasActiveIncident ? stats.beaconColor : '#38bdf8'}
                              strokeWidth="2.4"
                              opacity="0.8"
                            />
                            {/* Window Mullions */}
                            <line x1={x - 22} y1={y - dyOffset + 5} x2={x - 22} y2={y - dyOffset + 3} stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                            <line x1={x - 12} y1={y - dyOffset + 11} x2={x - 12} y2={y - dyOffset + 9} stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                          </g>
                        ))}
                        {/* West Wing Second Floor Balcony Projection */}
                        <line x1={x - 28} y1={y - 12} x2={x - 6} y2={y + 2} stroke="#7DD3FC" strokeWidth="1.6" />
                        <line x1={x - 28} y1={y - 15} x2={x - 6} y2={y - 1} stroke="rgba(255,255,255,0.3)" strokeWidth="0.8" strokeDasharray="2 2" />
                      </g>

                      {/* Flanking East Wing (4 Stories with Windows, Balconies & Cornices) */}
                      <g transform="translate(46, 14)">
                        <polygon
                          points={`${x},${y + 22} ${x - 30},${y} ${x - 30},${y - 36} ${x},${y + 22 - 36}`}
                          fill="url(#grad-wall-left-inactive)"
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.08)'}
                          strokeWidth="1"
                        />
                        <polygon
                          points={`${x},${y + 22} ${x + 34},${y} ${x + 34},${y - 36} ${x},${y + 22 - 36}`}
                          fill="url(#grad-wall-right-inactive)"
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.14)'}
                          strokeWidth="1"
                        />
                        <polygon
                          points={`${x},${y - 20 - 36} ${x + 34},${y - 36} ${x},${y + 22 - 36} ${x - 30},${y - 36}`}
                          fill={roofFill}
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(56, 189, 248, 0.35)'}
                          strokeWidth="1.2"
                        />
                        {/* East Wing Windows (4 Floors) */}
                        {[8, 16, 24, 32].map((dyOffset, wIdx) => (
                          <g key={wIdx}>
                            <line
                              x1={x + 4}
                              y1={y + 16 - dyOffset}
                              x2={x + 30}
                              y2={y - dyOffset}
                              stroke={stats?.hasActiveIncident ? stats.beaconColor : '#38bdf8'}
                              strokeWidth="2.4"
                              opacity="0.8"
                            />
                            <line x1={x + 12} y1={y + 11 - dyOffset} x2={x + 12} y2={y + 9 - dyOffset} stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                            <line x1={x + 22} y1={y + 5 - dyOffset} x2={x + 22} y2={y + 3 - dyOffset} stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                          </g>
                        ))}
                        {/* East Wing Balcony */}
                        <line x1={x + 6} y1={y + 2} x2={x + 28} y2={y - 12} stroke="#7DD3FC" strokeWidth="1.6" />
                        <line x1={x + 6} y1={y - 1} x2={x + 28} y2={y - 15} stroke="rgba(255,255,255,0.3)" strokeWidth="0.8" strokeDasharray="2 2" />
                      </g>

                      {/* Main Central Academic Structure */}
                      {/* Left Wall (West Facing) */}
                      <polygon
                        points={`${x},${y + 28} ${x - 48},${y - 2} ${x - 48},${y - 2 - d} ${x},${y + 28 - d}`}
                        fill={leftWallFill}
                        stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.16)'}
                        strokeWidth={isSelected ? '2' : '1.2'}
                      />
                      {/* Right Wall (East Facing) */}
                      <polygon
                        points={`${x},${y + 28} ${x + 48},${y - 2} ${x + 48},${y - 2 - d} ${x},${y + 28 - d}`}
                        fill={rightWallFill}
                        stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.12)'}
                        strokeWidth={isSelected ? '2' : '1.2'}
                      />

                      {/* Classroom Ribbon Windows on Left Facade (4 Tiers) */}
                      {[0.24, 0.46, 0.68, 0.90].map((ratio, wIdx) => {
                        const wy = y + 28 - d * ratio;
                        return (
                          <g key={wIdx}>
                            <polygon
                              points={`${x - 2},${wy} ${x - 44},${wy - 26} ${x - 44},${wy - 31} ${x - 2},${wy - 5}`}
                              fill={stats?.hasActiveIncident ? `${stats.beaconColor}33` : 'rgba(56, 189, 248, 0.3)'}
                              stroke={stats?.hasActiveIncident ? stats.beaconColor : 'rgba(56, 189, 248, 0.6)'}
                              strokeWidth="0.9"
                            />
                            <line x1={x - 12} y1={wy - 6} x2={x - 12} y2={wy - 11} stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                            <line x1={x - 24} y1={wy - 14} x2={x - 24} y2={wy - 19} stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                            <line x1={x - 34} y1={wy - 20} x2={x - 34} y2={wy - 25} stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                          </g>
                        );
                      })}

                      {/* Classroom Windows on Right Facade (4 Tiers) */}
                      {[0.24, 0.46, 0.68, 0.90].map((ratio, wIdx) => {
                        const wy = y + 28 - d * ratio;
                        return (
                          <polygon
                            key={wIdx}
                            points={`${x + 2},${wy} ${x + 44},${wy - 26} ${x + 44},${wy - 31} ${x + 2},${wy - 5}`}
                            fill={stats?.hasActiveIncident ? `${stats.beaconColor}28` : 'rgba(56, 189, 248, 0.24)'}
                            stroke={stats?.hasActiveIncident ? stats.beaconColor : 'rgba(56, 189, 248, 0.45)'}
                            strokeWidth="0.8"
                          />
                        );
                      })}

                      {/* Main Roof Surface */}
                      <polygon
                        points={`${x},${y - 28 - d} ${x + 48},${y - 2 - d} ${x},${y + 28 - d} ${x - 48},${y - 2 - d}`}
                        fill={roofFill}
                        stroke={isHighlighted ? sectorAccentColor : 'rgba(56, 189, 248, 0.45)'}
                        strokeWidth={isSelected ? '2.4' : '1.5'}
                        filter={isSelected ? 'url(#subtle-edge-glow)' : undefined}
                      />

                      {/* Iconic Neo-Classical Entrance Portico & Triangular Pediment (The Ganesh / DACE Structure signature) */}
                      <g transform={`translate(${x}, ${y + 28})`}>
                        {/* Grand Entrance Steps Podium */}
                        <polygon points="0,5 20,-6 0,-17 -20,-6" fill="rgba(0, 210, 240, 0.22)" stroke="rgba(0, 210, 240, 0.55)" strokeWidth="0.9" />
                        
                        {/* 4 Classical Double-Height Columns */}
                        <line x1="-15" y1="-9" x2="-15" y2={-9 - d + 8} stroke="#7DD3FC" strokeWidth="2.2" />
                        <line x1="-5" y1="-3" x2="-5" y2={-3 - d + 8} stroke="#7DD3FC" strokeWidth="2.2" />
                        <line x1="5" y1="-3" x2="5" y2={-3 - d + 8} stroke="#7DD3FC" strokeWidth="2.2" />
                        <line x1="15" y1="-9" x2="15" y2={-9 - d + 8} stroke="#7DD3FC" strokeWidth="2.2" />

                        {/* Grand Arched Entrance Doorway */}
                        <path d="M -8 -5 A 8 8 0 0 1 8 -5 L 8 0 L -8 0 Z" fill="rgba(0, 210, 240, 0.65)" stroke="#38BDF8" strokeWidth="1.2" />

                        {/* Classical Triangular Pediment Gable Rising Above Roofline */}
                        <polygon
                          points={`-24,${-d - 2} 24,${-d - 2} 0,${-d - 24}`}
                          fill="#133856"
                          stroke={isHighlighted ? sectorAccentColor : '#00D2F0'}
                          strokeWidth="1.6"
                          filter="url(#subtle-edge-glow)"
                        />
                        {/* Pediment Inner Inset */}
                        <polygon
                          points={`-18,${-d - 4} 18,${-d - 4} 0,${-d - 20}`}
                          fill="#0b2236"
                          stroke="rgba(255,255,255,0.3)"
                          strokeWidth="0.8"
                        />
                        {/* Central Crest / Clock Emblem */}
                        <circle cx="0" cy={-d - 11} r="4.5" fill="#00D2F0" opacity="0.95" />
                        <circle cx="0" cy={-d - 11} r="2.8" fill="#ffffff" />

                        {/* Telemetry Mast / Central Spire */}
                        <line x1="0" y1={-d - 24} x2="0" y2={-d - 40} stroke="#38BDF8" strokeWidth="1.8" />
                        <circle cx="0" cy={-d - 40} r="1.8" fill="#00D2F0" filter="url(#subtle-edge-glow)" />
                      </g>
                    </g>
                  )}

                  {/* -------------------------------------------------------------------------
                      BUILDING 2: BLOCK B (ENGINEERING COMPLEX - DIRECTLY OPPOSITE BLOCK A)
                     ------------------------------------------------------------------------- */}
                  {sector.id === 'loc-block-b' && (
                    <g className="building-block-b">
                      {/* Attached East Lab Bay */}
                      <g transform="translate(38, 8)">
                        <polygon
                          points={`${x},${y + 16} ${x - 22},\${y} ${x - 22},${y - 30} ${x},${y + 16 - 30}`}
                          fill="url(#grad-wall-left-inactive)"
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.12)'}
                          strokeWidth="1"
                        />
                        <polygon
                          points={`${x},${y + 16} ${x + 24},${y} ${x + 24},${y - 30} ${x},${y + 16 - 30}`}
                          fill="url(#grad-wall-right-inactive)"
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.08)'}
                          strokeWidth="1"
                        />
                        <polygon
                          points={`${x},${y - 16 - 30} ${x + 24},${y - 30} ${x},${y + 16 - 30} ${x - 22},${y - 30}`}
                          fill={roofFill}
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(96, 165, 250, 0.35)'}
                          strokeWidth="1.2"
                        />
                        <line x1={x - 18} y1={y - 8} x2={x - 2} y2={y + 3} stroke={stats?.hasActiveIncident ? stats.beaconColor : '#60A5FA'} strokeWidth="2.5" opacity="0.8" />
                        <line x1={x - 18} y1={y - 18} x2={x - 2} y2={y - 7} stroke={stats?.hasActiveIncident ? stats.beaconColor : '#60A5FA'} strokeWidth="2.5" opacity="0.8" />
                      </g>

                      {/* Main 4-Story Lab Tower */}
                      {/* Left Wall */}
                      <polygon
                        points={`${x},${y + 26} ${x - 46},${y} ${x - 46},${y - d} ${x},${y + 26 - d}`}
                        fill={leftWallFill}
                        stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.14)'}
                        strokeWidth={isSelected ? '2' : '1.2'}
                      />
                      {/* Right Wall */}
                      <polygon
                        points={`${x},${y + 26} ${x + 46},${y} ${x + 46},${y - d} ${x},${y + 26 - d}`}
                        fill={rightWallFill}
                        stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.10)'}
                        strokeWidth={isSelected ? '2' : '1.2'}
                      />

                      {/* High-Tech Curtain Wall Lab Windows on Left Facade (4 Tiers) */}
                      {[0.22, 0.44, 0.66, 0.88].map((ratio, fIdx) => {
                        const fy = y + 26 - d * ratio;
                        return (
                          <g key={fIdx}>
                            <polygon
                              points={`${x - 2},${fy} ${x - 44},${fy - 25} ${x - 44},${fy - 30} ${x - 2},${fy - 5}`}
                              fill={stats?.hasActiveIncident ? `${stats.beaconColor}33` : 'rgba(96, 165, 250, 0.35)'}
                              stroke={stats?.hasActiveIncident ? stats.beaconColor : 'rgba(96, 165, 250, 0.65)'}
                              strokeWidth="0.9"
                            />
                            <line x1={x - 12} y1={fy - 6} x2={x - 12} y2={fy - 11} stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                            <line x1={x - 23} y1={fy - 13} x2={x - 23} y2={fy - 18} stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                            <line x1={x - 34} y1={fy - 19} x2={x - 34} y2={fy - 24} stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                          </g>
                        );
                      })}

                      {/* Exterior Diagonal Structural Steel X-Truss Bracing */}
                      <g stroke={isHighlighted ? sectorAccentColor : 'rgba(96, 165, 250, 0.55)'} strokeWidth="1.2" opacity="0.75" fill="none">
                        <line x1={x - 44} y1={y - d} x2={x - 2} y2={y + 26} />
                        <line x1={x - 44} y1={y} x2={x - 2} y2={y + 26 - d} />
                      </g>

                      {/* Second Floor Outdoor Engineering Balcony Deck */}
                      <line x1={x - 42} y1={y - d * 0.44 + 6} x2={x - 4} y2={y + 26 - d * 0.44 + 6} stroke="#60A5FA" strokeWidth="1.8" />
                      <line x1={x - 42} y1={y - d * 0.44 + 3} x2={x - 4} y2={y + 26 - d * 0.44 + 3} stroke="rgba(255,255,255,0.35)" strokeWidth="0.8" strokeDasharray="3 2" />

                      {/* Right Wall Lab Windows */}
                      {[0.26, 0.52, 0.78].map((ratio, wIdx) => {
                        const wy = y + 26 - d * ratio;
                        return (
                          <polygon
                            key={wIdx}
                            points={`${x + 4},${wy} ${x + 42},${wy - 24} ${x + 42},${wy - 29} ${x + 4},${wy - 5}`}
                            fill={stats?.hasActiveIncident ? `${stats.beaconColor}25` : 'rgba(96, 165, 250, 0.22)'}
                            stroke={stats?.hasActiveIncident ? stats.beaconColor : 'rgba(96, 165, 250, 0.45)'}
                            strokeWidth="0.8"
                          />
                        );
                      })}

                      {/* Front Leading Vertical Edge */}
                      <line
                        x1={x}
                        y1={y + 26 - d}
                        x2={x}
                        y2={y + 26}
                        stroke={isHighlighted ? sectorAccentColor : '#93C5FD'}
                        strokeWidth={isSelected ? '2.4' : '1.6'}
                        filter={isHighlighted ? 'url(#subtle-edge-glow)' : undefined}
                      />

                      {/* Main Roof Surface */}
                      <polygon
                        points={`${x},${y - 26 - d} ${x + 46},${y - d} ${x},${y + 26 - d} ${x - 46},${y - d}`}
                        fill={roofFill}
                        stroke={isHighlighted ? sectorAccentColor : 'rgba(96, 165, 250, 0.45)'}
                        strokeWidth={isSelected ? '2.4' : '1.4'}
                        filter={isSelected ? 'url(#subtle-edge-glow)' : undefined}
                      />

                      {/* Scientific Observatory / Radome Dome */}
                      <g transform={`translate(${x - 14}, ${y - d - 9})`}>
                        <ellipse cx="0" cy="0" rx="10" ry="6" fill="#143254" stroke="#60A5FA" strokeWidth="1" />
                        <path d="M -10 0 A 10 9 0 0 1 10 0 Z" fill="rgba(96, 165, 250, 0.35)" stroke="#93C5FD" strokeWidth="0.9" />
                      </g>

                      {/* Industrial Rooftop HVAC Chillers */}
                      <g transform={`translate(${x + 16}, ${y - d - 5})`}>
                        <polygon points="0,0 14,-8 0,-16 -14,-8" fill="#1e3a5f" stroke="#60A5FA" strokeWidth="0.8" />
                        <polygon points="0,0 14,-8 14,-14 0,-6" fill="#0d1b2d" stroke="#60A5FA" strokeWidth="0.8" />
                      </g>
                    </g>
                  )}

                  {/* -------------------------------------------------------------------------
                      BUILDING 3: GIRLS HOSTEL (RIGHT SIDE, BETWEEN BLOCK A AND BLOCK B)
                     ------------------------------------------------------------------------- */}
                  {sector.id === 'loc-girls-hostel' && (
                    <g className="building-girls-hostel">
                      {/* Attached East Residential Dorm Wing */}
                      <g transform="translate(26, 12)">
                        <polygon
                          points={`${x},${y + 16} ${x - 22},${y} ${x - 22},${y - 30} ${x},${y + 16 - 30}`}
                          fill="url(#grad-wall-left-inactive)"
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.1)'}
                          strokeWidth="1"
                        />
                        <polygon
                          points={`${x},${y + 16} ${x + 24},${y} ${x + 24},${y - 30} ${x},${y + 16 - 30}`}
                          fill="url(#grad-wall-right-inactive)"
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.08)'}
                          strokeWidth="1"
                        />
                        <polygon
                          points={`${x},${y - 16 - 30} ${x + 24},${y - 30} ${x},${y + 16 - 30} ${x - 22},${y - 30}`}
                          fill={roofFill}
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(139, 124, 255, 0.35)'}
                          strokeWidth="1.2"
                        />
                        <line x1={x - 16} y1={y - 8} x2={x - 2} y2={y + 2} stroke={stats?.hasActiveIncident ? stats.beaconColor : '#C4B5FD'} strokeWidth="2.2" opacity="0.8" />
                        <line x1={x - 16} y1={y - 18} x2={x - 2} y2={y - 8} stroke={stats?.hasActiveIncident ? stats.beaconColor : '#C4B5FD'} strokeWidth="2.2" opacity="0.8" />
                      </g>

                      {/* Main Residential Block */}
                      {/* Left Wall */}
                      <polygon
                        points={`${x - 8},${y + 20} ${x - 44},${y - 2} ${x - 44},${y - 2 - d} ${x - 8},${y + 20 - d}`}
                        fill={leftWallFill}
                        stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.12)'}
                        strokeWidth={isSelected ? '1.8' : '1'}
                      />
                      {/* Right Wall */}
                      <polygon
                        points={`${x - 8},${y + 20} ${x + 30},${y - 2} ${x + 30},${y - 2 - d} ${x - 8},${y + 20 - d}`}
                        fill={rightWallFill}
                        stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.10)'}
                        strokeWidth={isSelected ? '1.8' : '1'}
                      />

                      {/* Student Room Windows with Balcony Alcoves (3 Tiers) */}
                      {[0.28, 0.55, 0.82].map((ratio, fIdx) => {
                        const wy = y + 20 - d * ratio;
                        return (
                          <g key={fIdx}>
                            <polygon
                              points={`${x - 14},${wy - 3} ${x - 24},${wy - 9} ${x - 24},${wy - 15} ${x - 14},${wy - 9}`}
                              fill={stats?.hasActiveIncident ? `${stats.beaconColor}44` : 'rgba(196, 181, 253, 0.35)'}
                              stroke={stats?.hasActiveIncident ? stats.beaconColor : 'rgba(196, 181, 253, 0.65)'}
                              strokeWidth="0.8"
                            />
                            <polygon
                              points={`${x - 28},${wy - 11} ${x - 38},${wy - 17} ${x - 38},${wy - 23} ${x - 28},${wy - 17}`}
                              fill={stats?.hasActiveIncident ? `${stats.beaconColor}44` : 'rgba(196, 181, 253, 0.35)'}
                              stroke={stats?.hasActiveIncident ? stats.beaconColor : 'rgba(196, 181, 253, 0.65)'}
                              strokeWidth="0.8"
                            />
                            {/* Balcony Railings */}
                            <line x1={x - 14} y1={wy - 3} x2={x - 24} y2={wy - 9} stroke="#8B7CFF" strokeWidth="1.2" />
                            <line x1={x - 28} y1={wy - 11} x2={x - 38} y2={wy - 17} stroke="#8B7CFF" strokeWidth="1.2" />
                          </g>
                        );
                      })}

                      {/* Main Roof Surface */}
                      <polygon
                        points={`${x - 8},${y - 22 - d} ${x + 30},${y - 2 - d} ${x - 8},${y + 20 - d} ${x - 44},${y - 2 - d}`}
                        fill={roofFill}
                        stroke={isHighlighted ? sectorAccentColor : 'rgba(139, 124, 255, 0.45)'}
                        strokeWidth={isSelected ? '2.2' : '1.4'}
                        filter={isSelected ? 'url(#subtle-edge-glow)' : undefined}
                      />

                      {/* Rooftop Pergola Canopy */}
                      <g transform={`translate(${x - 8}, ${y - d - 6})`}>
                        <polygon points="0,0 14,-8 0,-16 -14,-8" fill="none" stroke="rgba(196, 181, 253, 0.6)" strokeWidth="1" />
                        <line x1="-7" y1="-4" x2="7" y2="-12" stroke="rgba(196, 181, 253, 0.4)" strokeWidth="0.8" />
                      </g>
                    </g>
                  )}

                  {/* -------------------------------------------------------------------------
                      BUILDING 4: BOYS HOSTEL (LEFT SIDE OF ACADEMIC BLOCKS)
                     ------------------------------------------------------------------------- */}
                  {sector.id === 'loc-boys-hostel' && (
                    <g className="building-boys-hostel">
                      {/* Tower 1: East Block */}
                      <g transform="translate(18, -4)">
                        <polygon
                          points={`${x},${y + 16} ${x - 24},${y} ${x - 24},${y - 42} ${x},${y + 16 - 42}`}
                          fill={leftWallFill}
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.12)'}
                          strokeWidth="1"
                        />
                        <polygon
                          points={`${x},${y + 16} ${x + 24},${y} ${x + 24},${y - 42} ${x},${y + 16 - 42}`}
                          fill={rightWallFill}
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.10)'}
                          strokeWidth="1"
                        />
                        <polygon
                          points={`${x},${y - 16 - 42} ${x + 24},${y - 42} ${x},${y + 16 - 42} ${x - 24},${y - 42}`}
                          fill={roofFill}
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(251, 146, 60, 0.4)'}
                          strokeWidth="1.4"
                        />
                        {[10, 21, 32].map((dyOffset, lIdx) => (
                          <line
                            key={lIdx}
                            x1={x - 18}
                            y1={y - dyOffset}
                            x2={x - 2}
                            y2={y + 11 - dyOffset}
                            stroke={stats?.hasActiveIncident ? stats.beaconColor : '#FDBA74'}
                            strokeWidth="2.2"
                            opacity="0.8"
                          />
                        ))}
                      </g>

                      {/* Tower 2: West Block */}
                      <g transform="translate(-18, 12)">
                        <polygon
                          points={`${x},${y + 15} ${x - 23},${y} ${x - 23},${y - 38} ${x},${y + 15 - 38}`}
                          fill={leftWallFill}
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.12)'}
                          strokeWidth="1"
                        />
                        <polygon
                          points={`${x},${y + 15} ${x + 23},${y} ${x + 23},${y - 38} ${x},${y + 15 - 38}`}
                          fill={rightWallFill}
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(255, 255, 255, 0.10)'}
                          strokeWidth="1"
                        />
                        <polygon
                          points={`${x},${y - 15 - 38} ${x + 23},${y - 38} ${x},${y + 15 - 38} ${x - 23},${y - 38}`}
                          fill={roofFill}
                          stroke={isHighlighted ? sectorAccentColor : 'rgba(251, 146, 60, 0.4)'}
                          strokeWidth="1.4"
                        />
                        {[9, 19, 29].map((dyOffset, lIdx) => (
                          <line
                            key={lIdx}
                            x1={x - 18}
                            y1={y - dyOffset}
                            x2={x - 2}
                            y2={y + 10 - dyOffset}
                            stroke={stats?.hasActiveIncident ? stats.beaconColor : '#FDBA74'}
                            strokeWidth="2.2"
                            opacity="0.8"
                          />
                        ))}
                      </g>

                      {/* Elevated Circulation Skybridge (Connecting Towers) */}
                      <g transform="translate(0, -6)">
                        <polygon
                          points={`${x - 7},${y - 13} ${x + 7},${y - 20} ${x + 7},${y - 28} ${x - 7},${y - 21}`}
                          fill="rgba(251, 146, 60, 0.45)"
                          stroke="#FB923C"
                          strokeWidth="1"
                        />
                        <line x1={x - 5} y1={y - 16} x2={x + 5} y2={y - 23} stroke="#FDE68A" strokeWidth="2" opacity="0.9" />
                      </g>
                    </g>
                  )}

                  {/* -------------------------------------------------------------------------
                      BUILDING 5: GARDEN CAFETERIA (BEHIND BLOCK B, OPPOSITE BOYS HOSTEL)
                     ------------------------------------------------------------------------- */}
                  {sector.id === 'loc-garden-cafeteria' && (
                    <g className="building-garden-cafeteria">
                      {/* Flagstone Patio */}
                      <polygon
                        points={`${x},${y + 34} ${x + 52},${y} ${x},${y - 34} ${x - 52},${y}`}
                        fill="#0b241c"
                        stroke="rgba(16, 185, 129, 0.4)"
                        strokeWidth="1.2"
                      />

                      {/* Outdoor Dining Tables with Parasols */}
                      {[
                        { ox: -30, oy: 10, umbrella: '#10B981' },
                        { ox: 30, oy: 10, umbrella: '#38BDF8' },
                        { ox: 0, oy: 25, umbrella: '#10B981' }
                      ].map((tbl, tIdx) => (
                        <g key={tIdx} transform={`translate(${x + tbl.ox}, ${y + tbl.oy})`}>
                          <ellipse cx="0" cy="0" rx="4" ry="2" fill="rgba(0,0,0,0.4)" />
                          <line x1="0" y1="0" x2="0" y2="-9" stroke="#6ee7b7" strokeWidth="1" />
                          <polygon points="0,-14 5.5,-9 0,-7 -5.5,-9" fill={tbl.umbrella} opacity="0.9" stroke="#ffffff" strokeWidth="0.5" />
                        </g>
                      ))}

                      {/* Faceted Glass Dining Pavilion */}
                      <polygon
                        points={`${x},${y + 17} ${x - 34},${y} ${x - 34},${y - 24} ${x},${y + 17 - 24}`}
                        fill="url(#grad-glass-emerald)"
                        stroke="rgba(16, 185, 129, 0.6)"
                        strokeWidth="1.2"
                      />
                      <polygon
                        points={`${x},${y + 17} ${x + 34},${y} ${x + 34},${y - 24} ${x},${y + 17 - 24}`}
                        fill="url(#grad-glass-emerald)"
                        stroke="rgba(16, 185, 129, 0.5)"
                        strokeWidth="1.2"
                      />

                      {/* Cantilevered Overhanging Roof Canopy */}
                      <polygon
                        points={`${x},${y - 17 - 28} ${x + 40},${y - 28} ${x},${y + 17 - 28} ${x - 40},${y - 28}`}
                        fill={roofFill}
                        stroke={isHighlighted ? sectorAccentColor : 'rgba(16, 185, 129, 0.7)'}
                        strokeWidth={isSelected ? '2.4' : '1.6'}
                        filter={isSelected ? 'url(#subtle-edge-glow)' : undefined}
                      />

                      {/* Raised Central Clerestory Skylight Lantern */}
                      <g transform={`translate(${x}, ${y - 32})`}>
                        <polygon points="0,4 13,-4 0,-11 -13,-4" fill="#0d3326" stroke="#10B981" strokeWidth="1" />
                        <polygon points="0,4 13,-4 13,-9 0,-1" fill="rgba(110, 231, 183, 0.6)" stroke="#34D399" strokeWidth="0.8" />
                      </g>
                    </g>
                  )}

                  {/* -------------------------------------------------------------------------
                      BUILDING 6: PARKING AREA (OUTSIDE MAIN CAMPUS AREA)
                     ------------------------------------------------------------------------- */}
                  {sector.id === 'loc-parking-area' && (
                    <g className="building-parking-area">
                      {/* Paved Logistics Deck */}
                      <polygon
                        points={`${x},${y + 28} ${x + 48},${y} ${x},${y - 28} ${x - 48},${y}`}
                        fill="#0c1726"
                        stroke={isHighlighted ? sectorAccentColor : 'rgba(0, 210, 240, 0.35)'}
                        strokeWidth="1.2"
                      />

                      {/* Painted Vehicle Bay Dividers */}
                      <g stroke="rgba(0, 210, 240, 0.45)" strokeWidth="1" strokeDasharray="none">
                        <line x1={x - 30} y1={y - 8} x2={x - 14} y2={y + 2} />
                        <line x1={x - 22} y1={y - 14} x2={x - 6} y2={y - 4} />
                        <line x1={x - 14} y1={y - 20} x2={x + 2} y2={y - 10} />

                        <line x1={x - 8} y1={y + 15} x2={x + 8} y2={y + 25} />
                        <line x1={x} y1={y + 10} x2={x + 16} y2={y + 20} />
                        <line x1={x + 8} y1={y + 5} x2={x + 24} y2={y + 15} />
                      </g>

                      {/* Parked Vehicles */}
                      {/* Campus Security EV */}
                      <g transform={`translate(${x - 18}, ${y - 4})`}>
                        <polygon points="0,2 9,-3 0,-8 -9,-3" fill="#ffffff" stroke="#00D2F0" strokeWidth="0.8" />
                        <polygon points="0,2 9,-3 9,-6 0,-1" fill="#00D2F0" />
                        <polygon points="0,2 -9,-3 -9,-6 0,-1" fill="#38bdf8" />
                        <circle cx="0" cy="-4" r="1.2" fill="#FB7185" />
                      </g>
                      {/* Student Car */}
                      <g transform={`translate(${x - 2}, ${y - 15})`}>
                        <polygon points="0,2 9,-3 0,-8 -9,-3" fill="#1e3a5f" stroke="#60a5fa" strokeWidth="0.8" />
                        <polygon points="0,2 9,-3 9,-5 0,0" fill="#0f1d30" />
                      </g>
                      {/* Campus Van */}
                      <g transform={`translate(${x + 10}, ${y + 17})`}>
                        <polygon points="0,2 11,-4 0,-10 -11,-4" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
                        <polygon points="0,2 11,-4 11,-7 0,-1" fill="#cbd5e1" />
                      </g>

                      {/* Overhead Solar Panel Canopy */}
                      <g transform="translate(0, -12)">
                        <line x1={x - 20} y1={y} x2={x - 20} y2={y - 12} stroke="#38BDF8" strokeWidth="1.5" />
                        <line x1={x} y1={y + 12} x2={x} y2={y} stroke="#38BDF8" strokeWidth="1.5" />
                        <line x1={x + 20} y1={y} x2={x + 20} y2={y - 12} stroke="#38BDF8" strokeWidth="1.5" />
                        <polygon
                          points={`${x},${y - 8} ${x + 36},${y - 28} ${x},${y - 40} ${x - 36},${y - 20}`}
                          fill="url(#grad-solar-array)"
                          stroke={isHighlighted ? sectorAccentColor : '#00D2F0'}
                          strokeWidth="1.4"
                          filter={isSelected ? 'url(#subtle-edge-glow)' : undefined}
                        />
                        <line x1={x - 18} y1={y - 14} x2={x + 18} y2={y - 34} stroke="rgba(0, 210, 240, 0.45)" strokeWidth="0.8" />
                      </g>

                      {/* Security Gate Guardhouse & Boom Barrier */}
                      <g transform={`translate(${x - 34}, ${y + 8})`}>
                        <polygon points="0,0 6,-3 0,-7 -6,-3" fill="#0f2238" stroke="#00D2F0" strokeWidth="0.8" />
                        <polygon points="0,0 6,-3 6,-10 0,-7" fill="#081422" stroke="#00D2F0" strokeWidth="0.8" />
                        <polygon points="0,0 -6,-3 -6,-10 0,-7" fill="#132c4a" stroke="#00D2F0" strokeWidth="0.8" />
                        <line x1="2" y1="-2" x2="16" y2="6" stroke="#ffffff" strokeWidth="1.8" />
                        <line x1="2" y1="-2" x2="16" y2="6" stroke="#FB7185" strokeWidth="1.8" strokeDasharray="3 3" />
                      </g>

                      {/* Floodlight Tower */}
                      <g transform={`translate(${x + 30}, ${y - 15})`}>
                        <line x1="0" y1="0" x2="0" y2="-22" stroke="#38BDF8" strokeWidth="1.2" />
                        <polygon points="0,-22 4,-20 0,-18 -4,-20" fill="#00D2F0" filter="url(#subtle-edge-glow)" />
                      </g>
                    </g>
                  )}

                  {/* =========================================================================
                      REAL INCIDENT BEACONS
                     ========================================================================= */}
                  {stats?.hasActiveIncident && (
                    <g>
                      {[...stats.activeIncidents]
                        .sort((a, b) => String(a.id).localeCompare(String(b.id)))
                        .map((incident, incIdx, arr) => {
                          const offset = getBeaconOffset(incIdx, arr.length);
                          const roofAnchorY =
                            sector.id === 'loc-block-a' ? y - d - 28 :
                            sector.id === 'loc-block-b' ? y - d - 14 :
                            sector.id === 'loc-girls-hostel' ? y - d - 12 :
                            sector.id === 'loc-boys-hostel' ? y - 48 :
                            sector.id === 'loc-garden-cafeteria' ? y - 32 :
                            y - 24;

                          const beaconX = x + offset.dx;
                          const beaconY = roofAnchorY + offset.dy;
                          const pLevel = incident.priorityLevel ? incident.priorityLevel.toUpperCase() : 'LOW';
                          const color =
                            pLevel === 'CRITICAL' ? '#FB7185' :
                            pLevel === 'HIGH' ? '#FB923C' :
                            pLevel === 'MEDIUM' ? '#FBBF24' :
                            pLevel === 'LOW' ? '#60A5FA' : 'var(--text-muted)';

                          const baseRadius = getBeaconRadius(pLevel, incident.totalAffectedPopulation);
                          const ringProps = getReportRingProps(incident.reportCount);
                          const isIncHovered = hoveredIncident?.id === incident.id;
                          const isSectorSelected = isSelected;
                          const currentRadius = isIncHovered ? baseRadius * 1.3 : isSectorSelected ? baseRadius * 1.15 : baseRadius;

                          const pulseDur =
                            pLevel === 'CRITICAL' ? '3.2s' :
                            pLevel === 'HIGH' ? '4.0s' :
                            pLevel === 'MEDIUM' ? '4.8s' : '5.5s';

                          const haloOpacity = isSectorSelected
                            ? (pLevel === 'CRITICAL' ? 0.32 : pLevel === 'HIGH' ? 0.24 : pLevel === 'MEDIUM' ? 0.18 : 0.14)
                            : (pLevel === 'CRITICAL' ? 0.22 : pLevel === 'HIGH' ? 0.16 : pLevel === 'MEDIUM' ? 0.12 : 0.08);

                          const haloRadius = currentRadius * (
                            isSectorSelected
                              ? (pLevel === 'CRITICAL' ? 2.8 : pLevel === 'HIGH' ? 2.5 : pLevel === 'MEDIUM' ? 2.2 : 1.9)
                              : (pLevel === 'CRITICAL' ? 2.5 : pLevel === 'HIGH' ? 2.2 : pLevel === 'MEDIUM' ? 1.9 : 1.7)
                          );

                          const ringOpacity = isSectorSelected
                            ? (pLevel === 'CRITICAL' ? 0.85 : pLevel === 'HIGH' ? 0.7 : pLevel === 'MEDIUM' ? 0.55 : 0.45)
                            : (pLevel === 'CRITICAL' ? 0.7 : pLevel === 'HIGH' ? 0.55 : pLevel === 'MEDIUM' ? 0.42 : 0.32);

                          const filterId =
                            pLevel === 'CRITICAL' ? 'url(#beacon-glow-critical)' :
                            pLevel === 'HIGH' ? 'url(#beacon-glow-high)' :
                            pLevel === 'MEDIUM' ? 'url(#beacon-glow-medium)' : 'url(#beacon-glow-low)';

                          const hoverFilterId =
                            pLevel === 'CRITICAL' ? 'url(#beacon-glow-hover-critical)' :
                            pLevel === 'HIGH' ? 'url(#beacon-glow-hover-high)' :
                            pLevel === 'MEDIUM' ? 'url(#beacon-glow-hover-medium)' : 'url(#beacon-glow-hover-low)';

                          const activeFilterId = (isIncHovered || isSectorSelected) ? hoverFilterId : filterId;

                          return (
                            <g
                              key={String(incident.id || incIdx)}
                              filter={activeFilterId}
                              role="button"
                              tabIndex={0}
                              aria-label={`Incident: ${incident.title}. Priority ${pLevel}. Click to investigate.`}
                              style={{ cursor: 'pointer', transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)' }}
                              onMouseEnter={(e) => {
                                e.stopPropagation();
                                setHoveredIncident(incident);
                                setHoveredSectorId(sector.id);
                                setBeaconTooltipPos({ x: beaconX, y: beaconY });
                              }}
                              onMouseLeave={(e) => {
                                e.stopPropagation();
                                setHoveredIncident(null);
                                setBeaconTooltipPos(null);
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setHoveredIncident(incident);
                                setHoveredSectorId(sector.id);
                                setSelectedSectorId(sector.id);
                                setBeaconTooltipPos({ x: beaconX, y: beaconY });
                                onSelectIncident?.(incident.id);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  setHoveredIncident(incident);
                                  setHoveredSectorId(sector.id);
                                  setSelectedSectorId(sector.id);
                                  setBeaconTooltipPos({ x: beaconX, y: beaconY });
                                  onSelectIncident?.(incident.id);
                                }
                              }}
                            >
                              {/* Vertical Light Beam for CRITICAL & HIGH signals */}
                              {pLevel === 'CRITICAL' && (
                                <polygon
                                  points={`${beaconX - 3},${beaconY} ${beaconX + 3},${beaconY} ${beaconX + 1},${beaconY - 30} ${beaconX - 1},${beaconY - 30}`}
                                  fill="url(#beam-grad-red)"
                                  opacity={isSectorSelected ? '0.85' : '0.65'}
                                >
                                  {!prefersReducedMotion && (
                                    <animate attributeName="opacity" values="0.45;0.75;0.45" dur="3.2s" repeatCount="indefinite" />
                                  )}
                                </polygon>
                              )}

                              {pLevel === 'HIGH' && (
                                <polygon
                                  points={`${beaconX - 2},${beaconY} ${beaconX + 2},${beaconY} ${beaconX + 0.8},${beaconY - 20} ${beaconX - 0.8},${beaconY - 20}`}
                                  fill="url(#beam-grad-amber)"
                                  opacity={isSectorSelected ? '0.65' : '0.45'}
                                >
                                  {!prefersReducedMotion && (
                                    <animate attributeName="opacity" values="0.28;0.52;0.28" dur="4.0s" repeatCount="indefinite" />
                                  )}
                                </polygon>
                              )}

                              {/* Restrained Ambient Severity Halo */}
                              <circle
                                cx={beaconX}
                                cy={beaconY}
                                r={haloRadius}
                                fill={color}
                                opacity={haloOpacity}
                                filter="url(#subtle-edge-glow)"
                              >
                                {!prefersReducedMotion && (
                                  <>
                                    <animate
                                      attributeName="opacity"
                                      values={`${haloOpacity * 0.7};${haloOpacity * 1.35};${haloOpacity * 0.7}`}
                                      dur={pulseDur}
                                      repeatCount="indefinite"
                                    />
                                    <animate
                                      attributeName="r"
                                      values={`${haloRadius * 0.9};${haloRadius * 1.15};${haloRadius * 0.9}`}
                                      dur={pulseDur}
                                      repeatCount="indefinite"
                                    />
                                  </>
                                )}
                              </circle>

                              {/* Gentle Pulse Ripple Ring */}
                              <circle
                                cx={beaconX}
                                cy={beaconY}
                                r={currentRadius * 1.6}
                                fill="none"
                                stroke={color}
                                strokeWidth={isSectorSelected ? '2' : (pLevel === 'CRITICAL' ? '1.5' : ringProps.strokeWidth)}
                                strokeDasharray={ringProps.strokeDasharray}
                                opacity={ringOpacity * ringProps.opacityMultiplier}
                              >
                                {!prefersReducedMotion ? (
                                  <>
                                    <animate
                                      attributeName="r"
                                      values={`${currentRadius * 1.35};${currentRadius * (pLevel === 'CRITICAL' ? 2.5 : pLevel === 'HIGH' ? 2.2 : 1.9)};${currentRadius * 1.35}`}
                                      dur={pulseDur}
                                      repeatCount="indefinite"
                                    />
                                    <animate
                                      attributeName="opacity"
                                      values={`${ringOpacity};${ringOpacity * 0.2};${ringOpacity}`}
                                      dur={pulseDur}
                                      repeatCount="indefinite"
                                    />
                                  </>
                                ) : null}
                              </circle>

                              {/* Core Sized According to Actual Priority + Impact */}
                              <circle
                                cx={beaconX}
                                cy={beaconY}
                                r={currentRadius}
                                fill={color}
                                stroke="#ffffff"
                                strokeWidth={isIncHovered ? '2' : isSectorSelected ? '1.8' : '1.2'}
                                style={{ transition: 'all 0.2s ease' }}
                              />

                              {/* High-Intensity Center Highlight */}
                              <circle
                                cx={beaconX}
                                cy={beaconY}
                                r={Math.max(1.8, currentRadius * 0.32)}
                                fill="#ffffff"
                                opacity={isIncHovered ? '1' : '0.92'}
                              />
                            </g>
                          );
                        })}
                    </g>
                  )}

                  {/* Floating Sector Label Plaque */}
                  <g transform={`translate(${x}, ${sector.id === 'loc-parking-area' ? y - 40 : sector.id === 'loc-garden-cafeteria' ? y - 60 : y - h / 2 - d - 18})`}>
                    <rect
                      x={stats?.hasActiveIncident ? "-72" : "-60"}
                      y="-13"
                      width={stats?.hasActiveIncident ? "144" : "120"}
                      height="26"
                      rx="6"
                      fill={isHighlighted ? "rgba(16, 23, 38, 0.98)" : "rgba(10, 15, 29, 0.92)"}
                      stroke={isHighlighted ? sectorAccentColor : stats?.hasActiveIncident ? stats.beaconColor : "rgba(255, 255, 255, 0.12)"}
                      strokeWidth={isHighlighted ? "1.8" : stats?.hasActiveIncident ? "1.3" : "1"}
                      filter={isHighlighted ? "drop-shadow(0 4px 10px rgba(0, 0, 0, 0.6))" : undefined}
                      style={{ transition: 'all 0.2s ease' }}
                    />
                    <text
                      x="0"
                      y="3.8"
                      textAnchor="middle"
                      fill={isHighlighted ? "#ffffff" : "#f1f5f9"}
                      fontSize="9.8"
                      fontWeight="700"
                      fontFamily="var(--font-sans)"
                      letterSpacing="0.02em"
                    >
                      {sector.name}
                      {stats?.hasActiveIncident && (
                        <tspan fill={stats.beaconColor} fontSize="8.2" fontWeight="800" dx="4">
                          · {stats.activeCount} ACTIVE
                        </tspan>
                      )}
                    </text>
                    {stats?.hasActiveIncident && (
                      <circle
                        cx={stats.activeCount >= 2 ? "62" : "52"}
                        cy="-6"
                        r="3.5"
                        fill={stats.beaconColor}
                        filter="url(#beacon-glow-high)"
                      />
                    )}
                  </g>
                </g>
              );
            })}
        </svg>

        {/* Polished Empty State Badge */}
        {!isLoading && !error && totalActiveIncidents === 0 && (
          <div style={{
            position: 'absolute',
            top: '1.25rem',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: 'rgba(10, 15, 29, 0.92)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            borderRadius: '24px',
            padding: '0.45rem 1.125rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            color: 'var(--accent-emerald)',
            fontSize: '0.8125rem',
            fontWeight: 600,
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.4)',
            pointerEvents: 'none',
            zIndex: 4
          }}>
            <CheckCircle2 size={15} />
            No active incidents to visualize
          </div>
        )}

        {/* Floating Tooltip directly on Hovered Real Incident Beacon */}
        {hoveredIncident && beaconTooltipPos && tooltipPlacement && (
          <div
            className="campus-incident-tooltip"
            style={{
              position: 'absolute',
              left: `${(beaconTooltipPos.x / 960) * 100}%`,
              top: `${(beaconTooltipPos.y / 480) * 100}%`,
              transform: `translate(${tooltipPlacement.tx}, ${tooltipPlacement.ty})`,
              ['--tt-tx' as any]: tooltipPlacement.tx,
              ['--tt-ty' as any]: tooltipPlacement.ty,
              ['--tt-ty-start' as any]: tooltipPlacement.tyStart,
              backgroundColor: 'rgba(3, 7, 18, 0.96)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              border: `1px solid ${
                hoveredIncident.priorityLevel === 'CRITICAL' ? '#FB7185' :
                hoveredIncident.priorityLevel === 'HIGH' ? '#FB923C' :
                hoveredIncident.priorityLevel === 'MEDIUM' ? '#FBBF24' :
                hoveredIncident.priorityLevel === 'LOW' ? '#60A5FA' : 'var(--border-color)'
              }`,
              borderRadius: '10px',
              boxShadow: `0 14px 36px rgba(0, 0, 0, 0.78), 0 0 24px ${
                hoveredIncident.priorityLevel === 'CRITICAL' ? 'rgba(251, 113, 133, 0.42)' :
                hoveredIncident.priorityLevel === 'HIGH' ? 'rgba(251, 146, 60, 0.36)' :
                hoveredIncident.priorityLevel === 'MEDIUM' ? 'rgba(251, 191, 36, 0.36)' :
                hoveredIncident.priorityLevel === 'LOW' ? 'rgba(96, 165, 250, 0.36)' : 'rgba(255, 255, 255, 0.1)'
              }`,
              pointerEvents: 'none',
              zIndex: 40,
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.38rem',
              animation: 'tooltipFadeIn 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
              transition: 'opacity 0.18s ease, transform 0.18s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            {/* Extended Connector Leader Line from Tooltip to Beacon */}
            {(tooltipPlacement as any).connectorWidth && (
              <div
                style={{
                  position: 'absolute',
                  top: tooltipPlacement.arrowTop || '50%',
                  right: `-${(tooltipPlacement as any).connectorWidth}px`,
                  width: `${(tooltipPlacement as any).connectorWidth}px`,
                  height: '1.5px',
                  background: `linear-gradient(to right, ${
                    hoveredIncident.priorityLevel === 'CRITICAL' ? '#FB7185' :
                    hoveredIncident.priorityLevel === 'HIGH' ? '#FB923C' :
                    hoveredIncident.priorityLevel === 'MEDIUM' ? '#FBBF24' :
                    hoveredIncident.priorityLevel === 'LOW' ? '#60A5FA' : 'var(--border-color)'
                  } 0%, ${
                    hoveredIncident.priorityLevel === 'CRITICAL' ? '#FB7185' :
                    hoveredIncident.priorityLevel === 'HIGH' ? '#FB923C' :
                    hoveredIncident.priorityLevel === 'MEDIUM' ? '#FBBF24' :
                    hoveredIncident.priorityLevel === 'LOW' ? '#60A5FA' : 'var(--border-color)'
                  } 75%, #ffffff 100%)`,
                  boxShadow: `0 0 6px ${
                    hoveredIncident.priorityLevel === 'CRITICAL' ? 'rgba(251, 113, 133, 0.6)' :
                    hoveredIncident.priorityLevel === 'HIGH' ? 'rgba(251, 146, 60, 0.6)' :
                    hoveredIncident.priorityLevel === 'MEDIUM' ? 'rgba(251, 191, 36, 0.6)' :
                    hoveredIncident.priorityLevel === 'LOW' ? 'rgba(96, 165, 250, 0.6)' : 'rgba(255, 255, 255, 0.2)'
                  }`,
                  pointerEvents: 'none',
                  zIndex: 38
                }}
              >
                {/* Glowing beacon target terminal pin */}
                <div
                  style={{
                    position: 'absolute',
                    right: '-4px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    border: `1.5px solid ${
                      hoveredIncident.priorityLevel === 'CRITICAL' ? '#FB7185' :
                      hoveredIncident.priorityLevel === 'HIGH' ? '#FB923C' :
                      hoveredIncident.priorityLevel === 'MEDIUM' ? '#FBBF24' :
                      hoveredIncident.priorityLevel === 'LOW' ? '#60A5FA' : 'var(--border-color)'
                    }`,
                    backgroundColor: '#ffffff',
                    boxShadow: `0 0 10px ${
                      hoveredIncident.priorityLevel === 'CRITICAL' ? '#FB7185' :
                      hoveredIncident.priorityLevel === 'HIGH' ? '#FB923C' :
                      hoveredIncident.priorityLevel === 'MEDIUM' ? '#FBBF24' :
                      hoveredIncident.priorityLevel === 'LOW' ? '#60A5FA' : '#ffffff'
                    }`
                  }}
                />
              </div>
            )}

            {/* Callout Arrow */}
            <div style={{
              position: 'absolute',
              ...(tooltipPlacement.arrowSide === 'right'
                ? {
                    top: tooltipPlacement.arrowTop || '50%',
                    right: '-5px',
                    transform: 'translateY(-50%) rotate(45deg)',
                    borderTop: `1px solid ${
                      hoveredIncident.priorityLevel === 'CRITICAL' ? '#FB7185' :
                      hoveredIncident.priorityLevel === 'HIGH' ? '#FB923C' :
                      hoveredIncident.priorityLevel === 'MEDIUM' ? '#FBBF24' :
                      hoveredIncident.priorityLevel === 'LOW' ? '#60A5FA' : 'var(--border-color)'
                    }`,
                    borderRight: `1px solid ${
                      hoveredIncident.priorityLevel === 'CRITICAL' ? '#FB7185' :
                      hoveredIncident.priorityLevel === 'HIGH' ? '#FB923C' :
                      hoveredIncident.priorityLevel === 'MEDIUM' ? '#FBBF24' :
                      hoveredIncident.priorityLevel === 'LOW' ? '#60A5FA' : 'var(--border-color)'
                    }`
                  }
                : tooltipPlacement.arrowSide === 'left'
                ? {
                    top: tooltipPlacement.arrowTop || '50%',
                    left: '-5px',
                    transform: 'translateY(-50%) rotate(45deg)',
                    borderBottom: `1px solid ${
                      hoveredIncident.priorityLevel === 'CRITICAL' ? '#FB7185' :
                      hoveredIncident.priorityLevel === 'HIGH' ? '#FB923C' :
                      hoveredIncident.priorityLevel === 'MEDIUM' ? '#FBBF24' :
                      hoveredIncident.priorityLevel === 'LOW' ? '#60A5FA' : 'var(--border-color)'
                    }`,
                    borderLeft: `1px solid ${
                      hoveredIncident.priorityLevel === 'CRITICAL' ? '#FB7185' :
                      hoveredIncident.priorityLevel === 'HIGH' ? '#FB923C' :
                      hoveredIncident.priorityLevel === 'MEDIUM' ? '#FBBF24' :
                      hoveredIncident.priorityLevel === 'LOW' ? '#60A5FA' : 'var(--border-color)'
                    }`
                  }
                : tooltipPlacement.isBelow
                ? {
                    top: '-5px',
                    left: tooltipPlacement.arrowLeft || '50%',
                    transform: 'translateX(-50%) rotate(45deg)',
                    borderLeft: `1px solid ${
                      hoveredIncident.priorityLevel === 'CRITICAL' ? '#FB7185' :
                      hoveredIncident.priorityLevel === 'HIGH' ? '#FB923C' :
                      hoveredIncident.priorityLevel === 'MEDIUM' ? '#FBBF24' :
                      hoveredIncident.priorityLevel === 'LOW' ? '#60A5FA' : 'var(--border-color)'
                    }`,
                    borderTop: `1px solid ${
                      hoveredIncident.priorityLevel === 'CRITICAL' ? '#FB7185' :
                      hoveredIncident.priorityLevel === 'HIGH' ? '#FB923C' :
                      hoveredIncident.priorityLevel === 'MEDIUM' ? '#FBBF24' :
                      hoveredIncident.priorityLevel === 'LOW' ? '#60A5FA' : 'var(--border-color)'
                    }`
                  }
                : {
                    bottom: '-5px',
                    left: tooltipPlacement.arrowLeft || '50%',
                    transform: 'translateX(-50%) rotate(45deg)',
                    borderRight: `1px solid ${
                      hoveredIncident.priorityLevel === 'CRITICAL' ? '#FB7185' :
                      hoveredIncident.priorityLevel === 'HIGH' ? '#FB923C' :
                      hoveredIncident.priorityLevel === 'MEDIUM' ? '#FBBF24' :
                      hoveredIncident.priorityLevel === 'LOW' ? '#60A5FA' : 'var(--border-color)'
                    }`,
                    borderBottom: `1px solid ${
                      hoveredIncident.priorityLevel === 'CRITICAL' ? '#FB7185' :
                      hoveredIncident.priorityLevel === 'HIGH' ? '#FB923C' :
                      hoveredIncident.priorityLevel === 'MEDIUM' ? '#FBBF24' :
                      hoveredIncident.priorityLevel === 'LOW' ? '#60A5FA' : 'var(--border-color)'
                    }`
                  }),
              width: '10px',
              height: '10px',
              backgroundColor: 'rgba(3, 7, 18, 0.96)'
            }} />

            {/* Incident Header: Display ID & Available Timestamp */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              fontSize: '0.6875rem'
            }}>
              <span style={{
                fontFamily: 'var(--font-mono, monospace)',
                fontWeight: 700,
                color: '#7DD3FC',
                backgroundColor: 'rgba(0, 210, 240, 0.12)',
                padding: '0.1rem 0.35rem',
                borderRadius: '4px',
                border: '1px solid rgba(0, 210, 240, 0.28)',
                fontSize: '0.65rem',
                letterSpacing: '0.03em'
              }}>
                {formatIncidentId(hoveredIncident)}
              </span>
              {(hoveredIncident.createdAt || hoveredIncident.firstReportedAt || hoveredIncident.updatedAt) && (
                <span style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  color: 'var(--text-muted)',
                  fontSize: '0.65rem'
                }}>
                  <Clock size={10} style={{ color: 'var(--accent-cyan)' }} />
                  {formatIncidentTime(hoveredIncident.createdAt || hoveredIncident.firstReportedAt || hoveredIncident.updatedAt)}
                </span>
              )}
            </div>

            {/* Incident Title */}
            <div style={{
              fontSize: '0.8125rem',
              fontWeight: 700,
              color: 'var(--text-main)',
              lineHeight: 1.3
            }}>
              {hoveredIncident.title}
            </div>

            {/* Location & Category & Affected Department */}
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.2rem',
              fontSize: '0.6875rem',
              color: 'var(--text-subtle)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                {hoveredIncident.locationName && (
                  <span style={{ fontWeight: 600, color: 'var(--accent-cyan)' }}>
                    {hoveredIncident.locationName}
                  </span>
                )}
                {hoveredIncident.categoryName && (
                  <span>{hoveredIncident.categoryName}</span>
                )}
              </div>
              {(() => {
                const targetSector = CANONICAL_SECTORS.find(s => s.name === normalizeToCanonicalLocation(hoveredIncident.locationName));
                const dept = getIncidentDepartment(hoveredIncident, targetSector);
                return dept ? (
                  <span style={{ fontSize: '0.65rem', color: '#93C5FD', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <GraduationCap size={11} /> {dept}
                  </span>
                ) : null;
              })()}
            </div>

            {/* Priority & Score & Status */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              flexWrap: 'wrap',
              marginTop: '0.15rem'
            }}>
              {hoveredIncident.priorityLevel && (
                <PriorityBadge
                  level={hoveredIncident.priorityLevel}
                  score={typeof hoveredIncident.priorityScore === 'number' ? hoveredIncident.priorityScore : undefined}
                />
              )}
              {(hoveredIncident.currentStatus || hoveredIncident.status) && (
                <StatusBadge status={hoveredIncident.currentStatus || hoveredIncident.status!} />
              )}
            </div>

            {/* Affected People & Report Count & Priority Score */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(75px, 1fr))',
              gap: '0.45rem',
              fontSize: '0.6875rem',
              color: 'var(--text-muted)',
              marginTop: '0.2rem',
              borderTop: '1px solid var(--border-light)',
              paddingTop: '0.35rem'
            }}>
              {typeof hoveredIncident.priorityScore === 'number' && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <Activity size={11} style={{ color: 'var(--accent-amber)' }} />
                  Score: {hoveredIncident.priorityScore.toFixed(1)}
                </span>
              )}
              {typeof hoveredIncident.totalAffectedPopulation === 'number' && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <Users size={11} style={{ color: 'var(--accent-cyan)' }} />
                  {hoveredIncident.totalAffectedPopulation} pop
                </span>
              )}
              {typeof hoveredIncident.reportCount === 'number' && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <FileText size={11} style={{ color: 'var(--accent-violet)' }} />
                  {hoveredIncident.reportCount} rep
                </span>
              )}
            </div>

            {/* Click to open action hint */}
            {onSelectIncident && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.65rem',
                  color: 'var(--accent-cyan)',
                  marginTop: '0.15rem',
                  paddingTop: '0.3rem',
                  borderTop: '1px solid rgba(255, 255, 255, 0.05)'
                }}
              >
                <span>Click beacon to investigate</span>
                <ChevronRight size={11} />
              </div>
            )}
          </div>
        )}

        {/* Subtle Canvas Guide Hint when no sector is selected */}
        {selectedSectorId === null && (
          <div className="campus-canvas-hint">
            <Eye size={13} style={{ color: 'var(--accent-cyan)' }} />
            <span>Select any building or location card below to inspect departments and live telemetry</span>
          </div>
        )}
      </div>

      {/* Right Column: Dedicated Inspector Side Panel */}
      {selectedSectorId !== null && (
        <aside className="campus-inspector-panel" aria-label="Campus Building Inspector">
          {selectedSectorId === 'unmapped' ? (
            <>
              {/* Unmapped Header with accessible Close Button */}
              <div className="campus-inspector-header">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span className="badge badge-secondary" style={{ fontSize: '0.68rem', padding: '0.15rem 0.45rem', flexShrink: 0 }}>
                    EXTERNAL / OFF-CAMPUS
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-subtle)', fontWeight: 600 }}>
                      {incidentsBySector.unmappedCount} Incidents
                    </span>
                    <button
                      onClick={() => setSelectedSectorId(null)}
                      title="Close inspector panel"
                      aria-label="Close unmapped facilities inspector"
                      tabIndex={0}
                      style={{
                        background: 'rgba(255, 255, 255, 0.08)',
                        border: '1px solid var(--border-light)',
                        color: '#F0F9FF',
                        cursor: 'pointer',
                        minWidth: '28px',
                        minHeight: '28px',
                        width: '28px',
                        height: '28px',
                        padding: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: '6px',
                        flexShrink: 0,
                        transition: 'all 0.15s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = '#ffffff';
                        e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.25)';
                        e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.45)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = '#F0F9FF';
                        e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
                        e.currentTarget.style.borderColor = 'var(--border-light)';
                      }}
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: '#F0F9FF', marginTop: '0.1rem' }}>
                  Unmapped Facilities
                </div>
              </div>

              {/* Unmapped Scrollable Body */}
              <div className="campus-inspector-body">
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.4 }}>
                  Incidents without canonical campus facility mapping. Maintained unassigned to preserve spatial fidelity.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginTop: '0.2rem' }}>
                  {incidentsBySector.unmapped.map((inc) => (
                    <div
                      key={String(inc.id)}
                      role={onSelectIncident ? 'button' : undefined}
                      tabIndex={onSelectIncident ? 0 : undefined}
                      onClick={() => onSelectIncident && onSelectIncident(inc.id)}
                      onKeyDown={(e) => {
                        if (onSelectIncident && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          onSelectIncident(inc.id);
                        }
                      }}
                      style={{
                        padding: '0.5rem 0.6rem',
                        borderRadius: '6px',
                        backgroundColor: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid var(--border-light)',
                        cursor: onSelectIncident ? 'pointer' : 'default',
                        transition: 'background-color 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-main)', wordBreak: 'break-word' }}>
                          {inc.title}
                        </div>
                        {onSelectIncident && <ChevronRight size={13} style={{ color: 'var(--text-subtle)', flexShrink: 0 }} />}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem', fontSize: '0.68rem', color: 'var(--text-subtle)', flexWrap: 'wrap' }}>
                        <span>Location: {inc.locationName || 'Unspecified'}</span>
                        {inc.priorityLevel && (
                          <PriorityBadge level={inc.priorityLevel} score={typeof inc.priorityScore === 'number' ? inc.priorityScore : undefined} />
                        )}
                        {inc.currentStatus && <StatusBadge status={inc.currentStatus} />}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : activeSector && activeSectorStats ? (
            <>
              {/* Dedicated Sticky Inspector Header with accessible Close Button */}
              <div className="campus-inspector-header">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0, flexWrap: 'wrap' }}>
                    <span
                      className="badge badge-tech"
                      style={{
                        fontSize: '0.68rem',
                        padding: '0.15rem 0.45rem',
                        fontFamily: 'var(--font-mono, monospace)',
                        letterSpacing: '0.04em',
                        flexShrink: 0
                      }}
                    >
                      {activeSector.code}
                    </span>
                    <span style={{ fontSize: '0.72rem', color: '#7DD3FC', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {activeSector.category}
                    </span>
                  </div>
                  <button
                    onClick={() => setSelectedSectorId(null)}
                    title="Close inspector panel"
                    aria-label="Close building inspector"
                    tabIndex={0}
                    style={{
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid var(--border-light)',
                      color: '#F0F9FF',
                      cursor: 'pointer',
                      minWidth: '28px',
                      minHeight: '28px',
                      width: '28px',
                      height: '28px',
                      padding: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '6px',
                      flexShrink: 0,
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = '#ffffff';
                      e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.25)';
                      e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.45)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = '#F0F9FF';
                      e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
                      e.currentTarget.style.borderColor = 'var(--border-light)';
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>

                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#F0F9FF', letterSpacing: '0.01em', marginTop: '0.1rem' }}>
                  {activeSector.name}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-subtle)', lineHeight: 1.35 }}>
                  {activeSector.description}
                </div>
              </div>

              {/* Scrollable Inspector Body with natural wrapping and readable spacing */}
              <div className="campus-inspector-body">
                {/* Academic Departments (Block A or Block B) with Full Names Wrapping Naturally */}
                {activeSector.departments && activeSector.departments.length > 0 && (
                  <div style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '8px',
                    padding: '0.55rem 0.7rem'
                  }}>
                    <div style={{
                      fontSize: '0.6875rem',
                      fontWeight: 700,
                      color: '#7DD3FC',
                      fontFamily: 'var(--font-mono, monospace)',
                      letterSpacing: '0.04em',
                      marginBottom: '0.45rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}>
                      <GraduationCap size={13} style={{ color: 'var(--accent-cyan)' }} />
                      ACADEMIC DEPARTMENTS ({activeSector.departments.length})
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      {activeSector.departments.map((dept, dIdx) => (
                        <div
                          key={dIdx}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            justifyContent: 'space-between',
                            gap: '0.65rem',
                            padding: '0.38rem 0.55rem',
                            borderRadius: '5px',
                            backgroundColor: 'rgba(0, 210, 240, 0.05)',
                            border: '1px solid rgba(0, 210, 240, 0.16)',
                            fontSize: '0.72rem'
                          }}
                        >
                          <span style={{
                            color: 'var(--text-main)',
                            fontWeight: 500,
                            lineHeight: 1.35,
                            wordBreak: 'break-word',
                            flex: 1
                          }}>
                            {dept.name}
                          </span>
                          <span
                            style={{
                              padding: '0.12rem 0.4rem',
                              borderRadius: '4px',
                              backgroundColor: 'rgba(56, 189, 248, 0.16)',
                              border: '1px solid rgba(56, 189, 248, 0.35)',
                              color: '#38BDF8',
                              fontFamily: 'var(--font-mono, monospace)',
                              fontWeight: 700,
                              fontSize: '0.65rem',
                              letterSpacing: '0.03em',
                              flexShrink: 0,
                              alignSelf: 'flex-start',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {dept.code}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Facility Highlights (Hostels / Cafeteria / Parking) */}
                {activeSector.facilityHighlights && activeSector.facilityHighlights.length > 0 && !activeSector.departments && (
                  <div style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '8px',
                    padding: '0.55rem 0.7rem'
                  }}>
                    <div style={{
                      fontSize: '0.6875rem',
                      fontWeight: 700,
                      color: '#7DD3FC',
                      fontFamily: 'var(--font-mono, monospace)',
                      letterSpacing: '0.04em',
                      marginBottom: '0.35rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}>
                      <Info size={13} style={{ color: 'var(--accent-cyan)' }} />
                      FACILITY OVERVIEW
                    </div>
                    <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.71rem', color: 'var(--text-subtle)', lineHeight: 1.45 }}>
                      {activeSector.facilityHighlights.map((feat, fIdx) => (
                        <li key={fIdx} style={{ marginBottom: '0.25rem' }}>{feat}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Location Telemetry Metric Strip */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: '0.4rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-light)',
                  borderRadius: '8px',
                  padding: '0.5rem 0.6rem'
                }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                    <span style={{ fontSize: '0.625rem', color: 'var(--text-subtle)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Active</span>
                    <span style={{
                      fontSize: '0.95rem',
                      fontWeight: 800,
                      color: activeSectorStats.hasActiveIncident ? activeSectorStats.beaconColor : '#34D399',
                      fontFamily: 'var(--font-mono, monospace)'
                    }}>
                      {activeSectorStats.activeCount}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                    <span style={{ fontSize: '0.625rem', color: 'var(--text-subtle)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Resolved</span>
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#34D399', fontFamily: 'var(--font-mono, monospace)' }}>
                      {activeSectorStats.resolvedCount}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                    <span style={{ fontSize: '0.625rem', color: 'var(--text-subtle)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Affected</span>
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#7DD3FC', fontFamily: 'var(--font-mono, monospace)' }}>
                      {activeSectorStats.totalPopulation}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                    <span style={{ fontSize: '0.625rem', color: 'var(--text-subtle)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Reports</span>
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#C4B5FD', fontFamily: 'var(--font-mono, monospace)' }}>
                      {activeSectorStats.totalReports}
                    </span>
                  </div>
                </div>

                {/* Active Incidents Section */}
                {activeSectorStats.hasActiveIncident && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.2rem 0.5rem',
                          borderRadius: '5px',
                          backgroundColor: getSeverityTheme(activeSectorStats.highestPriority).bg,
                          border: `1px solid ${getSeverityTheme(activeSectorStats.highestPriority).border}`,
                          color: getSeverityTheme(activeSectorStats.highestPriority).color,
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          fontFamily: 'var(--font-mono, monospace)',
                          letterSpacing: '0.02em'
                        }}
                      >
                        <AlertTriangle size={12} />
                        {activeSectorStats.activeCount} ACTIVE INCIDENT{activeSectorStats.activeCount > 1 ? 'S' : ''}
                      </span>
                      {activeSectorStats.highestPriority && (
                        <PriorityBadge level={activeSectorStats.highestPriority} score={activeSectorStats.highestScore} />
                      )}
                    </div>

                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.45rem'
                    }}>
                      {activeSectorStats.activeIncidents.map((inc) => {
                        const dept = getIncidentDepartment(inc, activeSector);
                        const sTheme = getSeverityTheme(inc.priorityLevel);
                        return (
                          <div
                            key={String(inc.id)}
                            role={onSelectIncident ? 'button' : undefined}
                            tabIndex={onSelectIncident ? 0 : undefined}
                            onClick={() => onSelectIncident && onSelectIncident(inc.id)}
                            onKeyDown={(e) => {
                              if (onSelectIncident && (e.key === 'Enter' || e.key === ' ')) {
                                e.preventDefault();
                                onSelectIncident(inc.id);
                              }
                            }}
                            style={{
                              padding: '0.55rem 0.7rem',
                              borderRadius: '7px',
                              backgroundColor: 'rgba(255, 255, 255, 0.03)',
                              border: `1px solid ${sTheme.border}`,
                              cursor: onSelectIncident ? 'pointer' : 'default',
                              transition: 'all 0.15s ease',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.35rem'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.06)';
                              e.currentTarget.style.borderColor = sTheme.color;
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.03)';
                              e.currentTarget.style.borderColor = sTheme.border;
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                              <span style={{
                                fontFamily: 'var(--font-mono, monospace)',
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                color: '#7DD3FC',
                                backgroundColor: 'rgba(0, 210, 240, 0.1)',
                                padding: '0.1rem 0.35rem',
                                borderRadius: '4px',
                                border: '1px solid rgba(0, 210, 240, 0.25)'
                              }}>
                                {formatIncidentId(inc)}
                              </span>
                              {(inc.createdAt || inc.firstReportedAt || inc.updatedAt) && (
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                                  <Clock size={10} style={{ color: 'var(--accent-cyan)' }} />
                                  {formatIncidentTime(inc.createdAt || inc.firstReportedAt || inc.updatedAt)}
                                </span>
                              )}
                            </div>

                            <div style={{
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              color: 'var(--text-main)',
                              wordBreak: 'break-word',
                              lineHeight: 1.3
                            }}>
                              {inc.title}
                            </div>

                            {dept && (
                              <div style={{ fontSize: '0.68rem', color: '#93C5FD', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                <GraduationCap size={11} /> {dept}
                              </div>
                            )}

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.15rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                {inc.priorityLevel && (
                                  <PriorityBadge level={inc.priorityLevel} score={typeof inc.priorityScore === 'number' ? inc.priorityScore : undefined} />
                                )}
                                {inc.currentStatus && <StatusBadge status={inc.currentStatus} />}
                                {inc.categoryName && (
                                  <span style={{ fontSize: '0.68rem', color: '#7DD3FC' }}>
                                    {inc.categoryName}
                                  </span>
                                )}
                              </div>
                              {onSelectIncident && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.68rem', color: 'var(--accent-cyan)', fontWeight: 600 }}>
                                  <span>Inspect</span>
                                  <ChevronRight size={12} />
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Resolved Incidents Section (if any resolved incidents in this sector) */}
                {activeSectorStats.resolvedIncidents.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginTop: '0.2rem' }}>
                    <div style={{
                      fontSize: '0.6875rem',
                      fontWeight: 700,
                      color: '#34D399',
                      fontFamily: 'var(--font-mono, monospace)',
                      letterSpacing: '0.04em',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}>
                      <CheckCircle2 size={12} style={{ color: '#34D399' }} />
                      RESOLVED INCIDENTS ({activeSectorStats.resolvedCount})
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      {activeSectorStats.resolvedIncidents.map((inc) => (
                        <div
                          key={String(inc.id)}
                          role={onSelectIncident ? 'button' : undefined}
                          tabIndex={onSelectIncident ? 0 : undefined}
                          onClick={() => onSelectIncident && onSelectIncident(inc.id)}
                          onKeyDown={(e) => {
                            if (onSelectIncident && (e.key === 'Enter' || e.key === ' ')) {
                              e.preventDefault();
                              onSelectIncident(inc.id);
                            }
                          }}
                          style={{
                            padding: '0.5rem 0.65rem',
                            borderRadius: '6px',
                            backgroundColor: 'rgba(16, 185, 129, 0.04)',
                            border: '1px solid rgba(16, 185, 129, 0.22)',
                            cursor: onSelectIncident ? 'pointer' : 'default',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <span style={{
                                fontFamily: 'var(--font-mono, monospace)',
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                color: '#6EE7B7'
                              }}>
                                {formatIncidentId(inc)}
                              </span>
                              <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-subtle)' }}>
                                {inc.title}
                              </span>
                            </div>
                            {onSelectIncident && <ChevronRight size={12} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                            <StatusBadge status="RESOLVED" />
                            {inc.categoryName && <span>{inc.categoryName}</span>}
                            {(inc.resolvedAt || inc.updatedAt) && (
                              <span>Resolved: {formatIncidentTime(inc.resolvedAt || inc.updatedAt)}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Optimal State Banner (when 0 active incidents) */}
                {!activeSectorStats.hasActiveIncident && (
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.4rem',
                    marginTop: '0.1rem'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.2rem 0.5rem',
                          borderRadius: '5px',
                          backgroundColor: 'rgba(16, 185, 129, 0.12)',
                          border: '1px solid rgba(16, 185, 129, 0.35)',
                          color: '#34D399',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          fontFamily: 'var(--font-mono, monospace)',
                          letterSpacing: '0.02em'
                        }}
                      >
                        <CheckCircle2 size={12} />
                        0 ACTIVE INCIDENTS · OPTIMAL
                      </span>
                    </div>
                    <div style={{
                      fontSize: '0.73rem',
                      color: 'var(--text-muted)',
                      lineHeight: 1.45,
                      backgroundColor: 'var(--bg-tertiary)',
                      border: '1px solid var(--border-light)',
                      padding: '0.45rem 0.65rem',
                      borderRadius: '6px'
                    }}>
                      No active incidents or security anomalies detected in this sector. Environmental sensors and campus facilities report normal parameters.
                    </div>
                  </div>
                )}

                {/* Return to Overall Campus View Action Button */}
                <button
                  onClick={() => setSelectedSectorId(null)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                    padding: '0.5rem 0.85rem',
                    borderRadius: '6px',
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid var(--border-light)',
                    color: '#7DD3FC',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    marginTop: '0.5rem',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(0, 210, 240, 0.12)';
                    e.currentTarget.style.borderColor = 'rgba(0, 210, 240, 0.4)';
                    e.currentTarget.style.color = '#FFFFFF';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
                    e.currentTarget.style.borderColor = 'var(--border-light)';
                    e.currentTarget.style.color = '#7DD3FC';
                  }}
                >
                  <ArrowLeft size={13} />
                  Return to Overall Campus View
                </button>
              </div>
            </>
          ) : null}
        </aside>
      )}
    </div>

      {/* 6 Canonical Campus Location Reference & Incident Strip */}
      <div style={{
        padding: isCompactEmpty ? '0.625rem 1rem' : '1rem 1.25rem',
        borderTop: '1px solid var(--border-color)',
        backgroundColor: 'var(--bg-surface)',
        transition: 'padding 0.2s ease'
      }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
          gap: isCompactEmpty ? '0.5rem' : '0.75rem'
        }}>
          {CANONICAL_SECTORS.map((sector) => {
            const stats = sectorMetrics[sector.id];
            const SectorIcon = sector.icon;
            const isSelected = selectedSectorId === sector.id;
            const locTheme = CAMPUS_LOCATION_BADGES[sector.name] || DEFAULT_LOCATION_BADGE;
            const hasActive = stats?.hasActiveIncident;
            const sTheme = getSeverityTheme(stats?.highestPriority);

            return (
              <div
                key={sector.id}
                role="button"
                tabIndex={0}
                aria-label={`${sector.name} (${sector.code}): ${stats?.activeCount || 0} active incidents. ${isSelected ? 'Selected. Press Enter to deselect.' : 'Press Enter to select.'}`}
                aria-pressed={isSelected}
                onClick={() => setSelectedSectorId(sector.id === selectedSectorId ? null : sector.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedSectorId(sector.id === selectedSectorId ? null : sector.id);
                  }
                }}
                className="card-interactive"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: isCompactEmpty ? '0.5rem' : '0.75rem',
                  padding: isCompactEmpty ? '0.45rem 0.65rem' : '0.625rem 0.875rem',
                  borderRadius: '8px',
                  backgroundColor: isSelected ? 'var(--bg-surface-hover)' : 'var(--bg-tertiary)',
                  border: `1px solid ${isSelected ? 'var(--accent-cyan)' : hasActive ? sTheme.border : 'var(--border-color)'}`,
                  boxShadow: isSelected ? '0 0 12px rgba(0, 210, 240, 0.25)' : hasActive && stats?.highestPriority === 'CRITICAL' ? '0 0 8px rgba(251, 113, 133, 0.2)' : undefined,
                  cursor: 'pointer',
                  transition: 'all 0.18s ease'
                }}
              >
                <div
                  className={`icon-pod icon-pod-${hasActive ? (stats.highestPriority === 'CRITICAL' ? 'red' : stats.highestPriority === 'HIGH' ? 'amber' : stats.highestPriority === 'MEDIUM' ? 'amber' : 'blue') : sector.defaultAccent}`}
                  style={{
                    width: isCompactEmpty ? '26px' : '32px',
                    height: isCompactEmpty ? '26px' : '32px',
                    borderRadius: '7px'
                  }}
                >
                  <SectorIcon size={isCompactEmpty ? 14 : 16} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.3rem', marginBottom: '0.2rem' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: isCompactEmpty ? '0.1rem 0.38rem' : '0.15rem 0.45rem',
                        borderRadius: '5px',
                        backgroundColor: locTheme.bg,
                        border: `1px solid ${locTheme.border}`,
                        color: locTheme.text,
                        fontSize: isCompactEmpty ? '0.6875rem' : '0.75rem',
                        fontWeight: 700,
                        fontFamily: 'var(--font-mono, monospace)',
                        letterSpacing: '0.03em',
                        lineHeight: 1.25,
                        maxWidth: '100%',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      <span
                        style={{
                          width: '5px',
                          height: '5px',
                          borderRadius: '50%',
                          backgroundColor: locTheme.dot,
                          boxShadow: `0 0 6px ${locTheme.dot}`,
                          flexShrink: 0
                        }}
                      />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {sector.name}
                      </span>
                    </span>

                    {/* Small Severity Pill on Location Card when Active */}
                    {hasActive && stats.highestPriority && (
                      <span
                        style={{
                          fontSize: '0.58rem',
                          fontWeight: 800,
                          padding: '0.08rem 0.3rem',
                          borderRadius: '4px',
                          backgroundColor: sTheme.bg,
                          border: `1px solid ${sTheme.border}`,
                          color: sTheme.color,
                          fontFamily: 'var(--font-mono, monospace)',
                          letterSpacing: '0.03em',
                          flexShrink: 0
                        }}
                      >
                        {stats.highestPriority}
                      </span>
                    )}
                  </div>
                  <div
                    className={`campus-sector-subtitle campus-sector-subtitle-${sector.defaultAccent}`}
                    style={{
                      fontSize: isCompactEmpty ? '0.625rem' : '0.6875rem',
                      color: hasActive
                        ? sTheme.color
                        : stats?.resolvedCount && stats.resolvedCount > 0
                        ? '#34D399'
                        : (SECTOR_SUBTITLE_ACCENTS[sector.defaultAccent] || '#7DD3FC'),
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      fontWeight: hasActive ? 600 : 500
                    }}
                  >
                    {hasActive
                      ? `${stats.activeCount} Active · ${stats.highestPriority || 'Incident'}`
                      : stats?.resolvedCount && stats.resolvedCount > 0
                      ? `0 Active · ${stats.resolvedCount} Resolved`
                      : sector.category}
                  </div>
                </div>
              </div>
            );
          })}

          {/* External / Unmapped Facility Card */}
          {incidentsBySector.unmappedCount > 0 && (
            <div
              role="button"
              tabIndex={0}
              aria-label={`Unmapped facilities: ${incidentsBySector.unmappedCount} incidents. ${selectedSectorId === 'unmapped' ? 'Selected. Press Enter to deselect.' : 'Press Enter to select.'}`}
              aria-pressed={selectedSectorId === 'unmapped'}
              onClick={() => setSelectedSectorId(selectedSectorId === 'unmapped' ? null : 'unmapped')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedSectorId(selectedSectorId === 'unmapped' ? null : 'unmapped');
                }
              }}
              className="card-interactive"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.625rem 0.875rem',
                borderRadius: '8px',
                backgroundColor: selectedSectorId === 'unmapped' ? 'var(--bg-surface-hover)' : 'var(--bg-tertiary)',
                border: `1px solid ${selectedSectorId === 'unmapped' ? 'var(--accent-cyan)' : 'var(--border-color)'}`,
                boxShadow: selectedSectorId === 'unmapped' ? '0 0 12px rgba(0, 210, 240, 0.25)' : undefined,
                cursor: 'pointer',
                transition: 'all 0.18s ease'
              }}
            >
              <div
                className="icon-pod icon-pod-cyan"
                style={{ width: '32px', height: '32px', borderRadius: '8px' }}
              >
                <Compass size={16} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: '0.2rem' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.15rem 0.45rem',
                      borderRadius: '5px',
                      backgroundColor: 'rgba(0, 210, 240, 0.12)',
                      border: '1px solid rgba(0, 210, 240, 0.35)',
                      color: '#67E8F9',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      fontFamily: 'var(--font-mono, monospace)',
                      letterSpacing: '0.03em',
                      lineHeight: 1.25,
                      maxWidth: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <span
                      style={{
                        width: '5px',
                        height: '5px',
                        borderRadius: '50%',
                        backgroundColor: '#00D2F0',
                        boxShadow: '0 0 6px #00D2F0',
                        flexShrink: 0
                      }}
                    />
                    <span>Unmapped</span>
                  </span>
                </div>
                <div
                  className="campus-sector-subtitle campus-sector-subtitle-cyan"
                  style={{
                    fontSize: '0.6875rem',
                    color: '#7DD3FC',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    fontWeight: 500
                  }}
                >
                  {incidentsBySector.unmappedCount} Off-Campus
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CampusIncidentVisualizer;
