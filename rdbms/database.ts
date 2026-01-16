import { Database, Table, TableSchema, Row } from './types';
import { StorageEngine } from './storage';
import { Validator } from './validator';

export class RDBMS {
  private database: Database;
  private storage: StorageEngine;

  constructor(dbPath?: string) {
    this.storage = new StorageEngine(dbPath);
    this.database = this.storage.load();
  }

  /* =========================
     TABLE MANAGEMENT
  ========================== */

  createTable(schema: TableSchema): void {
    if (this.database.tables.has(schema.name)) {
      throw new Error(`Table ${schema.name} already exists`);
    }

    const primaryKeys = schema.columns.filter(c => c.primaryKey);
    if (primaryKeys.length > 1) {
      throw new Error('Multiple PRIMARY KEY columns are not supported');
    }

    const table: Table = {
      schema,
      rows: [],
      indexes: new Map(),
    };

    schema.columns.forEach(column => {
      if (column.primaryKey || column.unique) {
        table.indexes.set(column.name, {
          column: column.name,
          values: new Map(),
        });
      }
    });

    this.database.tables.set(schema.name, table);
    this.storage.save(this.database);
  }

  dropTable(tableName: string): void {
    if (!this.database.tables.has(tableName)) {
      throw new Error(`Table ${tableName} does not exist`);
    }
    this.database.tables.delete(tableName);
    this.storage.save(this.database);
  }

  /* =========================
     INSERT
  ========================== */

  insert(tableName: string, row: Row): void {
    const table = this.database.tables.get(tableName);
    if (!table) throw new Error(`Table ${tableName} does not exist`);

    Validator.validateRow(row, table, false);

    const rowIndex = table.rows.length;
    table.rows.push(row);

    table.schema.columns.forEach(column => {
      if (!column.primaryKey && !column.unique) return;

      const index = table.indexes.get(column.name)!;
      const value = row[column.name];

      if (value !== null && value !== undefined) {
        if (!index.values.has(value)) {
          index.values.set(value, new Set());
        }
        index.values.get(value)!.add(rowIndex);
      }
    });

    this.storage.save(this.database);
  }

  /* =========================
     SELECT
  ========================== */

  select(tableName: string, where?: (row: Row) => boolean): Row[] {
    const table = this.database.tables.get(tableName);
    if (!table) throw new Error(`Table ${tableName} does not exist`);

    return where ? table.rows.filter(where) : [...table.rows];
  }

  /* =========================
     UPDATE 
  ========================== */

  update(
    tableName: string,
    updates: Partial<Row>,
    where?: (row: Row) => boolean
  ): number {
    const table = this.database.tables.get(tableName);
    if (!table) throw new Error(`Table ${tableName} does not exist`);

    let updated = 0;

    table.rows.forEach((row, rowIndex) => {
      if (!where || where(row)) {
        // Create candidate row
        const newRow: Row = { ...row, ...updates };

        // Validate candidate (exclude self)
        Validator.validateRow(newRow, table, true, rowIndex);

        // Update indexes ONLY if value changed
        table.schema.columns.forEach(column => {
          if (!column.primaryKey && !column.unique) return;

          const index = table.indexes.get(column.name)!;
          const oldValue = row[column.name];
          const newValue = newRow[column.name];

          if (oldValue === newValue) return;

          // remove old value
          if (oldValue !== null && oldValue !== undefined) {
            const set = index.values.get(oldValue);
            set?.delete(rowIndex);
            if (set?.size === 0) {
              index.values.delete(oldValue);
            }
          }

          // add new value
          if (newValue !== null && newValue !== undefined) {
            if (!index.values.has(newValue)) {
              index.values.set(newValue, new Set());
            }
            index.values.get(newValue)!.add(rowIndex);
          }
        });

        // Commit row
        table.rows[rowIndex] = newRow;
        updated++;
      }
    });

    if (updated > 0) {
      this.storage.save(this.database);
    }

    return updated;
  }

  /* =========================
     DELETE
  ========================== */

  delete(tableName: string, where?: (row: Row) => boolean): number {
    const table = this.database.tables.get(tableName);
    if (!table) throw new Error(`Table ${tableName} does not exist`);

    if (!where) {
      const count = table.rows.length;
      table.rows = [];
      table.indexes.forEach(index => index.values.clear());
      this.storage.save(this.database);
      return count;
    }

    const toDelete: number[] = [];

    table.rows.forEach((row, index) => {
      if (where(row)) toDelete.push(index);
    });

    toDelete.reverse().forEach(index => {
      const row = table.rows[index];

      table.schema.columns.forEach(column => {
        if (!column.primaryKey && !column.unique) return;

        const idx = table.indexes.get(column.name)!;
        const value = row[column.name];

        if (value !== null && value !== undefined) {
          const set = idx.values.get(value);
          set?.delete(index);
          if (set?.size === 0) {
            idx.values.delete(value);
          }
        }
      });

      table.rows.splice(index, 1);
    });

    this.rebuildIndexes(table);
    if (toDelete.length > 0) this.storage.save(this.database);

    return toDelete.length;
  }

  /* =========================
     JOIN OPERATIONS
  ========================== */

  innerJoin(
    leftTableName: string,
    rightTableName: string,
    leftColumn: string,
    rightColumn: string
  ): Row[] {
    const leftTable = this.database.tables.get(leftTableName);
    const rightTable = this.database.tables.get(rightTableName);

    if (!leftTable) throw new Error(`Table ${leftTableName} does not exist`);
    if (!rightTable) throw new Error(`Table ${rightTableName} does not exist`);

    const results: Row[] = [];

    leftTable.rows.forEach(leftRow => {
      rightTable.rows.forEach(rightRow => {
        if (leftRow[leftColumn] === rightRow[rightColumn]) {
          // Merge rows with table prefixes to avoid column name conflicts
          const merged: Row = {};
          
          Object.keys(leftRow).forEach(key => {
            merged[`${leftTableName}.${key}`] = leftRow[key];
          });
          
          Object.keys(rightRow).forEach(key => {
            merged[`${rightTableName}.${key}`] = rightRow[key];
          });
          
          results.push(merged);
        }
      });
    });

    return results;
  }

  leftJoin(
    leftTableName: string,
    rightTableName: string,
    leftColumn: string,
    rightColumn: string
  ): Row[] {
    const leftTable = this.database.tables.get(leftTableName);
    const rightTable = this.database.tables.get(rightTableName);

    if (!leftTable) throw new Error(`Table ${leftTableName} does not exist`);
    if (!rightTable) throw new Error(`Table ${rightTableName} does not exist`);

    const results: Row[] = [];

    leftTable.rows.forEach(leftRow => {
      let matched = false;
      
      rightTable.rows.forEach(rightRow => {
        if (leftRow[leftColumn] === rightRow[rightColumn]) {
          matched = true;
          const merged: Row = {};
          
          Object.keys(leftRow).forEach(key => {
            merged[`${leftTableName}.${key}`] = leftRow[key];
          });
          
          Object.keys(rightRow).forEach(key => {
            merged[`${rightTableName}.${key}`] = rightRow[key];
          });
          
          results.push(merged);
        }
      });

      // If no match found, include left row with null values for right table
      if (!matched) {
        const merged: Row = {};
        
        Object.keys(leftRow).forEach(key => {
          merged[`${leftTableName}.${key}`] = leftRow[key];
        });
        
        rightTable.schema.columns.forEach(col => {
          merged[`${rightTableName}.${col.name}`] = null;
        });
        
        results.push(merged);
      }
    });

    return results;
  }

  rightJoin(
    leftTableName: string,
    rightTableName: string,
    leftColumn: string,
    rightColumn: string
  ): Row[] {
    // Right join is the same as left join with tables swapped
    return this.leftJoin(rightTableName, leftTableName, rightColumn, leftColumn);
  }

  /* =========================
     INDEX REBUILD
  ========================== */

  private rebuildIndexes(table: Table): void {
    table.indexes.forEach((index, columnName) => {
      index.values.clear();
      table.rows.forEach((row, rowIndex) => {
        const value = row[columnName];
        if (value !== null && value !== undefined) {
          if (!index.values.has(value)) {
            index.values.set(value, new Set());
          }
          index.values.get(value)!.add(rowIndex);
        }
      });
    });
  }

  /* =========================
     HELPERS
  ========================== */

  getTable(tableName: string): Table | undefined {
    return this.database.tables.get(tableName);
  }

  listTables(): string[] {
    return Array.from(this.database.tables.keys());
  }
}