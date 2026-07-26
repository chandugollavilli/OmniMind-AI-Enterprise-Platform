import React, { useEffect, useState, useRef } from 'react';
import { Sidebar } from '../components/layout/Sidebar';
import { apiRequest } from '../lib/api';
import { Button } from '../components/ui/button';
import { 
  Play, Terminal, HelpCircle, CheckCircle, AlertCircle, 
  RefreshCw, Plus, X, Cpu, Layers, Box, Eye, Settings, 
  User, FileText, Database, ChevronRight 
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface Agent {
  id: string;
  name: string;
  type: string;
  systemPrompt: string;
}

interface ToolCall {
  id: string;
  toolName: string;
  input: string;
  output?: string | null;
}

interface AgentStep {
  id: string;
  thought: string;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  toolCalls: ToolCall[];
}

interface AgentRun {
  id: string;
  goal: string;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  agent: { name: string; type: string };
  steps: AgentStep[];
}

interface ToolSpec {
  name: string;
  description: string;
  inputSchema: any;
  outputSchema: any;
  version: string;
  status: string;
}

interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  steps: string; // stringified JSON steps
  createdAt: string;
}

export const AgentWorkspace: React.FC = () => {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [goal, setGoal] = useState('');
  
  // Tabs: 'single' | 'workflows' | 'tools'
  const [activeTab, setActiveTab] = useState<'single' | 'workflows' | 'tools'>('single');

  // Custom Agent Creation Wizard states
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [wizardName, setWizardName] = useState('');
  const [wizardType, setWizardType] = useState('RESEARCH');
  const [wizardPrompt, setWizardPrompt] = useState('');

  // Runs and Telemetry states
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [activeRun, setActiveRun] = useState<AgentRun | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(1);
  const [finalAnswer, setFinalAnswer] = useState('');
  const [liveLogs, setLiveLogs] = useState<string[]>([]);

  // Tool Registry States
  const [toolsList, setToolsList] = useState<ToolSpec[]>([]);
  const [loadingTools, setLoadingTools] = useState(false);

  // Workflow states
  const [workflows, setWorkflows] = useState<WorkflowTemplate[]>([]);
  const [selectedWorkflow, setSelectedWorkflow] = useState<WorkflowTemplate | null>(null);
  const [isWorkflowWizardOpen, setIsWorkflowWizardOpen] = useState(false);
  const [newWorkflowName, setNewWorkflowName] = useState('');
  const [newWorkflowDescription, setNewWorkflowDescription] = useState('');
  const [newWorkflowSteps, setNewWorkflowSteps] = useState<{ agentId: string; goal: string }[]>([
    { agentId: '', goal: '' }
  ]);

  // Memory Panel states
  const [isMemoryOpen, setIsMemoryOpen] = useState(false);

  const logsEndRef = useRef<HTMLDivElement>(null);

  const loadData = async () => {
    try {
      const agentsRes = await apiRequest('/agents');
      if (agentsRes && agentsRes.status === 'success') {
        setAgents(agentsRes.data.agents);
        if (agentsRes.data.agents.length > 0 && !selectedAgent) {
          setSelectedAgent(agentsRes.data.agents[0]);
        }
      }

      const historyRes = await apiRequest('/agents/history');
      if (historyRes && historyRes.status === 'success') {
        setRuns(historyRes.data.runs);
      }
    } catch (e) {
      console.error('Failed to load agents workspace data:', e);
    }
  };

  const loadTools = async () => {
    setLoadingTools(true);
    try {
      const res = await apiRequest('/agents/tools');
      if (res && res.status === 'success') {
        setToolsList(res.data.tools);
      }
    } catch (e) {
      console.error('Failed to load dynamic tools registry:', e);
    } finally {
      setLoadingTools(false);
    }
  };

  const loadWorkflows = async () => {
    try {
      const res = await apiRequest('/agents/workflows');
      if (res && res.status === 'success') {
        setWorkflows(res.data.templates);
      }
    } catch (e) {
      console.error('Failed to load workflow templates:', e);
    }
  };

  useEffect(() => {
    loadData();
    loadTools();
    loadWorkflows();
  }, []);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [liveLogs, activeRun?.steps]);

  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wizardName || !wizardPrompt) return;

    try {
      const response = await apiRequest('/agents', {
        method: 'POST',
        body: JSON.stringify({
          name: wizardName,
          type: wizardType,
          systemPrompt: wizardPrompt,
        }),
      });

      if (response && response.status === 'success') {
        setWizardName('');
        setWizardPrompt('');
        setIsWizardOpen(false);
        await loadData();
      }
    } catch (err) {
      console.error('Create agent error:', err);
    }
  };

  const handleCreateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkflowName || newWorkflowSteps.some(s => !s.agentId || !s.goal)) return;

    try {
      const res = await apiRequest('/agents/workflows', {
        method: 'POST',
        body: JSON.stringify({
          name: newWorkflowName,
          description: newWorkflowDescription,
          steps: newWorkflowSteps,
        }),
      });
      if (res && res.status === 'success') {
        setNewWorkflowName('');
        setNewWorkflowDescription('');
        setNewWorkflowSteps([{ agentId: '', goal: '' }]);
        setIsWorkflowWizardOpen(false);
        await loadWorkflows();
      }
    } catch (e) {
      console.error('Create workflow error:', e);
    }
  };

  const handleLaunchAgent = async () => {
    if (!selectedAgent || !goal.trim()) return;

    setIsExecuting(true);
    setFinalAnswer('');
    setLiveLogs(['Initializing agent loop state...', `Assigned goal: "${goal}"`]);
    setCurrentStepIndex(1);

    try {
      const response = await apiRequest('/agents/run', {
        method: 'POST',
        body: JSON.stringify({
          agentId: selectedAgent.id,
          goal,
        }),
      });

      if (response && response.status === 'success') {
        const runId = response.data.run.id;
        
        await refreshActiveRun(runId);

        const token = localStorage.getItem('token');
        const eventSource = new EventSource(
          `http://localhost:5000/api/v1/agents/run/${runId}/stream?token=${token}`
        );

        eventSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);

            if (data.event === 'status') {
              setLiveLogs((prev) => [...prev, `[System Status]: Agent transitioned to ${data.status}`]);
            } else if (data.event === 'step_start') {
              setCurrentStepIndex(data.step);
              setLiveLogs((prev) => [...prev, `\n>> [Step ${data.step}]: Planning reasoning step...`]);
            } else if (data.event === 'step_thought') {
              setLiveLogs((prev) => [...prev, `[Thought]: ${data.thought}`]);
              refreshActiveRun(runId);
            } else if (data.event === 'tool_start') {
              setLiveLogs((prev) => [
                ...prev,
                `[Tool Call]: Calling tool "${data.toolName}" with arguments: ${JSON.stringify(data.input)}`,
              ]);
            } else if (data.event === 'tool_end') {
              setLiveLogs((prev) => [
                ...prev,
                `[Observation]: Tool execution output: \n${data.output}`,
              ]);
              refreshActiveRun(runId);
            } else if (data.event === 'done') {
              setFinalAnswer(data.result);
              setLiveLogs((prev) => [...prev, `\n✅ [Completed]: Goal successfully achieved!`, `Final Output: ${data.result}`]);
              setIsExecuting(false);
              eventSource.close();
              loadData();
            } else if (data.event === 'error') {
              setLiveLogs((prev) => [...prev, `❌ [Execution Error]: ${data.message}`]);
              setIsExecuting(false);
              eventSource.close();
              loadData();
            }
          } catch (e) {
            console.error('Failed to parse agent telemetry log chunk:', e);
          }
        };

        eventSource.onerror = (err) => {
          console.error('SSE Stream channel errored:', err);
          eventSource.close();
          setIsExecuting(false);
        };
      }
    } catch (err: any) {
      setLiveLogs((prev) => [...prev, `❌ Initialization failed: ${err.message}`]);
      setIsExecuting(false);
    }
  };

  const handleLaunchWorkflow = async () => {
    if (!selectedWorkflow) return;
    setIsExecuting(true);
    setLiveLogs([`Starting multi-agent workflow sequence: "${selectedWorkflow.name}"`]);
    
    try {
      const res = await apiRequest('/agents/workflows/run', {
        method: 'POST',
        body: JSON.stringify({ templateId: selectedWorkflow.id }),
      });
      if (res && res.status === 'success') {
        setLiveLogs((prev) => [...prev, 'Workflow run successfully triggered! Executing tasks sequentially...']);
        // Query history frequently or just wait for complete status
        let timer = setInterval(async () => {
          const historyRes = await apiRequest('/agents/history');
          if (historyRes && historyRes.status === 'success') {
            setRuns(historyRes.data.runs);
            // Check if any recent agent run matches this workflow run and show step thought
            const matched = historyRes.data.runs.find((r: any) => r.workflowRunId);
            if (matched) {
              setActiveRun(matched);
              if (matched.status === 'COMPLETED' || matched.status === 'FAILED') {
                clearInterval(timer);
                setIsExecuting(false);
                setLiveLogs((prev) => [...prev, `Workflow Completed. Final Status: ${matched.status}`]);
              }
            }
          }
        }, 3000);
      }
    } catch (e) {
      console.error(e);
      setIsExecuting(false);
    }
  };

  const refreshActiveRun = async (runId: string) => {
    try {
      const response = await apiRequest('/agents/history');
      if (response && response.status === 'success') {
        const found = response.data.runs.find((r: any) => r.id === runId);
        if (found) {
          setActiveRun(found);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <span className="text-[10px] text-green-400 font-semibold bg-green-500/10 px-2 py-0.5 rounded-full flex items-center gap-1"><CheckCircle className="h-3 w-3" /> Done</span>;
      case 'FAILED':
        return <span className="text-[10px] text-red-400 font-semibold bg-red-500/10 px-2 py-0.5 rounded-full flex items-center gap-1"><AlertCircle className="h-3 w-3" /> Failed</span>;
      case 'RUNNING':
        return <span className="text-[10px] text-violet-400 font-semibold bg-violet-500/10 px-2 py-0.5 rounded-full flex items-center gap-1 animate-pulse"><RefreshCw className="h-3 w-3 animate-spin" /> Running...</span>;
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

      {/* Main Container */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Left Sub-Sidebar: Preset Library */}
        <aside className="w-80 h-full border-r border-slate-800/40 glass-panel flex flex-col justify-between select-none">
          <div>
            <div className="p-4 border-b border-slate-800/40 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-slate-400 uppercase">Agent Directory</span>
              <button
                onClick={() => setIsWizardOpen(true)}
                className="p-1.5 text-slate-500 hover:text-slate-200 hover:bg-white/5 rounded-lg transition"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-3 space-y-2 max-h-[75vh]">
              {agents.map((agent) => {
                const isSelected = selectedAgent?.id === agent.id;
                return (
                  <div
                    key={agent.id}
                    onClick={() => {
                      if (!isExecuting) {
                        setSelectedAgent(agent);
                        setActiveRun(null);
                        setFinalAnswer('');
                        setLiveLogs([]);
                      }
                    }}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-all duration-200 ${
                      isSelected
                        ? 'bg-violet-600/5 border-violet-500/40 text-violet-300'
                        : 'glass-panel border-slate-800/80 hover:border-slate-700 hover:text-slate-200'
                    } ${isExecuting ? 'pointer-events-none opacity-50' : ''}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-200">{agent.name}</span>
                      <span className="text-[8px] tracking-wider uppercase font-semibold text-slate-500 bg-white/5 px-2 py-0.5 rounded-full">
                        {agent.type}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-2 leading-relaxed line-clamp-2">
                      {agent.systemPrompt}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-4 border-t border-slate-800/40 bg-black/10 flex items-center justify-between">
            <span className="text-[10px] text-slate-500 font-semibold uppercase">
              Runs logged: {runs.length}
            </span>
            <button
              onClick={() => setIsMemoryOpen(!isMemoryOpen)}
              className="text-[10px] text-violet-400 hover:text-violet-300 font-bold uppercase flex items-center gap-1.5"
            >
              <Eye className="h-3.5 w-3.5" /> Memory Space
            </button>
          </div>
        </aside>

        {/* Center Panel */}
        <main className="flex-1 flex flex-col overflow-hidden bg-[#030014]/60 relative">
          <div className="glow-orb glow-orb-primary"></div>
          <div className="glow-orb glow-orb-secondary"></div>

          {/* Navigation Tab Header */}
          <header className="glass-panel border-b border-slate-800/40 px-6 py-3 flex items-center justify-between z-10">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1">
                <Cpu className="h-4 w-4 text-violet-400 animate-pulse" />
                <span className="text-xs font-bold text-slate-300 tracking-wider uppercase">OmniMind Agent Kernel</span>
              </div>
              <div className="flex bg-slate-950/60 p-0.5 rounded-lg border border-slate-800/80">
                <button
                  onClick={() => setActiveTab('single')}
                  className={`px-3 py-1 rounded-md text-[10px] font-bold uppercase transition ${activeTab === 'single' ? 'bg-violet-600/20 text-violet-300 border border-violet-500/20' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  Single Goal
                </button>
                <button
                  onClick={() => setActiveTab('workflows')}
                  className={`px-3 py-1 rounded-md text-[10px] font-bold uppercase transition ${activeTab === 'workflows' ? 'bg-violet-600/20 text-violet-300 border border-violet-500/20' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  Workflows
                </button>
                <button
                  onClick={() => setActiveTab('tools')}
                  className={`px-3 py-1 rounded-md text-[10px] font-bold uppercase transition ${activeTab === 'tools' ? 'bg-violet-600/20 text-violet-300 border border-violet-500/20' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  Tool Registry
                </button>
              </div>
            </div>
            {activeRun && getStatusBadge(activeRun.status)}
          </header>

          {/* Content Pane */}
          <div className="flex-1 overflow-y-auto px-6 py-6 z-10">
            {activeTab === 'single' && (
              <>
                {!activeRun && !isExecuting ? (
                  <div className="max-w-2xl mx-auto mt-12 space-y-6">
                    <div className="h-14 w-14 rounded-2xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center text-2xl shadow-lg">
                      🤖
                    </div>
                    <h3 className="text-lg font-bold text-slate-200">
                      Execute Goal with {selectedAgent?.name}
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Provide a goal statement. The generic agent runtime will load the template, coordinate tool selection dynamically, and compile results.
                    </p>

                    <div className="glass-panel rounded-2xl p-4 border border-slate-800 space-y-4">
                      <textarea
                        value={goal}
                        onChange={(e) => setGoal(e.target.value)}
                        placeholder='e.g., "Research NVIDIA NIM APIs and evaluate computed steps."'
                        rows={4}
                        className="w-full bg-transparent resize-none border-none text-xs text-slate-300 focus:outline-none placeholder-slate-600 leading-relaxed"
                      />

                      <div className="flex justify-end pt-2">
                        <Button
                          onClick={handleLaunchAgent}
                          disabled={!goal.trim()}
                          variant="primary"
                          className="flex items-center gap-1.5"
                        >
                          <Play className="h-3.5 w-3.5" /> Launch Agent Run
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
                    {/* Left Timeline */}
                    <div className="space-y-4 overflow-y-auto max-h-[70vh] pr-2">
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Plan Execution Steps</h4>
                      {activeRun?.steps.map((step, idx) => (
                        <div key={step.id} className="glass-panel border-slate-800 rounded-xl p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-violet-400">Step {idx + 1}</span>
                            <span className="text-[10px] text-slate-500 uppercase font-semibold">{step.status}</span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">{step.thought}</p>
                          
                          {step.toolCalls.map((tc) => (
                            <div key={tc.id} className="mt-2 border-t border-slate-800/40 pt-2 space-y-1">
                              <span className="text-[10px] font-bold text-slate-500 uppercase">Tool Call: {tc.toolName}</span>
                              <div className="bg-black/20 p-2 rounded text-[10px] font-mono text-slate-400 overflow-x-auto whitespace-pre-wrap">
                                Args: {tc.input}
                              </div>
                              {tc.output && (
                                <div className="bg-white/5 p-2 rounded text-[10px] font-mono text-violet-300 overflow-x-auto whitespace-pre-wrap">
                                  Result: {tc.output}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ))}

                      {finalAnswer && (
                        <div className="bg-violet-600/5 border border-violet-500/30 rounded-xl p-5 space-y-3 animate-fade-in">
                          <h4 className="text-xs font-bold text-violet-300 flex items-center gap-1.5">
                            <CheckCircle className="h-4 w-4 text-green-400" /> Compiled Final Outcome
                          </h4>
                          <div className="text-xs text-slate-300 leading-relaxed font-sans prose prose-invert">
                            <ReactMarkdown>{finalAnswer}</ReactMarkdown>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right Logs */}
                    <div className="glass-panel border-slate-800 rounded-2xl flex flex-col justify-between overflow-hidden h-[70vh]">
                      <div className="bg-slate-950/60 px-4 py-2 flex items-center justify-between border-b border-slate-800/40">
                        <span className="text-[10px] font-bold text-slate-400 font-mono flex items-center gap-1.5">
                          <Terminal className="h-3.5 w-3.5 text-violet-400" /> telemetry_stream.log
                        </span>
                        <button
                          onClick={() => {
                            setActiveRun(null);
                            setGoal('');
                            setFinalAnswer('');
                            setLiveLogs([]);
                          }}
                          disabled={isExecuting}
                          className="text-[10px] uppercase font-bold text-slate-500 hover:text-slate-300 disabled:opacity-40 transition"
                        >
                          Clear
                        </button>
                      </div>

                      <div className="flex-1 overflow-y-auto p-4 font-mono text-[10px] text-slate-400 bg-black/30 space-y-2">
                        {liveLogs.map((log, idx) => (
                          <div key={idx} className="whitespace-pre-wrap leading-relaxed">{log}</div>
                        ))}
                        <div ref={logsEndRef} />
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {activeTab === 'workflows' && (
              <div className="max-w-4xl mx-auto space-y-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-md font-bold text-slate-200">Orchestration Workflows</h3>
                    <p className="text-xs text-slate-500 mt-1">Select and execute pre-configured multi-agent pipelines sequentially.</p>
                  </div>
                  <Button onClick={() => setIsWorkflowWizardOpen(true)} className="flex items-center gap-1">
                    <Plus className="h-4 w-4" /> Create Workflow
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Left list */}
                  <div className="space-y-2">
                    {workflows.map((wf) => {
                      const stepsList = JSON.parse(wf.steps) as Array<any>;
                      return (
                        <div
                          key={wf.id}
                          onClick={() => setSelectedWorkflow(wf)}
                          className={`p-4 rounded-xl border cursor-pointer transition ${selectedWorkflow?.id === wf.id ? 'bg-violet-600/5 border-violet-500/40' : 'glass-panel border-slate-800 hover:border-slate-700'}`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-300">{wf.name}</span>
                            <span className="text-[10px] font-semibold text-slate-500 uppercase">{stepsList.length} Steps</span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">{wf.description}</p>
                        </div>
                      );
                    })}

                    {workflows.length === 0 && (
                      <div className="text-center py-12 border border-dashed border-slate-800 rounded-xl text-xs text-slate-500">
                        No workflow templates defined yet.
                      </div>
                    )}
                  </div>

                  {/* Right Details / Run */}
                  <div className="glass-panel border-slate-800 rounded-xl p-5 space-y-4">
                    {selectedWorkflow ? (
                      <>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Workflow Definition</h4>
                        <div className="space-y-1">
                          <h3 className="text-sm font-bold text-slate-200">{selectedWorkflow.name}</h3>
                          <p className="text-xs text-slate-400">{selectedWorkflow.description}</p>
                        </div>

                        <div className="space-y-3 pt-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Pipeline Pipeline Steps:</span>
                          {(JSON.parse(selectedWorkflow.steps) as Array<any>).map((step, idx) => {
                            const agent = agents.find(a => a.id === step.agentId);
                            return (
                              <div key={idx} className="flex gap-3 bg-black/20 p-3 rounded-lg border border-slate-800/40 relative">
                                <div className="h-5 w-5 rounded-full bg-violet-500/10 text-violet-400 border border-violet-500/20 flex items-center justify-center text-[10px] font-bold">
                                  {idx + 1}
                                </div>
                                <div className="flex-1 space-y-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-bold text-slate-300">{agent?.name || 'Loading Agent...'}</span>
                                  </div>
                                  <p className="text-[11px] text-slate-400 italic">Goal: "{step.goal}"</p>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="pt-4 flex justify-end">
                          <Button
                            onClick={handleLaunchWorkflow}
                            disabled={isExecuting}
                            variant="primary"
                            className="flex items-center gap-1.5"
                          >
                            <Play className="h-3.5 w-3.5" /> Execute Pipeline
                          </Button>
                        </div>
                      </>
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs text-slate-500">
                        Select a workflow to view pipeline specifications.
                      </div>
                    )}
                  </div>
                </div>

                {isExecuting && (
                  <div className="glass-panel border-slate-800 rounded-xl p-4 font-mono text-[10px] text-slate-400 space-y-1 max-h-40 overflow-y-auto">
                    {liveLogs.map((log, idx) => (
                      <div key={idx}>{log}</div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'tools' && (
              <div className="max-w-5xl mx-auto space-y-6">
                <div>
                  <h3 className="text-md font-bold text-slate-200">Dynamic Tool Registry</h3>
                  <p className="text-xs text-slate-500 mt-1">Manage dynamically registered tools with JSON parameter validation schemas.</p>
                </div>

                {loadingTools ? (
                  <div className="text-center py-12 text-xs text-slate-400">Loading registry specifications...</div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {toolsList.map((tool) => (
                      <div key={tool.name} className="glass-panel border-slate-800 hover:border-slate-700/80 rounded-xl p-4 space-y-3 flex flex-col justify-between transition duration-200 group">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-violet-400 group-hover:text-violet-300 transition">{tool.name}</span>
                            <div className="flex items-center gap-1.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-ping"></span>
                              <span className="text-[8px] font-bold text-slate-500 bg-white/5 px-1.5 py-0.5 rounded uppercase">v{tool.version}</span>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-400 leading-relaxed">{tool.description}</p>
                        </div>
                        <div className="border-t border-slate-800/40 pt-2">
                          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Input Schema:</span>
                          <pre className="bg-black/20 p-2 rounded text-[9px] font-mono text-slate-400 overflow-x-auto mt-1 max-h-24">
                            {JSON.stringify(tool.inputSchema, null, 2)}
                          </pre>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {/* Cognitive Memory Drawer - Right */}
        {isMemoryOpen && (
          <aside className="w-80 h-full border-l border-slate-800/40 glass-panel p-4 flex flex-col justify-between select-none z-20">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-slate-800/40 pb-3">
                <span className="text-xs font-bold tracking-wider text-slate-400 uppercase flex items-center gap-1.5">
                  <Database className="h-4 w-4 text-violet-400" /> Core Memory Space
                </span>
                <button onClick={() => setIsMemoryOpen(false)} className="text-slate-500 hover:text-slate-300">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 overflow-y-auto max-h-[80vh]">
                {/* Tier 1 */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <User className="h-3.5 w-3.5 text-violet-400" /> Tier 1: User Memory
                  </span>
                  <div className="bg-black/25 p-3 rounded-lg border border-slate-800/60 text-[10px] text-slate-400 leading-relaxed space-y-1">
                    <div><strong>Profile:</strong> Developer Account</div>
                    <div><strong>Access Scope:</strong> Workspace Owner</div>
                  </div>
                </div>

                {/* Tier 2 */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Database className="h-3.5 w-3.5 text-violet-400" /> Tier 2: Workspace Memory
                  </span>
                  <div className="bg-black/25 p-3 rounded-lg border border-slate-800/60 text-[10px] text-slate-400 leading-relaxed space-y-1">
                    <div><strong>Document Index:</strong> dev.db sqlite</div>
                    <div><strong>Context Count:</strong> 2 Documents Loaded</div>
                  </div>
                </div>

                {/* Tier 3 */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5 text-violet-400" /> Tier 3: Conversation Memory
                  </span>
                  <div className="bg-black/25 p-3 rounded-lg border border-slate-800/60 text-[10px] text-slate-400 leading-relaxed space-y-1">
                    <div><strong>Goal:</strong> {goal || 'No Active Goal'}</div>
                  </div>
                </div>

                {/* Tier 4 */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Settings className="h-3.5 w-3.5 text-violet-400" /> Tier 4: Agent Memory
                  </span>
                  <div className="bg-black/25 p-3 rounded-lg border border-slate-800/60 text-[10px] text-slate-400 leading-relaxed space-y-1">
                    <div><strong>Running Step:</strong> {currentStepIndex} of 5</div>
                    <div><strong>Execution ID:</strong> {activeRun?.id || 'None'}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white/5 p-3 rounded-lg text-center text-[9px] text-slate-500 leading-normal">
              Memory states synchronize dynamically across executions.
            </div>
          </aside>
        )}
      </div>

      {/* Creation Modal for Agent */}
      {isWizardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/40 pb-3">
              <span className="text-xs font-bold text-slate-300 tracking-wider uppercase">Configure AI Agent</span>
              <button onClick={() => setIsWizardOpen(false)} className="text-slate-500 hover:text-slate-300">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAgent} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Agent Name</label>
                <input
                  type="text"
                  required
                  value={wizardName}
                  onChange={(e) => setWizardName(e.target.value)}
                  placeholder="e.g. Research Specialist"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Agent Type</label>
                <select
                  value={wizardType}
                  onChange={(e) => setWizardType(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-violet-500"
                >
                  <option value="RESEARCH">RESEARCH</option>
                  <option value="CODING">CODING</option>
                  <option value="WRITING">WRITING</option>
                  <option value="PLANNING">PLANNING</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">System Prompt instructions</label>
                <textarea
                  required
                  value={wizardPrompt}
                  onChange={(e) => setWizardPrompt(e.target.value)}
                  rows={4}
                  placeholder="Tell the agent how to reason and what rules to follow..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsWizardOpen(false)}
                  className="px-4 py-2 border border-slate-800 hover:bg-white/5 rounded-xl text-xs text-slate-400 hover:text-slate-200 transition"
                >
                  Cancel
                </button>
                <Button type="submit" variant="primary">
                  Create Agent
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Creation Modal for Workflow */}
      {isWorkflowWizardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-lg glass-panel rounded-2xl p-6 border border-slate-800 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800/40 pb-3">
              <span className="text-xs font-bold text-slate-300 tracking-wider uppercase">Configure Workflow Pipeline</span>
              <button onClick={() => setIsWorkflowWizardOpen(false)} className="text-slate-500 hover:text-slate-300">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateWorkflow} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Workflow Name</label>
                <input
                  type="text"
                  required
                  value={newWorkflowName}
                  onChange={(e) => setNewWorkflowName(e.target.value)}
                  placeholder="e.g. Daily Research summaries"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Description</label>
                <input
                  type="text"
                  required
                  value={newWorkflowDescription}
                  onChange={(e) => setNewWorkflowDescription(e.target.value)}
                  placeholder="Summarize research details sequentially."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Pipeline Pipeline Steps</label>
                  <button
                    type="button"
                    onClick={() => setNewWorkflowSteps([...newWorkflowSteps, { agentId: '', goal: '' }])}
                    className="text-[10px] text-violet-400 hover:text-violet-300 font-bold uppercase flex items-center gap-1"
                  >
                    <Plus className="h-3 w-3" /> Add Step
                  </button>
                </div>

                {newWorkflowSteps.map((step, idx) => (
                  <div key={idx} className="bg-black/20 p-3 rounded-lg border border-slate-800 space-y-2 relative">
                    <button
                      type="button"
                      onClick={() => setNewWorkflowSteps(newWorkflowSteps.filter((_, i) => i !== idx))}
                      className="absolute top-2 right-2 text-slate-500 hover:text-slate-300"
                    >
                      <X className="h-3 w-3" />
                    </button>

                    <div className="space-y-1">
                      <span className="text-[9px] font-bold text-violet-400">Step {idx + 1} Target Agent</span>
                      <select
                        required
                        value={step.agentId}
                        onChange={(e) => {
                          const updated = [...newWorkflowSteps];
                          updated[idx].agentId = e.target.value;
                          setNewWorkflowSteps(updated);
                        }}
                        className="w-full bg-slate-950 border border-slate-800 rounded-md px-2 py-1 text-xs text-slate-300 focus:outline-none focus:border-violet-500"
                      >
                        <option value="">Select Agent...</option>
                        {agents.map((a) => (
                          <option key={a.id} value={a.id}>{a.name} ({a.type})</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[9px] font-bold text-violet-400">Prompt / Goal instructions</span>
                      <input
                        type="text"
                        required
                        value={step.goal}
                        onChange={(e) => {
                          const updated = [...newWorkflowSteps];
                          updated[idx].goal = e.target.value;
                          setNewWorkflowSteps(updated);
                        }}
                        placeholder='e.g., Research and output results or use: {{steps.0.result}}'
                        className="w-full bg-slate-950 border border-slate-800 rounded-md px-2 py-1 text-xs text-slate-300 focus:outline-none focus:border-violet-500"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsWorkflowWizardOpen(false)}
                  className="px-4 py-2 border border-slate-800 hover:bg-white/5 rounded-xl text-xs text-slate-400 hover:text-slate-200 transition"
                >
                  Cancel
                </button>
                <Button type="submit" variant="primary">
                  Build Pipeline
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
