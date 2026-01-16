import { NextRequest, NextResponse } from 'next/server';
import { getExecutor } from '@/lib/db';

const executor = getExecutor();

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');
    const customerId = searchParams.get('customer_id');

    if (id) {
      const result = executor.execute(`SELECT * FROM accounts WHERE id = ${id}`);
      if (Array.isArray(result) && result.length > 0) {
        return NextResponse.json(result[0]);
      }
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    if (customerId) {
      const result = executor.execute(`SELECT * FROM accounts WHERE customer_id = ${customerId}`);
      return NextResponse.json(Array.isArray(result) ? result : []);
    }

    const result = executor.execute('SELECT * FROM accounts');
    return NextResponse.json(Array.isArray(result) ? result : []);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      customer_id,
      account_type,
      balance,
      currency,
    } = body;

    // Generate next unique account ID based on existing rows
    const existing = executor.execute('SELECT * FROM accounts');
    let nextId = 1;
    let nextAccountNumber = 1;
    
    if (Array.isArray(existing) && existing.length > 0) {
      // Get max ID
      nextId = Math.max(...existing.map((row: any) => (typeof row.id === 'number' ? row.id : 0))) + 1;
      
      // Get max account number to avoid duplicates
      const accountNumbers = existing
        .map((row: any) => {
          if (typeof row.account_number === 'string' && row.account_number.startsWith('ACC')) {
            return parseInt(row.account_number.substring(3));
          }
          return 0;
        })
        .filter((num: number) => !isNaN(num));
      
      if (accountNumbers.length > 0) {
        nextAccountNumber = Math.max(...accountNumbers) + 1;
      }
    }

    const createdAt = new Date().toISOString();
    const accountNumber = `ACC${String(nextAccountNumber).padStart(10, '0')}`;

    const sql = `INSERT INTO accounts (id, customer_id, account_number, account_type, balance, currency, created_at) VALUES (${nextId}, ${customer_id}, '${accountNumber}', '${account_type}', ${balance}, '${currency}', '${createdAt}')`;

    executor.execute(sql);
    return NextResponse.json(
      { message: 'Account created successfully', id: nextId, account_number: accountNumber },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ error: 'Account ID is required' }, { status: 400 });
    }

    // Explicitly only allow these fields to be updated
    const allowedFields = ['account_type', 'balance', 'currency'];
    const filteredUpdates: Record<string, any> = {};
    
    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key) && value !== undefined) {
        filteredUpdates[key] = value;
      }
    }

    // Build set clause only from allowed fields
    const setClause = Object.entries(filteredUpdates)
      .map(([key, value]) => {
        if (value === null || value === '') {
          return `${key} = NULL`;
        }
        if (typeof value === 'string') {
          // Escape single quotes and ensure value is a string
          const escapedValue = String(value).replace(/'/g, "''");
          return `${key} = '${escapedValue}'`;
        }
        return `${key} = ${value}`;
      })
      .join(', ');

    if (!setClause) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    const sql = `UPDATE accounts SET ${setClause} WHERE id = ${id}`;
    executor.execute(sql);
    return NextResponse.json({ message: 'Account updated successfully' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Account ID is required' }, { status: 400 });
    }

    executor.execute(`DELETE FROM accounts WHERE id = ${id}`);
    return NextResponse.json({ message: 'Account deleted successfully' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}