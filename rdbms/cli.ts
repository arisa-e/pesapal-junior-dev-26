#!/usr/bin/env node

import { REPL } from './repl';

const dbPath = process.argv[2] || './data/database.json';
const repl = new REPL(dbPath);
repl.start();
