import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Starting database seed...')
  
  // Seed YouTube Categories
  // Based on YouTube Data API v3 videoCategories.list
  console.log('📦 Seeding YouTube categories...')
  
  const categories = [
    { id: 1, title: 'Film & Animation' },
    { id: 2, title: 'Autos & Vehicles' },
    { id: 10, title: 'Music' },
    { id: 15, title: 'Pets & Animals' },
    { id: 17, title: 'Sports' },
    { id: 18, title: 'Short Movies' },
    { id: 19, title: 'Travel & Events' },
    { id: 20, title: 'Gaming' },
    { id: 21, title: 'Videoblogging' },
    { id: 22, title: 'People & Blogs' },
    { id: 23, title: 'Comedy' },
    { id: 24, title: 'Entertainment' },
    { id: 25, title: 'News & Politics' },
    { id: 26, title: 'Howto & Style' },
    { id: 27, title: 'Education' },
    { id: 28, title: 'Science & Technology' },
    { id: 29, title: 'Nonprofits & Activism' },
    { id: 30, title: 'Movies' },
    { id: 31, title: 'Anime/Animation' },
    { id: 32, title: 'Action/Adventure' },
    { id: 33, title: 'Classics' },
    { id: 34, title: 'Documentary' },
    { id: 35, title: 'Drama' },
    { id: 36, title: 'Family' },
    { id: 37, title: 'Foreign' },
    { id: 38, title: 'Horror' },
    { id: 39, title: 'Sci-Fi/Fantasy' },
    { id: 40, title: 'Thriller' },
    { id: 41, title: 'Shorts' },
    { id: 42, title: 'Shows' },
    { id: 43, title: 'Trailers' }
  ]
  
  for (const category of categories) {
    await prisma.category.upsert({
      where: { id: category.id },
      update: { title: category.title },
      create: { 
        id: category.id, 
        title: category.title 
      }
    })
  }
  
  console.log(`✅ Seeded ${categories.length} categories`)
  
  // Seed Revenue Master Data
  // Initial RPM (Revenue Per Mille) configurations
  console.log('💰 Seeding revenue master configurations...')
  
  const revenueConfigs = [
    // Global defaults
    {
      country_code: null,
      category_id: null,
      rpm_min: 0.25,
      rpm_max: 5.0,
      rpm_avg: 1.5,
      notes: 'Global default RPM - general content'
    },
    
    // US Market - Higher RPM
    {
      country_code: 'US',
      category_id: null,
      rpm_min: 1.0,
      rpm_max: 10.0,
      rpm_avg: 3.5,
      notes: 'US market default - higher ad rates'
    },
    
    // Japan Market
    {
      country_code: 'JP',
      category_id: null,
      rpm_min: 0.8,
      rpm_max: 7.0,
      rpm_avg: 2.8,
      notes: 'Japan market default'
    },
    
    // High-value categories (global)
    {
      country_code: null,
      category_id: 28, // Science & Technology
      rpm_min: 2.0,
      rpm_max: 15.0,
      rpm_avg: 5.0,
      notes: 'Tech content - high advertiser demand'
    },
    {
      country_code: null,
      category_id: 25, // News & Politics  
      rpm_min: 1.5,
      rpm_max: 12.0,
      rpm_avg: 4.0,
      notes: 'News content - premium advertising'
    },
    {
      country_code: null,
      category_id: 27, // Education
      rpm_min: 1.8,
      rpm_max: 10.0,
      rpm_avg: 4.2,
      notes: 'Educational content - high value audience'
    },
    
    // Gaming (global) - Lower RPM due to younger audience
    {
      country_code: null,
      category_id: 20, // Gaming
      rpm_min: 0.5,
      rpm_max: 4.0,
      rpm_avg: 1.2,
      notes: 'Gaming content - younger demographic'
    },
    
    // Music (global) - Variable RPM
    {
      country_code: null,
      category_id: 10, // Music
      rpm_min: 0.3,
      rpm_max: 6.0,
      rpm_avg: 1.8,
      notes: 'Music content - copyright and licensing issues'
    },
    
    // US + Tech (highest RPM combination)
    {
      country_code: 'US',
      category_id: 28, // Science & Technology
      rpm_min: 3.0,
      rpm_max: 20.0,
      rpm_avg: 8.0,
      notes: 'US tech content - premium rates'
    },
    
    // US + Gaming
    {
      country_code: 'US',
      category_id: 20, // Gaming
      rpm_min: 0.8,
      rpm_max: 6.0,
      rpm_avg: 2.0,
      notes: 'US gaming content'
    }
  ]
  
  for (const config of revenueConfigs) {
    await prisma.revenueMaster.create({
      data: config
    })
  }
  
  console.log(`✅ Seeded ${revenueConfigs.length} revenue configurations`)
  
  // Create a test admin user for development
  console.log('👤 Creating test admin user...')
  
  const bcrypt = require('bcryptjs')
  const passwordHash = await bcrypt.hash('admin123', 10)
  
  await prisma.user.upsert({
    where: { email: 'admin@test.com' },
    update: {},
    create: {
      email: 'admin@test.com',
      password_hash: passwordHash,
      email_verified_at: new Date(),
      plan_type: 'ADMIN',
      display_name: 'Test Admin'
    }
  })
  
  console.log('✅ Created test admin user (admin@test.com / admin123)')
  
  console.log('🎉 Database seeding completed!')
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })