const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function createAdmin() {
  try {
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    const admin = await prisma.user.create({
      data: {
        name: 'AfriLink Admin',
        email: 'admin@afrilink.co.tz',
        phone: '+255700000000',
        password: hashedPassword,
        role: 'ADMIN',
        verified: true
      }
    });

    console.log('✅ Admin user created successfully!');
    console.log('Email: admin@afrilink.co.tz');
    console.log('Password: admin123');
    console.log('\n⚠️  IMPORTANT: Change this password after first login!');
    
  } catch (error) {
    if (error.code === 'P2002') {
      console.log('❌ Admin user already exists');
    } else {
      console.error('Error creating admin:', error);
    }
  } finally {
    await prisma.$disconnect();
  }
}

createAdmin();
