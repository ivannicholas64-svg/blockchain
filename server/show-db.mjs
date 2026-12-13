import Database from "better-sqlite3";

const db = new Database("server/certichain.db");
const rows = db.prepare("SELECT * FROM batches ORDER BY rowid DESC").all();
console.table(rows);
