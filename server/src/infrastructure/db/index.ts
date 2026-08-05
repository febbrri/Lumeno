import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import 'dotenv/config';

const mysqlUrl = process.env.DATABASE_URL?.trim() || null;
const poolConnection = mysqlUrl ? mysql.createPool(mysqlUrl) : null;

export const hasDbConnection = Boolean(poolConnection);
export const db = poolConnection ? drizzle(poolConnection) : null;