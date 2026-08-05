declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        tenantId: string | null;
        role: 'super_admin' | 'tenant_admin' | 'student';
      };
    }
  }
}

export {};
