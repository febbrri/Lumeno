import mysql from 'mysql2/promise';
import { drizzle } from 'drizzle-orm/mysql2';
import 'dotenv/config';
import * as schema from './schema';

const pool = process.env.DATABASE_URL
  ? mysql.createPool(process.env.DATABASE_URL)
  : null;

export const db = pool ? drizzle(pool, { schema, mode: 'default' }) : null;