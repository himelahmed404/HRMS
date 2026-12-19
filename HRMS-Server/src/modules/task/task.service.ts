import type { FilterQuery } from 'mongoose'
import { Task } from './task.model.js'
import type { ITask, TaskCategory, TaskPriority } from './task.interface.js'
import { escapeRegex } from '../../utils/query.util.js'

export const taskService = {
  async getEmployeeTasks(
    employeeEmail: string,
    page = 1,
    limit = 50,
    search?: string
  ) {
    const filter: FilterQuery<ITask> = { employeeEmail };
    if (search) {
      filter.title = { $regex: escapeRegex(search), $options: 'i' };
    }
    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .sort({ order: 1, createdAt: -1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Task.countDocuments(filter)
    ]);
    return { tasks, total };
  },

  async createTask(data: {
    title: string;
    category?: TaskCategory;
    priority?: TaskPriority;
    dueDateLabel?: string;
    employeeEmail: string;
    userId?: string;
  }) {
    const category = data.category || 'today';
    const count = await Task.countDocuments({ employeeEmail: data.employeeEmail });
    const newTask = new Task({
      title: data.title,
      category,
      priority: data.priority || 'Normal',
      dueDateLabel: data.dueDateLabel || category.charAt(0).toUpperCase() + category.slice(1),
      employeeEmail: data.employeeEmail,
      userId: data.userId,
      order: count + 1,
      isCompleted: false,
    });
    return newTask.save();
  },

  async toggleTask(taskId: string, employeeEmail: string) {
    const task = await Task.findOne({ _id: taskId, employeeEmail });
    if (!task) {
      throw new Error('Task not found.');
    }

    task.isCompleted = !task.isCompleted;
    task.completedAt = task.isCompleted ? new Date() : undefined;
    return task.save();
  },

  async deleteTask(taskId: string, employeeEmail: string) {
    return Task.findOneAndDelete({ _id: taskId, employeeEmail });
  },

  async getMetrics(employeeEmail: string) {
    const filter = { employeeEmail };
    const [total, completed] = await Promise.all([
      Task.countDocuments(filter),
      Task.countDocuments({ ...filter, isCompleted: true })
    ]);
    return {
      total,
      active: total - completed,
      completed,
      percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  },
};

export default taskService;
