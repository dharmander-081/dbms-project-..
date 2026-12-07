# eSports Tournament Management System (ArenaDB)

A **3NF MySQL 8.0 Relational Database Management System** and full-stack Node.js + Express web application for managing competitive eSports players, teams, rosters, games, multi-round tournaments, solo/team registrations, match schedules, scores, leaderboards, and prize pools.

---

## Project Structure

```text
dbms project/
├── docs/
│   ├── 01_PROJECT_REPORT.md      # Objectives, ER diagram, schema & 3NF normalization proof
│   └── 02_SQL_QUERY_OUTPUTS.md   # Captured live outputs for all 22 SQL queries
├── sql/
│   ├── 01_schema.sql             # 10 normalized 3NF tables, constraints, indexes & 4 views
│   ├── 02_seed_data.sql          # Realistic competitive eSports league sample dataset
│   └── 03_queries.sql            # 22 meaningful SQL queries + ACID transaction
├── src/
│   ├── db.js                     # MySQL2 connection pool
│   ├── server.js                 # Express REST API + ACID match settlement transaction
│   └── scripts/
│       ├── initDb.js             # Automated MySQL schema & seed runner
│       ├── runQueries.js         # Automated 22-query runner & markdown output exporter
│       └── verifyApp.js          # End-to-end API, CRUD & ACID verification script
├── public/
│   ├── index.html                # Web database operations interface
│   ├── styles.css                # Active UI stylesheet
│   └── app.js                    # Live CRUD, search/filter, reports & SQL inspector
├── .env.example                  # Local MySQL credential template
└── package.json
```

---

## Step-by-Step Setup & Verification

1. **Install Node.js dependencies**
   ```powershell
   npm install
   ```
2. **Configure MySQL credentials**
   Copy `.env.example` to `.env` and set your local MySQL `DB_USER` and `DB_PASSWORD`.
3. **Create schema & load sample data in MySQL 8.0**
   ```powershell
   npm run init-db
   ```
   *(Or run `sql/01_schema.sql` and `sql/02_seed_data.sql` directly inside MySQL Workbench.)*
4. **Execute all 22 SQL queries & capture live outputs**
   ```powershell
   npm run run-queries
   ```
5. **Start the database-connected web application**
   ```powershell
   npm start
   ```
   Open `http://localhost:3000`.
6. **Generate the MySQL Workbench `.mwb` EER Diagram**
   In MySQL Workbench: `Database -> Reverse Engineer...` → select `esports_db` → arrange the 10 tables and export PNG/PDF.
