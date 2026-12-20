import React, { useState } from 'react';
import { ArrowRight, Lock, Orbit, ShieldCheck } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  {
    code: 'CLR-01',
    role: 'RESEARCHER',
    name: 'Meera Krishnan',
    email: 'researcher@basixeratech.demo',
    permissions: 'Create leads, import CSVs, log notes, advance New & Researching stages',
    accent: 'border-l-4 border-l-[#2E5A88]',
  },
  {
    code: 'CLR-02',
    role: 'REVIEWER',
    name: 'Karthik Nair',
    email: 'reviewer@basixeratech.demo',
    permissions: 'Verify or flag leads, manage all 7 pipeline stages, archive and restore',
    accent: 'border-l-4 border-l-[#4B7465]',
  },
  {
    code: 'CLR-03',
    role: 'ADMIN',
    name: 'Ananya Rao',
    email: 'admin@basixeratech.demo',
    permissions: 'Manage user roles, verification and service categories',
    accent: 'border-l-4 border-l-[#B8732A]',
  },
];

export function LoginPage() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState('reviewer@basixeratech.demo');
  const [password, setPassword] = useState('LeadScope2026!');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('LeadScope2026!');
    setError(null);
  };

  return <div className="signin">
<div><b className="text-2xl font-bold">LeadScope</b><img src="/Plane.svg" alt=""/><h1>Lead pipeline</h1><p>Track a lead from first research to follow-up.</p>
<h3 className="mt-8 font-bold">Choose a demo role</h3>
{DEMO_ACCOUNTS.map(d=><button key={d.email} onClick={()=>quickFill(d.email)} aria-pressed={email===d.email}><b>{d.role}</b><br/>{d.permissions}</button>)}</div>
<form onSubmit={handleSubmit}><h2>Sign in</h2><p>Use fictional business data only in this shared demo.</p><label>Email<input required type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>{error&&<p role="alert">{error}</p>}<button disabled={submitting}>{submitting?'Signing in…':'Open workspace →'}</button></form>
</div>
}
