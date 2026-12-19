export interface ApiResponse<T = unknown> {
  success: boolean;
  status?: number;
  message?: string;
  data?: T;
  pagination?: {
    total?: number;
    page?: number;
    limit?: number;
    pages?: number;
  };
}

export interface PaginatedResponse<T = unknown> {
  success: boolean;
  data: T[];
  total?: number;
  page?: number;
  limit?: number;
}
