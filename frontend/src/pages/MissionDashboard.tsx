import React, { useState, useEffect, useRef } from 'react';
import { Sidebar } from '../components/layout/Sidebar';
import { apiRequest } from '../lib/api';
import { Button } from '../components/ui/button';
import { 
  Play, Terminal, HelpCircle, CheckCircle, AlertCircle, 
  RefreshCw, Plus, X, Cpu, Layers, FileText, Database, 
  Download, Check, ThumbsUp, ShieldAlert, Award, Clock
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface MissionStep {
  id: string;
  title: string;
  description: string;
  type: string;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'WAITING_APPROVAL';
  output?: string | null;
}

interface MissionArtifact {
  id: string;
  name: string;
  fileType: string;
  filePath: string;
  fileSize: number;
}

interface MissionLog {
  id: string;
  level: string;
  message: string;
  createdAt: string;
}

interface ApprovalRequest {
  id: string;
  stepId: string;
  title: string;
  description: string;
  status: string;
}

interface Mission {
  id: string;
  name: string;
  goal: string;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'PAUSED';
  steps: MissionStep[];
  artifacts: MissionArtifact[];
  logs?: MissionLog[];
  approvals?: ApprovalRequest[];
}

export const MissionDashboard: React.FC = () => {
  const [missions, setMissions] = useState<Mission[]>([]);
  const [selectedMission, setSelectedMission] = useState<Mission | null>(null);
  
  // Creation States
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);
  const [newMissionName, setNewMissionName] = useState('');
  const [newMissionGoal, setNewMissionGoal] = useState('');

  // Running Execution States
  const [activeMissionsDetails, setActiveMissionsDetails] = useState<Mission | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [liveLogs, setLiveLogs] = useState<string[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<ApprovalRequest[]>([]);

  const logsEndRef = useRef<HTMLDivElement>(null);

  const loadMissions = async () => {
    try {
      const res = await apiRequest('/missions');
      if (res && res.status === 'success') {
        setMissions(res.data.missions);
        if (res.data.missions.length > 0 && !selectedMission) {
          setSelectedMission(res.data.missions[0]);
        }
      }
    } catch (e) {
      console.error('Failed to load missions list:', e);
    }
  };

  const loadMissionDetails = async (id: string) => {
    try {
      const res = await apiRequest(`/missions/${id}`);
      if (res && res.status === 'success') {
        setActiveMissionsDetails(res.data.mission);
        setPendingApprovals(res.data.mission.approvals || []);
        if (res.data.mission.logs) {
          setLiveLogs(res.data.mission.logs.map((l: any) => `[${l.level}]: ${l.message}`));
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadMissions();
  }, []);

  useEffect(() => {
    if (selectedMission) {
      loadMissionDetails(selectedMission.id);
    }
  }, [selectedMission]);

  useEffect(() => {
    if (selectedMission && selectedMission.status === 'RUNNING') {
      const token = localStorage.getItem('token');
      const eventSource = new EventSource(
        `http://localhost:5000/api/v1/missions/${selectedMission.id}/stream?token=${token}`
      );

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event === 'status') {
            setSelectedMission(prev => prev ? { ...prev, status: data.status } : null);
          } else if (data.event === 'log') {
            setLiveLogs(prev => [...prev, `[${data.level}]: ${data.message}`]);
          } else if (data.event === 'waiting_approval') {
            loadMissionDetails(selectedMission.id);
          } else if (data.event === 'done') {
            loadMissions();
            loadMissionDetails(selectedMission.id);
            eventSource.close();
          }
        } catch (e) {
          console.error(e);
        }
      };

      return () => {
        eventSource.close();
      };
    }
  }, [selectedMission?.id, selectedMission?.status]);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [liveLogs]);

  const handleCreateMission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMissionName || !newMissionGoal) return;

    try {
      const res = await apiRequest('/missions', {
        method: 'POST',
        body: JSON.stringify({ name: newMissionName, goal: newMissionGoal }),
      });

      if (res && res.status === 'success') {
        setNewMissionName('');
        setNewMissionGoal('');
        setIsCreatorOpen(false);
        await loadMissions();
        if (res.data.mission) {
          setSelectedMission(res.data.mission);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleApprovalAction = async (approvalId: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      const res = await apiRequest(`/missions/approval/${approvalId}`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      if (res && res.status === 'success') {
        if (selectedMission) {
          await loadMissionDetails(selectedMission.id);
          await loadMissions();
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDownload = async (artifactId: string, filename: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/v1/missions/artifacts/${artifactId}/download`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
    } catch (e) {
      console.error('Artifact download failed:', e);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <span className="text-[10px] text-green-400 font-semibold bg-green-500/10 px-2 py-0.5 rounded-full flex items-center gap-1"><CheckCircle className="h-3 w-3" /> Completed</span>;
      case 'FAILED':
        return <span className="text-[10px] text-red-400 font-semibold bg-red-500/10 px-2 py-0.5 rounded-full flex items-center gap-1"><AlertCircle className="h-3 w-3" /> Failed</span>;
      case 'RUNNING':
        return <span className="text-[10px] text-violet-400 font-semibold bg-violet-500/10 px-2 py-0.5 rounded-full flex items-center gap-1 animate-pulse"><RefreshCw className="h-3 w-3 animate-spin" /> Executing...</span>;
      case 'PAUSED':
        return <span className="text-[10px] text-amber-400 font-semibold bg-amber-500/10 px-2 py-0.5 rounded-full flex items-center gap-1"><Clock className="h-3 w-3" /> Paused</span>;
      default:
        return <span className="text-[10px] text-slate-400 font-semibold bg-slate-500/10 px-2 py-0.5 rounded-full flex items-center gap-1"><HelpCircle className="h-3 w-3" /> {status}</span>;
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#030014]">
      {/* Sidebar Navigation */}
      <Sidebar
        activeChatId={null}
        setActiveChatId={() => {}}
        chats={[]}
        setChats={() => {}}
        isLoadingChats={false}
      />

      {/* Main Workspace Grid */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Left Sub-Sidebar: Active Missions */}
        <aside className="w-80 h-full border-r border-slate-800/40 glass-panel flex flex-col justify-between select-none">
          <div>
            <div className="p-4 border-b border-slate-800/40 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-slate-400 uppercase">Missions List</span>
              <button
                onClick={() => setIsCreatorOpen(true)}
                className="p-1.5 text-slate-500 hover:text-slate-200 hover:bg-white/5 rounded-lg transition"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-3 space-y-2 max-h-[80vh]">
              {missions.map((m) => {
                const isSelected = selectedMission?.id === m.id;
                return (
                  <div
                    key={m.id}
                    onClick={() => {
                      setSelectedMission(m);
                      setLiveLogs([]);
                    }}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-all duration-200 ${
                      isSelected
                        ? 'bg-violet-600/5 border-violet-500/40 text-violet-300'
                        : 'glass-panel border-slate-800/80 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-200 truncate max-w-[140px]">{m.name}</span>
                      {getStatusBadge(m.status)}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-2 leading-relaxed line-clamp-2">
                      {m.goal}
                    </p>
                  </div>
                );
              })}

              {missions.length === 0 && (
                <div className="text-center py-12 text-xs text-slate-500">
                  No active missions found. Click + to hire an AI Employee.
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Center Panel */}
        <main className="flex-1 flex flex-col overflow-hidden bg-[#030014]/60 relative">
          <div className="glow-orb glow-orb-primary"></div>
          <div className="glow-orb glow-orb-secondary"></div>

          {/* Header */}
          <header className="glass-panel border-b border-slate-800/40 px-6 py-4 flex items-center justify-between z-10">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-violet-400" />
              <h2 className="text-xs font-bold tracking-wider text-slate-300 uppercase">
                Mission Control Panel {selectedMission && `- "${selectedMission.name}"`}
              </h2>
            </div>
            {selectedMission && getStatusBadge(selectedMission.status)}
          </header>

          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6 z-10">
            {selectedMission && activeMissionsDetails ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* Left Side: Goal details, steps timeline and approvals */}
                <div className="space-y-6">
                  {/* Goal card */}
                  <div className="glass-panel border-slate-800/80 rounded-xl p-4 space-y-2">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Mission Objective</span>
                    <p className="text-xs text-slate-300 leading-relaxed">{activeMissionsDetails.goal}</p>
                  </div>

                  {/* Approval gates */}
                  {pendingApprovals.length > 0 && (
                    <div className="bg-amber-500/5 border border-amber-500/30 rounded-xl p-4 space-y-3 animate-pulse">
                      <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
                        <ShieldAlert className="h-4 w-4" /> Human Action Gates Required
                      </div>
                      {pendingApprovals.map((app) => (
                        <div key={app.id} className="space-y-2.5 bg-black/35 p-3 rounded-lg border border-amber-500/10">
                          <span className="text-xs font-bold text-slate-200">{app.title}</span>
                          <p className="text-[11px] text-slate-400">{app.description}</p>
                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              onClick={() => handleApprovalAction(app.id, 'REJECTED')}
                              className="px-3 py-1 border border-red-500/20 bg-red-500/5 hover:bg-red-500/15 rounded text-[10px] font-bold text-red-400 transition"
                            >
                              Reject & Cancel
                            </button>
                            <button
                              onClick={() => handleApprovalAction(app.id, 'APPROVED')}
                              className="px-3 py-1 border border-green-500/20 bg-green-500/10 hover:bg-green-500/20 rounded text-[10px] font-bold text-green-400 flex items-center gap-1 transition"
                            >
                              <ThumbsUp className="h-3 w-3" /> Approve Execution
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Steps Timeline */}
                  <div className="space-y-4">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Decomposed Task Timeline</span>
                    <div className="space-y-3">
                      {activeMissionsDetails.steps.map((step, idx) => (
                        <div 
                          key={step.id} 
                          className={`glass-panel border-slate-800/80 rounded-xl p-4 space-y-2 transition duration-200 hover:border-slate-700/80 ${step.status === 'RUNNING' ? 'border-violet-500/30 bg-violet-600/5' : ''}`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-violet-400">Step {idx + 1}: {step.title}</span>
                            <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded ${step.status === 'COMPLETED' ? 'bg-green-500/10 text-green-400' : step.status === 'RUNNING' ? 'bg-violet-500/10 text-violet-400 animate-pulse' : step.status === 'WAITING_APPROVAL' ? 'bg-amber-500/10 text-amber-400' : 'bg-white/5 text-slate-400'}`}>{step.status}</span>
                          </div>
                          <p className="text-[11px] text-slate-400 leading-relaxed">{step.description}</p>
                          {step.output && (
                            <details className="mt-2 border-t border-slate-800/40 pt-2">
                              <summary className="text-[9px] font-bold text-slate-500 cursor-pointer select-none">View step output findings</summary>
                              <div className="mt-1 bg-black/20 p-2.5 rounded text-[10px] text-slate-300 font-mono overflow-x-auto max-h-40 whitespace-pre-wrap">
                                {step.output}
                              </div>
                            </details>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Side: Artifacts list & telemetry logs */}
                <div className="space-y-6">
                  {/* Artifacts deliverable list */}
                  <div className="space-y-3">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Generated Deliverables</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeMissionsDetails.artifacts.map((art) => (
                        <div key={art.id} className="glass-panel border-slate-800 rounded-xl p-3.5 flex flex-col justify-between h-28 group transition hover:border-slate-700/80">
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] font-bold bg-violet-500/10 text-violet-400 border border-violet-500/20 px-2 py-0.5 rounded uppercase">{art.fileType}</span>
                              <span className="text-[9px] text-slate-500">{(art.fileSize / 1024).toFixed(1)} KB</span>
                            </div>
                            <span className="text-xs font-bold text-slate-200 mt-2 block truncate max-w-[160px]">{art.name}</span>
                          </div>
                          <div className="flex justify-end border-t border-slate-800/40 pt-2">
                            <button
                              onClick={() => handleDownload(art.id, art.name)}
                              className="text-[10px] font-bold text-violet-400 hover:text-violet-300 flex items-center gap-1 transition"
                            >
                              <Download className="h-3 w-3" /> Download
                            </button>
                          </div>
                        </div>
                      ))}

                      {activeMissionsDetails.artifacts.length === 0 && (
                        <div className="col-span-2 text-center py-8 border border-dashed border-slate-800 rounded-xl text-xs text-slate-500">
                          Artifact outputs will be compiled once steps finish.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Logs terminal */}
                  <div className="glass-panel border-slate-800 rounded-2xl flex flex-col justify-between overflow-hidden h-[45vh]">
                    <div className="bg-slate-950/60 px-4 py-2 flex items-center border-b border-slate-800/40">
                      <Terminal className="h-3.5 w-3.5 text-violet-400 mr-2" />
                      <span className="text-[10px] font-bold text-slate-400 font-mono">mission_agent_logs.log</span>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 font-mono text-[9px] text-slate-400 bg-black/30 space-y-1.5">
                      {liveLogs.map((log, idx) => (
                        <div key={idx} className="whitespace-pre-wrap leading-relaxed">{log}</div>
                      ))}
                      <div ref={logsEndRef} />
                    </div>
                  </div>
                </div>

              </div>
            ) : (
              <div className="max-w-2xl mx-auto mt-20 text-center space-y-6">
                <div className="h-16 w-16 mx-auto rounded-2xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center text-3xl shadow-lg">
                  💼
                </div>
                <h3 className="text-lg font-bold text-slate-200">Autonomous Employee Panel</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Hire an AI Employee to take complete charge of a business deliverable. Click the "+" button inside the left sidebar to plan a new mission.
                </p>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Creation Wizard Dialog */}
      {isCreatorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/40 pb-3">
              <span className="text-xs font-bold text-slate-300 tracking-wider uppercase">Plan AI Employee Mission</span>
              <button onClick={() => setIsCreatorOpen(false)} className="text-slate-500 hover:text-slate-300">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateMission} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Mission Name</label>
                <input
                  type="text"
                  required
                  value={newMissionName}
                  onChange={(e) => setNewMissionName(e.target.value)}
                  placeholder="e.g. NVIDIA APIs research deliverable"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">High-level Objective / Goal</label>
                <textarea
                  required
                  value={newMissionGoal}
                  onChange={(e) => setNewMissionGoal(e.target.value)}
                  rows={4}
                  placeholder="Tell the AI Employee what report or script file to research, plan, analyze, write, and output..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-violet-500 leading-relaxed"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatorOpen(false)}
                  className="px-4 py-2 border border-slate-800 hover:bg-white/5 rounded-xl text-xs text-slate-400 hover:text-slate-200 transition"
                >
                  Cancel
                </button>
                <Button type="submit" variant="primary">
                  Deploy Mission Plan
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default MissionDashboard;
