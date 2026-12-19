export interface AuditLogRecord {
  _id: string;
  actorId?: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetResource: string;
  targetId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AuditLogFilterParams extends Record<string, string | number | boolean | undefined> {
  page?: number;
  limit?: number;
  action?: string;
  actorEmail?: string;
  targetResource?: string;
  startDate?: string;
  endDate?: string;
}

