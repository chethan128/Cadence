import type { Goal, Habit, JournalEntry, Reminder, Task } from '../types/tracker';

export interface WorkspaceBackup {
  exportedAt: string;
  version: number;
  tasks: Task[];
  goals: Goal[];
  reminders: Reminder[];
  journalEntries: JournalEntry[];
  habits: Habit[];
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeCSV(val: string | number | boolean): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTasksToCSV(tasks: Task[]): void {
  const headers = [
    'ID',
    'Title',
    'Priority',
    'Category',
    'Status',
    'Due Date',
    'Estimated Hours',
    'Actual Hours',
    'Project',
    'Recurrence',
    'Completed At',
  ];
  const rows = tasks.map((t) =>
    [
      t.id,
      t.title,
      t.priority,
      t.category,
      t.status,
      t.dueDate,
      t.estimatedHours,
      t.actualHours,
      t.project,
      t.recurrence,
      t.completedAt,
    ]
      .map(escapeCSV)
      .join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  triggerDownload(`cadence-tasks-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8;');
}

export function exportWorkspaceJSON(data: Omit<WorkspaceBackup, 'exportedAt' | 'version'>): void {
  const payload: WorkspaceBackup = {
    exportedAt: new Date().toISOString(),
    version: 1,
    ...data,
  };
  triggerDownload(
    `cadence-backup-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(payload, null, 2),
    'application/json'
  );
}

export function parseWorkspaceBackup(rawJson: string): WorkspaceBackup {
  const parsed = JSON.parse(rawJson);
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !Array.isArray(parsed.tasks) ||
    !Array.isArray(parsed.goals) ||
    !Array.isArray(parsed.reminders) ||
    !Array.isArray(parsed.journalEntries) ||
    !Array.isArray(parsed.habits)
  ) {
    throw new Error('Invalid backup format. Expected tasks, goals, reminders, journalEntries, and habits arrays.');
  }
  return parsed as WorkspaceBackup;
}
