const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

function toMarkdownTable(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return '_0 rows returned._';
  }
  const cols = Object.keys(rows[0]);
  const header = `| ${cols.join(' | ')} |`;
  const sep = `| ${cols.map(() => '---').join(' | ')} |`;
  const body = rows.slice(0, 20).map((row) => {
    const vals = cols.map((c) => {
      const v = row[c];
      if (v === null || v === undefined) return 'NULL';
      if (v instanceof Date) return v.toISOString().replace('T', ' ').slice(0, 19);
      return String(v).replace(/\|/g, '\\|');
    });
    return `| ${vals.join(' | ')} |`;
  });
  const suffix = rows.length > 20 ? `\n\n_Showing first 20 of ${rows.length} rows._` : '';
  return [header, sep, ...body].join('\n') + suffix;
}

async function runAllQueries() {
  const queriesPath = path.resolve(__dirname, '../../sql/03_queries.sql');
  const outDocPath = path.resolve(__dirname, '../../docs/02_SQL_QUERY_OUTPUTS.md');
  const raw = fs.readFileSync(queriesPath, 'utf8');

  // Parse blocks separated by "-- ===" headers (supports multi-line header comments)
  const headerRegex = /-- ============================================================================\r?\n-- (Q\d+[^\r\n]*)\r?\n((?:-- [^\r\n]*\r?\n)*)-- ============================================================================/g;
  const blocks = raw.split(headerRegex);

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'esports_db',
    allowPublicKeyRetrieval: true,
    multipleStatements: true
  });

  const mdSections = [
    '# SQL Queries & Live MySQL Outputs (`esports_db`)',
    '',
    `Generated automatically by executing \`sql/03_queries.sql\` against MySQL on ${new Date().toISOString()}.`,
    ''
  ];

  try {
    // blocks layout: [preamble, title1, commentsBlock1, sql1, ...]
    for (let i = 1; i < blocks.length; i += 3) {
      const title = blocks[i].trim();
      const subtitle = (blocks[i + 1] || '')
        .split(/\r?\n/)
        .map((l) => l.replace(/^--\s?/, '').trim())
        .filter(Boolean)
        .join(' ');
      const sqlText = (blocks[i + 2] || '')
        .split(/\r?\n/)
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n')
        .trim();

      if (!sqlText) continue;

      console.log(`Running ${title}...`);
      const [results] = await connection.query(sqlText);

      // Extract the last SELECT resultset if multiple statements ran (e.g. Q19, Q20, Q22)
      let displayRows = null;
      let statusSummary = '';

      if (Array.isArray(results)) {
        const isMultiStatement = results.some(
          (item) => Array.isArray(item) || (item && item.constructor && item.constructor.name === 'ResultSetHeader')
        );
        if (isMultiStatement) {
          const arrayResults = results.filter((r) => Array.isArray(r));
          displayRows = arrayResults.length ? arrayResults[arrayResults.length - 1] : null;
          const headers = results.filter((r) => !Array.isArray(r) && r && typeof r.affectedRows === 'number');
          const totalAffected = headers.reduce((sum, h) => sum + (h.affectedRows || 0), 0);
          statusSummary = `Executed ${headers.length} statement(s) (${totalAffected} total row(s) affected) + verification SELECT.`;
        } else {
          displayRows = results;
        }
      } else if (results && typeof results.affectedRows === 'number') {
        statusSummary = `Query OK, ${results.affectedRows} row(s) affected.`;
      }

      mdSections.push(`## ${title}${subtitle ? ` — ${subtitle}` : ''}`);
      mdSections.push('');
      mdSections.push('```sql');
      mdSections.push(sqlText);
      mdSections.push('```');
      mdSections.push('');
      if (statusSummary) {
        mdSections.push(`**Execution:** ${statusSummary}`);
        mdSections.push('');
      }
      if (displayRows) {
        mdSections.push(toMarkdownTable(displayRows));
        mdSections.push('');
      }
    }

    fs.writeFileSync(outDocPath, mdSections.join('\n'), 'utf8');
    console.log(`\nAll queries executed cleanly. Outputs saved to ${outDocPath}`);
  } finally {
    await connection.end();
  }
}

runAllQueries().catch((err) => {
  console.error('Error executing SQL queries:', err.message);
  process.exit(1);
});
