import '../src/config/loadEnv.js'
import mongoose from 'mongoose'
import { connectMongoDB } from '../src/config/database.config.js'
import { AttendanceDevice } from '../src/modules/attendance/device/device.model.js'
import {
  hashAttendanceDeviceApiKey,
  isHashedAttendanceDeviceApiKey
} from '../src/modules/attendance/device/device-key.util.js'

const main = async (): Promise<void> => {
  try {
    await connectMongoDB()
    const devices = await AttendanceDevice.find().select('+apiKey')
    let migrated = 0
    let alreadyHashed = 0

    for (const device of devices) {
      if (isHashedAttendanceDeviceApiKey(device.apiKey)) {
        alreadyHashed += 1
        continue
      }

      device.apiKey = hashAttendanceDeviceApiKey(device.apiKey)
      await device.save()
      migrated += 1
    }

    console.log(
      `Device API key migration complete: ${migrated} migrated, ${alreadyHashed} already hashed.`
    )
  } finally {
    await mongoose.disconnect()
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : 'Device API key migration failed.')
  process.exitCode = 1
})
