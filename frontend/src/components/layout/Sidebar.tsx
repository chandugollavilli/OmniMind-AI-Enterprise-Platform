import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { Folder, LogOut, MessageSquare, Plus, Settings, User as UserIcon, BrainCircuit, Briefcase, Layers, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';

interface SidebarProps {
  activeChatId: string | null;
  setActiveChatId: (id: string | null) => void;
  chats: any[];
  setChats: React.Dispatch<React.SetStateAction<any[]>>;
  isLoadingChats: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeChatId,
  setActiveChatId,
  chats,
  setChats,
  isLoadingChats,
}) => {
  const { user, logout, activeWorkspaceId, activeProjectId, setActiveProjectId } = useAuth();
  const [workspace, setWorkspace] = useState<any>(null);

  // Find active workspace details
  useEffect(() => {
    if (user && activeWorkspaceId) {
      const currentWorkspace = user.workspaces.find((w) => w.id === activeWorkspaceId);
      setWorkspace(currentWorkspace || null);
    }
  }, [user, activeWorkspaceId]);

  const handleCreateChat = async () => {
    try {
      const response = await apiRequest('/chats', {
        method: 'POST',
        body: JSON.stringify({
          title: `Chat Session ${chats.length + 1}`,
          projectId: activeProjectId || undefined,
          modelName: 'meta/llama3-70b-instruct',
        }),
      });

      if (response && response.status === 'success') {
        const newChat = response.data.chat;
        setChats((prev) => [newChat, ...prev]);
        setActiveChatId(newChat.id);
      }
    } catch (e) {
      console.error('Failed to create chat:', e);
    }
  };

  return (
    <aside className="w-80 h-screen glass-panel border-r border-slate-800/40 flex flex-col justify-between select-none z-10">
      {/* Top Header - Brand & Workspace */}
      <div className="p-4 flex flex-col gap-4">
        <div className="flex items-center gap-2.5 px-2">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center text-lg shadow-md shadow-violet-500/20">
            🧠
          </div>
          <div>
            <h1 className="font-bold text-sm leading-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
              OmniMind OS
            </h1>
            <span className="text-[10px] uppercase font-semibold tracking-wider text-violet-400">
              AI OPERATING SYSTEM
            </span>
          </div>
        </div>

        {/* Workspace Dropdown */}
        <div className="w-full rounded-lg bg-white/5 border border-white/5 p-2 flex items-center justify-between text-xs cursor-pointer hover:bg-white/10 transition-colors">
          <span className="font-medium text-slate-300">{workspace?.name || 'Loading Workspace...'}</span>
          <span className="text-[10px] bg-violet-600/30 text-violet-300 px-1.5 py-0.5 rounded font-mono">
            ADMIN
          </span>
        </div>

        {/* Core Workspace Selector */}
        <div className="space-y-1 mt-2">
          <Link
            to="/chat"
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
              window.location.pathname === '/chat'
                ? 'bg-violet-600/10 border border-violet-500/20 text-violet-300 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            <span>AI Chat Hub</span>
          </Link>
          <Link
            to="/agents"
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
              window.location.pathname === '/agents'
                ? 'bg-violet-600/10 border border-violet-500/20 text-violet-300 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
            }`}
          >
            <BrainCircuit className="h-4 w-4" />
            <span>AI Agent Loop</span>
          </Link>
          <Link
            to="/missions"
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
              window.location.pathname === '/missions'
                ? 'bg-violet-600/10 border border-violet-500/20 text-violet-300 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
            }`}
          >
            <Briefcase className="h-4 w-4" />
            <span>AI Employees</span>
          </Link>
          <Link
            to="/admin"
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
              window.location.pathname === '/admin'
                ? 'bg-violet-600/10 border border-violet-500/20 text-violet-300 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
            }`}
          >
            <Settings className="h-4 w-4" />
            <span>SaaS Settings</span>
          </Link>
          <Link
            to="/integrations"
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
              window.location.pathname === '/integrations'
                ? 'bg-violet-600/10 border border-violet-500/20 text-violet-300 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Integrations</span>
          </Link>
          <Link
            to="/marketplace"
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
              window.location.pathname === '/marketplace'
                ? 'bg-violet-600/10 border border-violet-500/20 text-violet-300 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Marketplace</span>
          </Link>
        </div>
      </div>

      {/* Projects list */}
      <div className="px-4 flex-1 overflow-y-auto space-y-6">
        <div>
          <div className="flex items-center justify-between px-2 mb-2">
            <span className="text-[11px] font-semibold text-slate-500 tracking-wider uppercase">
              Workspace Projects
            </span>
            <Plus className="h-3 w-3 text-slate-500 hover:text-slate-200 cursor-pointer" />
          </div>
          <div className="space-y-1">
            {workspace?.projects.map((proj: any) => {
              const isActive = proj.id === activeProjectId;
              return (
                <div
                  key={proj.id}
                  onClick={() => setActiveProjectId(proj.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all duration-200 ${
                    isActive
                      ? 'bg-violet-600/10 text-violet-300 border-l-2 border-violet-500 pl-2.5'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                  }`}
                >
                  <Folder className="h-3.5 w-3.5" />
                  <span>{proj.name}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chat History Panel */}
        <div>
          <div className="flex items-center justify-between px-2 mb-2">
            <span className="text-[11px] font-semibold text-slate-500 tracking-wider uppercase">
              Recent Conversations
            </span>
            <button
              onClick={handleCreateChat}
              className="p-1 hover:bg-white/5 rounded text-slate-500 hover:text-slate-200 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-1 max-h-60 overflow-y-auto pr-1">
            {isLoadingChats ? (
              <div className="text-center py-4 text-xs text-slate-500">Loading Chats...</div>
            ) : chats.length === 0 ? (
              <div className="text-center py-4 text-xs text-slate-600">No active chats</div>
            ) : (
              chats.map((c) => {
                const isActive = c.id === activeChatId;
                return (
                  <div
                    key={c.id}
                    onClick={() => setActiveChatId(c.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all duration-200 truncate ${
                      isActive
                        ? 'bg-white/10 text-slate-100 border border-white/10'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-slate-500" />
                    <span className="truncate">{c.title}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Footer Profile & Actions */}
      <div className="p-4 border-t border-slate-800/40 space-y-3 bg-black/10">
        <div className="flex items-center gap-3 px-2">
          <div className="h-8 w-8 rounded-full bg-slate-800 flex items-center justify-center border border-white/10">
            <UserIcon className="h-4 w-4 text-slate-400" />
          </div>
          <div className="flex-1 truncate">
            <p className="text-xs font-semibold text-slate-200 truncate">
              {user?.firstName} {user?.lastName}
            </p>
            <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <button className="flex items-center justify-center gap-1.5 py-2 glass-panel hover:glass-panel-active rounded-lg text-slate-400 hover:text-slate-200 transition-colors">
            <Settings className="h-3.5 w-3.5" />
            <span>Settings</span>
          </button>
          <button
            onClick={logout}
            className="flex items-center justify-center gap-1.5 py-2 bg-red-950/10 hover:bg-red-950/20 border border-red-900/10 hover:border-red-900/20 rounded-lg text-red-400/80 hover:text-red-400 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
