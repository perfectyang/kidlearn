import mysql from "mysql2/promise";

declare global {
  // eslint-disable-next-line no-var
  var mysqlPool: mysql.Pool | undefined;
}

function createPool() {
  return mysql.createPool({
    host: process.env.MYSQL_HOST ?? "127.0.0.1",
    port: Number(process.env.MYSQL_PORT ?? 3306),
    user: process.env.MYSQL_USER ?? "root",
    password: process.env.MYSQL_PASSWORD ?? "",
    database: process.env.MYSQL_DATABASE ?? "kidlearn",
    charset: "utf8mb4",
    connectionLimit: 8,
    waitForConnections: true,
    enableKeepAlive: true,
  });
}

export const db = global.mysqlPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  global.mysqlPool = db;
}
