import { Request } from 'express';

export interface TenantRequest extends Request {
  user?: {
    userId: string;
    email: string;
    role: string;
  };
  orgId?: string;
  orgRole?: string;
}
