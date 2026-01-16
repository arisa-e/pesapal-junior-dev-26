'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';

interface Transaction {
  id: number;
  account_id: number;
  transaction_type: string;
  amount: number;
  description?: string;
  transaction_date: string;
  status: string;
}

interface Account {
  id: number;
  account_number: string;
  customer_id: number;
}

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [formData, setFormData] = useState({
    account_id: '',
    transaction_type: 'DEPOSIT',
    amount: '',
    description: '',
    status: 'PENDING',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchTransactions();
    fetchAccounts();
  }, []);

  async function fetchTransactions() {
    try {
      const res = await fetch('/api/transactions');
      const data = await res.json();
      setTransactions(Array.isArray(data) ? data : []);
    } catch (err) {
      setError('Failed to fetch transactions');
    } finally {
      setLoading(false);
    }
  }

  async function fetchAccounts() {
    try {
      const res = await fetch('/api/accounts');
      const data = await res.json();
      setAccounts(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch accounts');
    }
  }

  function getAccountNumber(accountId: number): string {
    const account = accounts.find((a) => a.id === accountId);
    return account ? account.account_number : `Account #${accountId}`;
  }

  function formatTransactionId(id: number): string {
    return `TR${String(id).padStart(10, '0')}`;
  }

  function openModal(transaction?: Transaction) {
    if (transaction) {
      setEditingTransaction(transaction);
      setFormData({
        account_id: transaction.account_id.toString(),
        transaction_type: transaction.transaction_type,
        amount: transaction.amount.toString(),
        description: transaction.description || '',
        status: transaction.status,
      });
    } else {
      setEditingTransaction(null);
      setFormData({
        account_id: '',
        transaction_type: 'DEPOSIT',
        amount: '',
        description: '',
        status: 'PENDING',
      });
    }
    setShowModal(true);
    setError('');
    setSuccess('');
  }

  function closeModal() {
    setShowModal(false);
    setEditingTransaction(null);
    setError('');
    setSuccess('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      if (editingTransaction) {
        const res = await fetch('/api/transactions', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingTransaction.id,
            transaction_type: formData.transaction_type,
            amount: parseFloat(formData.amount),
            description: formData.description || null,
            status: formData.status,
          }),
        });

        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || 'Failed to update transaction');
        }

        setSuccess('Transaction updated successfully');
        toast.success('Transaction updated successfully');
      } else {
        const res = await fetch('/api/transactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            account_id: parseInt(formData.account_id),
            transaction_type: formData.transaction_type,
            amount: parseFloat(formData.amount),
            description: formData.description || null,
            status: formData.status,
          }),
        });

        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || 'Failed to create transaction');
        }

        setSuccess('Transaction created successfully');
        toast.success('Transaction created successfully');
      }

      setTimeout(() => {
        closeModal();
        fetchTransactions();
      }, 1000);
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm('Are you sure you want to delete this transaction?')) return;

    try {
      const res = await fetch(`/api/transactions?id=${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || 'Failed to delete transaction');
      }
      else
        toast.success('Transaction deleted successfully');
      fetchTransactions();
    } catch (err) {
      setError('Failed to delete transaction');
      toast.error('Failed to delete transaction');
    }
  }

  if (loading) {
    return (
      <div className="container">
        <div className="card">
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="header">
        <h1>Transactions</h1>
        <p>Manage financial transactions</p>
        <nav className="nav">
          <Link href="/">Home</Link>
          <Link href="/customers">Customers</Link>
          <Link href="/accounts">Accounts</Link>
          <Link href="/transactions">Transactions</Link>
        </nav>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2>Transaction List</h2>
          <button className="button button-primary" onClick={() => openModal()}>
            Add Transaction
          </button>
        </div>

        {error && <div className="error">{error}</div>}

        {transactions.length === 0 ? (
          <div className="empty-state">
            <p>No transactions found. Create your first transaction!</p>
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Account</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Description</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((transaction) => (
                <tr key={transaction.id}>
                  <td>{formatTransactionId(transaction.id)}</td>
                  <td>{getAccountNumber(transaction.account_id)}</td>
                  <td>{transaction.transaction_type}</td>
                  <td style={{ color: transaction.transaction_type === 'DEPOSIT' ? '#28a745' : '#dc3545' }}>
                    {transaction.transaction_type === 'DEPOSIT' ? '+' : '-'}
                    {Math.abs(transaction.amount).toFixed(2)}
                  </td>
                  <td>{transaction.description || '-'}</td>
                  <td>{new Date(transaction.transaction_date).toLocaleString()}</td>
                  <td>
                    <span
                      style={{
                        padding: '0.25rem 0.5rem',
                        borderRadius: '4px',
                        fontSize: '0.875rem',
                        backgroundColor:
                          transaction.status === 'COMPLETED'
                            ? '#d4edda'
                            : transaction.status === 'FAILED'
                            ? '#f8d7da'
                            : '#fff3cd',
                        color:
                          transaction.status === 'COMPLETED'
                            ? '#155724'
                            : transaction.status === 'FAILED'
                            ? '#721c24'
                            : '#856404',
                      }}
                    >
                      {transaction.status}
                    </span>
                  </td>
                  <td>
                    <div className="actions">
                      <button className="button button-secondary" onClick={() => openModal(transaction)}>
                        Edit
                      </button>
                      <button className="button button-danger" onClick={() => handleDelete(transaction.id)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <div className="modal" onClick={closeModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingTransaction ? 'Edit Transaction' : 'Add Transaction'}</h2>
              <button className="close-button" onClick={closeModal}>
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {editingTransaction && (
                <>
                  <div className="form-group">
                    <label>Transaction ID</label>
                    <input
                      type="text"
                      value={formatTransactionId(editingTransaction.id)}
                      disabled
                      style={{ backgroundColor: '#f5f5f5', cursor: 'not-allowed' }}
                    />
                  </div>

                  <div className="form-group">
                    <label>Account</label>
                    <input
                      type="text"
                      value={getAccountNumber(editingTransaction.account_id)}
                      disabled
                      style={{ backgroundColor: '#f5f5f5', cursor: 'not-allowed' }}
                    />
                  </div>
                </>
              )}

              {!editingTransaction && (
                <div className="form-group">
                  <label>Account *</label>
                  <select
                    value={formData.account_id}
                    onChange={(e) => setFormData({ ...formData, account_id: e.target.value })}
                    required
                  >
                    <option value="">Select an account</option>
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.account_number}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-group">
                <label>Transaction Type *</label>
                <select
                  value={formData.transaction_type}
                  onChange={(e) => setFormData({ ...formData, transaction_type: e.target.value })}
                  required
                >
                  <option value="DEPOSIT">Deposit</option>
                  <option value="WITHDRAWAL">Withdrawal</option>
                  <option value="TRANSFER">Transfer</option>
                </select>
              </div>

              <div className="form-group">
                <label>Amount *</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Status *</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  required
                >
                  <option value="PENDING">Pending</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="FAILED">Failed</option>
                </select>
              </div>

              {error && <div className="error">{error}</div>}
              {success && <div className="success">{success}</div>}

              <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" className="button button-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary">
                  {editingTransaction ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}