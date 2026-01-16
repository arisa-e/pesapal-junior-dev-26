import { Database, Table, Row } from './types';
import * as fs from 'fs';
import * as path from 'path';

export class StorageEngine {
  private dbPath: string;

  constructor(dbPath: string = './data/database.json') {
    this.dbPath = dbPath;
    this.ensureDirectory();
  }

  private ensureDirectory(): void {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  save(database: Database): void {
    const serialized: any = {
      tables: {},
    };

    database.tables.forEach((table, tableName) => {
      serialized.tables[tableName] = {
        schema: table.schema,
        rows: table.rows,
      };
    });

    fs.writeFileSync(this.dbPath, JSON.stringify(serialized, null, 2), 'utf-8');
  }

  load(): Database {
    if (!fs.existsSync(this.dbPath)) {
      return { tables: new Map() };
    }

    const data = JSON.parse(fs.readFileSync(this.dbPath, 'utf-8'));
    const database: Database = { tables: new Map() };

    if (data.tables) {
      Object.entries(data.tables).forEach(([tableName, tableData]: [string, any]) => {
        const table: Table = {
          schema: tableData.schema,
          rows: tableData.rows || [],
          indexes: new Map(),
        };

        // Rebuild indexes
        this.rebuildIndexes(table);
        database.tables.set(tableName, table);
      });
    }

    return database;
  }

  private rebuildIndexes(table: Table): void {
    table.schema.columns.forEach((column) => {
      if (column.primaryKey || column.unique) {
        const index = this.createIndex(table, column.name);
        table.indexes.set(column.name, index);
      }
    });
  }

  private createIndex(table: Table, columnName: string): any {
    const index: any = {
      column: columnName,
      values: new Map(),
    };

    table.rows.forEach((row, rowIndex) => {
      const value = row[columnName];
      if (value !== null && value !== undefined) {
        if (!index.values.has(value)) {
          index.values.set(value, new Set());
        }
        index.values.get(value)!.add(rowIndex);
      }
    });

    return index;
  }
}
