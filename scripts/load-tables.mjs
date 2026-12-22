// The tables of public/data/mining.db as plain rows.
import fs from "node:fs";
import initSqlJs from "sql.js";

const TABLES = ["mines", "production", "mine_output", "company_output", "world_production", "undisclosed_mines"];

export async function loadTables(file = new URL("../public/data/mining.db", import.meta.url)) {
  const SQL = await initSqlJs();
  const db = new SQL.Database(fs.readFileSync(file));
  const read = (sql) => {
    const rows = [];
    const statement = db.prepare(sql);
    while (statement.step()) rows.push(statement.getAsObject());
    statement.free();
    return rows;
  };
  const tables = Object.fromEntries(TABLES.map((name) => [name, read(`SELECT * FROM ${name}`)]));
  const [{ value: updated }] = read("SELECT value FROM meta WHERE key = 'updated'");
  db.close();
  return { ...tables, updated };
}
