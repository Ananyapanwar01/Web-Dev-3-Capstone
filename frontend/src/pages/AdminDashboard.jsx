import React, { useState, useEffect } from 'react';
import API from '../api';
import {
  Users,
  CheckCircle,
  TrendingUp,
  Briefcase,
  Download,
  Check,
  Flag,
  ShieldCheck,
} from 'lucide-react';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [analytics, setAnalytics] = useState({
    kpis: { totalStudents: 0, studentsPlaced: 0, placementRate: 0, activeJobs: 0 },
    branchStats: [],
    topRecruiters: [],
  });
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const [analyticsRes, jobsRes] = await Promise.all([
        API.get('/analytics/overview'),
        API.get('/jobs?limit=50'),
      ]);
      setAnalytics(analyticsRes.data);
      setJobs(jobsRes.data.jobs || []);
    } catch (err) {
      console.error('Failed to load TPO analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleModerateDrive = async (jobId, status) => {
    try {
      await API.patch(`/jobs/${jobId}/status`, { status });
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update drive status');
    }
  };

  const exportCSV = () => {
    const rows = [
      ['Company', 'Role', 'Type', 'Package (LPA)', 'Min CGPA', 'Status'],
      ...jobs.map((j) => [
        j.company,
        j.title,
        j.roleType,
        j.packageLPA,
        j.eligibility?.minCgpa ?? 0,
        j.status,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'CampusHire_TPO_Report_2026.csv';
    a.click();
  };

  const kpiCards = [
    { label: 'TOTAL STUDENTS', value: analytics.kpis.totalStudents, icon: Users, color: 'text-blue-400', bg: 'border-blue-500/20' },
    { label: 'STUDENTS PLACED', value: analytics.kpis.studentsPlaced, icon: CheckCircle, color: 'text-emerald-400', bg: 'border-emerald-500/20' },
    { label: 'PLACEMENT RATE', value: `${analytics.kpis.placementRate}%`, icon: TrendingUp, color: 'text-amber-400', bg: 'border-amber-500/20' },
    { label: 'ACTIVE JOBS', value: analytics.kpis.activeJobs, icon: Briefcase, color: 'text-purple-400', bg: 'border-purple-500/20' },
  ];

  const underperformingBranches = analytics.branchStats.filter((b) => b.rate < 75);

  if (loading) return <div className="text-slate-400 text-sm">Loading placement cell analytics...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2 bg-[#131722] p-1 rounded-xl border border-slate-800">
          {['overview', 'drives'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium capitalize transition ${
                activeTab === tab ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab === 'overview' ? 'Analytics Overview' : `Drive Approvals (${jobs.length})`}
            </button>
          ))}
        </div>
        <button
          onClick={exportCSV}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl text-sm font-medium transition"
        >
          <Download className="w-4 h-4" /> Download Report (CSV)
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className={`p-5 rounded-2xl border ${item.bg} bg-[#131722]`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-slate-400">{item.label}</span>
                <Icon className={`w-5 h-5 ${item.color}`} />
              </div>
              <div className="mt-3 text-3xl font-bold text-white">{item.value}</div>
            </div>
          );
        })}
      </div>

      {activeTab === 'overview' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Upcoming Deadlines */}
          <div className="bg-[#131722] border border-slate-800 rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-white mb-3">Upcoming Deadlines</h3>
            <div className="space-y-3">
              {jobs.slice(0, 4).map((job) => (
                <div key={job._id} className="p-3 rounded-xl bg-[#1A1F2E] flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-white">{job.title}</p>
                    <p className="text-xs text-slate-400">{job.company} • {job.packageLPA} LPA</p>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30">
                    {new Date(job.deadline).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Top Recruiters */}
          <div className="bg-[#131722] border border-slate-800 rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-white mb-3">Top Recruiters</h3>
            <div className="space-y-3">
              {analytics.topRecruiters.map((rec) => (
                <div key={rec.company} className="p-3 rounded-xl bg-[#1A1F2E] flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-white">{rec.company}</p>
                    <p className="text-xs text-slate-400">{rec.drivesCount} Drive(s)</p>
                  </div>
                  <span className="text-xs font-semibold text-emerald-400">{rec.avgCTC} LPA Avg</span>
                </div>
              ))}
            </div>
          </div>

          {/* Needs Attention (<75% Placement) */}
          <div className="bg-[#131722] border border-slate-800 rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-white mb-3">Needs Attention (&lt;75% Placed)</h3>
            <div className="space-y-4">
              {underperformingBranches.length === 0 ? (
                <p className="text-xs text-emerald-400">All departments are above 75% placement!</p>
              ) : (
                underperformingBranches.map((d) => (
                  <div key={d.branch} className="p-3 rounded-xl bg-[#1A1F2E]">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="font-semibold text-white">{d.branch} ({d.placed}/{d.total})</span>
                      <span className="text-amber-400 font-semibold">{d.rate}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-500 rounded-full" style={{ width: `${d.rate}%` }} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Admin Drive Approval & Flagging Table */
        <div className="bg-[#131722] border border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-400" />
            <h3 className="text-sm font-semibold text-white">Recruitment Drive Governance (Approve / Flag)</h3>
          </div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 uppercase">
                <th className="p-4">Company & Role</th>
                <th className="p-4">Package</th>
                <th className="p-4">Eligibility</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Admin Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-sm">
              {jobs.map((job) => (
                <tr key={job._id} className="hover:bg-[#1A1F2E]/50">
                  <td className="p-4">
                    <p className="font-semibold text-white">{job.title}</p>
                    <p className="text-xs text-slate-400">{job.company} • {job.roleType}</p>
                  </td>
                  <td className="p-4 text-emerald-400 font-semibold">{job.packageLPA} LPA</td>
                  <td className="p-4 text-xs text-slate-300">
                    CGPA ≥ {job.eligibility?.minCgpa} • Batch {job.eligibility?.graduationYear}
                  </td>
                  <td className="p-4">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      job.status === 'Active'
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : job.status === 'Flagged'
                        ? 'bg-rose-500/15 text-rose-400'
                        : 'bg-amber-500/15 text-amber-400'
                    }`}>
                      {job.status}
                    </span>
                  </td>
                  <td className="p-4 text-right space-x-2">
                    <button
                      onClick={() => handleModerateDrive(job._id, 'Active')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      onClick={() => handleModerateDrive(job._id, 'Flagged')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-600/80 hover:bg-rose-500 text-white"
                    >
                      <Flag className="w-3.5 h-3.5" /> Flag
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
