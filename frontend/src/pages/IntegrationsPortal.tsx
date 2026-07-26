import React, { useState, useEffect } from 'react';
import { Sidebar } from '../components/layout/Sidebar';
import { apiRequest } from '../lib/api';
import { Button } from '../components/ui/button';
import { 
  Layers, Github, Database, MessageSquare, Cloud, 
  RefreshCw, CheckCircle, AlertCircle, ShoppingBag, 
  Terminal, ShieldCheck, Download, Code, Play, Key, 
  Settings, AlertTriangle, Plus, Trash2, ArrowRight
} from 'lucide-react';

interface Provider {
  id: string;
  name: string;
  type: string;
  status: string;
}

interface Account {
  id: string;
  orgId: string;
  providerId: string;
  status: string;
  provider: Provider;
  syncJobs: Array<{
    id: string;
    status: string;
    syncType: string;
    startedAt: string | null;
    completedAt: string | null;
    error: string | null;
  }>;
}

interface MarketplacePackage {
  id: string;
  name: string;
  description: string;
  type: string;
  downloads: number;
}

export const IntegrationsPortal: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'CONNECTORS' | 'MARKETPLACE' | 'DEVELOPER'>('CONNECTORS');
  const [providers, setProviders] = useState<Provider[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [packages, setPackages] = useState<MarketplacePackage[]>([]);
  
  // Connection Form State
  const [isConnectorModalOpen, setIsConnectorModalOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [accessTokenInput, setAccessTokenInput] = useState('');

  // Developer Apps
  const [developerApps, setDeveloperApps] = useState<any[]>([]);
  const [newAppName, setNewAppName] = useState('');
  const [newAppRedirect, setNewAppRedirect] = useState('');

  const loadData = async () => {
    try {
      // Connectors Accounts & Providers
      const provRes = await apiRequest('/integrations/providers');
      if (provRes && provRes.status === 'success') {
        setProviders(provRes.data.providers);
      }

      const accRes = await apiRequest('/integrations/accounts');
      if (accRes && accRes.status === 'success') {
        setAccounts(accRes.data.accounts);
      }

      // Marketplace
      const pkgRes = await apiRequest('/integrations/marketplace/packages');
      if (pkgRes && pkgRes.status === 'success') {
        setPackages(pkgRes.data.packages);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleConnectProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProvider) return;

    try {
      const res = await apiRequest('/integrations/connect', {
        method: 'POST',
        body: JSON.stringify({
          type: selectedProvider.type,
          credentials: { accessToken: accessTokenInput },
        }),
      });

      if (res && res.status === 'success') {
        setAccessTokenInput('');
        setIsConnectorModalOpen(false);
        await loadData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleTriggerSync = async (accountId: string) => {
    try {
      const res = await apiRequest(`/integrations/sync/${accountId}`, {
        method: 'POST',
      });
      if (res && res.status === 'success') {
        await loadData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleInstallPackage = async (packageId: string) => {
    try {
      const res = await apiRequest(`/integrations/marketplace/install/${packageId}`, {
        method: 'POST',
      });
      if (res && res.status === 'success') {
        await loadData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const getProviderIcon = (type: string) => {
    switch (type) {
      case 'GITHUB':
        return <Github className="h-5 w-5 text-slate-200" />;
      case 'GOOGLE_DRIVE':
        return <Cloud className="h-5 w-5 text-blue-400" />;
      case 'SLACK':
        return <MessageSquare className="h-5 w-5 text-pink-400" />;
      default:
        return <Database className="h-5 w-5 text-indigo-400" />;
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
      <div className="flex-1 flex flex-col overflow-hidden bg-[#030014]/60 relative">
        <div className="glow-orb glow-orb-primary"></div>

        {/* Header Tabs */}
        <header className="glass-panel border-b border-slate-800/40 px-6 py-4 flex items-center justify-between z-10 select-none">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-violet-400" />
              <h2 className="text-xs font-bold tracking-wider text-slate-300 uppercase mr-6">
                Ecosystem Integration OS
              </h2>
            </div>
            
            <div className="flex gap-2">
              <button
                onClick={() => setActiveTab('CONNECTORS')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  activeTab === 'CONNECTORS'
                    ? 'bg-violet-600/10 border border-violet-500/20 text-violet-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Ecosystem Connectors
              </button>
              <button
                onClick={() => setActiveTab('MARKETPLACE')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  activeTab === 'MARKETPLACE'
                    ? 'bg-violet-600/10 border border-violet-500/20 text-violet-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Plugin Marketplace
              </button>
              <button
                onClick={() => setActiveTab('DEVELOPER')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  activeTab === 'DEVELOPER'
                    ? 'bg-violet-600/10 border border-violet-500/20 text-violet-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Developer Portal
              </button>
            </div>
          </div>
        </header>

        {/* Main Context Workspace */}
        <main className="flex-1 overflow-y-auto px-6 py-6 z-10">
          
          {/* TAB 1: CONNECTORS */}
          {activeTab === 'CONNECTORS' && (
            <div className="space-y-6">
              {/* Connectors Setup Section */}
              <div className="space-y-3">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Available Ecosystem Connectors</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  {providers.map((p) => (
                    <div 
                      key={p.id} 
                      className="glass-panel border-slate-800 rounded-2xl p-5 flex flex-col justify-between h-36 group transition hover:border-slate-700/80"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center">
                          {getProviderIcon(p.type)}
                        </div>
                        <div>
                          <span className="text-xs font-bold text-slate-200 block">{p.name}</span>
                          <span className="text-[9px] text-slate-500 uppercase font-mono">{p.type}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setSelectedProvider(p);
                          setIsConnectorModalOpen(true);
                        }}
                        className="w-full py-1.5 bg-violet-600/10 border border-violet-500/20 hover:bg-violet-500/15 rounded-xl text-xs font-bold text-violet-400 flex items-center justify-center gap-1 transition"
                      >
                        Connect Channel <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Connected Accounts & Progress Syncs */}
              <div className="space-y-3">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Connected Accounts & Synchronization Status</span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {accounts.map((acc) => (
                    <div key={acc.id} className="glass-panel border-slate-800 rounded-2xl p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-lg bg-white/5 border border-white/5 flex items-center justify-center">
                            {getProviderIcon(acc.provider.type)}
                          </div>
                          <div>
                            <span className="text-xs font-bold text-slate-200 block">{acc.provider.name}</span>
                            <span className="text-[9px] text-slate-500 font-mono">id: {acc.id}</span>
                          </div>
                        </div>
                        <span className="text-[10px] text-green-400 font-semibold bg-green-500/10 px-2 py-0.5 rounded flex items-center gap-1">
                          <CheckCircle className="h-3 w-3" /> Healthy
                        </span>
                      </div>

                      {/* Sync History Logs */}
                      <div className="space-y-2 border-t border-slate-800/40 pt-4">
                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
                          <span>Latest Synchronization Run</span>
                          <button
                            onClick={() => handleTriggerSync(acc.id)}
                            className="text-violet-400 hover:text-violet-300 flex items-center gap-1.5 transition"
                          >
                            <RefreshCw className="h-3 w-3" /> Sync Now
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          {acc.syncJobs.map((job) => (
                            <div key={job.id} className="flex items-center justify-between bg-black/20 px-3 py-2 rounded-lg border border-slate-850 font-mono text-[9px]">
                              <div>
                                <span className="text-slate-300 font-bold block">{job.syncType} UPDATE</span>
                                <span className="text-slate-500">Run: {job.startedAt ? new Date(job.startedAt).toLocaleTimeString() : 'N/A'}</span>
                              </div>
                              <span className={`px-2 py-0.5 rounded font-semibold ${
                                job.status === 'COMPLETED' ? 'bg-green-500/10 text-green-400' : 'bg-violet-500/10 text-violet-400 animate-pulse'
                              }`}>{job.status}</span>
                            </div>
                          ))}

                          {acc.syncJobs.length === 0 && (
                            <div className="text-center py-4 text-[10px] text-slate-500">No sync runs executed. Click Sync Now.</div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}

                  {accounts.length === 0 && (
                    <div className="col-span-2 text-center py-12 border border-dashed border-slate-800 rounded-2xl text-xs text-slate-500">
                      No active ecosystem channels connected. Select an integration provider above to start.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MARKETPLACE */}
          {activeTab === 'MARKETPLACE' && (
            <div className="space-y-4 max-w-4xl mx-auto">
              <div className="flex items-center justify-between border-b border-slate-800/40 pb-3">
                <div className="space-y-1">
                  <span className="text-xs font-bold text-slate-200">Plugin Marketplace Store</span>
                  <p className="text-[10px] text-slate-500">Extend your AI Employee Workspace with custom presets, tools, and extensions.</p>
                </div>
                <ShoppingBag className="h-5 w-5 text-violet-400" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {packages.map((pkg) => (
                  <div key={pkg.id} className="glass-panel border-slate-800 rounded-2xl p-5 flex flex-col justify-between h-40 group hover:border-slate-700 transition">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-bold bg-violet-500/10 text-violet-400 border border-violet-500/20 px-2 py-0.5 rounded uppercase">{pkg.type}</span>
                        <span className="text-[9px] text-slate-500 flex items-center gap-1"><Download className="h-3 w-3" /> {pkg.downloads} installs</span>
                      </div>
                      <span className="text-xs font-bold text-slate-200 mt-2.5 block">{pkg.name}</span>
                      <p className="text-[10px] text-slate-400 mt-1 leading-relaxed line-clamp-2">{pkg.description}</p>
                    </div>
                    <div className="flex justify-end border-t border-slate-800/40 pt-3 mt-3">
                      <button
                        onClick={() => handleInstallPackage(pkg.id)}
                        className="text-xs font-bold text-violet-400 hover:text-violet-300 flex items-center gap-1.5 transition"
                      >
                        <ShieldCheck className="h-4 w-4" /> Install Package
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: DEVELOPER PORTAL */}
          {activeTab === 'DEVELOPER' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
              {/* API Explorer */}
              <div className="glass-panel border-slate-800 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">Interactive API & SDK Documentation</span>
                  <Code className="h-4 w-4 text-violet-400" />
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Utilize Swagger-UI to test REST and webhooks integrations. Download SDK setups for custom agent loops.
                </p>
                <div className="bg-black/30 p-4 rounded-xl border border-slate-850 font-mono text-[9px] space-y-1.5">
                  <div className="text-slate-500">// Fetch Organization Info</div>
                  <div className="text-violet-400">GET https://api.omnimind.ai/api/v1/orgs</div>
                  <div className="text-slate-500">// Header Parameters</div>
                  <div className="text-slate-400">Authorization: Bearer &lt;Token&gt;</div>
                  <div className="text-slate-400">X-Tenant-ID: &lt;OrgID&gt;</div>
                </div>
                <button
                  onClick={() => window.open('http://localhost:5000/api/v1/docs', '_blank')}
                  className="w-full py-2 bg-violet-600/10 border border-violet-500/20 hover:bg-violet-500/15 rounded-xl text-xs font-bold text-violet-400 flex items-center justify-center gap-1.5 transition"
                >
                  Launch Swagger UI Specs
                </button>
              </div>

              {/* Webhooks test */}
              <div className="glass-panel border-slate-800 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">Outgoing Webhooks Dashboard</span>
                  <Terminal className="h-4 w-4 text-violet-400" />
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Trigger event-driven notification webhooks when document indexes finish or agent actions pause for validation.
                </p>
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400">No Webhook endpoints registered yet.</span>
                  <Button variant="primary" className="py-1 text-[10px]">Add Endpoint</Button>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* Connection credentials wizard dialog */}
      {isConnectorModalOpen && selectedProvider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/40 pb-3">
              <span className="text-xs font-bold text-slate-350 tracking-wider uppercase">Connect {selectedProvider.name}</span>
              <button onClick={() => setIsConnectorModalOpen(false)} className="text-slate-500 hover:text-slate-300">
                <Plus className="h-4 w-4 rotate-45" />
              </button>
            </div>

            <form onSubmit={handleConnectProvider} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">OAuth Access Token / Secret Credentials</label>
                <input
                  type="password"
                  required
                  value={accessTokenInput}
                  onChange={(e) => setAccessTokenInput(e.target.value)}
                  placeholder="Enter API token key credentials..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsConnectorModalOpen(false)}
                  className="px-4 py-2 border border-slate-800 hover:bg-white/5 rounded-xl text-xs text-slate-450 hover:text-slate-200 transition"
                >
                  Cancel
                </button>
                <Button type="submit" variant="primary">
                  Verify & Bind Account
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default IntegrationsPortal;
