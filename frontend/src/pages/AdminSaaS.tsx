import React, { useState, useEffect } from 'react';
import { Sidebar } from '../components/layout/Sidebar';
import { apiRequest } from '../lib/api';
import { Button } from '../components/ui/button';
import { 
  Building, Shield, Key, BarChart3, CreditCard, Plus, 
  Trash2, Copy, Check, Zap, Server, Activity, Users, Settings
} from 'lucide-react';

interface Organization {
  id: string;
  name: string;
  slug: string;
  role: string;
}

interface ApiKey {
  id: string;
  name: string;
  createdAt: string;
  expiresAt: string | null;
}

interface UsageSummary {
  LLM_TOKENS: number;
  RAG_UPLOADS: number;
  AGENT_RUNS: number;
}

export const AdminSaaS: React.FC = () => {
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [activeOrg, setActiveOrg] = useState<Organization | null>(null);
  
  // Org Creation
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgSlug, setNewOrgSlug] = useState('');

  // API Keys
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  // Usage Meter
  const [usage, setUsage] = useState<UsageSummary>({
    LLM_TOKENS: 0,
    RAG_UPLOADS: 0,
    AGENT_RUNS: 0,
  });

  // System Health
  const [health, setHealth] = useState<any>(null);

  const loadOrgs = async () => {
    try {
      const res = await apiRequest('/orgs');
      if (res && res.status === 'success') {
        setOrgs(res.data.orgs);
        const currentActiveId = localStorage.getItem('omnimind_active_org_id');
        const found = res.data.orgs.find((o: any) => o.id === currentActiveId);
        if (found) {
          setActiveOrg(found);
        } else if (res.data.orgs.length > 0) {
          setActiveOrg(res.data.orgs[0]);
          localStorage.setItem('omnimind_active_org_id', res.data.orgs[0].id);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadOrgDetails = async () => {
    if (!activeOrg) return;
    try {
      // Load keys
      const keysRes = await apiRequest('/orgs/keys');
      if (keysRes && keysRes.status === 'success') {
        setApiKeys(keysRes.data.keys);
      }

      // Load usage
      const usageRes = await apiRequest('/orgs/usage');
      if (usageRes && usageRes.status === 'success') {
        setUsage(usageRes.data.usage);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadHealth = async () => {
    try {
      const res = await apiRequest('/orgs/health');
      if (res) {
        setHealth(res);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadOrgs();
    loadHealth();
  }, []);

  useEffect(() => {
    if (activeOrg) {
      loadOrgDetails();
    }
  }, [activeOrg]);

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/orgs', {
        method: 'POST',
        body: JSON.stringify({ name: newOrgName, slug: newOrgSlug }),
      });
      if (res && res.status === 'success') {
        setNewOrgName('');
        setNewOrgSlug('');
        await loadOrgs();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSwitchOrg = (org: Organization) => {
    setActiveOrg(org);
    localStorage.setItem('omnimind_active_org_id', org.id);
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName) return;
    try {
      const res = await apiRequest('/orgs/keys', {
        method: 'POST',
        body: JSON.stringify({ name: newKeyName }),
      });
      if (res && res.status === 'success') {
        setGeneratedKey(res.data.plainKey);
        setNewKeyName('');
        await loadOrgDetails();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleRevokeKey = async (keyId: string) => {
    try {
      const res = await apiRequest(`/orgs/keys/${keyId}`, {
        method: 'DELETE',
      });
      if (res && res.status === 'success') {
        await loadOrgDetails();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const copyToClipboard = () => {
    if (generatedKey) {
      navigator.clipboard.writeText(generatedKey);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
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

      {/* Main Grid */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Sub Sidebar: Org Manager */}
        <aside className="w-80 h-full border-r border-slate-800/40 glass-panel flex flex-col justify-between">
          <div>
            <div className="p-4 border-b border-slate-800/40 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-slate-400 uppercase">Tenant Switcher</span>
              <Building className="h-4 w-4 text-violet-400" />
            </div>

            <div className="p-4 space-y-4">
              {/* Selector List */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Active Organizations</span>
                <div className="space-y-1.5">
                  {orgs.map((o) => {
                    const isActive = activeOrg?.id === o.id;
                    return (
                      <div
                        key={o.id}
                        onClick={() => handleSwitchOrg(o)}
                        className={`p-3 rounded-xl border cursor-pointer flex justify-between items-center transition-all ${
                          isActive
                            ? 'bg-violet-600/10 border-violet-500/40 text-violet-300'
                            : 'glass-panel border-slate-800/80 hover:border-slate-700 hover:text-slate-200'
                        }`}
                      >
                        <span className="text-xs font-bold">{o.name}</span>
                        <span className="text-[9px] font-mono bg-white/5 px-2 py-0.5 rounded uppercase">{o.role}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Creation Form */}
              <div className="border-t border-slate-800/40 pt-4 space-y-3">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Create Organization</span>
                <form onSubmit={handleCreateOrg} className="space-y-2">
                  <input
                    type="text"
                    required
                    value={newOrgName}
                    onChange={(e) => {
                      setNewOrgName(e.target.value);
                      setNewOrgSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '-'));
                    }}
                    placeholder="Org Name"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-violet-500"
                  />
                  <input
                    type="text"
                    required
                    value={newOrgSlug}
                    onChange={(e) => setNewOrgSlug(e.target.value)}
                    placeholder="org-slug"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-violet-500"
                  />
                  <Button type="submit" variant="primary" className="w-full py-1 text-xs">
                    Create Tenant
                  </Button>
                </form>
              </div>
            </div>
          </div>
        </aside>

        {/* Center Workspace */}
        <main className="flex-1 flex flex-col overflow-hidden bg-[#030014]/60 relative">
          <div className="glow-orb glow-orb-primary"></div>
          
          <header className="glass-panel border-b border-slate-800/40 px-6 py-4 flex items-center justify-between z-10">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-violet-400" />
              <h2 className="text-xs font-bold tracking-wider text-slate-300 uppercase">
                SaaS Admin & Observability Workspace
              </h2>
            </div>
            {activeOrg && (
              <span className="text-xs text-slate-400 font-mono bg-white/5 border border-white/5 px-2 py-0.5 rounded">
                Tenant: {activeOrg.name} ({activeOrg.slug})
              </span>
            )}
          </header>

          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6 z-10">
            {activeOrg ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* Column 1: Usage & Billing */}
                <div className="space-y-6">
                  {/* Subscription summary */}
                  <div className="glass-panel border-slate-800/80 rounded-xl p-5 flex items-center justify-between">
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Subscription Tier</span>
                      <h3 className="text-lg font-bold text-slate-200 flex items-center gap-1.5">
                        <Zap className="h-5 w-5 text-violet-400" /> Basic Free Plan
                      </h3>
                      <p className="text-[10px] text-slate-500 leading-relaxed">Limit: 100 Agent Runs, 20 RAG Files.</p>
                    </div>
                    <button className="px-3.5 py-1.5 bg-violet-600/10 border border-violet-500/20 hover:bg-violet-500/15 rounded-lg text-xs font-bold text-violet-400 transition">
                      Upgrade plan
                    </button>
                  </div>

                  {/* Usage Summary Charts */}
                  <div className="glass-panel border-slate-800/80 rounded-xl p-5 space-y-4">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Usage Metering</span>
                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-xs font-medium text-slate-300 mb-1">
                          <span>LLM Tokens Utilized</span>
                          <span className="font-mono text-violet-400">{usage.LLM_TOKENS.toLocaleString()} / 100K</span>
                        </div>
                        <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
                          <div className="bg-violet-500 h-full rounded-full" style={{ width: `${Math.min((usage.LLM_TOKENS / 100000) * 100, 100)}%` }}></div>
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-medium text-slate-300 mb-1">
                          <span>RAG Document Chunks</span>
                          <span className="font-mono text-violet-400">{usage.RAG_UPLOADS} / 20</span>
                        </div>
                        <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
                          <div className="bg-violet-500 h-full rounded-full" style={{ width: `${Math.min((usage.RAG_UPLOADS / 20) * 100, 100)}%` }}></div>
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-medium text-slate-300 mb-1">
                          <span>Agent & Mission Runs</span>
                          <span className="font-mono text-violet-400">{usage.AGENT_RUNS} / 100</span>
                        </div>
                        <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
                          <div className="bg-violet-500 h-full rounded-full" style={{ width: `${Math.min((usage.AGENT_RUNS / 100) * 100, 100)}%` }}></div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {/* System Health stats */}
                  {health && (
                    <div className="glass-panel border-slate-800/80 rounded-xl p-5 space-y-3">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">System Readiness Telemetry</span>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-black/25 p-3 rounded-lg border border-slate-850">
                          <span className="text-[9px] text-slate-500 block">HEALTH LEVEL</span>
                          <span className="text-xs font-bold text-green-400 flex items-center gap-1 mt-1">
                            <Activity className="h-3.5 w-3.5" /> Healthy
                          </span>
                        </div>
                        <div className="bg-black/25 p-3 rounded-lg border border-slate-850">
                          <span className="text-[9px] text-slate-500 block">UPTIME METRIC</span>
                          <span className="text-xs font-bold text-slate-300 font-mono block mt-1">
                            {(health.uptime / 60).toFixed(1)} mins
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Column 2: API Keys Management */}
                <div className="glass-panel border-slate-800/80 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Developer Access Keys</span>
                    <Key className="h-4 w-4 text-violet-400" />
                  </div>

                  {/* Create Key */}
                  <form onSubmit={handleCreateKey} className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={newKeyName}
                      onChange={(e) => setNewKeyName(e.target.value)}
                      placeholder="e.g. CI/CD API Token"
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-violet-500"
                    />
                    <Button type="submit" variant="primary" className="py-1 text-xs">
                      Create Key
                    </Button>
                  </form>

                  {/* Render newly generated key */}
                  {generatedKey && (
                    <div className="bg-violet-950/20 border border-violet-500/30 p-3.5 rounded-lg space-y-2">
                      <span className="text-[10px] text-violet-400 font-bold block">Save your Key (displayed once):</span>
                      <div className="flex items-center justify-between bg-black/40 p-2 rounded border border-slate-850 font-mono text-xs text-violet-300">
                        <span className="break-all">{generatedKey}</span>
                        <button onClick={copyToClipboard} className="p-1 text-slate-400 hover:text-slate-200 transition">
                          {isCopied ? <Check className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Keys list */}
                  <div className="space-y-2 border-t border-slate-800/40 pt-4">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Active Keys</span>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {apiKeys.map((k) => (
                        <div key={k.id} className="bg-black/15 p-3 rounded-lg border border-slate-850 flex items-center justify-between">
                          <div>
                            <span className="text-xs font-bold text-slate-200 block">{k.name}</span>
                            <span className="text-[9px] text-slate-500">Created: {new Date(k.createdAt).toLocaleDateString()}</span>
                          </div>
                          <button
                            onClick={() => handleRevokeKey(k.id)}
                            className="p-1 text-slate-500 hover:text-red-400 transition"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}

                      {apiKeys.length === 0 && (
                        <div className="text-center py-6 text-xs text-slate-650">
                          No developer access keys created yet.
                        </div>
                      )}
                    </div>
                  </div>
                </div>

              </div>
            ) : (
              <div className="max-w-md mx-auto text-center mt-24 space-y-4">
                <Building className="h-12 w-12 mx-auto text-slate-600" />
                <h3 className="text-sm font-bold text-slate-350">Select or Create Tenant Organization</h3>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
export default AdminSaaS;
