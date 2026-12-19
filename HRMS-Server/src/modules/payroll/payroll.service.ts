import { Payslip } from './payroll.model.js';

export const payrollService = {
  async getEmployeePayslips(employeeEmail: string, page = 1, limit = 50) {
    return Payslip.find({ employeeEmail })
      .sort({ periodKey: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();
  },

  async getPayslipByPeriod(employeeEmail: string, periodKey: string) {
    return Payslip.findOne({ employeeEmail, periodKey });
  },

  async submitInquiry(
    employeeEmail: string,
    periodKey: string,
    category: string,
    message: string
  ) {
    const slip = await Payslip.findOne({ employeeEmail, periodKey });
    if (!slip) {
      throw new Error(`Payslip for period ${periodKey} not found.`);
    }

    slip.inquiries.push({
      senderEmail: employeeEmail,
      category,
      message,
      status: 'PENDING',
      createdAt: new Date(),
    });

    return slip.save();
  },

  async getAllRecords(page = 1, limit = 50) {
    return Payslip.find()
      .sort({ periodKey: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();
  },
};

export default payrollService;
