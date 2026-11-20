#!/usr/bin/env node
import { createInterface } from 'node:readline'
import argon2 from 'argon2'

const OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 4,
}

function readPasswordHidden() {
  return new Promise((resolve, reject) => {
    // در ترمینال تعاملی، مخفی‌سازی ورودی
    if (process.stdin.isTTY) {
      // استفاده از raw mode برای مخفی کردن کاراکترها
      process.stdin.setRawMode(true)
      process.stdin.resume()
      process.stdin.setEncoding('utf8')

      let password = ''
      let confirmation = ''
      let step = 1

      const cleanup = () => {
        process.stdin.setRawMode(false)
        process.stdin.removeListener('data', onData)
      }

      const onData = (data) => {
        const key = data.toString()

        // Ctrl-C یا Ctrl-D
        if (key === '\x03' || key === '\x04') {
          cleanup()
          process.stdout.write('\n')
          reject(new Error('Operation cancelled by user'))
          return
        }

        // Enter
        if (key === '\r' || key === '\n' || key === '\x00') {
          if (step === 1) {
            process.stdout.write('\n')
            step = 2
            process.stdout.write('Confirm password: ')
          } else if (step === 2) {
            cleanup()
            process.stdout.write('\n')
            if (password !== confirmation) {
              reject(new Error('Passwords do not match'))
              return
            }
            resolve(password)
          }
          return
        }

        // Backspace
        if (key === '\x7f' || key === '\x08') {
          if (step === 1 && password.length > 0) {
            password = password.slice(0, -1)
          } else if (step === 2 && confirmation.length > 0) {
            confirmation = confirmation.slice(0, -1)
          }
          return
        }

        // افزودن کاراکتر عادی
        if (step === 1) {
          password += key
        } else if (step === 2) {
          confirmation += key
        }
      }

      process.stdin.on('data', onData)
      process.stdout.write('Password: ')
    } else {
      // غیر تعاملی - توقف امن
      reject(new Error('Interactive terminal required'))
    }
  })
}

async function main() {
  // بررسی محیط تعاملی
  if (!process.stdin.isTTY) {
    process.stderr.write('Error: This script requires an interactive terminal.\n')
    process.exit(1)
  }

  // درخواست رمز به صورت مخفی
  let password
  try {
    process.stdout.write('Password: ')
    password = await readPasswordHidden()
  } catch (e) {
    process.stderr.write(`Error: ${e.message}\n`)
    process.exit(1)
  }

  // بررسی طول رمز - حداقل ۱۶ کاراکتر
  if (!password || password.length < 16) {
    process.stderr.write('Error: Password must be at least 16 characters\n')
    process.exit(1)
  }

  // تولید هش
  try {
    const hash = await argon2.hash(password, OPTIONS)
    // فقط هش را به stdout بفرست - رمز خام نمایش داده نشده
    process.stdout.write(hash + '\n')
  } catch (e) {
    process.stderr.write(`Error generating hash: ${e.message}\n`)
    process.exit(1)
  }
}

main().catch(console.error)