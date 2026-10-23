import type { Core } from '@strapi/strapi';

const LUMENO_SERVER_URL = process.env.LUMENO_SERVER_URL || 'http://localhost:4000';
const LUMENO_SERVICE_TOKEN = process.env.LUMENO_SERVICE_TOKEN;

function serviceHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    ...(LUMENO_SERVICE_TOKEN ? { Authorization: `Bearer ${LUMENO_SERVICE_TOKEN}` } : {}),
  };
}

export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    strapi.documents.use(async (context: any, next: any) => {
      if (context.uid !== 'api::course.course' || context.action !== 'create') {
        return next();
      }

      const requestHeaders = (strapi.requestContext.get() as any)?.request?.header as Record<string, string | undefined> | undefined;
      if (requestHeaders?.['x-lumeno-managed'] === 'server') {
        return next();
      }

      const tenantId = context.params?.data?.tenantId;
      if (!tenantId) {
        throw new Error('tenantId wajib diisi saat membuat course');
      }

      const result = await next();

      try {
        const response = await fetch(`${LUMENO_SERVER_URL}/api/courses`, {
          method: 'POST',
          headers: serviceHeaders(),
          body: JSON.stringify({
            tenantId,
            strapiCourseId: String((result as any).documentId ?? (result as any).id),
            name: (result as any).name,
          }),
        });

        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as { message?: string } | null;
          await strapi.documents('api::course.course').delete({
            documentId: (result as any).documentId,
          });
          throw new Error(body?.message ?? 'Course ditolak server Lumeno (kemungkinan kuota MAX_COURSES sudah penuh)');
        }
      } catch (err) {
        await strapi
          .documents('api::course.course')
          .delete({ documentId: (result as any).documentId })
          .catch(() => {});
        throw err;
      }

      return result;
    });
  },

  bootstrap({ strapi }: { strapi: Core.Strapi }) {
    strapi.db.lifecycles.subscribe({
      models: ['plugin::upload.file'],

      async afterCreate(event: any) {
        const ctx = strapi.requestContext.get();
        const tenantId = (ctx?.state as any)?.tenantContext?.tenantId as string | undefined;

        if (!tenantId) {
          strapi.log.warn(
            `File "${event.result?.name}" ke-upload tanpa header x-tenant-id - storage usage-nya gak kehitung ke tenant manapun.`
          );
          return;
        }

        const sizeKb = Number(event.result?.size ?? 0);
        const additionalMb = Math.max(1, Math.ceil(sizeKb / 1024));

        try {
          const response = await fetch(`${LUMENO_SERVER_URL}/api/tenants/${tenantId}/storage/reserve`, {
            method: 'POST',
            headers: serviceHeaders(),
            body: JSON.stringify({ additionalMb }),
          });

          if (!response.ok) {
            const body = (await response.json().catch(() => null)) as { message?: string } | null;
            strapi.log.error(
              `Tenant ${tenantId} kemungkinan sudah lewat STORAGE_LIMIT_GB, tapi file "${event.result?.name}" terlanjur tersimpan: ${body?.message ?? response.statusText}`
            );
          }
        } catch (err) {
          strapi.log.error(`Gagal lapor storage usage ke server Lumeno buat tenant ${tenantId}:`, err);
        }
      },
    });
  },

  destroy() {},
};
