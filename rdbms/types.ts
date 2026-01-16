export enum ColumnType {
  INTEGER = 'INTEGER',
  TEXT = 'TEXT',
  REAL = 'REAL',
  BOOLEAN = 'BOOLEAN',
  DATETIME = 'DATETIME',
}

export interface Column {
  name: string;
  type: ColumnType;
  primaryKey?: boolean;
  unique?: boolean;
  nullable?: boolean;
}

export interface TableSchema {
  name: string;
  columns: Column[];
}

export interface Row {
  [key: string]: any;
}

export interface Index {
  column: string;
  values: Map<any, Set<number>>; // value -> set of row indices
}

export interface Table {
  schema: TableSchema;
  rows: Row[];
  indexes: Map<string, Index>;
}

export interface Database {
  tables: Map<string, Table>;
}
