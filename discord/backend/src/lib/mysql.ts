import mysql from "mysql2/promise";
import { env } from "../env.js";

/**
 * Pool de conexoes com MySQL/ MariaDB
 * 
 *  * Reutiliza conecxões abertas entre as requisições http, evitando o custo de abrir 
 *  * e fechar um handsnake TCP/SQL a cada query
 */
export const db = mysql.createPool({
   host: env.DB_HOST,
   port: env.DB_PORT,
   user: env.DB_USER,
   password: env.DB_PASSWORD,
   database: env.DB_NAME,
   connectionLimit: env.DB_CONNECTION_LIMIT,

   waitForConnections: true,
   queueLimit: 0,
   enableKeepAlive: true,
   keepAliveInitialDelay: 10_000,
   timezone: "Z",
});

/**
 *  * Executa um ping leve no banco pra validar se as credenciais 
 *  * e a rede estão operacionais (usando o boot e na rota /health)
 */

export async function checkDatabaseConnection(): Promise<boolean> {
    try {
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