import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { encryptPrivateKey } from '@/lib/crypto'

const BACKEND_URL = process.env.BACKEND_INTERNAL_URL || 'http://localhost:3333'
const MASTER_KEY = process.env.ENCRYPTION_MASTER_KEY || 'default-master-key-change-in-production'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { email, password, fullName, publicKey, privateKey } = body

    // Register with backend (without private key)
    const response = await fetch(`${BACKEND_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, fullName, publicKey }),
    })

    const data = await response.json()

    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: data.error || 'Registration failed' },
        { status: response.status }
      )
    }

    // Encrypt private key with master key
    const encryptedPrivateKey = await encryptPrivateKey(privateKey, MASTER_KEY)

    // Store token in httpOnly cookie
    const cookieStore = await cookies()
    cookieStore.set('auth_token', data.data.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30, // 30 days
      path: '/',
    })

    // Store encrypted private key in a separate cookie (accessible by client for now)
    // In production, you might want a more sophisticated key management system
    cookieStore.set('encrypted_private_key', encryptedPrivateKey, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30, // 30 days
      path: '/',
    })

    return NextResponse.json({
      success: true,
      data: {
        user: data.data.user,
      },
    })
  } catch (error) {
    console.error('Register error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
