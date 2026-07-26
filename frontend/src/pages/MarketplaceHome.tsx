import React, { useState, useEffect } from 'react';
import { Sidebar } from '../components/layout/Sidebar';
import { apiRequest } from '../lib/api';
import { Button } from '../components/ui/button';
import { 
  ShoppingBag, ShieldCheck, Download, Code, Play, 
  Layers, Settings, Sparkles, Star, MessageCircle, 
  BarChart2, DollarSign, CloudLightning, Plus, Eye, 
  ArrowUpRight, AlertCircle, Heart, CheckCircle, Package 
} from 'lucide-react';

interface MarketplacePackage {
  id: string;
  name: string;
  description: string;
  type: string;
  downloads: number;
}

interface Category {
  id: string;
  name: string;
  slug: string;
}

export const MarketplaceHome: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState<'STORE' | 'DEV_DASHBOARD'>('STORE');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [packages, setPackages] = useState<MarketplacePackage[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  // Publisher State
  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgDesc, setNewPkgDesc] = useState('');
  const [newPkgType, setNewPkgType] = useState('AGENT');
  const [isPublishingOpen, setIsPublishingOpen] = useState(false);

  const loadMarketplaceData = async () => {
    try {
      const pkgRes = await apiRequest('/integrations/marketplace/packages');
      if (pkgRes && pkgRes.status === 'success') {
        setPackages(pkgRes.data.packages);
      }

      const catRes = await apiRequest('/integrations/marketplace/categories');
      if (catRes && catRes.status === 'success') {
        setCategories(catRes.data.categories);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadMarketplaceData();
  }, []);

  const handleInstall = async (packageId: string) => {
    try {
      const res = await apiRequest(`/integrations/marketplace/install/${packageId}`, {
        method: 'POST',
      });
      if (res && res.status === 'success') {
        await loadMarketplaceData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handlePublishPlugin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Simulate developer app packaging publish
      setIsPublishingOpen(false);
      setNewPkgName('');
      setNewPkgDesc('');
      await loadMarketplaceData();
    } catch (e) {
      console.error(e);
    }
  };

  const filteredPackages = selectedCategory === 'ALL'
    ? packages
    : packages.filter(p => p.type.toUpperCase() === selectedCategory.toUpperCase());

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

      {/* Main Panel Content */}
      <div className="flex-1 flex flex-col overflow-hidden bg-[#030014]/60 relative">
        <div className="glow-orb glow-orb-secondary"></div>

        {/* Top Header Selector */}
        <header className="glass-panel border-b border-slate-800/40 px-6 py-4 flex items-center justify-between z-10 select-none">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-violet-400" />
              <h2 className="text-xs font-bold tracking-wider text-slate-300 uppercase mr-6">
                OS Plugin Marketplace
              </h2>
            </div>
            
            <div className="flex gap-2">
              <button
                onClick={() => setActiveSubTab('STORE')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  activeSubTab === 'STORE'
                    ? 'bg-violet-600/10 border border-violet-500/20 text-violet-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Store Directory
              </button>
              <button
                onClick={() => setActiveSubTab('DEV_DASHBOARD')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  activeSubTab === 'DEV_DASHBOARD'
                    ? 'bg-violet-600/10 border border-violet-500/20 text-violet-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Developer Dashboard
              </button>
            </div>
          </div>

          {activeSubTab === 'STORE' && (
            <button
              onClick={() => setIsPublishingOpen(true)}
              className="px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shadow-md shadow-violet-500/10 transition"
            >
              <Plus className="h-4 w-4" /> Publish Plugin
            </button>
          )}
        </header>

        {/* Workspace Context */}
        <main className="flex-1 overflow-y-auto px-6 py-6 z-10">
          
          {/* VIEW 1: STORE DIRECTORY */}
          {activeSubTab === 'STORE' && (
            <div className="space-y-6">
              {/* Category selector row */}
              <div className="flex gap-2 border-b border-slate-900 pb-3">
                <button
                  onClick={() => setSelectedCategory('ALL')}
                  className={`px-3 py-1 rounded-full text-[10px] font-bold border transition ${
                    selectedCategory === 'ALL'
                      ? 'bg-white/10 border-slate-700 text-white'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  All Categories
                </button>
                <button
                  onClick={() => setSelectedCategory('AGENT')}
                  className={`px-3 py-1 rounded-full text-[10px] font-bold border transition ${
                    selectedCategory === 'AGENT'
                      ? 'bg-white/10 border-slate-700 text-white'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  AI Agents
                </button>
                <button
                  onClick={() => setSelectedCategory('CONNECTOR')}
                  className={`px-3 py-1 rounded-full text-[10px] font-bold border transition ${
                    selectedCategory === 'CONNECTOR'
                      ? 'bg-white/10 border-slate-700 text-white'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Connectors
                </button>
                <button
                  onClick={() => setSelectedCategory('WORKFLOW')}
                  className={`px-3 py-1 rounded-full text-[10px] font-bold border transition ${
                    selectedCategory === 'WORKFLOW'
                      ? 'bg-white/10 border-slate-700 text-white'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Workflows
                </button>
              </div>

              {/* Grid Directory Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                {filteredPackages.map((pkg) => (
                  <div key={pkg.id} className="glass-panel border-slate-800 rounded-2xl p-5 flex flex-col justify-between h-48 group hover:border-slate-700 transition relative">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded uppercase">
                          {pkg.type}
                        </span>
                        <span className="text-[9px] text-slate-500 flex items-center gap-1">
                          <Download className="h-3 w-3" /> {pkg.downloads} installs
                        </span>
                      </div>
                      <h3 className="text-xs font-bold text-slate-200 mt-2 block">{pkg.name}</h3>
                      <p className="text-[10px] text-slate-400 leading-relaxed line-clamp-3">{pkg.description}</p>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-800/40 pt-3 mt-3">
                      <div className="flex items-center gap-0.5 text-yellow-500 text-[10px] font-mono">
                        <Star className="h-3.5 w-3.5 fill-yellow-500" /> 4.9 <span className="text-slate-500 ml-1">(12 reviews)</span>
                      </div>
                      <button
                        onClick={() => handleInstall(pkg.id)}
                        className="px-3 py-1 bg-violet-600/10 border border-violet-500/20 hover:bg-violet-500/15 rounded-lg text-[10px] font-bold text-violet-400 flex items-center gap-1 transition"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" /> Install
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VIEW 2: DEVELOPER DASHBOARD */}
          {activeSubTab === 'DEV_DASHBOARD' && (
            <div className="space-y-6 max-w-5xl mx-auto">
              
              {/* Telemetry Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="glass-panel border-slate-800 rounded-2xl p-5 flex items-center gap-4">
                  <div className="h-10 w-10 rounded-xl bg-violet-600/10 border border-violet-500/20 flex items-center justify-center">
                    <Download className="h-5 w-5 text-violet-400" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Total Installs</span>
                    <span className="text-lg font-mono font-bold text-slate-200">1,842</span>
                  </div>
                </div>

                <div className="glass-panel border-slate-800 rounded-2xl p-5 flex items-center gap-4">
                  <div className="h-10 w-10 rounded-xl bg-emerald-600/10 border border-emerald-500/20 flex items-center justify-center">
                    <DollarSign className="h-5 w-5 text-emerald-400" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Monetized Earnings</span>
                    <span className="text-lg font-mono font-bold text-slate-200">$428.50</span>
                  </div>
                </div>

                <div className="glass-panel border-slate-800 rounded-2xl p-5 flex items-center gap-4">
                  <div className="h-10 w-10 rounded-xl bg-amber-600/10 border border-amber-500/20 flex items-center justify-center">
                    <Star className="h-5 w-5 text-amber-400" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Average Ratings</span>
                    <span className="text-lg font-mono font-bold text-slate-200">4.92 / 5.0</span>
                  </div>
                </div>
              </div>

              {/* Manifest Sandbox Editor */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="glass-panel border-slate-800 rounded-2xl p-5 space-y-4">
                  <span className="text-xs font-bold text-slate-200 block">Plugin manifest.json Config Specs</span>
                  <div className="bg-black/40 p-4 rounded-xl border border-slate-850 font-mono text-[9px] text-slate-350 space-y-1 overflow-x-auto">
                    <div>{`{`}</div>
                    <div className="pl-4">{`"id": "dev_pipeline_coordinator",`}</div>
                    <div className="pl-4">{`"publisher": "Acme Corp Developer",`}</div>
                    <div className="pl-4">{`"version": "1.0.0",`}</div>
                    <div className="pl-4">{`"permissions": ["workspace:read", "integrations:sync"],`}</div>
                    <div className="pl-4">{`"pricing": { "type": "free", "cents": 0 },`}</div>
                    <div className="pl-4">{`"entry": "src/index.js"`}</div>
                    <div>{`}`}</div>
                  </div>
                  <button className="w-full py-2 bg-violet-600/10 border border-violet-500/20 hover:bg-violet-500/15 text-violet-400 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition">
                    <Code className="h-4 w-4" /> Download Developer Plugin SDK
                  </button>
                </div>

                <div className="glass-panel border-slate-800 rounded-2xl p-5 space-y-4">
                  <span className="text-xs font-bold text-slate-200 block">Community feedback review logs</span>
                  <div className="space-y-3">
                    <div className="bg-black/20 p-3 rounded-lg border border-slate-850">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-300">Acme QA tester</span>
                        <span className="text-[9px] text-slate-500">2 hours ago</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
                        The GitHub pull synchronization worked immediately. Extracted code repo issues and enqueued background indexing. Excellent runtime!
                      </p>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          )}

        </main>
      </div>

      {/* Publish plugin wizard popup */}
      {isPublishingOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/40 pb-3">
              <span className="text-xs font-bold text-slate-350 uppercase tracking-wider">Publish New Plugin Package</span>
              <button onClick={() => setIsPublishingOpen(false)} className="text-slate-500 hover:text-slate-300">
                <Plus className="h-4 w-4 rotate-45" />
              </button>
            </div>

            <form onSubmit={handlePublishPlugin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Plugin Name</label>
                <input
                  type="text"
                  required
                  value={newPkgName}
                  onChange={(e) => setNewPkgName(e.target.value)}
                  placeholder="Enter name (e.g. Jira Issue Auto-Resolver)..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">manifest.json Description</label>
                <textarea
                  required
                  value={newPkgDesc}
                  onChange={(e) => setNewPkgDesc(e.target.value)}
                  placeholder="Detail capabilities and parameters schema..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-violet-500 h-20"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Plugin Category Type</label>
                <select
                  value={newPkgType}
                  onChange={(e) => setNewPkgType(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-violet-500"
                >
                  <option value="AGENT">AI Agent Preset</option>
                  <option value="CONNECTOR">Ecosystem Connector</option>
                  <option value="WORKFLOW">Workflow Template</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPublishingOpen(false)}
                  className="px-4 py-2 border border-slate-800 hover:bg-white/5 rounded-xl text-xs text-slate-450 hover:text-slate-200 transition"
                >
                  Cancel
                </button>
                <Button type="submit" variant="primary">
                  Publish Release
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default MarketplaceHome;
