import { ColumnType, Column, Row, Table } from './types';

export class Validator {
  static validateValue(value: any, column: Column): any {
    // Handle NULL
    if (value === null || value === undefined) {
      if (column.primaryKey) {
        throw new Error(`Column ${column.name} is PRIMARY KEY and cannot be NULL`);
      }
      if (!column.nullable && !column.primaryKey) {
        throw new Error(`Column ${column.name} cannot be NULL`);
      }
      return null;
    }

    // Type validation and conversion
    switch (column.type) {
      case ColumnType.INTEGER: {
        const intVal = parseInt(value, 10);
        if (isNaN(intVal)) {
          throw new Error(`Invalid INTEGER value for column ${column.name}: ${value}`);
        }
        return intVal;
      }

      case ColumnType.REAL: {
        const realVal = parseFloat(value);
        if (isNaN(realVal)) {
          throw new Error(`Invalid REAL value for column ${column.name}: ${value}`);
        }
        return realVal;
      }

      case ColumnType.BOOLEAN:
        if (typeof value === 'boolean') return value;
        if (value === 'true' || value === 1 || value === '1') return true;
        if (value === 'false' || value === 0 || value === '0') return false;
        throw new Error(`Invalid BOOLEAN value for column ${column.name}: ${value}`);

      case ColumnType.TEXT:
        return String(value);

      case ColumnType.DATETIME:
        if (value instanceof Date) return value.toISOString();
        if (typeof value === 'string') {
          const date = new Date(value);
          if (isNaN(date.getTime())) {
            throw new Error(`Invalid DATETIME value for column ${column.name}: ${value}`);
          }
          return date.toISOString();
        }
        throw new Error(`Invalid DATETIME value for column ${column.name}: ${value}`);

      default:
        return value;
    }
  }

  static validateRow(
    row: Row,
    table: Table,
    checkConstraints: boolean = true,
    selfRowIndex?: number
  ): void {
    const schema = table.schema;

    // Check required columns
    schema.columns.forEach(column => {
      if (!column.nullable && !column.primaryKey && !(column.name in row)) {
        throw new Error(`Column ${column.name} is required`);
      }
    });

    // Validate & normalize values
    const validatedRow: Row = {};
    schema.columns.forEach(column => {
      if (column.name in row) {
        validatedRow[column.name] = this.validateValue(row[column.name], column);
      } else if (column.primaryKey) {
        throw new Error(`PRIMARY KEY column ${column.name} is required`);
      }
    });

    // Constraint checks
    if (checkConstraints) {
      schema.columns.forEach(column => {
        const value = validatedRow[column.name];

        if (column.primaryKey && (value === null || value === undefined)) {
          throw new Error(`PRIMARY KEY column ${column.name} cannot be NULL`);
        }

        if ((column.primaryKey || column.unique) && value !== null && value !== undefined) {
          const index = table.indexes.get(column.name);
          if (!index) return;

          const existing = index.values.get(value);
          if (!existing) return;

          //Ignore self row during UPDATE
          const conflict = [...existing].some(i => i !== selfRowIndex);

          if (selfRowIndex === undefined || conflict) {
            throw new Error(
              `UNIQUE constraint violation on column ${column.name}: value ${value} already exists`
            );
          }
        }
      });
    }

    // Apply validated values back
    Object.assign(row, validatedRow);
  }
}
