export enum TaskStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export interface TaskContext {
  taskId: string;
  createdAt: Date;
  status: TaskStatus;
  metadata?: Record<string, unknown>;
}

export interface TaskResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface TradeTimeoutContext extends TaskContext {
  tradeId: string;
  userId: string;
  botId: string;
}

export interface InventorySyncContext extends TaskContext {
  botId: string;
  retryCount: number;
}