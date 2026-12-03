import React, { useState, useEffect } from 'react';
import API from '../api';
import { useAuth } from '../context/AuthContext';
import { PlusCircle, ArrowRight, XCircle, Edit3, Lock } from 'lucide-react';

const STAGES = ['Applied', 'Shortlisted', 'Interview Scheduled', 'Selected'];

export default function RecruiterDashboard() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingJobId, setEditingJobId] = useState(null);
  const [form, setForm] = useState({
    title: '',
    company: user?.companyName || '',
    roleType: 'Full-Time',
    packageLPA: 12,
    location: 'Bengaluru / Hybrid',
    description: 'Full-stack engineering opportunity for graduating students.',
    requiredSkills: 'React, Node.js, MongoDB',
    minCgpa: 7.5,
    maxBacklogs: 0,
    allowedBranches: 'CSE, IT, ECE',
    graduationYear: 2027,
    deadline: '2026-12-31',
  });

  const loadRecruiterData = async () => {
    try {
      const [jobsRes, appsRes] = await Promise.all([
        API.get('/jobs?limit=50'),
        API.get('/applications/all'),
      ]);
      setJobs(jobsRes.data.jobs || []);
      setApplications(appsRes.data.applications || []);
    } catch (err) {
      console.error('Error loading recruiter dashboard:', err);
    }
  };

  useEffect(() => {
    loadRecruiterData();
  }, []);

  const openCreateModal = () => {
    setEditingJobId(null);
    setForm({
      title: '',
      company: user?.companyName || '',
      roleType: 'Full-Time',
      packageLPA: 12,
      location: 'Bengaluru / Hybrid',
      description: 'Full-stack engineering opportunity for graduating students.',
      requiredSkills: 'React, Node.js, MongoDB',
      minCgpa: 7.5,
      maxBacklogs: 0,
      allowedBranches: 'CSE, IT, ECE',
      graduationYear: 2027,
      deadline: '2026-12-31',
    });
    setShowForm(true);
  };

  const openEditModal = (job) => {
    setEditingJobId(job._id);
    setForm({
      title: job.title,
      company: job.company,
      roleType: job.roleType,
      packageLPA: job.packageLPA,
      location: job.location,
      description: job.description,
      requiredSkills: (job.requiredSkills || []).join(', '),
      minCgpa: job.eligibility?.minCgpa ?? 7.0,
      maxBacklogs: job.eligibility?.maxBacklogs ?? 0,
      allowedBranches: (job.eligibility?.allowedBranches || []).join(', '),
      graduationYear: job.eligibility?.graduationYear ?? 2027,
      deadline: job.deadline ? job.deadline.slice(0, 10) : '2026-12-31',
    });
    setShowForm(true);
  };

  const handleSaveJob = async (e) => {
    e.preventDefault();
    const payload = {
      title: form.title,
      company: form.company,
      roleType: form.roleType,
      packageLPA: Number(form.packageLPA),
      location: form.location,
      description: form.description,
      requiredSkills: form.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
      eligibility: {
        minCgpa: Number(form.minCgpa),
        maxBacklogs: Number(form.maxBacklogs),
        allowedBranches: form.allowedBranches.split(',').map((b) => b.trim()).filter(Boolean),
        graduationYear: Number(form.graduationYear),
      },
      deadline: form.deadline,
    };

    try {
      if (editingJobId) {
        await API.put(`/jobs/${editingJobId}`, payload);
      } else {
        await API.post('/jobs', payload);
      }
      setShowForm(false);
      loadRecruiterData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save job drive');
    }
  };

  const handleCloseJob = async (jobId) => {
    try {
      await API.patch(`/jobs/${jobId}/status`, { status: 'Closed' });
      loadRecruiterData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to close job drive');
    }
  };

  const handleUpdateStage = async (appId, status) => {
    try {
      await API.patch(`/applications/${appId}/stage`, { status });
      loadRecruiterData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update stage');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Recruiter Drive Management & ATS Pipeline</h2>
          <p className="text-xs text-slate-400">Create, edit, or close drives and advance shortlisted applicants</p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl text-sm font-medium transition"
        >
          <PlusCircle className="w-4 h-4" /> Post New Drive
        </button>
      </div>

      {/* Create / Edit Job Modal */}
      {showForm && (
        <form onSubmit={handleSaveJob} className="bg-[#131722] border border-blue-500/30 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-white">
            {editingJobId ? 'Edit Job Drive' : 'Publish New Recruitment Drive'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Job Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="bg-[#1A1F2E] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            <input required placeholder="Company Name" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="bg-[#1A1F2E] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            <select value={form.roleType} onChange={(e) => setForm({ ...form, roleType: e.target.value })} className="bg-[#1A1F2E] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">
              <option value="Full-Time">Full-Time</option>
              <option value="Internship">Internship</option>
            </select>
            <input required type="number" step="0.5" placeholder="Package (LPA)" value={form.packageLPA} onChange={(e) => setForm({ ...form, packageLPA: e.target.value })} className="bg-[#1A1F2E] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            <input required type="number" step="0.1" placeholder="Min CGPA" value={form.minCgpa} onChange={(e) => setForm({ ...form, minCgpa: e.target.value })} className="bg-[#1A1F2E] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            <input required type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className="bg-[#1A1F2E] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl text-xs bg-slate-800 text-slate-300">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 text-white">Save Drive</button>
          </div>
        </form>
      )}

      {/* Posted Job Drives List */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {jobs.map((job) => (
          <div key={job._id} className="bg-[#131722] border border-slate-800 rounded-2xl p-4 flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start">
                <h4 className="font-bold text-white text-sm">{job.title}</h4>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">{job.status}</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">{job.company} • {job.packageLPA} LPA</p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800 flex justify-end gap-2">
              <button onClick={() => openEditModal(job)} className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200">
                <Edit3 className="w-3 h-3" /> Edit
              </button>
              {job.status !== 'Closed' && (
                <button onClick={() => handleCloseJob(job._id)} className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300">
                  <Lock className="w-3 h-3" /> Close
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Candidate Pipeline Table */}
      <div className="bg-[#131722] border border-slate-800 rounded-2xl overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-xs text-slate-400 uppercase">
              <th className="p-4">Candidate</th>
              <th className="p-4">Drive</th>
              <th className="p-4">CGPA / Branch</th>
              <th className="p-4">Stage</th>
              <th className="p-4 text-right">Pipeline Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-sm">
            {applications.map((app) => {
              const currentIdx = STAGES.indexOf(app.status);
              const nextStage = currentIdx >= 0 && currentIdx < STAGES.length - 1 ? STAGES[currentIdx + 1] : null;
              return (
                <tr key={app._id} className="hover:bg-[#1A1F2E]/50">
                  <td className="p-4">
                    <p className="font-semibold text-white">{app.student?.name}</p>
                    <a href={app.resumeUrl} target="_blank" rel="noreferrer" className="text-xs text-blue-400 hover:underline">
                      View Resume
                    </a>
                  </td>
                  <td className="p-4 text-slate-300">{app.job?.title} ({app.job?.company})</td>
                  <td className="p-4 text-slate-400">{app.student?.cgpa} CGPA • {app.student?.branch}</td>
                  <td className="p-4">
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-500/15 text-blue-400 border border-blue-500/30">
                      {app.status}
                    </span>
                  </td>
                  <td className="p-4 text-right space-x-2">
                    {nextStage && app.status !== 'Rejected' && (
                      <button
                        onClick={() => handleUpdateStage(app._id, nextStage)}
                        className="inline-flex items-center gap-1 text-xs bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg font-medium transition"
                      >
                        {nextStage} <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {app.status !== 'Selected' && app.status !== 'Rejected' && (
                      <button
                        onClick={() => handleUpdateStage(app._id, 'Rejected')}
                        className="inline-flex items-center gap-1 text-xs bg-rose-600/80 hover:bg-rose-500 text-white px-2.5 py-1.5 rounded-lg font-medium transition"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
