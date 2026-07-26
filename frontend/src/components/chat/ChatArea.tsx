import React, { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../../lib/api';
import { Send, Sparkles, ChevronDown, ChevronUp, Bot, BrainCircuit, FileText } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Button } from '../ui/button';

interface Citation {
  index: number;
  documentName: string;
  documentId: string;
  pageNumber: number | null;
  excerpt: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  reasoningContent?: string | null;
  citations?: Citation[];
  createdAt: string;
}

interface ChatAreaProps {
  activeChatId: string | null;
  selectedDocumentIds: string[];
  setSelectedDocumentIds: React.Dispatch<React.SetStateAction<string[]>>;
  isDocHubOpen: boolean;
  onToggleDocHub: () => void;
}

export const ChatArea: React.FC<ChatAreaProps> = ({
  activeChatId,
  selectedDocumentIds,
  setSelectedDocumentIds,
  isDocHubOpen,
  onToggleDocHub,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeModel, setActiveModel] = useState('meta/llama3-70b-instruct');
  
  // Streaming states
  const [streamingContent, setStreamingContent] = useState('');
  const [streamingReasoning, setStreamingReasoning] = useState('');
  const [streamingCitations, setStreamingCitations] = useState<Citation[]>([]);
  const [isCurrentlyStreaming, setIsCurrentlyStreaming] = useState(false);

  // Toggle reasoning blocks individually
  const [expandedReasoningIds, setExpandedReasoningIds] = useState<Record<string, boolean>>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const toggleReasoning = (msgId: string) => {
    setExpandedReasoningIds((prev) => ({
      ...prev,
      [msgId]: !prev[msgId],
    }));
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Fetch messages when chat session changes
  useEffect(() => {
    if (activeChatId) {
      setMessages([]);
      setStreamingContent('');
      setStreamingReasoning('');
      setStreamingCitations([]);
      setIsCurrentlyStreaming(false);
      
      const fetchMessages = async () => {
        setIsLoading(true);
        try {
          const response = await apiRequest(`/chats/${activeChatId}/messages`);
          if (response && response.status === 'success') {
            setMessages(response.data.messages);
            
            // Auto expand reasoning logs for all assistant messages
            const autoExpand: Record<string, boolean> = {};
            response.data.messages.forEach((msg: Message) => {
              if (msg.reasoningContent) {
                autoExpand[msg.id] = true;
              }
            });
            setExpandedReasoningIds(autoExpand);
          }
        } catch (e) {
          console.error('Failed to load chat messages:', e);
        } finally {
          setIsLoading(false);
        }
      };

      fetchMessages();
    }
  }, [activeChatId]);

  // Scroll on message updates or streaming tokens
  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingContent, streamingReasoning]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isCurrentlyStreaming) return;

    const isDocChat = selectedDocumentIds.length > 0;
    if (!isDocChat && !activeChatId) return;

    const userPromptText = prompt;
    setPrompt('');
    setIsCurrentlyStreaming(true);
    setStreamingContent('');
    setStreamingReasoning('');
    setStreamingCitations([]);

    // Optimistically add user message to list
    const tempUserMsgId = Math.random().toString();
    const userMsg: Message = {
      id: tempUserMsgId,
      role: 'user',
      content: userPromptText,
      createdAt: new Date().toISOString(),
    };
    
    // Always append user message immediately to the feed
    setMessages((prev) => [...prev, userMsg]);

    try {
      const url = isDocChat ? '/documents/chat' : `/chats/${activeChatId}/stream`;
      const body = isDocChat
        ? { prompt: userPromptText, documentIds: selectedDocumentIds }
        : { prompt: userPromptText };

      const response = await apiRequest(url, {
        method: 'POST',
        body: JSON.stringify(body),
      });

      if (!response.body) {
        throw new Error('SSE stream body empty');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let activeCitations: Citation[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const cleanLine = line.trim();
          if (!cleanLine) continue;
          if (cleanLine === 'data: [DONE]') continue;

          if (cleanLine.startsWith('data: ')) {
            const dataStr = cleanLine.slice(6);
            try {
              const parsed = JSON.parse(dataStr);
              if (parsed.event === 'user_message' && !isDocChat) {
                // Remove duplicates if the server returns user message
                setMessages((prev) => prev.filter(m => m.id !== tempUserMsgId).concat(parsed.message));
              } else if (parsed.event === 'citations') {
                activeCitations = parsed.citations;
                setStreamingCitations(parsed.citations);
              } else if (parsed.event === 'chunk') {
                if (parsed.reasoning) {
                  setStreamingReasoning((prev) => prev + parsed.reasoning);
                }
                if (parsed.content) {
                  setStreamingContent((prev) => prev + parsed.content);
                }
              } else if (parsed.event === 'done') {
                if (isDocChat) {
                  const assistantMsg: Message = {
                    id: Math.random().toString(),
                    role: 'assistant',
                    content: parsed.content,
                    reasoningContent: parsed.reasoning || null,
                    citations: activeCitations,
                    createdAt: new Date().toISOString(),
                  };
                  setMessages((prev) => [...prev, assistantMsg]);
                } else {
                  setMessages((prev) => [...prev, parsed.message]);
                }
                setStreamingContent('');
                setStreamingReasoning('');
                setStreamingCitations([]);
              }
            } catch (err) {
              // Ignore incomplete lines
            }
          }
        }
      }
    } catch (err) {
      console.error('Streaming error:', err);
    } finally {
      setIsCurrentlyStreaming(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  if (!activeChatId && selectedDocumentIds.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-[#030014] relative overflow-hidden">
        <div className="glow-orb glow-orb-primary"></div>
        <div className="glow-orb glow-orb-secondary"></div>
        
        <div className="z-10 max-w-lg space-y-6">
          <div className="h-16 w-16 mx-auto rounded-2xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center text-3xl shadow-xl shadow-violet-500/20">
            🧠
          </div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
            Welcome to OmniMind AI OS
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            The world's smartest AI Workspace. Select an existing conversation or toggle the Document Hub to select grounding context files.
          </p>
          <div className="flex justify-center gap-3">
            <Button onClick={onToggleDocHub} variant="primary">
              <FileText className="h-4 w-4" /> Open Document Hub
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col justify-between h-screen bg-[#030014] relative">
      {/* Header */}
      <header className="glass-panel border-b border-slate-800/40 px-6 py-4 flex items-center justify-between z-10">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-violet-400" />
            <span className="text-xs font-semibold text-slate-300 tracking-wider">AI ASSISTANT</span>
          </div>

          <button
            type="button"
            onClick={onToggleDocHub}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
              isDocHubOpen
                ? 'bg-violet-600/10 border-violet-500/30 text-violet-300'
                : 'glass-panel border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Document Hub {selectedDocumentIds.length > 0 && `(${selectedDocumentIds.length})`}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={activeModel}
            onChange={(e) => setActiveModel(e.target.value)}
            className="bg-slate-900 border border-slate-800 text-slate-300 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-violet-500 cursor-pointer"
          >
            <option value="meta/llama3-70b-instruct">Llama 3 70B NIM</option>
            <option value="deepseek-ai/deepseek-r1">DeepSeek R1 Reasoning</option>
            <option value="nvidia/llama-3.1-nemotron-70b-instruct">Nemotron 70B</option>
          </select>
        </div>
      </header>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto px-6 py-8 space-y-6">
        {isLoading ? (
          <div className="text-center text-slate-500 text-xs mt-8">Retrieving conversation history...</div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div key={msg.id} className={`flex gap-4 ${isUser ? 'justify-end' : 'justify-start'}`}>
                {!isUser && (
                  <div className="h-8 w-8 rounded-lg bg-violet-600/10 border border-violet-500/20 flex items-center justify-center text-sm shadow-md">
                    🤖
                  </div>
                )}
                <div className={`max-w-[70%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  isUser
                    ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-500/10'
                    : 'glass-panel text-slate-200 border border-slate-800'
                }`}>
                  {/* Reasoning block */}
                  {!isUser && msg.reasoningContent && (
                    <div className="mb-3 rounded-lg bg-slate-950/40 border border-slate-800/60 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleReasoning(msg.id)}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs text-violet-400 bg-slate-950/20 border-b border-slate-800/40 hover:bg-slate-950/40 transition-colors"
                      >
                        <span className="flex items-center gap-1.5 font-mono">
                          <BrainCircuit className="h-3.5 w-3.5" />
                          NVIDIA NIM Reasoning Chain
                        </span>
                        {expandedReasoningIds[msg.id] ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>
                      {expandedReasoningIds[msg.id] && (
                        <div className="p-3 text-xs text-slate-400 font-mono whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                          {msg.reasoningContent.replace(/<\/?thought>/g, '')}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Message Content */}
                  <ReactMarkdown
                    components={{
                      code({ node, inline, className, children, ...props }: any) {
                        const match = /language-(\w+)/.exec(className || '');
                        return !inline && match ? (
                          <SyntaxHighlighter
                            style={vscDarkPlus}
                            language={match[1]}
                            PreTag="div"
                            {...props}
                          >
                            {String(children).replace(/\n$/, '')}
                          </SyntaxHighlighter>
                        ) : (
                          <code className="bg-slate-950/60 text-violet-300 px-1 py-0.5 rounded font-mono text-xs" {...props}>
                            {children}
                          </code>
                        );
                      },
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>

                  {/* Citations block */}
                  {!isUser && msg.citations && msg.citations.length > 0 && (
                    <div className="mt-3 border-t border-slate-800/60 pt-2.5 space-y-1.5">
                      <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Citations & Sources</p>
                      <div className="grid grid-cols-1 gap-1.5 max-h-40 overflow-y-auto">
                        {msg.citations.map((cit) => (
                          <div key={cit.index} className="text-[11px] text-slate-400 bg-white/5 border border-white/5 p-2 rounded-lg">
                            <span className="font-semibold text-violet-400 mr-1.5">[{cit.index}]</span>
                            <span className="font-medium text-slate-300">{cit.documentName}</span>
                            {cit.pageNumber && <span className="text-[10px] text-slate-500 ml-1">(Page {cit.pageNumber})</span>}
                            <p className="text-slate-500 mt-1 italic leading-normal font-sans line-clamp-2 hover:line-clamp-none cursor-pointer transition-all">{cit.excerpt}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {/* Streaming Bubble */}
        {isCurrentlyStreaming && (streamingContent || streamingReasoning) && (
          <div className="flex gap-4 justify-start">
            <div className="h-8 w-8 rounded-lg bg-violet-600/10 border border-violet-500/20 flex items-center justify-center text-sm shadow-md">
              🤖
            </div>
            <div className="max-w-[70%] rounded-xl px-4 py-3 text-sm leading-relaxed glass-panel text-slate-200 border border-slate-800">
              {streamingReasoning && (
                <div className="mb-3 rounded-lg bg-slate-950/40 border border-slate-800/60 overflow-hidden">
                  <div className="w-full flex items-center justify-between px-3 py-2 text-xs text-violet-400 bg-slate-950/20 border-b border-slate-800/40">
                    <span className="flex items-center gap-1.5 font-mono">
                      <BrainCircuit className="h-3.5 w-3.5 animate-pulse" />
                      NVIDIA NIM Reasoning Chain
                    </span>
                  </div>
                  <div className="p-3 text-xs text-slate-400 font-mono whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                    {streamingReasoning.replace(/<\/?thought>/g, '')}
                  </div>
                </div>
              )}

              {streamingContent ? (
                <ReactMarkdown
                  components={{
                    code({ node, inline, className, children, ...props }: any) {
                      const match = /language-(\w+)/.exec(className || '');
                      return !inline && match ? (
                        <SyntaxHighlighter
                          style={vscDarkPlus}
                          language={match[1]}
                          PreTag="div"
                          {...props}
                        >
                          {String(children).replace(/\n$/, '')}
                        </SyntaxHighlighter>
                      ) : (
                        <code className="bg-slate-950/60 text-violet-300 px-1 py-0.5 rounded font-mono text-xs" {...props}>
                          {children}
                        </code>
                      );
                    },
                  }}
                >
                  {streamingContent}
                </ReactMarkdown>
              ) : (
                <div className="flex items-center gap-2 py-1 text-slate-400 text-xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-violet-400 animate-bounce"></span>
                  <span className="h-1.5 w-1.5 rounded-full bg-violet-400 animate-bounce delay-75"></span>
                  <span className="h-1.5 w-1.5 rounded-full bg-violet-400 animate-bounce delay-150"></span>
                </div>
              )}

              {streamingCitations.length > 0 && (
                <div className="mt-3 border-t border-slate-800/60 pt-2.5 space-y-1.5">
                  <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Citations & Sources</p>
                  <div className="grid grid-cols-1 gap-1.5 max-h-40 overflow-y-auto">
                    {streamingCitations.map((cit) => (
                      <div key={cit.index} className="text-[11px] text-slate-400 bg-white/5 border border-white/5 p-2 rounded-lg">
                        <span className="font-semibold text-violet-400 mr-1.5">[{cit.index}]</span>
                        <span className="font-medium text-slate-300">{cit.documentName}</span>
                        {cit.pageNumber && <span className="text-[10px] text-slate-500 ml-1">(Page {cit.pageNumber})</span>}
                        <p className="text-slate-500 mt-1 italic leading-normal font-sans line-clamp-2 hover:line-clamp-none cursor-pointer transition-all">{cit.excerpt}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input panel container */}
      <footer className="p-6 bg-gradient-to-t from-[#030014] to-transparent">
        {selectedDocumentIds.length > 0 && (
          <div className="max-w-4xl mx-auto mb-2 px-4 py-2 bg-violet-600/10 border border-violet-500/20 text-violet-300 text-xs rounded-xl flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium">
              <Sparkles className="h-3.5 w-3.5" />
              Chat Grounded on {selectedDocumentIds.length} active documents
            </span>
            <button
              type="button"
              onClick={() => setSelectedDocumentIds([])}
              className="text-[10px] uppercase font-bold text-slate-400 hover:text-slate-200 transition-colors"
            >
              Clear context
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="max-w-4xl mx-auto glass-panel rounded-2xl p-2 flex items-end gap-2 border border-slate-800/80">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={selectedDocumentIds.length > 0 ? "Ask a question about the active files..." : "Ask OmniMind OS anything... (Press Enter to send)"}
            rows={1}
            disabled={isCurrentlyStreaming}
            className="flex-1 bg-transparent resize-none border-none text-sm text-slate-200 py-2.5 px-3 focus:outline-none max-h-32 min-h-[40px] placeholder-slate-500"
          />
          <button
            type="submit"
            disabled={!prompt.trim() || isCurrentlyStreaming}
            className="h-10 w-10 rounded-xl bg-violet-600 hover:bg-violet-500 flex items-center justify-center text-white disabled:opacity-40 disabled:pointer-events-none transition-colors active:scale-95 shadow-md shadow-violet-500/10"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </footer>
    </div>
  );
};
