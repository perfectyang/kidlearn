import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const configuredPath = process.env.SQLITE_PATH?.trim() || "data/kidlearn.sqlite";
const databasePath = path.resolve(process.cwd(), configuredPath);
fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const database = new Database(databasePath);
database.pragma("foreign_keys = ON");
database.exec(
  fs.readFileSync(path.join(process.cwd(), "database/schema.sql"), "utf8"),
);
database.close();

console.log(`SQLite database ready: ${databasePath}`);
