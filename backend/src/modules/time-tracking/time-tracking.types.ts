export interface StartTimerInput {
  taskId: string;
  notes?: string | null;
}

export interface StopTimerInput {
  notes?: string | null;
}

export interface StartedTimerDto {
  id: string;
  taskId: string;
  taskTitle: string;
  startedAt: Date;
  endedAt: null;
  notes: string | null;
}

export interface StoppedTimerDto {
  id: string;
  taskId: string;
  taskTitle: string;
  startedAt: Date;
  endedAt: Date;
  durationSeconds: number;
  notes: string | null;
  taskTotalTrackedSeconds: number;
}

export interface ActiveTimerDto {
  id: string;
  taskId: string;
  taskTitle: string;
  startedAt: Date;
  elapsedSeconds: number;
  notes: string | null;
}
