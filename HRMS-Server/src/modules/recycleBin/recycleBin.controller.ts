import type { NextFunction, Request, Response } from 'express'
import mongoose from 'mongoose'
import {
  getRecycleBinItemsService,
  permanentDeleteRecycleBinItemService,
  restoreRecycleBinItemService,
  type RecycleBinEntityType
} from './recycleBin.service.js'
import { asString, parsePagination } from '../../utils/query.util.js'

const VALID_TYPES: RecycleBinEntityType[] = [
  'department',
  'asset',
  'assetAssign',
  'user'
]

const isValidType = (type: string): type is RecycleBinEntityType =>
  VALID_TYPES.includes(type as RecycleBinEntityType)

export const getRecycleBinItemsController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.userRole !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can access the recycle bin'
      })
    }
    const typeParam = asString(req.query.type, 40)
    if (typeParam && !isValidType(typeParam)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid entity type'
      })
    }
    const { page, limit } = parsePagination(req.query.page, req.query.limit, {
      defaultLimit: 50,
      maxSkip: 10_000
    })
    const data = await getRecycleBinItemsService(
      typeParam as RecycleBinEntityType | undefined,
      page,
      limit
    )
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const restoreRecycleBinItemController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.userRole !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can restore items'
      })
    }
    const type = String(req.params.type)
    const id = String(req.params.id)
    if (!isValidType(type)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid entity type'
      })
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid item ID' })
    }
    const data = await restoreRecycleBinItemService(type, id)
    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      })
    }
    res.status(200).json({
      success: true,
      message: 'Item restored successfully',
      data
    })
  } catch (error) {
    next(error)
  }
}

export const permanentDeleteRecycleBinItemController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.userRole !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can permanently delete items'
      })
    }
    const type = String(req.params.type)
    const id = String(req.params.id)
    if (!isValidType(type)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid entity type'
      })
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid item ID' })
    }
    const data = await permanentDeleteRecycleBinItemService(type, id)
    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      })
    }
    res.status(200).json({
      success: true,
      message: 'Item permanently deleted'
    })
  } catch (error) {
    next(error)
  }
}
