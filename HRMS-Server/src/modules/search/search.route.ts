import { Router } from 'express'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'
import { searchController } from './search.controller.js'

const router = Router()

router.get('/', verifyUser, searchController.search)

export const searchRoutes = router
export default router
