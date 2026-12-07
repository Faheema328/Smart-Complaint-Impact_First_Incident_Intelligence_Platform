/**
 * Shared Incident Display ID Formatter
 * 
 * Guarantees a consistent, short, human-readable display ID across
 * Citizen Portal, Admin Portal, Operator Workspace, Drawers, Modals,
 * Queues, and Audit logs.
 */
export function formatIncidentId(
  incidentOrId?: {
    displayId?: string | null;
    incidentDisplayId?: string | null;
    id?: string | number | null;
    incidentId?: string | number | null;
    hasLinkedIncident?: boolean;
    reportId?: string | null;
  } | string | number | null
): string {
  if (incidentOrId === null || incidentOrId === undefined || incidentOrId === '') {
    return '';
  }

  // If passed an incident / report object
  if (typeof incidentOrId === 'object') {
    if (incidentOrId.hasLinkedIncident === false) {
      const reportRef = String(incidentOrId.reportId ?? incidentOrId.id ?? '').trim();
      const cleanHex = reportRef.replace(/-/g, '');
      if (cleanHex.length >= 8) {
        return `RPT-${cleanHex.substring(0, 8).toUpperCase()}`;
      }
      return reportRef ? `RPT-${reportRef.toUpperCase()}` : 'PENDING';
    }
    if (incidentOrId.displayId && typeof incidentOrId.displayId === 'string' && incidentOrId.displayId.trim().length > 0) {
      return incidentOrId.displayId.trim();
    }
    if (incidentOrId.incidentDisplayId && typeof incidentOrId.incidentDisplayId === 'string' && incidentOrId.incidentDisplayId.trim().length > 0) {
      return incidentOrId.incidentDisplayId.trim();
    }
    const rawId = incidentOrId.id ?? incidentOrId.incidentId;
    if (rawId === null || rawId === undefined || rawId === '') {
      return '';
    }
    return formatIncidentId(rawId);
  }

  const str = String(incidentOrId).trim();
  if (!str) return '';

  // Already formatted display ID (e.g. INC-001 or INC-...)
  if (str.toUpperCase().startsWith('INC-')) {
    return str.toUpperCase();
  }

  // Strip leading '#' if present (e.g. "#8e69efb8")
  const stripped = str.startsWith('#') ? str.substring(1) : str;
  if (stripped.toUpperCase().startsWith('INC-')) {
    return stripped.toUpperCase();
  }

  // Format UUID or compact hex cleanly as INC-XXXXXXXX (uppercase 8 chars)
  const cleanHex = stripped.replace(/-/g, '');
  if (cleanHex.length >= 8) {
    return `INC-${cleanHex.substring(0, 8).toUpperCase()}`;
  }

  return `INC-${stripped.toUpperCase()}`;
}
