import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { GraduationCap, Lock, Mail, User, Building2 } from 'lucide-react';

export default function LoginPage() {
  const [isRegister, setIsRegister] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: 'admin@campushire.edu',
    password: 'Password@123',
    role: 'student',
    rollNumber: '',
    branch: 'CSE',
    cgpa: 8.5,
    activeBacklogs: 0,
    graduationYear: 2027,
    skills: 'React, Node.js, MongoDB',
    resumeUrl: 'https://drive.google.com/resume.pdf',
    companyName: '',
  });

  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const authenticatedUser = isRegister
        ? await register(form)
        : await login(form.email, form.password);
      navigate(`/${authenticatedUser.role}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed. Ensure backend server is running.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (email) => {
    setIsRegister(false);
    setForm((prev) => ({ ...prev, email, password: 'Password@123' }));
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-[#131722] border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-6">
        <div className="text-center">
          <div className="inline-flex p-3 rounded-2xl bg-blue-600/20 border border-blue-500/30 mb-3">
            <GraduationCap className="w-7 h-7 text-blue-400" />
          </div>
          <h2 className="text-xl font-bold text-white">
            {isRegister ? 'Create CampusHire Account' : 'Sign In to CampusHire 2.0'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Role-Based Access Control (Student • Recruiter • Placement Cell Admin)
          </p>
        </div>

        {/* One-Click Seed Credential Presets */}
        {!isRegister && (
          <div className="bg-[#1A1F2E] border border-slate-700/60 rounded-xl p-3">
            <p className="text-[11px] font-semibold text-slate-400 uppercase mb-2">Seeded Demo Accounts</p>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={() => quickFill('admin@campushire.edu')} className="text-xs py-1.5 px-2 rounded-lg bg-blue-600/20 text-blue-300 hover:bg-blue-600/30">
                Admin TPO
              </button>
              <button type="button" onClick={() => quickFill('ananya.cse@campushire.edu')} className="text-xs py-1.5 px-2 rounded-lg bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30">
                Student
              </button>
              <button type="button" onClick={() => quickFill('hr@google.com')} className="text-xs py-1.5 px-2 rounded-lg bg-purple-600/20 text-purple-300 hover:bg-purple-600/30">
                Recruiter
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ananya Panwar"
                    className="w-full bg-[#1A1F2E] border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Account Role</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="w-full bg-[#1A1F2E] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                >
                  <option value="student">Student</option>
                  <option value="recruiter">Recruiter (HR)</option>
                  <option value="admin">Placement Cell Admin (TPO)</option>
                </select>
              </div>

              {form.role === 'student' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Branch</label>
                    <select
                      value={form.branch}
                      onChange={(e) => setForm({ ...form, branch: e.target.value })}
                      className="w-full bg-[#1A1F2E] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      {['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL'].map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">CGPA</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="10"
                      value={form.cgpa}
                      onChange={(e) => setForm({ ...form, cgpa: e.target.value })}
                      className="w-full bg-[#1A1F2E] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Active Backlogs</label>
                    <input
                      type="number"
                      min="0"
                      value={form.activeBacklogs}
                      onChange={(e) => setForm({ ...form, activeBacklogs: e.target.value })}
                      className="w-full bg-[#1A1F2E] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Graduation Year</label>
                    <input
                      type="number"
                      value={form.graduationYear}
                      onChange={(e) => setForm({ ...form, graduationYear: e.target.value })}
                      className="w-full bg-[#1A1F2E] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>
              )}

              {form.role === 'recruiter' && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Company Name</label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      required
                      type="text"
                      value={form.companyName}
                      onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                      placeholder="Google India"
                      className="w-full bg-[#1A1F2E] border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1">University / Corporate Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full bg-[#1A1F2E] border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                required
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full bg-[#1A1F2E] border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white py-2.5 rounded-xl text-sm font-semibold transition"
          >
            {submitting ? 'Authenticating...' : isRegister ? 'Register Account' : 'Sign In'}
          </button>
        </form>

        <div className="text-center">
          <button
            type="button"
            onClick={() => setIsRegister(!isRegister)}
            className="text-xs text-blue-400 hover:underline"
          >
            {isRegister ? 'Already have an account? Sign In' : 'Need a new account? Register'}
          </button>
        </div>
      </div>
    </div>
  );
}
