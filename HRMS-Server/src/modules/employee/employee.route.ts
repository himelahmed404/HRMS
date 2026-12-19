import { Router } from 'express'
import { employeeController } from './employee.controller.js'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'
import verifyPermissions from '../../middlewares/verifyPermissions.middleware.js'

const router = Router()

router.put('/me', verifyUser, employeeController.updateMyProfile)

router.get(
  '/',
  verifyUser,
  verifyPermissions(['readEmployeeList']),
  employeeController.getAllEmployees
)

router.get(
  '/:id/activity',
  verifyUser,
  verifyPermissions(['readEmployee']),
  employeeController.getEmployeeActivity
)

router.get(
  '/:id',
  verifyUser,
  verifyPermissions(['readEmployee']),
  employeeController.getEmployeeById
)

router.post(
  '/',
  verifyUser,
  verifyPermissions(['createEmployee']),
  employeeController.createEmployee
)

router.put(
  '/:id',
  verifyUser,
  verifyPermissions(['updateEmployee']),
  employeeController.updateEmployee
)

router.delete(
  '/:id',
  verifyUser,
  verifyPermissions(['deleteEmployee']),
  employeeController.deleteEmployee
)

export const employeeRoutes = router
export default employeeRoutes

