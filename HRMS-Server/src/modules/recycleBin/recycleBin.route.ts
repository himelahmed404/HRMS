import { Router } from 'express'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'
import {
  getRecycleBinItemsController,
  permanentDeleteRecycleBinItemController,
  restoreRecycleBinItemController
} from './recycleBin.controller.js'

const router: Router = Router()

router.get('/', verifyUser, getRecycleBinItemsController)
router.post('/:type/:id/restore', verifyUser, restoreRecycleBinItemController)
router.delete('/:type/:id', verifyUser, permanentDeleteRecycleBinItemController)

export const recycleBinRoutes = router
export default router
