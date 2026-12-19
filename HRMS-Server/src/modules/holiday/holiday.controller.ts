import type { NextFunction, Request, Response } from 'express'
import Holiday from './holiday.model.js'
import { logger } from '../../config/index.js'
import { asString, parsePagination } from '../../utils/query.util.js'

export const getAllHolidaysController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.userId
    const username = req.username

    const month = asString(req.query.month, 2)
    const year = asString(req.query.year, 4)

    logger.info({
      message: 'Fetching holidays with filters',
      userId,
      username,
      month,
      year
    })

    const filter: Record<string, any> = {}

    // --- Year & Month Filtering ---
    if (year) {
      const targetYear = Number(year)
      const targetMonthInput = month ? Number(month) : undefined
      if (
        !/^\d{4}$/.test(year) ||
        targetYear < 1900 ||
        targetYear > 9999 ||
        (targetMonthInput !== undefined &&
          (!Number.isInteger(targetMonthInput) ||
            targetMonthInput < 1 ||
            targetMonthInput > 12))
      ) {
        return res.status(400).json({
          success: false,
          message: 'Year or month filter is invalid.'
        })
      }
      let startDateRange: Date
      let endDateRange: Date

      if (month) {
        const targetMonth = Number(month) - 1
        startDateRange = new Date(
          Date.UTC(targetYear, targetMonth, 1, 0, 0, 0, 0)
        )
        endDateRange = new Date(
          Date.UTC(targetYear, targetMonth + 1, 0, 23, 59, 59, 999)
        )
      } else {
        // Entire year
        startDateRange = new Date(Date.UTC(targetYear, 0, 1, 0, 0, 0, 0))
        endDateRange = new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59, 999))
      }

      filter.startDate = {
        $gte: startDateRange,
        $lte: endDateRange
      }
    }

    if (month && !year) {
      return res.status(400).json({
        success: false,
        message: 'A year is required when filtering by month.'
      })
    }
    const { limit, skip } = parsePagination(req.query.page, req.query.limit)
    const query = Holiday.find(filter)
      .sort({ startDate: 1 })
      .skip(skip)
      .limit(limit)

    const holidays = await query.lean()

    return res.status(200).json({
      success: true,
      message:
        holidays.length === 0
          ? 'No holidays found.'
          : 'Holidays retrieved successfully',
      data: holidays
    })
  } catch (error) {
    next(error)
  }
}

export const getHolidayController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.userId
    const username = req.username
    const holidayId = req.params.id

    logger.info({
      message: 'Fetching holiday by ID',
      userId,
      username,
      holidayId
    })

    if (!holidayId) {
      return res.status(404).json({
        success: false,
        message: 'Holiday not found'
      })
    }

    const holiday = await Holiday.findById(holidayId)

    if (!holiday) {
      return res.status(404).json({
        success: false,
        message: 'Holiday not found'
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Holiday retrieved successfully',
      data: holiday
    })
  } catch (error) {
    next(error)
  }
}

export const createHolidayController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.userId
    const username = req.username
    const { titleEn, startDate, endDate, type, notes } = req.body

    // Validation
    if (!titleEn || !startDate || !endDate || !type) {
      const error: any = new Error(
        'Missing required fields: titleEn, startDate, endDate, and type are required.'
      )
      error.statusCode = 400
      return next(error)
    }

    // Log the request details for audit purposes
    logger.info({
      message: 'Creating a new holiday',
      userId,
      username,
      titleEn
    })

    const newHoliday = await Holiday.create({
      titleEn,
      startDate,
      endDate,
      type,
      notes,
      createdBy: userId
    })

    return res.status(201).json({
      success: true,
      message: 'Holiday created successfully',
      data: newHoliday
    })
  } catch (error) {
    next(error)
  }
}

export const createHolidaysController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.userId
    const username = req.username
    const body = req.body

    // Ensure request body is not empty
    if (!body || (Array.isArray(body) && body.length === 0)) {
      const error: any = new Error('Request body cannot be empty.')
      error.statusCode = 400
      return next(error)
    }

    // Normalize input: if it's a single object, wrap it in an array; if it's already an array, use it as-is.
    const holidaysArray = Array.isArray(body) ? body : [body]

    // Validate required fields for every item in the array
    for (const holiday of holidaysArray) {
      const { titleEn, startDate, endDate, type } = holiday
      if (!titleEn || !startDate || !endDate || !type) {
        const error: any = new Error(
          'Missing required fields: titleEn, startDate, endDate, and type are required for all entries.'
        )
        error.statusCode = 400
        return next(error)
      }
      // Inject createdBy into each record
      holiday.createdBy = userId
    }

    // Log the request details for audit purposes
    logger.info({
      message: 'Creating holiday(s)',
      userId,
      username,
      count: holidaysArray.length
    })

    // Holiday.create() automatically handles both single objects and arrays of objects
    const createdHolidays = await Holiday.create(holidaysArray)

    const isBulk = Array.isArray(body)

    return res.status(201).json({
      success: true,
      message: isBulk
        ? `${createdHolidays.length} holidays created successfully`
        : 'Holiday created successfully',
      data: createdHolidays
    })
  } catch (error) {
    next(error)
  }
}

export const updateHolidayController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.userId
    const username = req.username
    const holidayId = req.params.id
    const { titleEn, startDate, endDate, type, notes } = req.body

    if (!holidayId) {
      return res.status(404).json({
        success: false,
        message: 'Holiday not found'
      })
    }

    const updateData: Record<string, any> = { updatedBy: userId }
    if (titleEn !== undefined) updateData.titleEn = titleEn
    if (startDate !== undefined) updateData.startDate = startDate
    if (endDate !== undefined) updateData.endDate = endDate
    if (type !== undefined) updateData.type = type
    if (notes !== undefined) updateData.notes = notes

    logger.info({
      message: 'Updating holiday',
      userId,
      username,
      holidayId,
      updateData
    })

    const updatedHoliday = await Holiday.findByIdAndUpdate(
      holidayId,
      { $set: updateData },
      { new: true, runValidators: true }
    )

    if (!updatedHoliday) {
      return res.status(404).json({
        success: false,
        message: 'Holiday not found'
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Holiday updated successfully',
      data: updatedHoliday
    })
  } catch (error) {
    next(error)
  }
}

export const deleteHolidayController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.userId
    const username = req.username
    const holidayId = req.params.id

    if (!holidayId) {
      return res.status(404).json({
        success: false,
        message: 'Holiday not found'
      })
    }

    logger.info({
      message: 'Permanently deleting holiday',
      userId,
      username,
      holidayId
    })

    // Permanently remove from database (includeDeleted: true ensures it can be found even if soft-deleted)
    const deletedHoliday = await Holiday.findByIdAndDelete(holidayId, {
      includeDeleted: true
    })

    if (!deletedHoliday) {
      return res.status(404).json({
        success: false,
        message: 'Holiday not found'
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Holiday permanently deleted successfully',
      data: deletedHoliday
    })
  } catch (error) {
    next(error)
  }
}
