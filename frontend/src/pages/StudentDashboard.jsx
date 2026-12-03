import React, { useState, useEffect, useCallback } from 'react';
import API from '../api';
import { useAuth } from '../context/AuthContext';
import { CheckCircle2, XCircle, Send, Search, Link as LinkIcon, ChevronLeft, ChevronRight } from 'lucide-react';

export default function StudentDashboard() {
  const { user, updateUser } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [search, setSearch] = useState('');
  const [roleType, setRoleType] = useState('All');
  const [minPackage, setMinPackage] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [resumeUrl, setResumeUrl] = useState(user?.resumeUrl || '');
  const [savingResume, setSavingResume] = useState(false);

  const fetchJobsAndApps = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '4',
      });
      if (search) params.append('search', search);
      if (roleType !== 'All') params.append('roleType', roleType);
      if (minPackage) params.append('minPackage', minPackage);

      const [jobsRes, appsRes] = await Promise.all([
        API.get(`/jobs?${params.toString()}`),
        API.get('/applications/my'),
      ]);
      setJobs(jobsRes.data.jobs || []);
      setTotalPages(jobsRes.data.pages || 1);
      setApplications(appsRes.data.applications || []);
    } catch (err) {
      console.error('Error loading student portal:', err);
    }
  }, [page, search, roleType, minPackage]);

  useEffect(() => {
    fetchJobsAndApps();
  }, [fetchJobsAndApps]);

  const checkEligible = (job) => {
    const reasons = [];
    const elig = job.eligibility || {};
    if ((user?.cgpa ?? 0) < elig.minCgpa) reasons.push(`Min ${elig.minCgpa} CGPA required`);
    if ((user?.activeBacklogs ?? 0) > elig.maxBacklogs) reasons.push(`Max ${elig.maxBacklogs} backlogs allowed`);
    if (elig.allowedBranches?.length > 0 && !elig.allowedBranches.includes(user?.branch)) {
      reasons.push(`Allowed: ${elig.allowedBranches.join(', ')}`);
    }
    if (elig.graduationYear && Number(user?.graduationYear) !== Number(elig.graduationYear)) {
      reasons.push(`Batch ${elig.graduationYear} only`);
    }
    return { ok: reasons.length === 0, reasons };
  };

  const handleSaveResume = async () => {
    setSavingResume(true);
    try {
      const res = await API.put('/auth/profile', { resumeUrl });
      updateUser(res.data.user);
    } catch (err) {
      alert('Failed to update resume URL');
    } finally {
      setSavingResume(false);
    }
  };

  const handleApply = async (jobId) => {
    try {
      await API.post(`/applications/apply/${jobId}`, { resumeUrl });
      fetchJobsAndApps();
    } catch (err) {
      alert(err.response?.data?.message || 'Application failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Student Profile & Stored Resume Link */}
      <div className="bg-[#131722] border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white">{user?.name} ({user?.rollNumber || 'Student'})</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Branch: <span className="text-white font-medium">{user?.branch}</span> • CGPA:{' '}
            <span className="text-emerald-400 font-medium">{user?.cgpa}</span> • Backlogs:{' '}
            <span className="text-white font-medium">{user?.activeBacklogs}</span> • Batch:{' '}
            <span className="text-white font-medium">{user?.graduationYear}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <LinkIcon className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="url"
              value={resumeUrl}
              onChange={(e) => setResumeUrl(e.target.value)}
              placeholder="https://drive.google.com/your-resume.pdf"
              className="w-full bg-[#1A1F2E] border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white"
            />
          </div>
          <button
            onClick={handleSaveResume}
            disabled={savingResume}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
          >
            {savingResume ? 'Saving...' : 'Save Resume'}
          </button>
        </div>
      </div>

      {/* Server-Side Search & Filter Bar */}
      <div className="bg-[#131722] border border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by role, company, or skill..."
            className="w-full bg-[#1A1F2E] border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm text-white"
          />
        </div>
        <select
          value={roleType}
          onChange={(e) => {
            setPage(1);
            setRoleType(e.target.value);
          }}
          className="bg-[#1A1F2E] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
        >
          <option value="All">All Role Types</option>
          <option value="Full-Time">Full-Time</option>
          <option value="Internship">Internship</option>
        </select>
        <input
          type="number"
          min="0"
          step="1"
          value={minPackage}
          onChange={(e) => {
            setPage(1);
            setMinPackage(e.target.value);
          }}
          placeholder="Min Package (LPA)"
          className="bg-[#1A1F2E] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
        />
      </div>

      {/* Eligible Drives Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {jobs.map((job) => {
          const { ok, reasons } = checkEligible(job);
          const appliedApp = applications.find((a) => a.job?._id === job._id);

          return (
            <div key={job._id} className="bg-[#131722] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-white">{job.title}</h3>
                    <p className="text-sm text-blue-400 font-medium">{job.company} • {job.roleType}</p>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 shrink-0">
                    {job.packageLPA} LPA
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-3">
                  Criteria: Min {job.eligibility?.minCgpa} CGPA • Max {job.eligibility?.maxBacklogs} Backlogs • Batch {job.eligibility?.graduationYear} • Branches: {job.eligibility?.allowedBranches?.join(', ')}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between gap-2">
                {ok ? (
                  <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
                    <CheckCircle2 className="w-4 h-4" /> Eligible
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-xs text-rose-400 font-medium">
                    <XCircle className="w-4 h-4" /> {reasons[0]}
                  </span>
                )}

                {appliedApp ? (
                  <span className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                    Status: {appliedApp.status}
                  </span>
                ) : (
                  <button
                    disabled={!ok}
                    onClick={() => handleApply(job._id)}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition ${
                      ok
                        ? 'bg-blue-600 hover:bg-blue-500 text-white'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" /> Quick Apply
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination Controls */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>Page {page} of {totalPages}</span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-lg bg-[#131722] border border-slate-800 disabled:opacity-40 flex items-center gap-1"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Previous
          </button>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-1.5 rounded-lg bg-[#131722] border border-slate-800 disabled:opacity-40 flex items-center gap-1"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
