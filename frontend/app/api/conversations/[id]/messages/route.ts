import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

const BACKEND_URL = process.env.BACKEND_INTERNAL_URL || 'http://localhost:3333'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value
    const { id: conversationId } = await params

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Not authenticated' },
        { status: 401 }
      )
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url)
    const limit = searchParams.get('limit')
    const beforeId = searchParams.get('beforeId')

    // Build query string
    const queryParams = new URLSearchParams()
    if (limit) queryParams.set('limit', limit)
    if (beforeId) queryParams.set('beforeId', beforeId)
    const queryString = queryParams.toString() ? `?${queryParams.toString()}` : ''

    const response = await fetch(
      `${BACKEND_URL}/conversations/${conversationId}/messages${queryString}`,
      {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      }
    )

    const data = await response.json()

    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: data.error || 'Failed to fetch messages' },
        { status: response.status }
      )
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Get messages error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
