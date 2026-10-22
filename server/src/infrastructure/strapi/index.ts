import 'dotenv/config';
import { createContentProviderFromEnv } from '@/infrastructure/strapi/StrapiContentClient';

export const courseContentProvider = createContentProviderFromEnv();
