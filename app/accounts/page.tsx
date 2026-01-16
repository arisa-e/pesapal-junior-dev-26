'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';

interface Account {
  id: number;
  customer_id: number;
  account_number: string;
  account_type: string;
  balance: number;
  currency: string;
  created_at?: string;
}

interface Customer {
  id: number;
  first_name: string;
  last_name: string;
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [formData, setFormData] = useState({
    customer_id: '',
    account_type: 'CHECKING',
    balance: '',
    currency: 'USD',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchAccounts();
    fetchCustomers();
  }, []);

  async function fetchAccounts() {
    try {
      const res = await fetch('/api/accounts');
      const data = await res.json();
      setAccounts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError('Failed to fetch accounts');
    } finally {
      setLoading(false);
    }
  }

  async function fetchCustomers() {
    try {
      const res = await fetch('/api/customers');
      const data = await res.json();
      setCustomers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch customers');
    }
  }

  function getCustomerName(customerId: number): string {
    const customer = customers.find((c) => c.id === customerId);
    return customer ? `${customer.first_name} ${customer.last_name}` : `Customer #${customerId}`;
  }

  function openModal(account?: Account) {
    if (account) {
      setEditingAccount(account);
      setFormData({
        customer_id: account.customer_id.toString(),
        account_type: account.account_type,
        balance: account.balance.toString(),
        currency: account.currency,
      });
    } else {
      setEditingAccount(null);
      setFormData({
        customer_id: '',
        account_type: 'CHECKING',
        balance: '',
        currency: 'USD',
      });
    }
    setShowModal(true);
    setError('');
    setSuccess('');
  }

  function closeModal() {
    setShowModal(false);
    setEditingAccount(null);
    setError('');
    setSuccess('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      if (editingAccount) {
        const res = await fetch('/api/accounts', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingAccount.id,
            account_type: formData.account_type,
            balance: parseFloat(formData.balance),
            currency: formData.currency,
          }),
        });

        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || 'Failed to update account');
        }
        toast.success('Account updated successfully');
        setSuccess('Account updated successfully');
      } else {
        const res = await fetch('/api/accounts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customer_id: parseInt(formData.customer_id),
            account_type: formData.account_type,
            balance: parseFloat(formData.balance),
            currency: formData.currency,
          }),
        });

        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || 'Failed to create account');
        }

        setSuccess('Account created successfully');
        toast.success('Account created successfully');
      }

      setTimeout(() => {
        closeModal();
        fetchAccounts();
      }, 1000);
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm('Are you sure you want to delete this account?')) return;

    try {
      const res = await fetch(`/api/accounts?id=${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || 'Failed to delete account');
      }
      else
        toast.success('Account deleted successfully');
      fetchAccounts();
    } catch (err) {
      setError('Failed to delete account');
      toast.error('Failed to delete account');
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
        <h1>Accounts</h1>
        <p>Manage customer accounts</p>
        <nav className="nav">
          <Link href="/">Home</Link>
          <Link href="/customers">Customers</Link>
          <Link href="/accounts">Accounts</Link>
          <Link href="/transactions">Transactions</Link>
        </nav>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2>Account List</h2>
          <button className="button button-primary" onClick={() => openModal()}>
            Add Account
          </button>
        </div>

        {error && <div className="error">{error}</div>}

        {accounts.length === 0 ? (
          <div className="empty-state">
            <p>No accounts found. Create your first account!</p>
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Customer</th>
                <th>Account Number</th>
                <th>Type</th>
                <th>Balance</th>
                <th>Currency</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => (
                <tr key={account.id}>
                  <td>{account.id}</td>
                  <td>{getCustomerName(account.customer_id)}</td>
                  <td>{account.account_number}</td>
                  <td>{account.account_type}</td>
                  <td>{account.balance.toFixed(2)}</td>
                  <td>{account.currency}</td>
                  <td>
                    <div className="actions">
                      <button className="button button-secondary" onClick={() => openModal(account)}>
                        Edit
                      </button>
                      <button className="button button-danger" onClick={() => handleDelete(account.id)}>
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
              <h2>{editingAccount ? 'Edit Account' : 'Add Account'}</h2>
              <button className="close-button" onClick={closeModal}>
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {editingAccount && (
                <>
                  <div className="form-group">
                    <label>ID</label>
                    <input
                      type="number"
                      value={editingAccount.id}
                      disabled
                      style={{ backgroundColor: '#f5f5f5', cursor: 'not-allowed' }}
                    />
                  </div>

                  <div className="form-group">
                    <label>Account Number</label>
                    <input
                      type="text"
                      value={editingAccount.account_number}
                      disabled
                      style={{ backgroundColor: '#f5f5f5', cursor: 'not-allowed' }}
                    />
                  </div>

                  <div className="form-group">
                    <label>Customer</label>
                    <input
                      type="text"
                      value={getCustomerName(editingAccount.customer_id)}
                      disabled
                      style={{ backgroundColor: '#f5f5f5', cursor: 'not-allowed' }}
                    />
                  </div>
                </>
              )}

              {!editingAccount && (
                <div className="form-group">
                  <label>Customer *</label>
                  <select
                    value={formData.customer_id}
                    onChange={(e) => setFormData({ ...formData, customer_id: e.target.value })}
                    required
                  >
                    <option value="">Select a customer</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.first_name} {customer.last_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-group">
                <label>Account Type *</label>
                <select
                  value={formData.account_type}
                  onChange={(e) => setFormData({ ...formData, account_type: e.target.value })}
                  required
                >
                  <option value="CHECKING">Checking</option>
                  <option value="SAVINGS">Savings</option>
                  <option value="BUSINESS">Business</option>
                </select>
              </div>

              <div className="form-group">
                <label>Balance *</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.balance}
                  onChange={(e) => setFormData({ ...formData, balance: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>Currency *</label>
                <select
                  value={formData.currency}
                  onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                  required
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                </select>
              </div>

              {error && <div className="error">{error}</div>}
              {success && <div className="success">{success}</div>}

              <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" className="button button-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary">
                  {editingAccount ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}