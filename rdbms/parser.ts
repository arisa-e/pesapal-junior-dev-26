import { RDBMS } from './database';
import { ColumnType, Row } from './types';

export interface ParsedQuery {
  type: 'CREATE_TABLE' | 'INSERT' | 'SELECT' | 'UPDATE' | 'DELETE' | 'DROP_TABLE';
  [key: string]: any;
}

export class SQLParser {
  private db: RDBMS;

  constructor(db: RDBMS) {
    this.db = db;
  }

  parse(sql: string): ParsedQuery {
    const trimmed = sql.trim();
    const upper = trimmed.toUpperCase();

    if (upper.startsWith('CREATE TABLE')) {
      return this.parseCreateTable(trimmed);
    } else if (upper.startsWith('INSERT INTO')) {
      return this.parseInsert(trimmed);
    } else if (upper.startsWith('SELECT')) {
      return this.parseSelect(trimmed);
    } else if (upper.startsWith('UPDATE')) {
      return this.parseUpdate(trimmed);
    } else if (upper.startsWith('DELETE FROM')) {
      return this.parseDelete(trimmed);
    } else if (upper.startsWith('DROP TABLE')) {
      return this.parseDropTable(trimmed);
    } else {
      throw new Error(`Unsupported SQL statement: ${trimmed}`);
    }
  }

  private parseCreateTable(sql: string): ParsedQuery {
    const match = sql.match(/CREATE TABLE\s+(\w+)\s*\((.*)\)/i);
    if (!match) {
      throw new Error('Invalid CREATE TABLE syntax');
    }

    const tableName = match[1];
    const columnsDef = match[2];

    const columns = this.parseColumns(columnsDef);

    return {
      type: 'CREATE_TABLE',
      tableName,
      columns,
    };
  }

  private parseColumns(columnsDef: string): any[] {
    const columns: any[] = [];
    const parts = this.splitColumns(columnsDef);

    parts.forEach((part) => {
      const trimmed = part.trim();
      if (!trimmed) return;

      const words = trimmed.split(/\s+/);
      const name = words[0];
      const typeStr = words[1]?.toUpperCase();

      if (!typeStr) {
        throw new Error(`Invalid column definition: ${trimmed}`);
      }

      const type = this.parseColumnType(typeStr);
      const primaryKey = trimmed.toUpperCase().includes('PRIMARY KEY');
      const unique = trimmed.toUpperCase().includes('UNIQUE') && !primaryKey;
      const nullable = !trimmed.toUpperCase().includes('NOT NULL') && !primaryKey;

      columns.push({
        name,
        type,
        primaryKey,
        unique,
        nullable,
      });
    });

    return columns;
  }

  private splitColumns(columnsDef: string): string[] {
    const parts: string[] = [];
    let current = '';
    let depth = 0;

    for (let i = 0; i < columnsDef.length; i++) {
      const char = columnsDef[i];
      if (char === '(') depth++;
      else if (char === ')') depth--;
      else if (char === ',' && depth === 0) {
        parts.push(current.trim());
        current = '';
        continue;
      }
      current += char;
    }

    if (current.trim()) {
      parts.push(current.trim());
    }

    return parts;
  }

  private parseColumnType(typeStr: string): ColumnType {
    if (typeStr.includes('INT')) return ColumnType.INTEGER;
    if (typeStr.includes('TEXT') || typeStr.includes('VARCHAR') || typeStr.includes('STRING')) return ColumnType.TEXT;
    if (typeStr.includes('REAL') || typeStr.includes('FLOAT') || typeStr.includes('DOUBLE')) return ColumnType.REAL;
    if (typeStr.includes('BOOL')) return ColumnType.BOOLEAN;
    if (typeStr.includes('DATE') || typeStr.includes('TIME')) return ColumnType.DATETIME;
    throw new Error(`Unknown column type: ${typeStr}`);
  }

  private parseInsert(sql: string): ParsedQuery {
    const match = sql.match(/INSERT INTO\s+(\w+)\s*(?:\(([^)]+)\))?\s*VALUES\s*\(([^)]+)\)/i);
    if (!match) {
      throw new Error('Invalid INSERT syntax');
    }

    const tableName = match[1];
    const columnsStr = match[2];
    const valuesStr = match[3];

    const columnNames = columnsStr
      ? columnsStr.split(',').map((c) => c.trim())
      : null;
    const values = this.parseValues(valuesStr);

    return {
      type: 'INSERT',
      tableName,
      columnNames,
      values,
    };
  }

  private parseValues(valuesStr: string): any[] {
    const values: any[] = [];
    let current = '';
    let inQuotes = false;
    let quoteChar = '';

    for (let i = 0; i < valuesStr.length; i++) {
      const char = valuesStr[i];

      if ((char === '"' || char === "'") && (i === 0 || valuesStr[i - 1] !== '\\')) {
        if (!inQuotes) {
          inQuotes = true;
          quoteChar = char;
        } else if (char === quoteChar) {
          inQuotes = false;
          quoteChar = '';
        }
        current += char;
      } else if (char === ',' && !inQuotes) {
        values.push(this.parseValue(current.trim()));
        current = '';
      } else {
        current += char;
      }
    }

    if (current.trim()) {
      values.push(this.parseValue(current.trim()));
    }

    return values;
  }

  private parseValue(value: string): any {
    const trimmed = value.trim();

    if (trimmed === 'NULL' || trimmed === 'null') {
      return null;
    }

    if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
      return trimmed.slice(1, -1);
    }

    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
      return trimmed.slice(1, -1);
    }

    if (trimmed === 'true' || trimmed === 'TRUE') {
      return true;
    }

    if (trimmed === 'false' || trimmed === 'FALSE') {
      return false;
    }

    if (/^-?\d+$/.test(trimmed)) {
      return parseInt(trimmed, 10);
    }

    if (/^-?\d*\.\d+$/.test(trimmed)) {
      return parseFloat(trimmed);
    }

    return trimmed;
  }

  private parseSelect(sql: string): ParsedQuery {
    // Simple SELECT parser - supports SELECT * FROM table [WHERE ...] [JOIN ...]
    const selectMatch = sql.match(/SELECT\s+(.+?)\s+FROM\s+(\w+)/i);
    if (!selectMatch) {
      throw new Error('Invalid SELECT syntax');
    }

    const columnsStr = selectMatch[1].trim();
    const tableName = selectMatch[2];

    const columns = columnsStr === '*' ? null : columnsStr.split(',').map((c) => c.trim());

    // Parse WHERE clause
    const whereMatch = sql.match(/WHERE\s+(.+?)(?:\s+(?:INNER|LEFT|RIGHT)\s+JOIN|$)/i);
    let whereClause = null;
    if (whereMatch) {
      whereClause = whereMatch[1].trim();
    }

    // Parse JOIN
    const joinMatch = sql.match(/(INNER|LEFT|RIGHT)\s+JOIN\s+(\w+)\s+ON\s+(\w+)\.(\w+)\s*=\s*(\w+)\.(\w+)/i);
    let join = null;
    if (joinMatch) {
      join = {
        type: joinMatch[1].toUpperCase(),
        table: joinMatch[2],
        leftTable: joinMatch[3],
        leftColumn: joinMatch[4],
        rightTable: joinMatch[5],
        rightColumn: joinMatch[6],
      };
    }

    return {
      type: 'SELECT',
      columns,
      tableName,
      whereClause,
      join,
    };
  }

  private parseUpdate(sql: string): ParsedQuery {
    const match = sql.match(/UPDATE\s+(\w+)\s+SET\s+(.+?)(?:\s+WHERE\s+(.+))?$/i);
    if (!match) {
      throw new Error('Invalid UPDATE syntax');
    }

    const tableName = match[1];
    const setClause = match[2];
    const whereClause = match[3];

    const updates: Row = {};
    const setParts = setClause.split(',');
    setParts.forEach((part) => {
      const [key, value] = part.split('=').map((s) => s.trim());
      updates[key] = this.parseValue(value);
    });

    return {
      type: 'UPDATE',
      tableName,
      updates,
      whereClause: whereClause || null,
    };
  }

  private parseDelete(sql: string): ParsedQuery {
    const match = sql.match(/DELETE FROM\s+(\w+)(?:\s+WHERE\s+(.+))?$/i);
    if (!match) {
      throw new Error('Invalid DELETE syntax');
    }

    return {
      type: 'DELETE',
      tableName: match[1],
      whereClause: match[2] || null,
    };
  }

  private parseDropTable(sql: string): ParsedQuery {
    const match = sql.match(/DROP TABLE\s+(\w+)/i);
    if (!match) {
      throw new Error('Invalid DROP TABLE syntax');
    }

    return {
      type: 'DROP_TABLE',
      tableName: match[1],
    };
  }
}

export class QueryExecutor {
  private db: RDBMS;
  private parser: SQLParser;

  constructor(db: RDBMS) {
    this.db = db;
    this.parser = new SQLParser(db);
  }

  execute(sql: string): any {
    const query = this.parser.parse(sql);

    switch (query.type) {
      case 'CREATE_TABLE':
        this.db.createTable({
          name: query.tableName,
          columns: query.columns,
        });
        return { message: `Table ${query.tableName} created successfully` };

      case 'INSERT':
        const row: Row = {};
        if (query.columnNames) {
          query.columnNames.forEach((col: string, i: number) => {
            row[col] = query.values[i];
          });
        } else {
          const table = this.db.getTable(query.tableName);
          if (!table) {
            throw new Error(`Table ${query.tableName} does not exist`);
          }
          table.schema.columns.forEach((col, i) => {
            if (i < query.values.length) {
              row[col.name] = query.values[i];
            }
          });
        }
        this.db.insert(query.tableName, row);
        return { message: 'Row inserted successfully' };

      case 'SELECT':
        let results = this.executeSelect(query);
        return results;

      case 'UPDATE':
        const whereFn = query.whereClause ? this.buildWhereFunction(query.whereClause, query.tableName) : undefined;
        const count = this.db.update(query.tableName, query.updates, whereFn);
        return { message: `${count} row(s) updated` };

      case 'DELETE':
        const deleteWhereFn = query.whereClause ? this.buildWhereFunction(query.whereClause, query.tableName) : undefined;
        const deleted = this.db.delete(query.tableName, deleteWhereFn);
        return { message: `${deleted} row(s) deleted` };

      case 'DROP_TABLE':
        this.db.dropTable(query.tableName);
        return { message: `Table ${query.tableName} dropped successfully` };

      default:
        throw new Error(`Unsupported query type: ${query.type}`);
    }
  }

  private executeSelect(query: any): Row[] {
    let results: Row[] = [];

    if (query.join) {
      // Execute join
      if (query.join.type === 'INNER') {
        results = this.db.innerJoin(
          query.tableName,
          query.join.table,
          query.join.leftColumn,
          query.join.rightColumn
        );
      } else if (query.join.type === 'LEFT') {
        results = this.db.leftJoin(
          query.tableName,
          query.join.table,
          query.join.leftColumn,
          query.join.rightColumn
        );
      } else if (query.join.type === 'RIGHT') {
        results = this.db.rightJoin(
          query.tableName,
          query.join.table,
          query.join.leftColumn,
          query.join.rightColumn
        );
      }
    } else {
      // Simple select
      const whereFn = query.whereClause
        ? this.buildWhereFunction(query.whereClause, query.tableName)
        : undefined;
      results = this.db.select(query.tableName, whereFn);
    }

    // Filter columns if specified
    if (query.columns) {
      results = results.map((row) => {
        const filtered: Row = {};
        query.columns.forEach((col: string) => {
          if (col in row) {
            filtered[col] = row[col];
          }
        });
        return filtered;
      });
    }

    return results;
  }

  private buildWhereFunction(whereClause: string, tableName: string): (row: Row) => boolean {
    // Simple WHERE clause parser - supports: column = value, column != value, column > value, etc.
    const operators = ['!=', '<=', '>=', '<', '>', '='];
    let operator = '';
    let operatorIndex = -1;

    for (const op of operators) {
      const index = whereClause.indexOf(op);
      if (index !== -1 && (operatorIndex === -1 || index < operatorIndex)) {
        operator = op;
        operatorIndex = index;
      }
    }

    if (operatorIndex === -1) {
      throw new Error(`Invalid WHERE clause: ${whereClause}`);
    }

    const column = whereClause.substring(0, operatorIndex).trim();
    const valueStr = whereClause.substring(operatorIndex + operator.length).trim();
    const value = this.parser['parseValue'](valueStr);

    return (row: Row) => {
      const rowValue = row[column];
      
      switch (operator) {
        case '=':
          return rowValue === value;
        case '!=':
          return rowValue !== value;
        case '>':
          return rowValue > value;
        case '<':
          return rowValue < value;
        case '>=':
          return rowValue >= value;
        case '<=':
          return rowValue <= value;
        default:
          return false;
      }
    };
  }
}
