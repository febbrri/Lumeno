export default () => {
  return async (ctx: any, next: () => Promise<any>) => {
    const tenantId = ctx.request.header['x-tenant-id'] as string | undefined ||
      (typeof ctx.query?.tenantId === 'string' ? ctx.query.tenantId : undefined);

    ctx.state.tenantContext = {
      tenantId: tenantId ?? null,
    };

    await next();
  };
};

