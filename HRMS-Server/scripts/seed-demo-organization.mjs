import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { MongoClient } from 'mongodb'

const scriptDir = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: resolve(scriptDir, '../../.env') })

if (!process.env.MONGO_URI) {
  throw new Error('MONGO_URI must be configured before seeding demo organization data.')
}

const client = new MongoClient(process.env.MONGO_URI)

const departmentsToSeed = [
  {
    dept_id: 'ENG-001',
    name: 'Engineering',
    description: 'Product engineering and technology.'
  },
  {
    dept_id: 'HR-001',
    name: 'Human Resources',
    description: 'People operations and employee support.'
  },
  {
    dept_id: 'OPS-001',
    name: 'Operations',
    description: 'Day-to-day business operations.'
  }
]

const shiftsToSeed = [
  {
    shiftTitle: 'Engineering Day Shift',
    startAt: '09:00',
    endAt: '17:00',
    departmentName: 'Engineering',
    offDay: 5
  },
  {
    shiftTitle: 'HR General Shift',
    startAt: '09:00',
    endAt: '17:00',
    departmentName: 'Human Resources',
    offDay: 5
  },
  {
    shiftTitle: 'Operations Evening Shift',
    startAt: '14:00',
    endAt: '22:00',
    departmentName: 'Operations',
    offDay: 5
  }
]

const holidaysToSeed = [
  {
    titleEn: 'Language Martyrs Day',
    startDate: '2027-02-21',
    endDate: '2027-02-21',
    type: 'national',
    notes: 'Sample Bangladesh public holiday.'
  },
  {
    titleEn: 'Independence Day',
    startDate: '2027-03-26',
    endDate: '2027-03-26',
    type: 'national',
    notes: 'Sample Bangladesh public holiday.'
  },
  {
    titleEn: 'May Day',
    startDate: '2027-05-01',
    endDate: '2027-05-01',
    type: 'national',
    notes: 'Sample public holiday.'
  },
  {
    titleEn: 'Victory Day',
    startDate: '2027-12-16',
    endDate: '2027-12-16',
    type: 'national',
    notes: 'Sample Bangladesh public holiday.'
  }
]

const assetsToSeed = [
  {
    assetName: 'Business Laptop',
    description: 'Sample inventory for employee equipment.',
    serialNumber: 'DEMO-LAP-001',
    qty: 12
  },
  {
    assetName: 'External Monitor',
    description: 'Sample inventory for workstation equipment.',
    serialNumber: 'DEMO-MON-001',
    qty: 8
  },
  {
    assetName: 'Office Access Card',
    description: 'Sample inventory for office access cards.',
    serialNumber: 'DEMO-CARD-001',
    qty: 20
  }
]

const isActive = { isDeleted: { $ne: true } }

const getOrCreateDepartment = async (collection, definition, adminId, now) => {
  const existingByName = await collection.findOne({
    name: definition.name,
    ...isActive
  })
  if (existingByName) {
    return { department: existingByName, created: false }
  }

  const existingByCode = await collection.findOne({
    dept_id: definition.dept_id,
    ...isActive
  })
  if (existingByCode) {
    throw new Error(
      `Department code ${definition.dept_id} is already assigned to another department.`
    )
  }

  const department = {
    ...definition,
    status: 'active',
    createdBy: adminId,
    isDeleted: false,
    deletedAt: null,
    deletedBy: null,
    createdAt: now,
    updatedAt: now
  }
  const result = await collection.insertOne(department)
  return {
    department: { ...department, _id: result.insertedId },
    created: true
  }
}

const insertIfMissing = async (collection, filter, document) => {
  const existing = await collection.findOne({ ...filter, ...isActive })
  if (existing) return false
  await collection.insertOne(document)
  return true
}

try {
  await client.connect()
  const db = client.db()
  if (db.databaseName !== 'test' && !process.argv.includes('--allow-non-test-db')) {
    throw new Error(
      `Refusing to seed non-test database "${db.databaseName}". Pass --allow-non-test-db only when intentional.`
    )
  }

  const admin = await db.collection('user').findOne(
    { role: 'Admin', status: 'active', isDeleted: { $ne: true } },
    { projection: { _id: 1 } }
  )
  if (!admin) {
    throw new Error('An active Admin account is required to attribute seed records.')
  }

  const now = new Date()
  const counts = {
    departments: 0,
    shifts: 0,
    holidays: 0,
    assets: 0
  }
  const departments = new Map()
  const departmentCollection = db.collection('departments')

  for (const definition of departmentsToSeed) {
    const result = await getOrCreateDepartment(
      departmentCollection,
      definition,
      admin._id,
      now
    )
    departments.set(definition.name, result.department)
    if (result.created) counts.departments += 1
  }

  const shiftCollection = db.collection('shifts')
  for (const definition of shiftsToSeed) {
    const department = departments.get(definition.departmentName)
    const { departmentName, ...shift } = definition
    const created = await insertIfMissing(
      shiftCollection,
      { shiftTitle: shift.shiftTitle, department: department._id },
      {
        ...shift,
        department: department._id,
        status: 'active',
        createdBy: admin._id,
        updatedBy: null,
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
        createdAt: now,
        updatedAt: now
      }
    )
    if (created) counts.shifts += 1
  }

  const holidayCollection = db.collection('holidays')
  for (const definition of holidaysToSeed) {
    const startDate = new Date(`${definition.startDate}T00:00:00.000Z`)
    const endDate = new Date(`${definition.endDate}T00:00:00.000Z`)
    const created = await insertIfMissing(
      holidayCollection,
      { titleEn: definition.titleEn, startDate },
      {
        ...definition,
        startDate,
        endDate,
        createdBy: admin._id,
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
        createdAt: now,
        updatedAt: now
      }
    )
    if (created) counts.holidays += 1
  }

  const assetCollection = db.collection('assets')
  for (const definition of assetsToSeed) {
    const created = await insertIfMissing(
      assetCollection,
      { serialNumber: definition.serialNumber },
      {
        ...definition,
        status: 'active',
        createdBy: admin._id,
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
        createdAt: now,
        updatedAt: now
      }
    )
    if (created) counts.assets += 1
  }

  console.log(`Seeded demo organization data in database "${db.databaseName}":`)
  console.log(JSON.stringify(counts))
  console.log(
    'No review queue records were fabricated; that page will show real pending employee requests.'
  )
} finally {
  await client.close()
}
