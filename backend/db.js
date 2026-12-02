
import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

// MySQL connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "store_rating",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Convert PostgreSQL-style queries to MySQL
const query = async (sql, params = []) => {

  // Extract RETURNING clause
  const returningMatch = sql.match(/\s+RETURNING\s+([\w,\s*]+)\s*;?\s*$/i);

  let mysqlSql = returningMatch
    ? sql.slice(0, returningMatch.index).trim()
    : sql.trim();

  // Convert $1, $2 etc. to MySQL ?
  const orderedParams = [];

  mysqlSql = mysqlSql.replace(/\$(\d+)/g, (_, number) => {
    const index = Number(number) - 1;

    if (index < 0 || index >= params.length) {
      throw new Error(`Missing SQL parameter $${number}`);
    }

    orderedParams.push(params[index]);
    return "?";
  });

  // PostgreSQL to MySQL syntax conversions
  mysqlSql = mysqlSql
    .replace(/\bILIKE\b/gi, "LIKE")
    .replace(/::numeric\b/gi, "")
    .replace(/::int\b/gi, "");

  // Convert PostgreSQL UPSERT to MySQL UPSERT
  mysqlSql = mysqlSql.replace(
    /ON CONFLICT\s*\(user_id\s*,\s*store_id\)\s*DO UPDATE SET rating\s*=\s*EXCLUDED\.rating\s*,\s*updated_at\s*=\s*CURRENT_TIMESTAMP/gi,
    "ON DUPLICATE KEY UPDATE rating=VALUES(rating), updated_at=CURRENT_TIMESTAMP"
  );

  mysqlSql = mysqlSql.replace(
    /ON CONFLICT\s*\(email\)\s*DO NOTHING/gi,
    "ON DUPLICATE KEY UPDATE email=email"
  );

  // Execute query
  const [result] = await pool.query(mysqlSql, orderedParams);

  // Handle RETURNING clause
  if (returningMatch) {

    const tableMatch = mysqlSql.match(
      /INSERT\s+INTO\s+(users|stores|ratings)/i
    );

    if (!tableMatch) {
      return { rows: [] };
    }

    const table = tableMatch[1];
    const columns = returningMatch[1].trim();

    let rows = [];

    // Ratings may be inserted OR updated.
    // Use the unique user_id + store_id combination.
    if (table === "ratings") {
      const [ratingRows] = await pool.query(
        `SELECT ${columns} FROM ratings
         WHERE user_id = ? AND store_id = ?`,
        [params[0], params[1]]
      );

      rows = ratingRows;
    }

    // Normal inserts: retrieve the inserted row.
    else if (result.insertId) {
      const [insertedRows] = await pool.query(
        `SELECT ${columns} FROM ${table} WHERE id = ?`,
        [result.insertId]
      );

      rows = insertedRows;
    }

    return {
      rows,
      insertId: result.insertId
    };
  }

  // Standard SELECT / UPDATE / DELETE results
  return {
    rows: Array.isArray(result) ? result : [],
    insertId: result.insertId || 0,
    affectedRows: result.affectedRows || 0
  };
};

// Export database functions
export default {
  query,
  end: () => pool.end()
};
