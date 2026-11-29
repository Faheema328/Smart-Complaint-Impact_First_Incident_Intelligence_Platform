import React, { useState, useEffect, useMemo } from 'react';
import { analyticsApi, incidentApi, parseApiError } from '../api/client';
import { OperationsAnalyticsResponse, IncidentSummaryResponse } from '../types';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { StateBanner } from '../components/common/StateBanner';
import {
  RefreshCw, Cpu, Server, CheckCircle2, AlertTriangle, Clock, Activity,
  TrendingUp, Shield, ArrowRight, BrainCircuit,
  GraduationCap, Flame, ShieldAlert, ShieldCheck, Sparkles, Filter,
  ChevronDown, ChevronUp, Info
} from 'lucide-react';

interface OperationsAnalyticsViewProps {
  onNavigateToQueue?: () => void;
}

type DateRangeFilter = 'TODAY' | '7D' | '30D' | 'ALL';
type TrendGranularity = 'DAILY' | 'WEEKLY' | 'MONTHLY';

interface StatusThemeConfig {
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  dotColor: string;
  dotGlow: string;
  barColor: string;
}

const STATUS_THEMES: Record<string, StatusThemeConfig> = {
  REPORTED: {
    badgeBg: 'rgba(56, 189, 248, 0.12)',
    badgeBorder: 'rgba(56, 189, 248, 0.35)',
    badgeText: '#7DD3FC',
    dotColor: '#38BDF8',
    dotGlow: '0 0 6px rgba(56, 189, 248, 0.6)',
    barColor: '#38BDF8'
  },
  NEW: {
    badgeBg: 'rgba(56, 189, 248, 0.12)',
    badgeBorder: 'rgba(56, 189, 248, 0.35)',
    badgeText: '#7DD3FC',
    dotColor: '#38BDF8',
    dotGlow: '0 0 6px rgba(56, 189, 248, 0.6)',
    barColor: '#38BDF8'
  },
  TRIAGED: {
    badgeBg: 'rgba(0, 210, 240, 0.12)',
    badgeBorder: 'rgba(0, 210, 240, 0.35)',
    badgeText: '#67E8F9',
    dotColor: '#00D2F0',
    dotGlow: '0 0 6px rgba(0, 210, 240, 0.6)',
    barColor: '#00D2F0'
  },
  ASSIGNED: {
    badgeBg: 'rgba(139, 124, 255, 0.12)',
    badgeBorder: 'rgba(139, 124, 255, 0.35)',
    badgeText: '#C4B5FD',
    dotColor: '#8B7CFF',
    dotGlow: '0 0 6px rgba(139, 124, 255, 0.6)',
    barColor: '#8B7CFF'
  },
  IN_PROGRESS: {
    badgeBg: 'rgba(251, 146, 60, 0.12)',
    badgeBorder: 'rgba(251, 146, 60, 0.38)',
    badgeText: '#FDBA74',
    dotColor: '#FB923C',
    dotGlow: '0 0 6px rgba(251, 146, 60, 0.6)',
    barColor: '#FB923C'
  },
  RESOLVED: {
    badgeBg: 'rgba(16, 185, 129, 0.12)',
    badgeBorder: 'rgba(16, 185, 129, 0.40)',
    badgeText: '#6EE7B7',
    dotColor: '#10B981',
    dotGlow: '0 0 6px rgba(16, 185, 129, 0.6)',
    barColor: '#10B981'
  },
  CLOSED: {
    badgeBg: 'rgba(148, 163, 184, 0.12)',
    badgeBorder: 'rgba(148, 163, 184, 0.30)',
    badgeText: '#94A3B8',
    dotColor: '#94A3B8',
    dotGlow: 'none',
    barColor: '#64748B'
  }
};

const DEFAULT_STATUS_THEME: StatusThemeConfig = {
  badgeBg: 'rgba(148, 163, 184, 0.10)',
  badgeBorder: 'rgba(148, 163, 184, 0.25)',
  badgeText: '#94A3B8',
  dotColor: '#94A3B8',
  dotGlow: 'none',
  barColor: '#64748B'
};

interface CategoryThemeConfig {
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  dotColor: string;
  dotGlow: string;
}

const CATEGORY_THEMES: Record<string, CategoryThemeConfig> = {
  WATER: {
    badgeBg: 'rgba(56, 189, 248, 0.12)',
    badgeBorder: 'rgba(56, 189, 248, 0.35)',
    badgeText: '#7DD3FC',
    dotColor: '#38BDF8',
    dotGlow: '0 0 6px rgba(56, 189, 248, 0.6)'
  },
  ELECTRICAL: {
    badgeBg: 'rgba(251, 146, 60, 0.12)',
    badgeBorder: 'rgba(251, 146, 60, 0.38)',
    badgeText: '#FDBA74',
    dotColor: '#FB923C',
    dotGlow: '0 0 6px rgba(251, 146, 60, 0.6)'
  },
  INFRASTRUCTURE: {
    badgeBg: 'rgba(165, 180, 252, 0.12)',
    badgeBorder: 'rgba(165, 180, 252, 0.35)',
    badgeText: '#A5B4FC',
    dotColor: '#818CF8',
    dotGlow: '0 0 6px rgba(129, 140, 248, 0.6)'
  },
  SAFETY: {
    badgeBg: 'rgba(251, 113, 133, 0.14)',
    badgeBorder: 'rgba(251, 113, 133, 0.40)',
    badgeText: '#FDA4AF',
    dotColor: '#FB7185',
    dotGlow: '0 0 6px rgba(251, 113, 133, 0.6)'
  },
  SANITATION: {
    badgeBg: 'rgba(16, 185, 129, 0.12)',
    badgeBorder: 'rgba(16, 185, 129, 0.40)',
    badgeText: '#6EE7B7',
    dotColor: '#10B981',
    dotGlow: '0 0 6px rgba(16, 185, 129, 0.6)'
  },
  NETWORK: {
    badgeBg: 'rgba(0, 210, 240, 0.12)',
    badgeBorder: 'rgba(0, 210, 240, 0.35)',
    badgeText: '#67E8F9',
    dotColor: '#00D2F0',
    dotGlow: '0 0 6px rgba(0, 210, 240, 0.6)'
  },
  FURNITURE: {
    badgeBg: 'rgba(251, 146, 60, 0.12)',
    badgeBorder: 'rgba(251, 146, 60, 0.38)',
    badgeText: '#FDBA74',
    dotColor: '#FB923C',
    dotGlow: '0 0 6px rgba(251, 146, 60, 0.6)'
  }
};

const DEFAULT_CATEGORY_THEME: CategoryThemeConfig = {
  badgeBg: 'rgba(165, 180, 252, 0.12)',
  badgeBorder: 'rgba(165, 180, 252, 0.35)',
  badgeText: '#A5B4FC',
  dotColor: '#818CF8',
  dotGlow: '0 0 6px rgba(129, 140, 248, 0.6)'
};

const getCategoryTheme = (categoryName: string): CategoryThemeConfig => {
  const normalized = categoryName.toUpperCase();
  if (normalized.includes('WATER')) return CATEGORY_THEMES.WATER;
  if (normalized.includes('ELEC')) return CATEGORY_THEMES.ELECTRICAL;
  if (normalized.includes('ROAD') || normalized.includes('INFRA')) return CATEGORY_THEMES.INFRASTRUCTURE;
  if (normalized.includes('SAFE') || normalized.includes('FIRE') || normalized.includes('HAZARD')) return CATEGORY_THEMES.SAFETY;
  if (normalized.includes('SAN') || normalized.includes('CLEAN')) return CATEGORY_THEMES.SANITATION;
  if (normalized.includes('NET') || normalized.includes('WIFI') || normalized.includes('INTERNET')) return CATEGORY_THEMES.NETWORK;
  if (normalized.includes('FURN')) return CATEGORY_THEMES.FURNITURE;
  return DEFAULT_CATEGORY_THEME;
};

// 6 Canonical Campus Locations
const CANONICAL_LOCATIONS = [
  { id: 'BLOCK_A', name: 'Academic Complex Block A', short: 'Block A', building: 'Block A' },
  { id: 'BLOCK_B', name: 'Engineering Dept Block B', short: 'Block B', building: 'Block B' },
  { id: 'GIRLS_HOSTEL', name: "Girls' Hostel", short: "Girls' Hostel", building: 'Hostel' },
  { id: 'BOYS_HOSTEL', name: "Boys' Hostel", short: "Boys' Hostel", building: 'Hostel' },
  { id: 'GARDEN_CAFETERIA', name: 'Garden Cafeteria', short: 'Cafeteria', building: 'Cafeteria' },
  { id: 'PARKING_AREA', name: 'Parking Area', short: 'Parking', building: 'Perimeter' }
];

// 7 Canonical Academic Departments across Block A and Block B
interface DepartmentConfig {
  code: string;
  name: string;
  building: 'Block A' | 'Block B';
  matchTokens: RegExp;
}

const CANONICAL_DEPARTMENTS: DepartmentConfig[] = [
  // Block A
  {
    code: 'AI & DS',
    name: 'Artificial Intelligence and Data Science',
    building: 'Block A',
    matchTokens: /(ai\s*&\s*ds|aids\b|data\s*science)/i
  },
  {
    code: 'AI & ML',
    name: 'Artificial Intelligence and Machine Learning',
    building: 'Block A',
    matchTokens: /(ai\s*&\s*ml|aiml\b|machine\s*learning)/i
  },
  {
    code: 'Robotics',
    name: 'Robotics and Automation',
    building: 'Block A',
    matchTokens: /(robotics|automation\b)/i
  },
  {
    code: 'CSBS',
    name: 'Computer Science and Business Systems',
    building: 'Block A',
    matchTokens: /(csbs\b|business\s*systems)/i
  },
  // Block B
  {
    code: 'CSE',
    name: 'Computer Science and Engineering',
    building: 'Block B',
    matchTokens: /(cse\b|computer\s*science)/i
  },
  {
    code: 'ECE',
    name: 'Electronics and Communication Engineering',
    building: 'Block B',
    matchTokens: /(ece\b|electronics\s*(and|&)\s*comm)/i
  },
  {
    code: 'EEE',
    name: 'Electrical and Electronics Engineering',
    building: 'Block B',
    matchTokens: /(eee\b|electrical\s*(and|&)\s*elec)/i
  }
];

export const OperationsAnalyticsView: React.FC<OperationsAnalyticsViewProps> = ({ onNavigateToQueue }) => {
  const [analyticsData, setAnalyticsData] = useState<OperationsAnalyticsResponse | null>(null);
  const [incidents, setIncidents] = useState<IncidentSummaryResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter & Granularity states
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>('ALL');
  const [trendGranularity, setTrendGranularity] = useState<TrendGranularity>('DAILY');
  const [showMethodology, setShowMethodology] = useState(false);
  const [isHotspotsExpanded, setIsHotspotsExpanded] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [analyticsRes, incidentsRes] = await Promise.allSettled([
        analyticsApi.getOperationsAnalytics(),
        incidentApi.getIncidents({ page: 0, size: 100 })
      ]);

      if (analyticsRes.status === 'fulfilled') {
        setAnalyticsData(analyticsRes.value);
      }
      if (incidentsRes.status === 'fulfilled') {
        const raw = incidentsRes.value.data;
        setIncidents(Array.isArray(raw) ? raw : []);
      }
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter incidents by date window
  const filteredIncidents = useMemo(() => {
    if (dateFilter === 'ALL') return incidents;

    const now = Date.now();
    let cutoffMs = 0;
    if (dateFilter === 'TODAY') {
      cutoffMs = 24 * 60 * 60 * 1000;
    } else if (dateFilter === '7D') {
      cutoffMs = 7 * 24 * 60 * 60 * 1000;
    } else if (dateFilter === '30D') {
      cutoffMs = 30 * 24 * 60 * 60 * 1000;
    }

    return incidents.filter(inc => {
      const dateStr = inc.createdAt || inc.firstReportedAt || inc.updatedAt;
      if (!dateStr) return true;
      const t = new Date(dateStr).getTime();
      return !isNaN(t) && (now - t) <= cutoffMs;
    });
  }, [incidents, dateFilter]);

  // Real Metric Calculations based on filtered incidents
  const totalIncidents = filteredIncidents.length;

  const severityCounts = useMemo(() => {
    const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
    filteredIncidents.forEach(inc => {
      const level = (inc.priorityLevel || 'LOW').toUpperCase();
      if (level === 'CRITICAL') counts.CRITICAL++;
      else if (level === 'HIGH') counts.HIGH++;
      else if (level === 'MEDIUM') counts.MEDIUM++;
      else counts.LOW++;
    });
    return counts;
  }, [filteredIncidents]);

  const criticalHighTotal = severityCounts.CRITICAL + severityCounts.HIGH;

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredIncidents.forEach(inc => {
      const st = (inc.currentStatus || inc.status || 'REPORTED').toUpperCase();
      counts[st] = (counts[st] || 0) + 1;
    });
    return counts;
  }, [filteredIncidents]);

  const activeBacklogCount = useMemo(() => {
    return filteredIncidents.filter(i => {
      const s = (i.currentStatus || i.status || '').toUpperCase();
      return s !== 'RESOLVED' && s !== 'CLOSED';
    }).length;
  }, [filteredIncidents]);

  const resolvedCount = (statusCounts.RESOLVED || 0) + (statusCounts.CLOSED || 0);
  const resolutionRate = totalIncidents > 0 ? ((resolvedCount / totalIncidents) * 100).toFixed(1) : '0.0';

  // Calculate actual resolution durations from real timestamps
  const avgResolutionHours = useMemo(() => {
    const durationsHours: number[] = [];
    filteredIncidents.forEach(inc => {
      const isResolved = (inc.currentStatus || inc.status || '').toUpperCase() === 'RESOLVED' ||
                         (inc.currentStatus || inc.status || '').toUpperCase() === 'CLOSED';
      if (isResolved) {
        const start = inc.createdAt || inc.firstReportedAt;
        const end = inc.resolvedAt || inc.updatedAt || inc.lastUpdatedAt;
        if (start && end) {
          const sTime = new Date(start).getTime();
          const eTime = new Date(end).getTime();
          if (!isNaN(sTime) && !isNaN(eTime) && eTime >= sTime) {
            durationsHours.push((eTime - sTime) / (1000 * 3600));
          }
        }
      }
    });

    if (durationsHours.length > 0) {
      const avg = durationsHours.reduce((a, b) => a + b, 0) / durationsHours.length;
      return avg.toFixed(1);
    }
    // Fall back to server analytics resolution time if available
    if (analyticsData?.avgResolutionTimeHours && analyticsData.avgResolutionTimeHours > 0) {
      return analyticsData.avgResolutionTimeHours.toFixed(1);
    }
    return 'N/A';
  }, [filteredIncidents, analyticsData]);

  // Category breakdown from filtered dataset
  const categoryCounts = useMemo(() => {
    const counts: Record<string, { count: number; active: number; critical: number }> = {};
    filteredIncidents.forEach(inc => {
      const cat = inc.categoryName || (typeof inc.category === 'string' ? inc.category : inc.category?.name) || 'Uncategorized';
      if (!counts[cat]) counts[cat] = { count: 0, active: 0, critical: 0 };
      counts[cat].count++;
      const s = (inc.currentStatus || inc.status || '').toUpperCase();
      if (s !== 'RESOLVED' && s !== 'CLOSED') counts[cat].active++;
      if (inc.priorityLevel === 'CRITICAL') counts[cat].critical++;
    });
    return counts;
  }, [filteredIncidents]);

  // Trend Points Aggregation (Daily, Weekly, Monthly)
  const trendPoints = useMemo(() => {
    if (filteredIncidents.length === 0) return [];

    const bucketMap: Record<string, { key: string; label: string; newIncidents: number; resolvedIncidents: number; critical: number; timestamp: number }> = {};

    filteredIncidents.forEach(inc => {
      const dateStr = inc.createdAt || inc.firstReportedAt || inc.updatedAt || new Date().toISOString();
      const d = new Date(dateStr);
      let bucketKey = '';
      let bucketLabel = '';
      let ts = 0;

      if (trendGranularity === 'DAILY') {
        bucketKey = d.toISOString().slice(0, 10); // YYYY-MM-DD
        bucketLabel = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        ts = new Date(bucketKey).getTime();
      } else if (trendGranularity === 'WEEKLY') {
        // Start of week (Sunday)
        const day = d.getDay();
        const diff = d.getDate() - day;
        const weekStart = new Date(d.setDate(diff));
        bucketKey = weekStart.toISOString().slice(0, 10);
        bucketLabel = `Wk ${weekStart.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
        ts = weekStart.getTime();
      } else {
        // MONTHLY
        bucketKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        bucketLabel = d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
        ts = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
      }

      if (!bucketMap[bucketKey]) {
        bucketMap[bucketKey] = {
          key: bucketKey,
          label: bucketLabel,
          newIncidents: 0,
          resolvedIncidents: 0,
          critical: 0,
          timestamp: ts
        };
      }

      bucketMap[bucketKey].newIncidents++;
      if (inc.priorityLevel === 'CRITICAL') {
        bucketMap[bucketKey].critical++;
      }
      const s = (inc.currentStatus || inc.status || '').toUpperCase();
      if (s === 'RESOLVED' || s === 'CLOSED') {
        bucketMap[bucketKey].resolvedIncidents++;
      }
    });

    return Object.values(bucketMap).sort((a, b) => a.timestamp - b.timestamp);
  }, [filteredIncidents, trendGranularity]);

  // Campus Hotspot Detection for the 6 Canonical Locations
  const hotspotAnalysis = useMemo(() => {
    return CANONICAL_LOCATIONS.map(loc => {
      // Find matching incidents
      const matching = filteredIncidents.filter(inc => {
        const incLoc = (inc.locationName || (typeof inc.location === 'string' ? inc.location : inc.location?.name) || '').toUpperCase();
        if (loc.id === 'BLOCK_A') return incLoc.includes('BLOCK A') || incLoc.includes('ACADEMIC') || incLoc.includes('ADMIN');
        if (loc.id === 'BLOCK_B') return incLoc.includes('BLOCK B') || incLoc.includes('ENGINEERING');
        if (loc.id === 'GIRLS_HOSTEL') return incLoc.includes('GIRL');
        if (loc.id === 'BOYS_HOSTEL') return incLoc.includes('BOY') || (incLoc.includes('HOSTEL') && !incLoc.includes('GIRL'));
        if (loc.id === 'GARDEN_CAFETERIA') return incLoc.includes('CAFE') || incLoc.includes('DINING') || incLoc.includes('GARDEN');
        if (loc.id === 'PARKING_AREA') return incLoc.includes('PARK');
        return false;
      });

      const total = matching.length;
      const active = matching.filter(i => {
        const s = (i.currentStatus || i.status || '').toUpperCase();
        return s !== 'RESOLVED' && s !== 'CLOSED';
      }).length;

      const critical = matching.filter(i => i.priorityLevel === 'CRITICAL').length;
      const high = matching.filter(i => i.priorityLevel === 'HIGH').length;
      const medium = matching.filter(i => i.priorityLevel === 'MEDIUM').length;
      const low = matching.filter(i => i.priorityLevel === 'LOW').length;

      // Category recurrence
      const catCount: Record<string, number> = {};
      matching.forEach(i => {
        const c = i.categoryName || (typeof i.category === 'string' ? i.category : i.category?.name) || 'General';
        catCount[c] = (catCount[c] || 0) + 1;
      });
      const topCategories = Object.entries(catCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2);

      // Trend / frequency estimation
      let frequencyStatus = 'Historical sample too small to project frequency shift';
      if (total >= 3) {
        if (active > 0) frequencyStatus = `${active} active backlog items requiring triage`;
        else frequencyStatus = 'All incidents resolved; low recurring baseline';
      }

      return {
        ...loc,
        total,
        active,
        critical,
        high,
        medium,
        low,
        topCategories,
        frequencyStatus
      };
    }).sort((a, b) => b.active - a.active || b.total - a.total);
  }, [filteredIncidents]);

  // Department-Wise Risk Intelligence
  const departmentAnalysis = useMemo(() => {
    const unassignedIncidents: IncidentSummaryResponse[] = [];

    const deptResults = CANONICAL_DEPARTMENTS.map(dept => {
      const matching = filteredIncidents.filter(inc => {
        const searchText = `${inc.title || ''} ${inc.description || ''} ${inc.locationName || ''} ${inc.categoryName || ''}`;
        return dept.matchTokens.test(searchText);
      });

      const total = matching.length;
      const active = matching.filter(i => {
        const s = (i.currentStatus || i.status || '').toUpperCase();
        return s !== 'RESOLVED' && s !== 'CLOSED';
      }).length;

      const critical = matching.filter(i => i.priorityLevel === 'CRITICAL').length;
      const high = matching.filter(i => i.priorityLevel === 'HIGH').length;
      const medium = matching.filter(i => i.priorityLevel === 'MEDIUM').length;
      const low = matching.filter(i => i.priorityLevel === 'LOW').length;

      const catCount: Record<string, number> = {};
      matching.forEach(i => {
        const c = i.categoryName || (typeof i.category === 'string' ? i.category : i.category?.name) || 'General';
        catCount[c] = (catCount[c] || 0) + 1;
      });
      const topCategories = Object.entries(catCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2);

      return {
        ...dept,
        total,
        active,
        critical,
        high,
        medium,
        low,
        topCategories
      };
    });

    // Unassigned incidents calculation
    filteredIncidents.forEach(inc => {
      const searchText = `${inc.title || ''} ${inc.description || ''} ${inc.locationName || ''} ${inc.categoryName || ''}`;
      const matched = CANONICAL_DEPARTMENTS.some(d => d.matchTokens.test(searchText));
      if (!matched) {
        unassignedIncidents.push(inc);
      }
    });

    const unassignedActive = unassignedIncidents.filter(i => {
      const s = (i.currentStatus || i.status || '').toUpperCase();
      return s !== 'RESOLVED' && s !== 'CLOSED';
    }).length;

    return {
      departments: deptResults,
      unassigned: {
        total: unassignedIncidents.length,
        active: unassignedActive,
        critical: unassignedIncidents.filter(i => i.priorityLevel === 'CRITICAL').length,
        high: unassignedIncidents.filter(i => i.priorityLevel === 'HIGH').length
      }
    };
  }, [filteredIncidents]);

  // Predictive Intelligence & Risk Calculations
  const predictiveAssessment = useMemo(() => {
    const sampleSize = filteredIncidents.length;
    const isSampleSufficient = sampleSize >= 10;

    // Multi-factor Risk Index (0 - 100)
    // 1. Critical/High severity weight (40%)
    const critRatio = totalIncidents > 0 ? (criticalHighTotal / totalIncidents) : 0;
    const severityFactor = critRatio * 40;

    // 2. Active backlog ratio (30%)
    const backlogRatio = totalIncidents > 0 ? (activeBacklogCount / totalIncidents) : 0;
    const backlogFactor = backlogRatio * 30;

    // 3. Hotspot concentration factor (20%)
    const maxHotspotActive = hotspotAnalysis[0]?.active || 0;
    const hotspotFactor = activeBacklogCount > 0 ? (maxHotspotActive / activeBacklogCount) * 20 : 0;

    // 4. Resolution lag factor (10%)
    const avgHrsNum = parseFloat(avgResolutionHours) || 0;
    const lagFactor = Math.min(10, (avgHrsNum / 24) * 10);

    let riskScore = Math.min(100, Math.round(severityFactor + backlogFactor + hotspotFactor + lagFactor));

    // Align score and level boundaries:
    // 0 - 34: LOW | 35 - 65: MODERATE | 66 - 100: ELEVATED
    if (severityCounts.CRITICAL > 0 && riskScore < 66) {
      riskScore = Math.max(66, riskScore);
    } else if (activeBacklogCount > 0 && riskScore < 35 && (severityCounts.HIGH > 0 || activeBacklogCount >= 2)) {
      riskScore = Math.max(35, riskScore);
    }

    let riskLevel: 'LOW' | 'MODERATE' | 'ELEVATED' = 'LOW';
    let riskBadgeColor = 'var(--accent-emerald)';
    let riskBg = 'rgba(16, 185, 129, 0.12)';
    let riskBorder = 'rgba(16, 185, 129, 0.35)';

    if (riskScore >= 66) {
      riskLevel = 'ELEVATED';
      riskBadgeColor = '#FB7185';
      riskBg = 'rgba(251, 113, 133, 0.14)';
      riskBorder = 'rgba(251, 113, 133, 0.45)';
    } else if (riskScore >= 35) {
      riskLevel = 'MODERATE';
      riskBadgeColor = '#FDBA74';
      riskBg = 'rgba(251, 146, 60, 0.14)';
      riskBorder = 'rgba(251, 146, 60, 0.40)';
    }

    // Statistical Estimations
    const projected7DayVolume = isSampleSufficient
      ? Math.max(1, Math.round((sampleSize / 30) * 7))
      : null;

    const criticalEscalationProb = totalIncidents > 0
      ? Math.round((criticalHighTotal / totalIncidents) * 100)
      : 0;

    return {
      sampleSize,
      isSampleSufficient,
      riskScore,
      riskLevel,
      riskBadgeColor,
      riskBg,
      riskBorder,
      projected7DayVolume,
      criticalEscalationProb
    };
  }, [filteredIncidents, totalIncidents, criticalHighTotal, activeBacklogCount, hotspotAnalysis, avgResolutionHours, severityCounts]);

  // Executive Actionable Insights
  const executiveInsights = useMemo(() => {
    // 1. Primary Sector of Concern
    const topHotspot = hotspotAnalysis[0];
    const topHotspotName = topHotspot && topHotspot.active > 0
      ? topHotspot.name
      : (topHotspot && topHotspot.total > 0 ? topHotspot.name : 'All Sectors Clear');
    const topHotspotCount = topHotspot ? topHotspot.active : 0;

    // 2. Primary Problem Category
    const sortedCategories = Object.entries(categoryCounts).filter(([_, data]) => data.count > 0).sort((a, b) => b[1].count - a[1].count);
    const hasCategoryData = sortedCategories.length > 0 && totalIncidents > 0;
    const topCatName = hasCategoryData ? sortedCategories[0][0] : 'No recorded data';
    const topCatShare = hasCategoryData
      ? Math.round((sortedCategories[0][1].count / totalIncidents) * 100)
      : 0;

    // 3. Operational Performance
    const bottleneckStatus = totalIncidents === 0
      ? 'No incidents recorded in selected window'
      : resolvedCount === 0
      ? `${activeBacklogCount} active incident${activeBacklogCount > 1 ? 's' : ''}; awaiting initial resolutions`
      : activeBacklogCount > 0
      ? `${activeBacklogCount} active incident${activeBacklogCount > 1 ? 's' : ''} in pipeline`
      : 'Queue clear; 100% SLA resolution achieved';

    return {
      topHotspotName,
      topHotspotCount,
      hasCategoryData,
      topCatName,
      topCatShare,
      bottleneckStatus
    };
  }, [hotspotAnalysis, categoryCounts, totalIncidents, activeBacklogCount, resolvedCount]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%', maxWidth: '100%' }}>
      {/* 1. Header & Controls Bar */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '0.85rem',
        paddingBottom: '0.25rem'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h1 className="ops-page-heading" style={{ margin: 0 }}>
              Predictive Intelligence & Smart Analytics
            </h1>
            <span className="badge badge-success" style={{ fontSize: '0.6875rem', padding: '0.18rem 0.55rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span className="pulse-dot" style={{ width: '6px', height: '6px' }} />
              DSA TELEMETRY ACTIVE
            </span>
          </div>
          <p style={{
            fontSize: '0.8125rem',
            color: '#C4B5FD',
            margin: '0.25rem 0 0 0',
            fontWeight: 600,
            letterSpacing: '0.04em'
          }}>
            Real-time incident trends, campus hotspot detection, department risk intelligence, and predictive risk indicators.
          </p>
        </div>

        {/* Date Filter & Refresh Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          {/* Date Range Selector Pill */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            padding: '0.2rem',
            gap: '0.25rem'
          }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', padding: '0 0.4rem', color: 'var(--text-muted)', fontSize: '0.72rem' }}>
              <Filter size={12} style={{ marginRight: '0.25rem' }} /> FILTER:
            </span>
            {(['TODAY', '7D', '30D', 'ALL'] as DateRangeFilter[]).map((f) => (
              <button
                key={f}
                onClick={() => setDateFilter(f)}
                style={{
                  border: 'none',
                  outline: 'none',
                  cursor: 'pointer',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  fontFamily: 'var(--font-mono, monospace)',
                  padding: '0.25rem 0.6rem',
                  borderRadius: '6px',
                  backgroundColor: dateFilter === f ? 'var(--accent-cyan)' : 'transparent',
                  color: dateFilter === f ? '#050B14' : 'var(--text-muted)',
                  transition: 'all 0.2s ease'
                }}
              >
                {f === 'TODAY' ? 'Today' : f === '7D' ? '7 Days' : f === '30D' ? '30 Days' : 'All Time'}
              </button>
            ))}
          </div>

          {/* System Telemetry Strips */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            padding: '0.35rem 0.65rem',
            fontSize: '0.72rem',
            color: '#7DD3FC',
            fontWeight: 600,
            letterSpacing: '0.04em'
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <Cpu size={12} style={{ color: 'var(--accent-cyan)' }} /> DSA ENGINE
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <Server size={12} style={{ color: 'var(--accent-emerald)' }} /> REAL DATA
            </span>
          </div>

          <button
            onClick={loadData}
            disabled={isLoading}
            className="btn btn-secondary btn-sm"
            style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <StateBanner
          type="error"
          title="Telemetry Data Sync Issue"
          message={error}
          actionLabel="Retry Connection"
          onAction={loadData}
        />
      )}

      {isLoading ? (
        <LoadingSkeleton count={5} />
      ) : (
        <>
          {/* 2. Executive KPI Summary Cards Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem' }}>
            {/* Total Incidents */}
            <div
              className="card metric-card card-accent-cyan"
              style={{ cursor: onNavigateToQueue ? 'pointer' : 'default', padding: '0.875rem 1rem' }}
              onClick={() => onNavigateToQueue && onNavigateToQueue()}
            >
              <div className="metric-label analytics-metric-badge analytics-metric-badge-cyan">
                <Activity size={13} /> TOTAL INCIDENTS
              </div>
              <div className="metric-value" style={{ fontSize: '1.45rem', marginTop: '0.25rem' }}>{totalIncidents}</div>
              <div className="metric-subtext" style={{ fontSize: '0.7rem' }}>
                {dateFilter === 'ALL' ? 'All historical records' : `Window: ${dateFilter}`}
              </div>
            </div>

            {/* Critical & High */}
            <div className="card metric-card card-accent-red" style={{ padding: '0.875rem 1rem' }}>
              <div className="metric-label analytics-metric-badge analytics-metric-badge-red">
                <AlertTriangle size={13} /> CRITICAL / HIGH
              </div>
              <div className="metric-value" style={{ fontSize: '1.45rem', marginTop: '0.25rem' }}>{criticalHighTotal}</div>
              <div className="metric-subtext" style={{ fontSize: '0.7rem' }}>
                {severityCounts.CRITICAL} Critical • {severityCounts.HIGH} High
              </div>
            </div>

            {/* Active Backlog */}
            <div className="card metric-card card-accent-amber" style={{ padding: '0.875rem 1rem' }}>
              <div className="metric-label analytics-metric-badge analytics-metric-badge-amber">
                <Clock size={13} /> ACTIVE BACKLOG
              </div>
              <div className="metric-value" style={{ fontSize: '1.45rem', marginTop: '0.25rem' }}>{activeBacklogCount}</div>
              <div className="metric-subtext" style={{ fontSize: '0.7rem' }}>
                {activeBacklogCount > 0 ? 'Pending resolution' : 'Zero unaddressed queue items'}
              </div>
            </div>

            {/* Resolution Rate */}
            <div className="card metric-card card-accent-emerald" style={{ padding: '0.875rem 1rem' }}>
              <div className="metric-label analytics-metric-badge analytics-metric-badge-emerald">
                <CheckCircle2 size={13} /> RESOLUTION RATE
              </div>
              <div className="metric-value" style={{ fontSize: '1.45rem', marginTop: '0.25rem' }}>
                {resolvedCount > 0 ? `${resolutionRate}%` : 'N/A'}
              </div>
              <div className="metric-subtext" style={{ fontSize: '0.75rem', color: '#94A3B8' }}>
                {resolvedCount > 0 ? `${resolvedCount} of ${totalIncidents} closed` : 'No resolved incidents'}
              </div>
            </div>

            {/* MTTR */}
            <div className="card metric-card card-accent-purple" style={{ padding: '0.875rem 1rem' }}>
              <div className="metric-label analytics-metric-badge analytics-metric-badge-violet">
                <Clock size={13} /> AVG RESOLUTION (MTTR)
              </div>
              <div className="metric-value" style={{ fontSize: '1.45rem', marginTop: '0.25rem' }}>
                {avgResolutionHours === 'N/A' || resolvedCount === 0 ? 'N/A' : `${avgResolutionHours} hrs`}
              </div>
              <div className="metric-subtext" style={{ fontSize: '0.75rem', color: '#94A3B8' }}>
                {resolvedCount > 0 ? 'Calculated from resolution timestamps' : 'Pending initial resolutions'}
              </div>
            </div>
          </div>

          {/* 3. Section: Advanced Incident Trend Analytics */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', gap: '1rem' }}>
            {/* Trend Timeline Visualizer */}
            <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <h3 className="analytics-chart-heading" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <TrendingUp size={18} style={{ color: 'var(--accent-cyan)' }} />
                  Incident Volume Over Time
                </h3>

                {/* Granularity Selector */}
                <div style={{
                  display: 'inline-flex',
                  backgroundColor: 'var(--bg-base)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '6px',
                  padding: '0.15rem'
                }}>
                  {(['DAILY', 'WEEKLY', 'MONTHLY'] as TrendGranularity[]).map(g => (
                    <button
                      key={g}
                      onClick={() => setTrendGranularity(g)}
                      style={{
                        border: 'none',
                        outline: 'none',
                        cursor: 'pointer',
                        fontSize: '0.6875rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.5rem',
                        borderRadius: '4px',
                        backgroundColor: trendGranularity === g ? 'var(--accent-cyan)' : 'transparent',
                        color: trendGranularity === g ? '#050B14' : 'var(--text-muted)'
                      }}
                    >
                      {g === 'DAILY' ? 'Daily' : g === 'WEEKLY' ? 'Weekly' : 'Monthly'}
                    </button>
                  ))}
                </div>
              </div>

              {trendPoints.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', flex: 1, justifyContent: 'space-between' }}>
                  {/* Visual SVG Timeline Bar/Chart */}
                  <div style={{
                    backgroundColor: 'rgba(5, 11, 20, 0.45)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '1rem',
                    minHeight: '160px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    position: 'relative'
                  }}>
                    {/* Max Scale Indicator */}
                    <div style={{
                      position: 'absolute',
                      top: '8px',
                      right: '12px',
                      fontSize: '0.6875rem',
                      fontFamily: 'var(--font-mono, monospace)',
                      color: 'var(--text-muted)'
                    }}>
                      Peak: {Math.max(...trendPoints.map(p => p.newIncidents))} incidents
                    </div>

                    {/* Chart Bars */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'flex-end',
                      gap: '0.75rem',
                      height: '110px',
                      width: '100%',
                      overflowX: 'auto',
                      paddingBottom: '0.25rem'
                    }}>
                      {(() => {
                        const maxVal = Math.max(1, ...trendPoints.map(p => p.newIncidents));
                        return trendPoints.map((point) => {
                          const heightPct = Math.max(12, Math.round((point.newIncidents / maxVal) * 90));
                          return (
                            <div
                              key={point.key}
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                minWidth: '40px',
                                flex: 1
                              }}
                            >
                              <div style={{
                                fontSize: '0.6875rem',
                                color: '#7DD3FC',
                                fontWeight: 700,
                                fontFamily: 'var(--font-mono)',
                                marginBottom: '0.25rem'
                              }}>
                                {point.newIncidents}
                              </div>
                              <div
                                style={{
                                  width: '100%',
                                  maxWidth: '28px',
                                  height: `${heightPct}px`,
                                  backgroundColor: point.critical > 0 ? '#FB7185' : 'var(--accent-cyan)',
                                  borderRadius: '4px 4px 0 0',
                                  boxShadow: point.critical > 0
                                    ? '0 0 10px rgba(251, 113, 133, 0.5)'
                                    : '0 0 8px rgba(0, 210, 240, 0.4)',
                                  transition: 'height 0.3s ease'
                                }}
                                title={`${point.label}: ${point.newIncidents} Reported, ${point.resolvedIncidents} Resolved, ${point.critical} Critical`}
                              />
                              <div style={{
                                fontSize: '0.625rem',
                                color: 'var(--text-muted)',
                                marginTop: '0.35rem',
                                fontFamily: 'var(--font-mono)',
                                whiteSpace: 'nowrap'
                              }}>
                                {point.label}
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>

                  {/* Legend & Summary Details */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#7DD3FC' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: 'var(--accent-cyan)' }} />
                        New Volume
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#6EE7B7' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: '#10B981' }} />
                        Resolved
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#FDA4AF' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: '#FB7185' }} />
                        Critical Incident
                      </span>
                    </div>

                    <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                      {trendPoints.length} time points recorded
                    </span>
                  </div>
                </div>
              ) : (
                <div style={{
                  padding: '2rem 1rem',
                  textAlign: 'center',
                  backgroundColor: 'var(--bg-tertiary)',
                  borderRadius: '8px',
                  border: '1px dashed var(--border-color)',
                  color: 'var(--text-muted)',
                  fontSize: '0.8125rem'
                }}>
                  No historical incident points recorded for the selected window.
                </div>
              )}
            </div>

            {/* Severity Distribution & Lifecycle Status */}
            <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h3 className="analytics-chart-heading" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Shield size={18} style={{ color: 'var(--accent-cyan)' }} />
                Severity Distribution
              </h3>

              {/* Severity Breakdown Bars */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {[
                  { label: 'CRITICAL', count: severityCounts.CRITICAL, color: '#FB7185', bg: 'rgba(251, 113, 133, 0.15)', border: 'rgba(251, 113, 133, 0.4)' },
                  { label: 'HIGH', count: severityCounts.HIGH, color: '#FB923C', bg: 'rgba(251, 146, 60, 0.15)', border: 'rgba(251, 146, 60, 0.4)' },
                  { label: 'MEDIUM', count: severityCounts.MEDIUM, color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.15)', border: 'rgba(56, 189, 248, 0.4)' },
                  { label: 'LOW', count: severityCounts.LOW, color: '#10B981', bg: 'rgba(16, 185, 129, 0.15)', border: 'rgba(16, 185, 129, 0.4)' }
                ].map(item => {
                  const pct = totalIncidents > 0 ? ((item.count / totalIncidents) * 100).toFixed(1) : '0.0';
                  return (
                    <div key={item.label}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem', fontSize: '0.75rem' }}>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          padding: '0.15rem 0.45rem',
                          borderRadius: '4px',
                          fontSize: '0.6875rem',
                          fontWeight: 700,
                          backgroundColor: item.bg,
                          color: item.color,
                          border: `1px solid ${item.border}`,
                          fontFamily: 'var(--font-mono)'
                        }}>
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: item.color }} />
                          {item.label}
                        </span>
                        <span style={{ color: '#C4B5FD', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                          {item.count} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>({pct}%)</span>
                        </span>
                      </div>
                      <div style={{ width: '100%', height: '6px', backgroundColor: 'var(--bg-subtle)', borderRadius: '3px', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', backgroundColor: item.color, borderRadius: '3px' }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Lifecycle Status Row */}
              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', marginTop: 'auto' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '0.4rem', fontWeight: 600, letterSpacing: '0.04em' }}>
                  LIFECYCLE STATUS SUMMARY
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {Object.entries(statusCounts).filter(([_, count]) => count > 0).length > 0 ? (
                    Object.entries(statusCounts)
                      .filter(([_, count]) => count > 0)
                      .map(([st, count]) => {
                        const theme = STATUS_THEMES[st.toUpperCase()] || DEFAULT_STATUS_THEME;
                        return (
                          <span
                            key={st}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.2rem 0.5rem',
                              borderRadius: '6px',
                              fontSize: '0.6875rem',
                              fontWeight: 700,
                              backgroundColor: theme.badgeBg,
                              border: `1px solid ${theme.badgeBorder}`,
                              color: theme.badgeText,
                              fontFamily: 'var(--font-mono)'
                            }}
                          >
                            <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: theme.dotColor }} />
                            {st}: {count}
                          </span>
                        );
                      })
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>No active lifecycle records</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 4. Section: Campus Hotspot Detection (6 Canonical Locations) */}
          <div className="card" style={{ padding: '1.25rem' }}>
            <div
              role="button"
              tabIndex={0}
              aria-expanded={isHotspotsExpanded}
              onClick={() => setIsHotspotsExpanded(prev => !prev)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setIsHotspotsExpanded(prev => !prev);
                }
              }}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                cursor: 'pointer',
                userSelect: 'none',
                padding: '0.25rem',
                margin: '-0.25rem',
                borderRadius: '6px',
                transition: 'background-color 0.15s ease'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.03)')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
            >
              <div>
                <h3 className="analytics-chart-heading" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Flame size={18} style={{ color: 'var(--priority-critical)' }} />
                  Campus Hotspot Detection · 6 Canonical Sectors
                </h3>
                <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Automated sector workload concentration, active backlog rankings, and recurrence indicators across DACE campus.
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                {onNavigateToQueue && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigateToQueue();
                    }}
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    View Priority Queue <ArrowRight size={13} />
                  </button>
                )}

                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    color: 'var(--accent-cyan)',
                    transition: 'background-color 0.2s ease'
                  }}
                  title={isHotspotsExpanded ? 'Collapse section' : 'Expand section'}
                >
                  <ChevronDown
                    size={16}
                    style={{
                      transform: isHotspotsExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.25s ease'
                    }}
                  />
                </div>
              </div>
            </div>

            <div
              style={{
                maxHeight: isHotspotsExpanded ? '2400px' : '0px',
                opacity: isHotspotsExpanded ? 1 : 0,
                overflow: 'hidden',
                transition: 'max-height 0.35s ease-in-out, opacity 0.25s ease-in-out, margin-top 0.25s ease-in-out',
                marginTop: isHotspotsExpanded ? '1rem' : '0'
              }}
            >
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
                gap: '0.75rem'
              }}>
              {hotspotAnalysis.map((loc, idx) => {
                const isPrimaryHotspot = idx === 0 && loc.active > 0;
                const hasActive = loc.active > 0;

                return (
                  <div
                    key={loc.id}
                    style={{
                      backgroundColor: isPrimaryHotspot ? 'rgba(251, 113, 133, 0.05)' : 'var(--bg-surface)',
                      border: isPrimaryHotspot
                        ? '1px solid rgba(251, 113, 133, 0.35)'
                        : '1px solid var(--border-color)',
                      borderRadius: '8px',
                      padding: '0.85rem 1rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.45rem'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                      <div>
                        <div style={{ fontSize: '0.84rem', fontWeight: 700, color: isPrimaryHotspot ? '#FDA4AF' : '#F0F9FF' }}>
                          {loc.name}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          Sector: {loc.building}
                        </div>
                      </div>

                      {isPrimaryHotspot ? (
                        <span style={{
                          backgroundColor: 'rgba(251, 113, 133, 0.16)',
                          border: '1px solid rgba(251, 113, 133, 0.4)',
                          color: '#FDA4AF',
                          padding: '0.15rem 0.45rem',
                          borderRadius: '4px',
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          fontFamily: 'var(--font-mono)'
                        }}>
                          #1 HOTSPOT
                        </span>
                      ) : hasActive ? (
                        <span style={{
                          backgroundColor: 'rgba(251, 146, 60, 0.12)',
                          border: '1px solid rgba(251, 146, 60, 0.35)',
                          color: '#FDBA74',
                          padding: '0.15rem 0.45rem',
                          borderRadius: '4px',
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          fontFamily: 'var(--font-mono)'
                        }}>
                          {loc.active} Active
                        </span>
                      ) : (
                        <span style={{
                          color: '#6EE7B7',
                          fontSize: '0.7rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem'
                        }}>
                          <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#10B981' }} />
                          Normal
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: 'var(--text-muted)', paddingTop: '0.2rem' }}>
                      <span>Active: <strong style={{ color: hasActive ? '#FDBA74' : 'inherit', fontFamily: 'var(--font-mono)' }}>{hasActive ? loc.active : '—'}</strong></span>
                      <span>Critical: <strong style={{ color: loc.critical > 0 ? '#FB7185' : 'inherit', fontFamily: 'var(--font-mono)' }}>{loc.critical > 0 ? loc.critical : '—'}</strong></span>
                      <span>Total: <strong style={{ color: loc.total > 0 ? '#C4B5FD' : 'inherit', fontFamily: 'var(--font-mono)' }}>{loc.total > 0 ? loc.total : '—'}</strong></span>
                    </div>

                    {loc.topCategories.length > 0 && (
                      <div style={{ fontSize: '0.6875rem', display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap', paddingTop: '0.2rem' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Drivers:</span>
                        {loc.topCategories.map(([catName, count]) => {
                          const theme = getCategoryTheme(catName);
                          return (
                            <span
                              key={catName}
                              style={{
                                padding: '0.05rem 0.35rem',
                                borderRadius: '4px',
                                fontSize: '0.625rem',
                                fontWeight: 600,
                                backgroundColor: theme.badgeBg,
                                color: theme.badgeText,
                                border: `1px solid ${theme.badgeBorder}`,
                                fontFamily: 'var(--font-mono)'
                              }}
                            >
                              {catName} ({count})
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            </div>
          </div>

          {/* 5. Section: Department-Wise Risk Intelligence */}
          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h3 className="analytics-chart-heading" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <GraduationCap size={18} style={{ color: 'var(--accent-cyan)' }} />
                  Department Risk Intelligence
                </h3>
                <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Active workload and risk distribution across canonical academic departments
                </p>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8125rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', color: 'var(--text-muted)', textAlign: 'left' }}>
                    <th style={{ padding: '0.6rem 0.75rem', fontWeight: 600 }}>Department</th>
                    <th style={{ padding: '0.6rem 0.75rem', fontWeight: 600 }}>Active Incidents</th>
                    <th style={{ padding: '0.6rem 0.75rem', fontWeight: 600 }}>Critical Incidents</th>
                    <th style={{ padding: '0.6rem 0.75rem', fontWeight: 600 }}>Risk Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const activeDepts = departmentAnalysis.departments.filter(dept => dept.active > 0 || dept.critical > 0);
                    const clearDepts = departmentAnalysis.departments.filter(dept => dept.active === 0 && dept.critical === 0);
                    const hasUnassignedActive = departmentAnalysis.unassigned.active > 0 || departmentAnalysis.unassigned.critical > 0;

                    if (activeDepts.length === 0 && !hasUnassignedActive) {
                      return (
                        <tr>
                          <td colSpan={4} style={{ padding: '1.25rem', textAlign: 'center', color: '#6EE7B7', fontSize: '0.8125rem' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                              <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#10B981' }} />
                              All campus departments and facilities operating with zero active incident backlog.
                            </span>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <>
                        {activeDepts.map((dept) => {
                          const isBlockA = dept.building === 'Block A';
                          const hasActive = dept.active > 0;
                          const hasCritical = dept.critical > 0;

                          return (
                            <tr
                              key={dept.code}
                              style={{
                                borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                                backgroundColor: hasCritical ? 'rgba(251, 113, 133, 0.06)' : 'rgba(251, 146, 60, 0.04)'
                              }}
                            >
                              <td style={{ padding: '0.7rem 0.85rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                                  <span style={{ fontWeight: 700, color: '#F0F9FF', fontFamily: 'var(--font-mono)', fontSize: '0.875rem' }}>
                                    {dept.code}
                                  </span>
                                  <span style={{
                                    fontSize: '0.6875rem',
                                    padding: '0.12rem 0.4rem',
                                    borderRadius: '4px',
                                    backgroundColor: isBlockA ? 'rgba(56, 189, 248, 0.12)' : 'rgba(139, 124, 255, 0.12)',
                                    color: isBlockA ? '#7DD3FC' : '#C4B5FD',
                                    border: `1px solid ${isBlockA ? 'rgba(56, 189, 248, 0.25)' : 'rgba(139, 124, 255, 0.25)'}`,
                                    fontFamily: 'var(--font-mono)'
                                  }}>
                                    {dept.building}
                                  </span>
                                  <span style={{ fontSize: '0.8rem', color: '#94A3B8' }}>
                                    {dept.name}
                                  </span>
                                </div>
                              </td>
                              <td style={{ padding: '0.7rem 0.85rem' }}>
                                {hasActive ? (
                                  <span style={{
                                    padding: '0.18rem 0.5rem',
                                    borderRadius: '4px',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    backgroundColor: 'rgba(251, 146, 60, 0.15)',
                                    color: '#FDBA74',
                                    border: '1px solid rgba(251, 146, 60, 0.3)',
                                    fontFamily: 'var(--font-mono)'
                                  }}>
                                    {dept.active} Active
                                  </span>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>—</span>
                                )}
                              </td>
                              <td style={{ padding: '0.7rem 0.85rem' }}>
                                {hasCritical ? (
                                  <span style={{
                                    padding: '0.18rem 0.5rem',
                                    borderRadius: '4px',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    backgroundColor: 'rgba(251, 113, 133, 0.15)',
                                    color: '#FB7185',
                                    border: '1px solid rgba(251, 113, 133, 0.35)',
                                    fontFamily: 'var(--font-mono)'
                                  }}>
                                    {dept.critical} Critical
                                  </span>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>—</span>
                                )}
                              </td>
                              <td style={{ padding: '0.7rem 0.85rem' }}>
                                {hasCritical ? (
                                  <span style={{ color: '#FB7185', fontWeight: 600, fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#FB7185' }} />
                                    Critical Risk
                                  </span>
                                ) : (
                                  <span style={{ color: '#FDBA74', fontWeight: 600, fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#FDBA74' }} />
                                    Elevated
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}

                        {hasUnassignedActive && (
                          <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)', backgroundColor: 'rgba(148, 163, 184, 0.03)' }}>
                            <td style={{ padding: '0.7rem 0.85rem' }}>
                              <span style={{ fontWeight: 600, color: '#94A3B8', fontSize: '0.85rem' }}>Campus Facilities & Infrastructure</span>
                            </td>
                            <td style={{ padding: '0.7rem 0.85rem' }}>
                              <span style={{ padding: '0.18rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, backgroundColor: 'rgba(148, 163, 184, 0.15)', color: '#94A3B8' }}>
                                {departmentAnalysis.unassigned.active} Active
                              </span>
                            </td>
                            <td style={{ padding: '0.7rem 0.85rem' }}>
                              {departmentAnalysis.unassigned.critical > 0 ? (
                                <span style={{ padding: '0.18rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, backgroundColor: 'rgba(251, 113, 133, 0.15)', color: '#FB7185' }}>
                                  {departmentAnalysis.unassigned.critical} Critical
                                </span>
                              ) : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                            </td>
                            <td style={{ padding: '0.7rem 0.85rem' }}>
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Active Queue</span>
                            </td>
                          </tr>
                        )}

                        {clearDepts.length > 0 && (
                          <tr style={{ backgroundColor: 'rgba(255, 255, 255, 0.01)' }}>
                            <td colSpan={4} style={{ padding: '0.65rem 0.85rem', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: '#6EE7B7' }}>
                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10B981' }} />
                                Remaining Departments ({clearDepts.map(d => d.code).join(', ')}): Normal Load · 0 Active Backlog
                              </span>
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })()}
                </tbody>
              </table>
            </div>
          </div>

          {/* 6. Section: Predictive Intelligence & Risk Indicators */}
          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h3 className="analytics-chart-heading" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <BrainCircuit size={18} style={{ color: 'var(--accent-cyan)' }} />
                  Predictive Risk Summary
                </h3>
                <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Statistical projection and risk assessment based on telemetry
                </p>
              </div>

              {/* Overall Campus Risk Pill */}
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.25rem 0.65rem',
                borderRadius: '6px',
                backgroundColor: predictiveAssessment.riskBg,
                border: `1px solid ${predictiveAssessment.riskBorder}`,
                color: predictiveAssessment.riskBadgeColor,
                fontWeight: 700,
                fontSize: '0.75rem',
                fontFamily: 'var(--font-mono)'
              }}>
                <ShieldAlert size={14} />
                CAMPUS RISK: {predictiveAssessment.riskLevel} ({predictiveAssessment.riskScore}/100)
              </div>
            </div>

            {!predictiveAssessment.isSampleSufficient ? (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: 'rgba(5, 11, 20, 0.4)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '8px',
                padding: '0.85rem 1rem',
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <Info size={16} style={{ color: '#FDBA74', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#F0F9FF' }}>
                      Insufficient Historical Data for Regression Forecasting
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '0.5rem' }}>
                      ({predictiveAssessment.sampleSize} verified incidents recorded; ≥10 required for 7-day arrival projection)
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '1rem', fontSize: '0.75rem' }}>
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Escalation Prob: </span>
                    <span style={{ fontWeight: 700, color: predictiveAssessment.criticalEscalationProb > 30 ? '#FB7185' : '#6EE7B7', fontFamily: 'var(--font-mono)' }}>
                      {predictiveAssessment.criticalEscalationProb}%
                    </span>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Infrastructure Load: </span>
                    <span style={{ fontWeight: 700, color: '#C4B5FD', fontFamily: 'var(--font-mono)' }}>
                      {activeBacklogCount > 2 ? 'ELEVATED' : activeBacklogCount > 0 ? 'MODERATE' : 'OPTIMAL'}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '0.75rem'
              }}>
                <div style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.75rem 1rem' }}>
                  <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', fontWeight: 600 }}>PROJECTED 7-DAY ARRIVAL</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#7DD3FC', fontFamily: 'var(--font-mono)', marginTop: '0.2rem' }}>
                    ~{predictiveAssessment.projected7DayVolume} incidents
                  </div>
                </div>
                <div style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.75rem 1rem' }}>
                  <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', fontWeight: 600 }}>CRITICAL ESCALATION PROB</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, color: predictiveAssessment.criticalEscalationProb > 30 ? '#FB7185' : '#6EE7B7', fontFamily: 'var(--font-mono)', marginTop: '0.2rem' }}>
                    {predictiveAssessment.criticalEscalationProb}%
                  </div>
                </div>
                <div style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.75rem 1rem' }}>
                  <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', fontWeight: 600 }}>INFRASTRUCTURE LOAD</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#C4B5FD', fontFamily: 'var(--font-mono)', marginTop: '0.2rem' }}>
                    {activeBacklogCount > 2 ? 'ELEVATED' : activeBacklogCount > 0 ? 'MODERATE' : 'OPTIMAL'}
                  </div>
                </div>
              </div>
            )}

            {/* Collapsible Methodology Disclosure */}
            <div style={{ marginTop: '0.75rem', borderTop: '1px solid rgba(255, 255, 255, 0.05)', paddingTop: '0.5rem' }}>
              <button
                onClick={() => setShowMethodology(!showMethodology)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.72rem',
                  color: '#7DD3FC',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.2rem 0'
                }}
              >
                <Sparkles size={12} style={{ color: 'var(--accent-cyan)' }} />
                {showMethodology ? 'Hide Statistical Methodology' : 'View Statistical Methodology & Formula Details'}
                {showMethodology ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>

              {showMethodology && (
                <div style={{
                  marginTop: '0.5rem',
                  fontSize: '0.72rem',
                  color: 'var(--text-muted)',
                  backgroundColor: 'rgba(5, 11, 20, 0.3)',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '6px',
                  lineHeight: 1.5
                }}>
                  <div>• <strong>Sample Size:</strong> {predictiveAssessment.sampleSize} verified incidents ({dateFilter === 'ALL' ? 'All historical data' : `Window: ${dateFilter}`}).</div>
                  <div>• <strong>Formula:</strong> Multi-factor composite incorporating Critical/High ratio (40%), Active backlog ratio (30%), Hotspot density (20%), and MTTR lag (10%). Minimum 10+ time-series records required for regression projection.</div>
                </div>
              )}
            </div>
          </div>

          {/* 7. Section: Actionable Administrator Insights (Executive Summary) */}
          <div className="card" style={{
            padding: '1.25rem',
            background: 'linear-gradient(135deg, rgba(0, 210, 240, 0.05) 0%, rgba(139, 124, 255, 0.05) 100%)',
            border: '1px solid rgba(0, 210, 240, 0.25)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3 className="analytics-chart-heading" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ShieldCheck size={18} style={{ color: 'var(--accent-cyan)' }} />
                Actionable Administrator Insights · Executive Briefing
              </h3>

              {onNavigateToQueue && (
                <button
                  onClick={onNavigateToQueue}
                  className="btn btn-primary btn-sm"
                  style={{ fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
                >
                  Investigate in Incident Queue <ArrowRight size={13} />
                </button>
              )}
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '0.85rem'
            }}>
              {/* Insight 1: Sector Focus */}
              <div style={{
                backgroundColor: 'rgba(5, 11, 20, 0.65)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                padding: '0.85rem 1rem'
              }}>
                <div style={{ fontSize: '0.72rem', color: '#7DD3FC', fontWeight: 700, letterSpacing: '0.04em' }}>
                  PRIMARY SECTOR ATTENTION
                </div>
                <div style={{ fontSize: '0.9375rem', fontWeight: 700, color: '#F0F9FF', margin: '0.35rem 0 0.2rem 0' }}>
                  {executiveInsights.topHotspotName}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {executiveInsights.topHotspotCount > 0
                    ? `Accountable for ${executiveInsights.topHotspotCount} active unresolved incident(s). Prioritize operator assignment.`
                    : 'All sectors report zero active backlogs at this time.'}
                </div>
              </div>

              {/* Insight 2: Infrastructure Root Cause Driver */}
              <div style={{
                backgroundColor: 'rgba(5, 11, 20, 0.65)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                padding: '0.85rem 1rem'
              }}>
                <div style={{ fontSize: '0.75rem', color: '#C4B5FD', fontWeight: 700, letterSpacing: '0.04em' }}>
                  TOP RECURRING PROBLEM CATEGORY
                </div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#F0F9FF', margin: '0.35rem 0 0.2rem 0' }}>
                  {executiveInsights.hasCategoryData
                    ? `${executiveInsights.topCatName} (${executiveInsights.topCatShare}% of Volume)`
                    : 'No recorded data'}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94A3B8', lineHeight: 1.45 }}>
                  {executiveInsights.hasCategoryData
                    ? 'Represents the highest incident volume across campus facilities. Preventive maintenance recommended.'
                    : 'No recurring category records in this time window.'}
                </div>
              </div>

              {/* Insight 3: SLA Pipeline Performance */}
              <div style={{
                backgroundColor: 'rgba(5, 11, 20, 0.65)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                padding: '0.85rem 1rem'
              }}>
                <div style={{ fontSize: '0.75rem', color: '#6EE7B7', fontWeight: 700, letterSpacing: '0.04em' }}>
                  RESOLUTION SLA PERFORMANCE
                </div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#F0F9FF', margin: '0.35rem 0 0.2rem 0' }}>
                  {resolvedCount > 0
                    ? `${resolutionRate}% Resolved · ${avgResolutionHours === 'N/A' ? 'N/A' : `${avgResolutionHours}h MTTR`}`
                    : 'N/A · Pending initial resolutions'}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94A3B8', lineHeight: 1.45 }}>
                  {executiveInsights.bottleneckStatus}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default OperationsAnalyticsView;
