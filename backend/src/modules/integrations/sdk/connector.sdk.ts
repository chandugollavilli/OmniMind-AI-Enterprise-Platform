export interface ConnectorSyncResult {
  status: 'COMPLETED' | 'FAILED';
  recordsSynced: number;
  error?: string;
}

export interface ConnectorSearchResult {
  title: string;
  source: string;
  url?: string;
  snippet: string;
  score: number;
}

export abstract class BaseConnector {
  abstract id: string;
  abstract name: string;
  abstract version: string;
  abstract publisher: string;
  abstract icon: string;
  abstract description: string;
  abstract permissions: string[];
  abstract capabilities: string[]; // READ, WRITE, SEARCH, STREAM, UPLOAD, etc.

  abstract connect(orgId: string, credentials: any): Promise<{ accountId: string; status: string }>;
  
  abstract disconnect(accountId: string): Promise<void>;
  
  abstract health(accountId: string): Promise<'HEALTHY' | 'ERROR'>;
  
  abstract sync(accountId: string, syncJobId: string, syncType: 'FULL' | 'INCREMENTAL'): Promise<ConnectorSyncResult>;

  abstract search(accountId: string, query: string): Promise<ConnectorSearchResult[]>;

  abstract events(accountId: string): Promise<any[]>;

  abstract metadata(): any;

  abstract configuration(): any; // Configuration schema mapping

  abstract validate(credentials: any): Promise<boolean>;
}
