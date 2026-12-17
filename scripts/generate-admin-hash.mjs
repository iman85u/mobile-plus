#!/usr/bin/env node
import passwordPrompt from '@inquirer/password'
import argon2 from 'argon2'

const OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 4,
}

async function readPasswordHidden() {
  const password = await passwordPrompt({
    message: 'Password:',
    mask: '*',
    toggleMask: false,
  })

  const confirmation = await passwordPrompt({
    message: 'Confirm password:',
    mask: '*',
    toggleMask: false,
  })

  if (password !== confirmation) {
    throw new Error('Passwords do not match')
  }

  if (password.length < 16) {
    throw new Error('Password must be at least 16 characters long')
  }

  return password
}

async function main() {
  // Request password securely
  let password
  try {
    password = await readPasswordHidden()
  } catch (e) {
    process.stderr.write(`Error: ${e.message}\n`)
    process.exit(1)
  }

  // Generate hash
  try {
    const hash = await argon2.hash(password, OPTIONS)
    process.stdout.write(hash + '\n')
  } catch (e) {
    process.stderr.write(`Error generating hash: ${e.message}\n`)
    process.exit(1)
  }
}

main().catch(console.error)