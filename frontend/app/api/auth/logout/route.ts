import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

const BACKEND_URL = process.env.BACKEND_INTERNAL_URL || 'http://localhost:3333'

export async function DELETE() {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (token) {
      // Logout from backend
      await fetch(`${BACKEND_URL}/auth/logout`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })
    }

    // Clear cookies
    cookieStore.delete('auth_token')
    cookieStore.delete('encrypted_private_key')

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Logout error:', error)
    // Still clear cookies even if backend call fails
    const cookieStore = await cookies()
    cookieStore.delete('auth_token')
    cookieStore.delete('encrypted_private_key')
    return NextResponse.json({ success: true })
  }
}
