import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthContext, AuthContextValue } from '../context/AuthContext';
import { AdminRoute } from './AdminRoute';
import { ProtectedRoute } from './ProtectedRoute';

function renderWithAuth(authValue: AuthContextValue, initialEntry = '/protected') {
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/protected" element={<div>Protected Content</div>} />
          </Route>
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<div>Admin Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

const unauthenticated: AuthContextValue = {
  user: null,
  token: null,
  isAuthenticated: false,
  login: () => {},
  updateUser: () => {},
  logout: () => {},
};

const regularUser: AuthContextValue = {
  user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' },
  token: 'tok',
  isAuthenticated: true,
  login: () => {},
  updateUser: () => {},
  logout: () => {},
};

const adminUser: AuthContextValue = {
  user: { id: 'a1', name: 'Admin', email: 'admin@example.com', role: 'admin' },
  token: 'tok',
  isAuthenticated: true,
  login: () => {},
  updateUser: () => {},
  logout: () => {},
};

describe('ProtectedRoute and AdminRoute', () => {
  it('redirects unauthenticated users from ProtectedRoute to /login', () => {
    renderWithAuth(unauthenticated, '/protected');
    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('renders ProtectedRoute content for authenticated users', () => {
    renderWithAuth(regularUser, '/protected');
    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });

  it('shows 403 Forbidden view when non-admin accesses AdminRoute', () => {
    renderWithAuth(regularUser, '/admin');
    expect(screen.getByText(/403/)).toBeInTheDocument();
    expect(screen.queryByText('Admin Content')).not.toBeInTheDocument();
  });

  it('renders AdminRoute content for admin users', () => {
    renderWithAuth(adminUser, '/admin');
    expect(screen.getByText('Admin Content')).toBeInTheDocument();
  });
});
