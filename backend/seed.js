require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const Doctor = require('./models/Doctor');
const User = require('./models/User');

const SEED_DOCTORS = [
  {
    name: 'Dr. Aarav Mehta',
    specialization: 'Cardiology',
    consultationFee: 500,
    isAvailable: true,
  },
  {
    name: 'Dr. Priya Nair',
    specialization: 'Dermatology',
    consultationFee: 400,
    isAvailable: true,
  },
  {
    name: 'Dr. Rohan Deshmukh',
    specialization: 'Orthopedics',
    consultationFee: 600,
    isAvailable: true,
  },
  {
    name: 'Dr. Sneha Kulkarni',
    specialization: 'Pediatrics',
    consultationFee: 450,
    isAvailable: false,
  },
];

async function seedDatabase() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI must be set in .env before running the seed script.');
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB for seeding...');

  await Doctor.deleteMany({});
  const insertedDoctors = await Doctor.insertMany(SEED_DOCTORS);
  console.log(`Seeded ${insertedDoctors.length} doctors (1 with isAvailable: false).`);

  // Create a doctor login account directly in MongoDB (since /auth/register always sets role: 'patient')
  const doctorEmail = 'doctor@medislot.com';
  const existingDoctorUser = await User.findOne({ email: doctorEmail });
  if (!existingDoctorUser) {
    const hashedPassword = await bcrypt.hash('Doctor@123', 10);
    await User.create({
      name: 'Dr. Aarav Mehta',
      email: doctorEmail,
      password: hashedPassword,
      phone: '9876543210',
      role: 'doctor',
    });
    console.log('Seeded doctor login account: doctor@medislot.com / Doctor@123');
  } else {
    console.log('Doctor login account already exists.');
  }

  await mongoose.disconnect();
  console.log('Seeding complete.');
}

seedDatabase().catch((err) => {
  console.error('Seed error:', err.message);
  process.exit(1);
});
