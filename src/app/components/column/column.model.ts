export interface Task {
  title: string;
  description?: string;
  priority?: string;
  dueDate?: string;
  assignee?: string;
  status: string;
}

export interface Column {
  name: string;
  color: string;
  backColor: string;
  tasks: Task[];
  order?: number;
}
