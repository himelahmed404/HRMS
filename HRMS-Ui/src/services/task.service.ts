import { apiClient } from './api.client';
import { ApiResponse } from '@/types/api.types';
import { TaskItem, TaskCategory, TaskPriority } from '@/types/task.types';

export const taskService = {
  /**
   * Get employee tasks from MongoDB
   */
  async getTasks(page = 1, search = "") {
    return apiClient.get<ApiResponse<TaskItem[]>>('/tasks', {
      params: { page, limit: 50, search },
    });
  },

  /**
   * Create a new task in MongoDB
   */
  async createTask(data: {
    title: string;
    category?: TaskCategory;
    priority?: TaskPriority;
    dueDateLabel?: string;
  }) {
    return apiClient.post<ApiResponse<TaskItem>>('/tasks', data);
  },

  /**
   * Toggle completion state of a task in MongoDB
   */
  async toggleTask(id: string) {
    return apiClient.patch<ApiResponse<TaskItem>>(`/tasks/${id}/toggle`);
  },

  /**
   * Delete a task from MongoDB
   */
  async deleteTask(id: string) {
    return apiClient.delete<ApiResponse<null>>(`/tasks/${id}`);
  },

  /**
   * Get task metrics
   */
  async getMetrics() {
    return apiClient.get<
      ApiResponse<{
        total: number;
        active: number;
        completed: number;
        percentage: number;
      }>
    >('/tasks/metrics');
  },
};

export default taskService;
