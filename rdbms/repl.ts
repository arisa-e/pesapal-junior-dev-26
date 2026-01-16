import * as readline from 'readline';
import { RDBMS } from './database';
import { QueryExecutor } from './parser';

export class REPL {
  private rl: readline.Interface;
  private db: RDBMS;
  private executor: QueryExecutor;
  private currentQuery: string = '';

  constructor(dbPath?: string) {
    this.db = new RDBMS(dbPath);
    this.executor = new QueryExecutor(this.db);
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      prompt: 'sql> ',
    });
  }

  start(): void {
    console.log('Simple RDBMS REPL');
    console.log('Type SQL commands or "exit" to quit');
    console.log('Multi-line queries: end with semicolon (;)');
    console.log('');
    this.rl.prompt();

    this.rl.on('line', (input: string) => {
      const trimmed = input.trim();

      if (trimmed.toLowerCase() === 'exit' || trimmed.toLowerCase() === 'quit') {
        console.log('Goodbye!');
        this.rl.close();
        return;
      }

      if (trimmed.toLowerCase() === 'help') {
        this.showHelp();
        this.rl.prompt();
        return;
      }

      if (trimmed.toLowerCase() === 'tables') {
        const tables = this.db.listTables();
        if (tables.length === 0) {
          console.log('No tables found.');
        } else {
          console.log('Tables:');
          tables.forEach((table) => console.log(`  - ${table}`));
        }
        this.rl.prompt();
        return;
      }

      this.currentQuery += (this.currentQuery ? ' ' : '') + input;

      if (trimmed.endsWith(';')) {
        this.executeQuery(this.currentQuery.slice(0, -1).trim());
        this.currentQuery = '';
      }

      this.rl.prompt();
    });

    this.rl.on('close', () => {
      process.exit(0);
    });
  }

  private executeQuery(query: string): void {
    if (!query) {
      return;
    }

    try {
      const result = this.executor.execute(query);

      if (Array.isArray(result)) {
        if (result.length === 0) {
          console.log('No rows returned.');
        } else {
          console.table(result);
          console.log(`\n${result.length} row(s) returned.`);
        }
      } else {
        console.log(result.message || result);
      }
    } catch (error: any) {
      console.error(`Error: ${error.message}`);
    }
  }

  private showHelp(): void {
    console.log(`
Available commands:
  CREATE TABLE table_name (col1 TYPE [PRIMARY KEY] [UNIQUE] [NOT NULL], ...)
  INSERT INTO table_name (col1, col2, ...) VALUES (val1, val2, ...)
  SELECT * FROM table_name [WHERE condition] [JOIN ...]
  UPDATE table_name SET col1 = val1, col2 = val2 [WHERE condition]
  DELETE FROM table_name [WHERE condition]
  DROP TABLE table_name
  tables - List all tables
  help - Show this help
  exit - Exit REPL

Examples:
  CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE)
  INSERT INTO users VALUES (1, 'John', 'john@example.com')
  SELECT * FROM users WHERE id = 1
  UPDATE users SET name = 'Jane' WHERE id = 1
  DELETE FROM users WHERE id = 1
    `);
  }
}
