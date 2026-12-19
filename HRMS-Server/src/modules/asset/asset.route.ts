import { Router } from 'express'
import {
  createAssetController,
  deleteAssetController,
  getAllAssetController,
  getAssetController,
  getAssetRecycleBinController,
  restoreAssetController,
  updateAssetController
} from './asset.controller.js'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'
import verifyPermissions from '../../middlewares/verifyPermissions.middleware.js'
import { AssetAssign } from '../assetAssign/assetAssign.model.js'
import { Asset } from './asset.model.js'
import { parsePagination } from '../../utils/query.util.js'

const router: Router = Router()

// --- PUBLIC / LIST ROUTES ---
router.get(
  '/',
  verifyUser,
  verifyPermissions(['readAssetList']),
  getAllAssetController
)
// MUST be placed before '/:id' to prevent Express from treating 'recycle_bin' as an ID
router.get(
  '/recycle_bin',
  verifyUser,
  verifyPermissions(['readAsset']),
  getAssetRecycleBinController
)

router.get('/my-assets', verifyUser, verifyPermissions(['readAsset']), async (req, res, next) => {
  try {
    const { limit, skip } = parsePagination(req.query.page, req.query.limit, {
      defaultLimit: 50
    })
    const data = await AssetAssign.find({
      user: req.userId,
      status: { $in: ['active', 'assigned'] }
    })
      .populate('asset')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
})

router.get(
  '/assignments',
  verifyUser,
  verifyPermissions(['readAssetList']),
  async (req, res, next) => {
    try {
      const { limit, skip } = parsePagination(
        req.query.page,
        req.query.limit,
        { defaultLimit: 50 }
      )
      const data = await AssetAssign.find()
        .populate('asset', 'assetName serialNumber')
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
      res.status(200).json({ success: true, data })
    } catch (error) {
      next(error)
    }
  }
)

router.get(
  '/assignment-counts',
  verifyUser,
  verifyPermissions(['readAssetList']),
  async (_req, res, next) => {
    try {
      const counts = await AssetAssign.aggregate([
        { $match: { isDeleted: false, status: { $ne: 'returned' } } },
        { $group: { _id: '$asset', total: { $sum: '$itemQty' } } }
      ])
      res.status(200).json({
        success: true,
        data: counts.map(({ _id, total }) => ({
          assetId: String(_id),
          total
        }))
      })
    } catch (error) {
      next(error)
    }
  }
)

router.post(
  '/assign',
  verifyUser,
  verifyPermissions(['assignAsset']),
  async (req, res, next) => {
    try {
      const { asset, user, itemQty } = req.body
      const qtyToAssign = Number(itemQty) || 1
      const assetDoc = await Asset.findById(asset)
      if (!assetDoc || (assetDoc.qty ?? 0) < qtyToAssign) {
        return res.status(400).json({
          success: false,
          message: 'Insufficient asset quantity available'
        })
      }

      const data = await AssetAssign.create({
        asset,
        user,
        itemQty: qtyToAssign,
        status: 'assigned',
        createdBy: req.userId
      })
      await Asset.findByIdAndUpdate(asset, { $inc: { qty: -qtyToAssign } })
      res.status(201).json({ success: true, data })
    } catch (error) {
      next(error)
    }
  }
)

router.patch(
  '/assignments/:id/return',
  verifyUser,
  verifyPermissions(['assignAsset']),
  async (req, res, next) => {
    try {
      const existing = await AssetAssign.findById(req.params.id)
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Assignment not found' })
      }
      const data = await AssetAssign.findByIdAndUpdate(
        req.params.id,
        { $set: { status: 'returned', updatedBy: req.userId } },
        { new: true }
      )
      if (existing.status !== 'returned') {
        await Asset.findByIdAndUpdate(existing.asset, {
          $inc: { qty: existing.itemQty }
        })
      }
      res.status(200).json({ success: true, data })
    } catch (error) {
      next(error)
    }
  }
)

router.put(
  '/assignments/:id',
  verifyUser,
  verifyPermissions(['assignAsset']),
  async (req, res, next) => {
    try {
      const existing = await AssetAssign.findById(req.params.id)
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Assignment not found' })
      }
      const { itemQty, status } = req.body
      const updateData: Record<string, any> = { updatedBy: req.userId }
      if (itemQty !== undefined) {
        const newQty = Number(itemQty)
        const diff = newQty - existing.itemQty
        if (diff > 0) {
          const assetDoc = await Asset.findById(existing.asset)
          if (!assetDoc || (assetDoc.qty ?? 0) < diff) {
            return res.status(400).json({
              success: false,
              message: 'Insufficient asset quantity available'
            })
          }
        }
        await Asset.findByIdAndUpdate(existing.asset, { $inc: { qty: -diff } })
        updateData.itemQty = newQty
      }
      if (status !== undefined) updateData.status = status
      const data = await AssetAssign.findByIdAndUpdate(
        req.params.id,
        { $set: updateData },
        { new: true }
      )
      res.status(200).json({ success: true, data })
    } catch (error) {
      next(error)
    }
  }
)

router.delete(
  '/assignments/:id',
  verifyUser,
  verifyPermissions(['assignAsset']),
  async (req, res, next) => {
    try {
      const existing = await AssetAssign.findById(req.params.id)
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Assignment not found' })
      }
      const data = await AssetAssign.findByIdAndUpdate(
        req.params.id,
        { $set: { isDeleted: true, deletedAt: new Date(), deletedBy: req.userId } },
        { new: true }
      )
      if (existing.status !== 'returned') {
        await Asset.findByIdAndUpdate(existing.asset, {
          $inc: { qty: existing.itemQty }
        })
      }
      res.status(200).json({ success: true, data })
    } catch (error) {
      next(error)
    }
  }
)

// --- SINGLE ASSET ROUTES ---
router.get(
  '/:id',
  verifyUser,
  verifyPermissions(['readAsset']),
  getAssetController
)

router.post(
  '/',
  verifyUser,
  verifyPermissions(['createAsset']),
  createAssetController
)

router.put(
  '/:id',
  verifyUser,
  verifyPermissions(['updateAsset']),
  updateAssetController
)

router.delete(
  '/:id',
  verifyUser,
  verifyPermissions(['deleteAsset']),
  deleteAssetController
)

router.patch(
  '/:id/restore',
  verifyUser,
  verifyPermissions(['restoreAsset']),
  restoreAssetController
)

export const assetRoutes = router
export default router
