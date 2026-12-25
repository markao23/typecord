import mysql from "mysql2/promise";
import { env } from "../env.js";

/** é variavel pra colocar o certificado no render */
const sslConfig = process.env.DB_CA_CERT
    ? { ca: process.env.DB_CA_CERT, rejectUnauthorized: true}
    : { rejectUnauthorized: false };
/**
 * Pool de conexoes com MySQL/ MariaDB
 * 
 *  * Reutiliza conecxões abertas entre as requisições http, evitando o custo de abrir 
 *  * e fechar um handsnake TCP/SQL a cada query
 */
export const db = mysql.createPool({
   host: process.env.DB_HOST,
   port: Number(process.env.DB_PORT),
   user: process.env.DB_USER,
   password: process.env.DB_PASSWORD,
   database: process.env.DB_NAME,
   ...(process.env.DB_SSL === "true" ? { ssl: sslConfig } : {}),
   connectionLimit: env.DB_CONNECTION_LIMIT,

   waitForConnections: true,
   queueLimit: 0,
   enableKeepAlive: true,
   keepAliveInitialDelay: 10_000,
   timezone: "Z"
});

/**
 *  * Executa um ping leve no banco pra validar se as credenciais 
 *  * e a rede estão operacionais (usando o boot e na rota /health)
 */

export async function checkDatabaseConnection(): Promise<boolean> {
    try {
        console.log('TESTE HOST:', process.env.DB_HOST, 'TESTE URL:', process.env.DATABASE_URL);
        await db.query("SELECT 1");
        return true;
    } catch (err) {
        console.error("[MySQL] Falha ao conectar", err);        
        return false;
    }
}

/**
 * * Encerra todas as conexões abertas de forma segura ao desligar o servidor
 * * (Graceful Shutdown), evitando queries cortadas pela metade 
 */

export async function closeDatabasePool(): Promise<void> {
    await db.end();
}