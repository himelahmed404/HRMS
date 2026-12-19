import { Router } from 'express'
import {
  createRoleController,
  deleteRoleController,
  getAllRoleController,
  getRoleByIdController,
  getRolePermissionsController,
  getRoleRecycleBin,
  restoreRoleController,
  updateRoleController
} from './role.controller.js'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'
import verifyPermissions from '../../middlewares/verifyPermissions.middleware.js'
import { requireRoles } from '../../middlewares/requireRoles.middleware.js'

const router: Router = Router()

router.get(
  '/',
  verifyUser,
  verifyPermissions(['readRoleList']),
  getAllRoleController
)

// MUST be placed before '/:id' to prevent Express from treating 'recycle_bin' as an ID
router.get(
  '/recycle_bin',
  verifyUser,
  verifyPermissions(['readRole']),
  getRoleRecycleBin
)

router.get(
  '/permissions',
  verifyUser,
  verifyPermissions(['readRoleList']),
  getRolePermissionsController
)

router.get(
  '/:id',
  verifyUser,
  verifyPermissions(['readRole']),
  getRoleByIdController
)

router.post(
  '/',
  verifyUser,
  requireRoles('Admin'),
  verifyPermissions(['createRole']),
  createRoleController
)

router.put(
  '/:id',
  verifyUser,
  requireRoles('Admin'),
  verifyPermissions(['updateRole']),
  updateRoleController
)

router.delete(
  '/:id',
  verifyUser,
  requireRoles('Admin'),
  verifyPermissions(['deleteRole']),
  deleteRoleController
)

router.patch(
  '/:id/restore',
  verifyUser,
  requireRoles('Admin'),
  verifyPermissions(['restoreRole']),
  restoreRoleController
)

export const roleRoutes = router
export default router
