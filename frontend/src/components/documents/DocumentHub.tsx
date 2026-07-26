import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';
import { Upload, Trash2, FileText, CheckCircle, AlertCircle, RefreshCw, X } from 'lucide-react';

interface Document {
  id: string;
  name: string;
  fileSize: number;
  mimeType: string;
  status: 'UPLOADED' | 'EXTRACTING' | 'CHUNKING' | 'EMBEDDING' | 'INDEXED' | 'FAILED';
  createdAt: string;
}

interface DocumentHubProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDocumentIds: string[];
  setSelectedDocumentIds: React.Dispatch<React.SetStateAction<string[]>>;
}

export const DocumentHub: React.FC<DocumentHubProps> = ({
  isOpen,
  onClose,
  selectedDocumentIds,
  setSelectedDocumentIds,
}) => {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [isDragActive, setIsDragActive] = useState(false);

  const fetchDocs = async () => {
    try {
      const response = await apiRequest('/documents');
      if (response && response.status === 'success') {
        setDocuments(response.data.documents);
      }
    } catch (e) {
      console.error('Failed to load documents:', e);
    }
  };

  // Poll progress if any document is processing
  useEffect(() => {
    fetchDocs();

    const interval = setInterval(() => {
      const hasUnfinished = documents.some(
        (doc) => !['INDEXED', 'FAILED'].includes(doc.status)
      );
      if (hasUnfinished) {
        fetchDocs();
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [documents.length]);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true);
    } else if (e.type === 'dragleave') {
      setIsDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    setUploadError('');

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await uploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await uploadFile(e.target.files[0]);
    }
  };

  const uploadFile = async (file: File) => {
    const maxLimit = 15 * 1024 * 1024;
    if (file.size > maxLimit) {
      setUploadError('File size exceeds 15MB limit');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    setIsUploading(true);

    try {
      const response = await apiRequest('/documents/upload', {
        method: 'POST',
        body: formData,
      });

      if (response && response.status === 'success') {
        fetchDocs();
      }
    } catch (error: any) {
      setUploadError(error.message || 'File upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (docId: string) => {
    try {
      await apiRequest(`/documents/${docId}`, {
        method: 'DELETE',
      });
      setSelectedDocumentIds((prev) => prev.filter((id) => id !== docId));
      fetchDocs();
    } catch (err) {
      console.error('Delete doc failed:', err);
    }
  };

  const toggleSelectDocument = (docId: string) => {
    setSelectedDocumentIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'INDEXED':
        return (
          <span className="flex items-center gap-1 text-[10px] text-green-400 font-semibold bg-green-500/10 px-2 py-0.5 rounded-full">
            <CheckCircle className="h-3 w-3" /> Ready
          </span>
        );
      case 'FAILED':
        return (
          <span className="flex items-center gap-1 text-[10px] text-red-400 font-semibold bg-red-500/10 px-2 py-0.5 rounded-full">
            <AlertCircle className="h-3 w-3" /> Failed
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 text-[10px] text-violet-400 font-semibold bg-violet-500/10 px-2 py-0.5 rounded-full animate-pulse">
            <RefreshCw className="h-3 w-3 animate-spin" /> {status.toLowerCase()}...
          </span>
        );
    }
  };

  if (!isOpen) return null;

  return (
    <aside className="w-96 h-screen glass-panel border-l border-slate-800/40 flex flex-col justify-between select-none z-10">
      {/* Header */}
      <div className="p-4 border-b border-slate-800/40 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-violet-400" />
          <h3 className="text-sm font-semibold text-slate-200">Document Intelligence</h3>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 text-slate-500 hover:text-slate-300 rounded-lg hover:bg-white/5 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Main Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Drag & Drop */}
        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          className={`relative border-2 border-dashed rounded-xl p-6 text-center transition-all duration-200 ${
            isDragActive
              ? 'border-violet-500 bg-violet-500/5'
              : 'border-slate-800 hover:border-slate-700 hover:bg-white/5'
          }`}
        >
          <input
            type="file"
            id="file-upload-input"
            multiple={false}
            onChange={handleFileInput}
            className="hidden"
            accept=".pdf,.docx,.doc,.txt,.csv,.md"
          />
          <label htmlFor="file-upload-input" className="cursor-pointer space-y-3 block">
            <div className="h-10 w-10 mx-auto rounded-lg bg-white/5 flex items-center justify-center border border-white/5">
              <Upload className="h-5 w-5 text-slate-400" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-300">Drag & Drop or Click to upload</p>
              <p className="text-[10px] text-slate-500 mt-1">PDF, Word, Text, CSV up to 15MB</p>
            </div>
          </label>
          {isUploading && (
            <div className="absolute inset-0 bg-background/80 flex flex-col items-center justify-center rounded-xl space-y-2">
              <RefreshCw className="h-6 w-6 text-violet-500 animate-spin" />
              <p className="text-xs text-slate-400">Uploading and saving buffer...</p>
            </div>
          )}
        </div>

        {uploadError && (
          <p className="text-[11px] text-red-400 text-center font-medium bg-red-950/20 border border-red-900/30 p-2 rounded-lg">
            {uploadError}
          </p>
        )}

        {/* Directory */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
              Indexed Documents ({documents.length})
            </span>
          </div>

          {documents.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-600">No documents uploaded yet</div>
          ) : (
            documents.map((doc) => {
              const isSelected = selectedDocumentIds.includes(doc.id);
              const isIndexed = doc.status === 'INDEXED';
              return (
                <div
                  key={doc.id}
                  className={`group relative flex items-start gap-3 p-3 rounded-xl border transition-all duration-200 ${
                    isSelected
                      ? 'bg-violet-600/5 border-violet-500/30'
                      : 'glass-panel border-slate-800/60 hover:border-slate-700/80'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={!isIndexed}
                    onChange={() => toggleSelectDocument(doc.id)}
                    className="mt-1 h-3.5 w-3.5 rounded border-slate-800 text-violet-600 focus:ring-violet-500 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                  />

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className="text-xs font-semibold text-slate-300 truncate pr-6 group-hover:text-slate-100 transition-colors">
                      {doc.name}
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-500">
                        {(doc.fileSize / 1024).toFixed(0)} KB
                      </span>
                      <span className="text-[10px] text-slate-600">•</span>
                      {getStatusBadge(doc.status)}
                    </div>
                  </div>

                  <button
                    onClick={() => handleDelete(doc.id)}
                    className="absolute right-2 top-2 p-1 text-slate-600 hover:text-red-400 hover:bg-red-500/5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="p-4 border-t border-slate-800/40 bg-black/10 text-center">
        <p className="text-xs text-slate-400">
          Selected for Chat Context:{' '}
          <strong className="text-violet-400">{selectedDocumentIds.length} file(s)</strong>
        </p>
      </div>
    </aside>
  );
};
