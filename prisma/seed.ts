import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Starting database seed...')
  
  // Seed YouTube Categories
  // Based on YouTube Data API v3 videoCategories.list
  console.log('📦 Seeding YouTube categories...')
  
  const categories = [
    // Standard YouTube Categories (Core)
    { id: 1, name: 'Film & Animation' },
    { id: 2, name: 'Autos & Vehicles' },
    { id: 10, name: 'Music' },
    { id: 15, name: 'Pets & Animals' },
    { id: 17, name: 'Sports' },
    { id: 19, name: 'Travel & Events' },
    { id: 20, name: 'Gaming' },
    { id: 22, name: 'People & Blogs' },
    { id: 23, name: 'Comedy' },
    { id: 24, name: 'Entertainment' },
    { id: 25, name: 'News & Politics' },
    { id: 26, name: 'Howto & Style' },
    { id: 27, name: 'Education' },
    { id: 28, name: 'Science & Technology' },
    { id: 29, name: 'Nonprofits & Activism' },
    
    // Movie/Show Categories
    { id: 30, name: 'Movies' },
    { id: 31, name: 'Anime/Animation' },
    { id: 32, name: 'Action/Adventure' },
    { id: 33, name: 'Classics' },
    { id: 34, name: 'Documentary' },
    { id: 35, name: 'Drama' },
    { id: 36, name: 'Family' },
    { id: 37, name: 'Foreign' },
    { id: 38, name: 'Horror' },
    { id: 39, name: 'Sci-Fi/Fantasy' },
    { id: 40, name: 'Thriller' },
    { id: 42, name: 'Shows' },
    { id: 43, name: 'Trailers' },
    
    // Additional/Regional Categories
    { id: 41, name: 'Shorts' },
    { id: 44, name: 'Cooking' },
    { id: 45, name: 'Health & Fitness' },
    { id: 46, name: 'DIY & Crafts' },
    { id: 47, name: 'Business & Finance' },
    { id: 48, name: 'Lifestyle' },
    { id: 49, name: 'Fashion & Beauty' },
    { id: 50, name: 'Spirituality' },
    
    // Extended Categories for Global Coverage
    { id: 18, name: 'Short Movies' },
    { id: 21, name: 'Videoblogging' },
    { id: 51, name: 'Art & Design' },
    { id: 52, name: 'History & Culture' },
    { id: 53, name: 'Nature & Environment' },
    { id: 54, name: 'Technology Reviews' },
    { id: 55, name: 'Real Estate' }
  ]
  
  for (const category of categories) {
    await prisma.category.upsert({
      where: { id: category.id },
      update: { name: category.name },
      create: { 
        id: category.id, 
        name: category.name 
      }
    })
  }
  
  console.log(`✅ Seeded ${categories.length} categories`)
  
  // Seed Revenue Master Data
  // Initial RPM (Revenue Per Mille) configurations  
  console.log('💰 Seeding revenue master configurations...')
  
  const revenueConfigs = [
    // Global default
    { category_id: 0, country_code: 'ALL', rpm: 1.5, shorts_coef: 0.3 },
    
    // US Market - Higher RPM
    { category_id: 0, country_code: 'US', rpm: 3.5, shorts_coef: 0.4 },
    
    // Japan Market  
    { category_id: 0, country_code: 'JP', rpm: 2.8, shorts_coef: 0.35 },
    
    // High-value categories (global)
    { category_id: 28, country_code: 'ALL', rpm: 5.0, shorts_coef: 0.4 }, // Science & Technology
    { category_id: 25, country_code: 'ALL', rpm: 4.0, shorts_coef: 0.4 }, // News & Politics
    { category_id: 27, country_code: 'ALL', rpm: 4.2, shorts_coef: 0.5 }, // Education
    
    // Gaming - Lower RPM
    { category_id: 20, country_code: 'ALL', rpm: 1.2, shorts_coef: 0.2 },
    
    // Music - Variable RPM
    { category_id: 10, country_code: 'ALL', rpm: 1.8, shorts_coef: 0.15 },
    
    // Entertainment
    { category_id: 24, country_code: 'ALL', rpm: 2.0, shorts_coef: 0.25 },
    
    // US + High-value combinations
    { category_id: 28, country_code: 'US', rpm: 8.0, shorts_coef: 0.5 }, // US Tech
    { category_id: 20, country_code: 'US', rpm: 2.0, shorts_coef: 0.3 }, // US Gaming
    { category_id: 27, country_code: 'US', rpm: 6.5, shorts_coef: 0.6 }, // US Education
    
    // JP + High-value combinations  
    { category_id: 28, country_code: 'JP', rpm: 6.0, shorts_coef: 0.45 }, // JP Tech
    { category_id: 24, country_code: 'JP', rpm: 3.2, shorts_coef: 0.3 }, // JP Entertainment
    
    // Additional Markets
    { category_id: 0, country_code: 'GB', rpm: 3.2, shorts_coef: 0.4 }, // UK Market
    { category_id: 0, country_code: 'CA', rpm: 3.0, shorts_coef: 0.4 }, // Canada Market
    { category_id: 0, country_code: 'AU', rpm: 2.9, shorts_coef: 0.4 }, // Australia Market
    { category_id: 0, country_code: 'DE', rpm: 2.7, shorts_coef: 0.35 }, // Germany Market
    
    // Additional Category-Specific Rates  
    { category_id: 47, country_code: 'ALL', rpm: 4.5, shorts_coef: 0.4 }, // Business & Finance
    { category_id: 45, country_code: 'ALL', rpm: 3.5, shorts_coef: 0.35 }, // Health & Fitness
    { category_id: 26, country_code: 'ALL', rpm: 2.5, shorts_coef: 0.3 }, // Howto & Style
    { category_id: 1, country_code: 'ALL', rpm: 2.2, shorts_coef: 0.25 }, // Film & Animation
  ]
  
  for (const config of revenueConfigs) {
    await prisma.revenueMaster.upsert({
      where: { 
        category_id_country_code: {
          category_id: config.category_id,
          country_code: config.country_code
        }
      },
      update: config,
      create: config
    })
  }
  
  console.log(`✅ Seeded ${revenueConfigs.length} revenue configurations`)
  
  // Create test users for development
  console.log('👤 Creating test users...')
  
  const bcrypt = require('bcryptjs')
  
  // Admin user
  const adminPasswordHash = await bcrypt.hash('admin123', 10)
  await prisma.user.upsert({
    where: { email: 'admin@test.com' },
    update: {},
    create: {
      email: 'admin@test.com',
      password_hash: adminPasswordHash,
      email_verified_at: new Date(),
      plan_type: 'admin'
    }
  })
  
  // Pro user
  const proPasswordHash = await bcrypt.hash('pro123', 10)
  await prisma.user.upsert({
    where: { email: 'pro@test.com' },
    update: {},
    create: {
      email: 'pro@test.com',
      password_hash: proPasswordHash,
      email_verified_at: new Date(),
      plan_type: 'pro'
    }
  })
  
  // Free user
  const freePasswordHash = await bcrypt.hash('free123', 10)
  await prisma.user.upsert({
    where: { email: 'free@test.com' },
    update: {},
    create: {
      email: 'free@test.com',
      password_hash: freePasswordHash,
      email_verified_at: new Date(),
      plan_type: 'free'
    }
  })
  
  console.log('✅ Created test users:')
  console.log('  - admin@test.com / admin123 (admin)')
  console.log('  - pro@test.com / pro123 (pro)')
  console.log('  - free@test.com / free123 (free)')
  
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