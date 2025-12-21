import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '../../auth/[...nextauth]/route'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// Remove favorite
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const favoriteId = parseInt(params.id)

    if (isNaN(favoriteId)) {
      return NextResponse.json({ error: 'Invalid favorite ID' }, { status: 400 })
    }

    // Check if favorite exists and belongs to user
    const favorite = await prisma.favorite.findUnique({
      where: { id: favoriteId },
      include: {
        channel: true,
      },
    })

    if (!favorite) {
      return NextResponse.json({ error: 'Favorite not found' }, { status: 404 })
    }

    if (favorite.user_id !== session.user.id) {
      return NextResponse.json({ error: 'Favorite not found' }, { status: 404 })
    }

    // Delete the favorite
    await prisma.favorite.delete({
      where: { id: favoriteId },
    })

    return NextResponse.json({
      message: 'Favorite removed successfully',
      channel_id: favorite.channel_id,
    })
  } catch (error) {
    console.error('Error removing favorite:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}