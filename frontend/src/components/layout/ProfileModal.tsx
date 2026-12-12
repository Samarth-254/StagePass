import React, { useEffect, useState } from 'react';
import { authApi } from '../../api/authApi';
import { ApiClientError } from '../../api/httpClient';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen && user) {
      setName(user.name);
      setError(null);
    }
  }, [isOpen, user]);

  if (!user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      setError('Name must be between 2 and 100 characters.');
      return;
    }

    if (trimmed === user.name) {
      onClose();
      return;
    }

    setIsSaving(true);
    try {
      const res = await authApi.updateProfile(trimmed);
      updateUser(res.user);
      showToast('Profile updated.', 'success');
      onClose();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Your Profile" maxWidthClass="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-600 font-display text-lg font-extrabold text-white">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-slate-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <Badge variant={user.role === 'admin' ? 'rose' : 'slate'}>
            {user.role === 'admin' ? 'Admin' : 'Member'}
          </Badge>
        </div>

        <Input
          label="Full name"
          type="text"
          value={name}
          disabled={isSaving}
          onChange={(e) => setName(e.target.value)}
          error={error ?? undefined}
        />

        <div className="space-y-1.5">
          <label htmlFor="profile-email" className="block text-xs font-semibold text-slate-700">
            Email address
          </label>
          <input
            id="profile-email"
            type="email"
            value={user.email}
            disabled
            readOnly
            className="block w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
          />
          <p className="text-[11px] text-slate-400">
            Email address is locked and cannot be changed.
          </p>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSaving}>
            Save changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
