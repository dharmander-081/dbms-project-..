const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

// Executes SQL files containing optional DELIMITER $$ ... DELIMITER ; blocks cleanly
async function executeSqlWithDelimiters(connection, sqlText) {
  const sections = sqlText.split(/^\s*DELIMITER\s+(\S+)\s*$/gim);
  // sections[0] uses default ';', then alternating [delim, chunk, delim, chunk, ...]
  let currentDelim = ';';
  for (let i = 0; i < sections.length; i++) {
    if (i > 0 && i % 2 === 1) {
      currentDelim = sections[i];
      continue;
    }
    const chunk = (sections[i] || '').trim();
    if (!chunk) continue;

    if (currentDelim === ';') {
      await connection.query(chunk);
    } else {
      const statements = chunk
        .split(currentDelim)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const stmt of statements) {
        await connection.query(stmt);
      }
    }
  }
}

async function initDatabase() {
  const schemaPath = path.resolve(__dirname, '../../sql/01_schema.sql');
  const seedPath = path.resolve(__dirname, '../../sql/02_seed_data.sql');

  const dbName = process.env.DB_NAME || 'esports_db';
  let schemaSql = fs.readFileSync(schemaPath, 'utf8');
  let seedSql = fs.readFileSync(seedPath, 'utf8');

  if (process.env.DB_SKIP_CREATE_DB === 'true') {
    schemaSql = schemaSql
      .replace(/DROP DATABASE IF EXISTS[\s\S]*?CREATE DATABASE[\s\S]*?;\s*/i, '')
      .replace(/USE\s+esports_db\s*;/gi, `USE \`${dbName}\`;`);
    seedSql = seedSql.replace(/USE\s+esports_db\s*;/gi, `USE \`${dbName}\`;`);
  }

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_SKIP_CREATE_DB === 'true' ? dbName : undefined,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
    allowPublicKeyRetrieval: true,
    multipleStatements: true
  });

  try {
    console.log('1/2 Executing sql/01_schema.sql ...');
    await executeSqlWithDelimiters(connection, schemaSql);
    console.log('    Schema, constraints, indexes, 4 views, trigger & stored procedure created.');

    console.log('2/2 Executing sql/02_seed_data.sql ...');
    await connection.query(seedSql);
    console.log('    Sample data inserted into all 10 tables.');

    const [tables] = await connection.query(`SHOW FULL TABLES FROM \`${dbName}\``);
    console.log(`\nVerification: ${tables.length} tables & views ready in ${dbName}.`);
  } finally {
    await connection.end();
  }
}

initDatabase().catch((err) => {
  console.error('Database initialization failed:', err.message);
  process.exit(1);
});
