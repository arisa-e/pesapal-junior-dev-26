'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function Home() {
  const [stats, setStats] = useState({ customers: 0, accounts: 0, transactions: 0 });

  useEffect(() => {
    async function fetchStats() {
      try {
        const [customersRes, accountsRes, transactionsRes] = await Promise.all([
          fetch('/api/customers'),
          fetch('/api/accounts'),
          fetch('/api/transactions'),
        ]);

        const customers = await customersRes.json();
        const accounts = await accountsRes.json();
        const transactions = await transactionsRes.json();

        setStats({
          customers: Array.isArray(customers) ? customers.length : 0,
          accounts: Array.isArray(accounts) ? accounts.length : 0,
          transactions: Array.isArray(transactions) ? transactions.length : 0,
        });
      } catch (error) {
        console.error('Error fetching stats:', error);
      }
    }

    fetchStats();
  }, []);

  return (
    <div className="container">
      <div className="header">
        <h1>Fintech Demo Application</h1>
        <p>Built with Custom RDBMS</p>
        <nav className="nav">
          <Link href="/">Home</Link>
          <Link href="/customers">Customers</Link>
          <Link href="/accounts">Accounts</Link>
          <Link href="/transactions">Transactions</Link>
        </nav>
      </div>

      <div className="card">
        <h2>Database Statistics</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginTop: '1rem' }}>
          <div style={{ textAlign: 'center', padding: '1rem', background: '#f8f9fa', borderRadius: '4px' }}>
            <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#667eea' }}>{stats.customers}</div>
            <div style={{ color: '#666', marginTop: '0.5rem' }}>Customers</div>
          </div>
          <div style={{ textAlign: 'center', padding: '1rem', background: '#f8f9fa', borderRadius: '4px' }}>
            <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#667eea' }}>{stats.accounts}</div>
            <div style={{ color: '#666', marginTop: '0.5rem' }}>Accounts</div>
          </div>
          <div style={{ textAlign: 'center', padding: '1rem', background: '#f8f9fa', borderRadius: '4px' }}>
            <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#667eea' }}>{stats.transactions}</div>
            <div style={{ color: '#666', marginTop: '0.5rem' }}>Transactions</div>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Features</h2>
        <ul style={{ lineHeight: '2', marginLeft: '1.5rem' }}>
          <li>Customer Management (KYC information)</li>
          <li>Account Management (linked to customers)</li>
          <li>Transaction Tracking</li>
          <li>Full CRUD operations via REST API</li>
          <li>Custom RDBMS with SQL-like interface</li>
        </ul>
      </div>
    </div>
  );
}
