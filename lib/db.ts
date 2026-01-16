import { RDBMS, ColumnType, QueryExecutor } from '../rdbms/index';
import * as path from 'path';
import * as fs from 'fs';

const projectRoot = path.resolve(process.cwd(), '..');
const dbPath = path.join(projectRoot, 'data', 'fintech-db.json');

// Ensure data directory exists
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Singleton instance
let dbInstance: RDBMS | null = null;

export function getDB(): RDBMS {
  if (!dbInstance) {
    dbInstance = new RDBMS(dbPath);
    initializeDatabase(dbInstance);
  }
  return dbInstance;
}

// Convenience factory for executing SQL from within the web-app (e.g. API routes)
export function getExecutor(): QueryExecutor {
  return new QueryExecutor(getDB());
}

function initializeDatabase(db: RDBMS): void {
  // Check if tables already exist
  const tables = db.listTables();
  
  if (tables.length === 0) {
    // Create Customers table
    db.createTable({
      name: 'customers',
      columns: [
        { name: 'id', type: ColumnType.INTEGER, primaryKey: true },
        { name: 'first_name', type: ColumnType.TEXT, nullable: false },
        { name: 'last_name', type: ColumnType.TEXT, nullable: false },
        { name: 'email', type: ColumnType.TEXT, unique: true, nullable: false },
        { name: 'phone', type: ColumnType.TEXT },
        { name: 'date_of_birth', type: ColumnType.DATETIME },
        { name: 'address', type: ColumnType.TEXT },
        { name: 'created_at', type: ColumnType.DATETIME },
      ],
    });

    // Create Accounts table
    db.createTable({
      name: 'accounts',
      columns: [
        { name: 'id', type: ColumnType.INTEGER, primaryKey: true },
        { name: 'customer_id', type: ColumnType.INTEGER, nullable: false },
        { name: 'account_number', type: ColumnType.TEXT, unique: true, nullable: false },
        { name: 'account_type', type: ColumnType.TEXT, nullable: false },
        { name: 'balance', type: ColumnType.REAL, nullable: false },
        { name: 'currency', type: ColumnType.TEXT, nullable: false },
        { name: 'created_at', type: ColumnType.DATETIME },
      ],
    });

    // Create Transactions table
    db.createTable({
      name: 'transactions',
      columns: [
        { name: 'id', type: ColumnType.INTEGER, primaryKey: true },
        { name: 'account_id', type: ColumnType.INTEGER, nullable: false },
        { name: 'transaction_type', type: ColumnType.TEXT, nullable: false },
        { name: 'amount', type: ColumnType.REAL, nullable: false },
        { name: 'description', type: ColumnType.TEXT },
        { name: 'transaction_date', type: ColumnType.DATETIME, nullable: false },
        { name: 'status', type: ColumnType.TEXT, nullable: false },
      ],
    });
  }
}
