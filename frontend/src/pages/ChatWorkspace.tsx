import React, { useEffect, useState } from 'react';
import { Sidebar } from '../components/layout/Sidebar';
import { ChatArea } from '../components/chat/ChatArea';
import { DocumentHub } from '../components/documents/DocumentHub';
import { apiRequest } from '../lib/api';

export const ChatWorkspace: React.FC = () => {
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [chats, setChats] = useState<any[]>([]);
  const [isLoadingChats, setIsLoadingChats] = useState(true);

  // Document Intelligence Panel Layout states
  const [isDocHubOpen, setIsDocHubOpen] = useState(false);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);

  useEffect(() => {
    const fetchChats = async () => {
      try {
        const response = await apiRequest('/chats');
        if (response && response.status === 'success') {
          setChats(response.data.chats);
          if (response.data.chats.length > 0) {
            setActiveChatId(response.data.chats[0].id);
          }
        }
      } catch (e) {
        console.error('Failed to load chats:', e);
      } finally {
        setIsLoadingChats(false);
      }
    };

    fetchChats();
  }, []);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#030014]">
      {/* Sidebar Panel - Left */}
      <Sidebar
        activeChatId={activeChatId}
        setActiveChatId={setActiveChatId}
        chats={chats}
        setChats={setChats}
        isLoadingChats={isLoadingChats}
      />
      
      {/* Main Workspace Feed - Center */}
      <ChatArea
        activeChatId={activeChatId}
        selectedDocumentIds={selectedDocumentIds}
        setSelectedDocumentIds={setSelectedDocumentIds}
        isDocHubOpen={isDocHubOpen}
        onToggleDocHub={() => setIsDocHubOpen((prev) => !prev)}
      />

      {/* Document Intelligence Hub panel - Right */}
      <DocumentHub
        isOpen={isDocHubOpen}
        onClose={() => setIsDocHubOpen(false)}
        selectedDocumentIds={selectedDocumentIds}
        setSelectedDocumentIds={setSelectedDocumentIds}
      />
    </div>
  );
};
