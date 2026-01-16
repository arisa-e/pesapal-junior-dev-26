import { NextRequest, NextResponse } from 'next/server';
import { getExecutor } from '@/lib/db';

const executor = getExecutor();

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');
    const accountId = searchParams.get('account_id');

    if (id) {
      const result = executor.execute(`SELECT * FROM transactions WHERE id = ${id}`);
      if (Array.isArray(result) && result.length > 0) {
        return NextResponse.json(result[0]);
      }
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    }

    if (accountId) {
      const result = executor.execute(`SELECT * FROM transactions WHERE account_id = ${accountId}`);
      return NextResponse.json(Array.isArray(result) ? result : []);
    }

    const result = executor.execute('SELECT * FROM transactions');
    return NextResponse.json(Array.isArray(result) ? result : []);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      account_id,
      transaction_type,
      amount,
      description,
      status,
    } = body;

    // Generate next unique transaction ID based on existing rows
    const existing = executor.execute('SELECT * FROM transactions');
    const nextId =
      Array.isArray(existing) && existing.length > 0
        ? Math.max(...existing.map((row: any) => (typeof row.id === 'number' ? row.id : 0))) + 1
        : 1;

    const transactionDate = new Date().toISOString();

    const sql = `INSERT INTO transactions (id, account_id, transaction_type, amount, description, transaction_date, status) VALUES (${nextId}, ${account_id}, '${transaction_type}', ${amount}, ${description ? `'${description}'` : 'NULL'}, '${transactionDate}', '${status}')`;

    executor.execute(sql);
    return NextResponse.json({ message: 'Transaction created successfully', id: nextId }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ error: 'Transaction ID is required' }, { status: 400 });
    }

    const setClause = Object.entries(updates)
      .map(([key, value]) => {
        if (value === null || value === undefined) {
          return `${key} = NULL`;
        }
        if (typeof value === 'string') {
          return `${key} = '${value.replace(/'/g, "''")}'`;
        }
        return `${key} = ${value}`;
      })
      .join(', ');

    const sql = `UPDATE transactions SET ${setClause} WHERE id = ${id}`;
    executor.execute(sql);
    return NextResponse.json({ message: 'Transaction updated successfully' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Transaction ID is required' }, { status: 400 });
    }

    executor.execute(`DELETE FROM transactions WHERE id = ${id}`);
    return NextResponse.json({ message: 'Transaction deleted successfully' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}