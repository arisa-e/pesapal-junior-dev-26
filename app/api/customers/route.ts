import { NextRequest, NextResponse } from 'next/server';
import { getExecutor } from '@/lib/db';

const executor = getExecutor();

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (id) {
      const result = executor.execute(`SELECT * FROM customers WHERE id = ${id}`);
      if (Array.isArray(result) && result.length > 0) {
        return NextResponse.json(result[0]);
      }
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
    }

    const result = executor.execute('SELECT * FROM customers');
    return NextResponse.json(Array.isArray(result) ? result : []);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      first_name,
      last_name,
      email,
      phone,
      date_of_birth,
      address,
    } = body;

    // Generate next unique customer ID based on existing rows
    const existing = executor.execute('SELECT * FROM customers');
    const nextId =
      Array.isArray(existing) && existing.length > 0
        ? Math.max(...existing.map((row: any) => (typeof row.id === 'number' ? row.id : 0))) + 1
        : 1;

    const createdAt = new Date().toISOString();
    const dob = date_of_birth || null;

    const sql = `INSERT INTO customers (id, first_name, last_name, email, phone, date_of_birth, address, created_at) VALUES (${nextId}, '${first_name}', '${last_name}', '${email}', ${phone ? `'${phone}'` : 'NULL'}, ${dob ? `'${dob}'` : 'NULL'}, ${address ? `'${address}'` : 'NULL'}, '${createdAt}')`;

    executor.execute(sql);
    return NextResponse.json({ message: 'Customer created successfully', id: nextId }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ error: 'Customer ID is required' }, { status: 400 });
    }

    // Filter out undefined values and build set clause
    const setClause = Object.entries(updates)
      .filter(([key, value]) => value !== undefined)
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

    const sql = `UPDATE customers SET ${setClause} WHERE id = ${id}`;
    executor.execute(sql);
    return NextResponse.json({ message: 'Customer updated successfully' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Customer ID is required' }, { status: 400 });
    }

    executor.execute(`DELETE FROM customers WHERE id = ${id}`);
    return NextResponse.json({ message: 'Customer deleted successfully' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}