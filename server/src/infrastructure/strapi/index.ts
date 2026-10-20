import 'dotenv/config';
import { createContentProviderFromEnv } from '@/infrastructure/strapi/StrapiContentClient';
import type { ContentGateway } from '@/domain/contentAuthoring';

export { StrapiContentClient, UnconfiguredContentProvider, createContentProviderFromEnv } from '@/infrastructure/strapi/StrapiContentClient';

export const courseContentProvider: ContentGateway = createContentProviderFromEnv(process.env);
