import { Attendance } from '../attendance/attendance.model.js';
import { Task } from '../task/task.model.js';

function formatDuration(minutes?: number) {
  if (minutes === undefined || minutes === null) return null;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}

function formatTimeFromMinutes(minutes: number) {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = minutes % 60;
  return new Date(2000, 0, 1, hour, minute).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });
}

export const dashboardService = {
  async getEmployeeDashboardMetrics(userId: string, employeeEmail: string) {
    const now = new Date();
    const todayKey = getDateKey(now);
    const monthKey = todayKey.slice(0, 7);
    const [yearText, monthText] = monthKey.split('-');
    const nextMonthKey = new Date(Date.UTC(Number(yearText), Number(monthText), 1))
      .toISOString()
      .slice(0, 7);

    const [todayAttendance, monthAttendance, taskCount, completedTaskCount] = await Promise.all([
      Attendance.findOne({ userId, date: todayKey })
        .select('status firstCheckIn lastCheckOut targetWorkMinutes effectiveWorkedMinutes')
        .lean(),
      Attendance.find({
        userId,
        date: { $gte: `${monthKey}-01`, $lt: `${nextMonthKey}-01` }
      })
        .select('date status firstCheckIn lastCheckOut effectiveWorkedMinutes')
        .sort({ date: -1 })
        .lean(),
      Task.countDocuments({ employeeEmail }),
      Task.countDocuments({ employeeEmail, isCompleted: true })
    ]);

    const checkInRecords = monthAttendance.filter((record) => record.firstCheckIn);
    const targetMinutes = todayAttendance?.targetWorkMinutes || null;
    const workedMinutes = todayAttendance?.effectiveWorkedMinutes;
    const checkInMinutes = checkInRecords
      .map((record) => record.firstCheckIn)
      .filter((time): time is Date => time instanceof Date)
      .map((time) => time.getHours() * 60 + time.getMinutes());
    const checkOutMinutes = monthAttendance
      .map((record) => record.lastCheckOut)
      .filter((time): time is Date => time instanceof Date)
      .map((time) => time.getHours() * 60 + time.getMinutes());
    const average = (values: number[]) =>
      values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;

    return {
      today: {
        status: todayAttendance?.status || null,
        isCheckedIn: Boolean(todayAttendance?.firstCheckIn),
        isCheckedOut: Boolean(todayAttendance?.lastCheckOut),
        checkInTime: todayAttendance?.firstCheckIn
          ? todayAttendance.firstCheckIn.toISOString()
          : null,
        effectiveWorkedMinutes: workedMinutes ?? null,
        percentageOfTarget:
          targetMinutes && workedMinutes !== undefined
            ? Math.min(100, Math.round((workedMinutes / targetMinutes) * 100))
            : null,
        remainingTargetMinutes:
          targetMinutes && workedMinutes !== undefined
            ? Math.max(0, targetMinutes - workedMinutes)
            : null
      },
      attendanceStats: {
        recordedDays: monthAttendance.length,
        lateDays: monthAttendance.filter((record) => record.status === 'late').length,
        averageWorkedDuration: formatDuration(
          monthAttendance.length
            ? Math.round(
                monthAttendance.reduce((sum, record) => sum + (record.effectiveWorkedMinutes || 0), 0) /
                  monthAttendance.length
              )
            : undefined
        ),
        averageCheckIn: average(checkInMinutes) === null ? null : formatTimeFromMinutes(average(checkInMinutes)!),
        averageCheckOut: average(checkOutMinutes) === null ? null : formatTimeFromMinutes(average(checkOutMinutes)!)
      },
      taskStats: {
        activeTasksCount: taskCount - completedTaskCount,
        completedTasksCount: completedTaskCount,
        totalTasksCount: taskCount,
        completionRate: taskCount
          ? Math.round((completedTaskCount / taskCount) * 100)
          : 0
      }
    };
  }
};

export default dashboardService;
import { getDateKey } from '../../utils/date.util.js'
