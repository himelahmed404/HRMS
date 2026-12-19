"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { TaskItem, TaskPriority, TaskCategory } from "@/types/task.types";
import { taskService } from "@/services/task.service";

interface TaskContextType {
  tasks: TaskItem[];
  activeCount: number;
  completedCount: number;
  isLoading: boolean;
  hasMoreTasks: boolean;
  isLoadingMoreTasks: boolean;
  error: string | null;
  loadMoreTasks: () => Promise<void>;
  toggleTask: (id: string) => Promise<void>;
  addTask: (title: string, priority: TaskPriority, category: TaskCategory) => Promise<boolean>;
  deleteTask: (id: string) => Promise<void>;
  refreshTasks: (search?: string) => Promise<void>;
}

const TaskContext = createContext<TaskContextType>({
  tasks: [],
  activeCount: 0,
  completedCount: 0,
  isLoading: true,
  hasMoreTasks: false,
  isLoadingMoreTasks: false,
  error: null,
  loadMoreTasks: async () => {},
  toggleTask: async () => {},
  addTask: async () => false,
  deleteTask: async () => {},
  refreshTasks: async () => {},
});

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unable to load tasks.";
}

function mapTask(task: TaskItem): TaskItem {
  const id = task._id || task.id;
  if (!id) {
    throw new Error("The server returned a task without an ID.");
  }
  return { ...task, id };
}

export function TaskProvider({ children }: { children: React.ReactNode }) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMoreTasks, setIsLoadingMoreTasks] = useState(false);
  const [hasMoreTasks, setHasMoreTasks] = useState(false);
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCount, setActiveCount] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const loadTasksFromBackend = useCallback(async (search = "") => {
    setIsLoading(true);
    setError(null);
    setSearchTerm(search);
    try {
      const metricsPromise = search
        ? Promise.resolve(null)
        : taskService.getMetrics().catch((metricsError) => {
            setError(getErrorMessage(metricsError));
            return null;
          });
      const res = await taskService.getTasks(1, search);
      const metrics = await metricsPromise;
      const taskData = Array.isArray(res?.data) ? res.data : [];
      setTasks(taskData.map(mapTask));
      setPage(1);
      const total = res.pagination?.total ?? taskData.length;
      setHasMoreTasks(total > taskData.length);
      if (metrics?.data) {
        setActiveCount(metrics.data.active);
        setCompletedCount(metrics.data.completed);
      } else if (!search) {
        const completed = taskData.filter((task) => task.isCompleted).length;
        setCompletedCount(completed);
        setActiveCount(taskData.length - completed);
      }
    } catch (loadError) {
      setTasks([]);
      setHasMoreTasks(false);
      setError(getErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadTasksFromBackend());
  }, [loadTasksFromBackend]);

  const loadMoreTasks = useCallback(async () => {
    if (!hasMoreTasks || isLoadingMoreTasks) return;
    const nextPage = page + 1;
    setIsLoadingMoreTasks(true);
    setError(null);
    try {
      const res = await taskService.getTasks(nextPage, searchTerm);
      const taskData = Array.isArray(res?.data) ? res.data.map(mapTask) : [];
      setTasks((current) => {
        const existingIds = new Set(current.map((task) => task.id));
        return [...current, ...taskData.filter((task) => !existingIds.has(task.id))];
      });
      setPage(nextPage);
      const total = res.pagination?.total;
      setHasMoreTasks(
        typeof total === "number" ? nextPage * (res.pagination?.limit ?? 50) < total : taskData.length === 50
      );
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setIsLoadingMoreTasks(false);
    }
  }, [hasMoreTasks, isLoadingMoreTasks, page, searchTerm]);

  const toggleTask = async (id: string) => {
    setError(null);
    try {
      const res = await taskService.toggleTask(id);
      if (res?.data) {
        const updatedTask = mapTask(res.data);
        const currentTask = tasks.find((task) => task.id === id);
        if (currentTask && currentTask.isCompleted !== updatedTask.isCompleted) {
          setCompletedCount((count) => count + (updatedTask.isCompleted ? 1 : -1));
          setActiveCount((count) => count + (updatedTask.isCompleted ? -1 : 1));
        }
        setTasks((current) => current.map((task) => task.id === id ? updatedTask : task));
      }
    } catch (taskError) {
      setError(getErrorMessage(taskError));
    }
  };

  const addTask = async (
    title: string,
    priority: TaskPriority,
    category: TaskCategory
  ) => {
    setError(null);
    try {
      const res = await taskService.createTask({ title: title.trim(), priority, category });
      if (!res?.data) {
        throw new Error("The server did not return the created task.");
      }
      const newTask = mapTask(res.data);
      setTasks((current) => [newTask, ...current]);
      setActiveCount((count) => count + 1);
      return true;
    } catch (taskError) {
      setError(getErrorMessage(taskError));
      return false;
    }
  };

  const deleteTask = async (id: string) => {
    setError(null);
    try {
      await taskService.deleteTask(id);
      const deletedTask = tasks.find((task) => task.id === id);
      setTasks((current) => current.filter((task) => task.id !== id));
      if (deletedTask) {
        if (deletedTask.isCompleted) {
          setCompletedCount((count) => Math.max(0, count - 1));
        } else {
          setActiveCount((count) => Math.max(0, count - 1));
        }
      }
      await loadTasksFromBackend(searchTerm);
    } catch (taskError) {
      setError(getErrorMessage(taskError));
    }
  };

  return (
    <TaskContext.Provider
      value={{
        tasks,
        activeCount,
        completedCount,
        isLoading,
        hasMoreTasks,
        isLoadingMoreTasks,
        error,
        loadMoreTasks,
        toggleTask,
        addTask,
        deleteTask,
        refreshTasks: loadTasksFromBackend,
      }}
    >
      {children}
    </TaskContext.Provider>
  );
}

export function useTasks() {
  return useContext(TaskContext);
}
