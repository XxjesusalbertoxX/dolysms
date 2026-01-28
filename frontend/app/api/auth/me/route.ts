import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { decryptPrivateKey } from '@/lib/crypto'

const BACKEND_URL = process.env.BACKEND_INTERNAL_URL || 'http://localhost:3333'
const MASTER_KEY = process.env.ENCRYPTION_MASTER_KEY || 'default-master-key-change-in-production'

export async function GET() {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value
    const encryptedPrivateKey = cookieStore.get('encrypted_private_key')?.value

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Not authenticated' },
        { status: 401 }
      )
    }

    // Get user from backend
    const response = await fetch(`${BACKEND_URL}/auth/me`, {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    })

    const data = await response.json()

    if (!response.ok) {
      // Clear invalid token
      cookieStore.delete('auth_token')
      cookieStore.delete('encrypted_private_key')
      return NextResponse.json(
        { success: false, error: data.error || 'Authentication failed' },
        { status: response.status }
      )
    }

    // Decrypt private key if available
    let privateKey: string | null = null
    if (encryptedPrivateKey) {
      try {
        privateKey = await decryptPrivateKey(encryptedPrivateKey, MASTER_KEY)
      } catch (error) {
        console.error('Failed to decrypt private key:', error)
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        user: data.data,
        token, // Include token for socket connection
        privateKey, // Include decrypted private key for E2E encryption
      },
    })
  } catch (error) {
    console.error('Get me error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
