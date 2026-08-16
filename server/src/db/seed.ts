import 'dotenv/config'
import { db } from './index.js'
import { workshops, workshopSlots } from './schema.js'

async function seed() {
  const [acrylic, lippan, traditional, pottery] = await db
    .insert(workshops)
    .values([
      {
        title: 'Acrylic Painting for Beginners',
        description: 'A hands-on introduction to acrylic painting techniques — blending, layering, and texture — for first-timers of all ages.',
        category: 'Acrylic Painting',
        audience: 'all',
        imageUrl: 'https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b',
        durationMinutes: 120,
        price: '1200.00',
        status: 'open',
      },
      {
        title: 'Lippan Art Mirror Work',
        description: 'Learn the traditional Gujarati mud-and-mirror craft of Lippan art, creating a wall-hanging piece to take home.',
        category: 'Lippan Art',
        audience: 'women',
        imageUrl: 'https://pub-d1d0da1ae55b4045b3f32642cd647129.r2.dev/Krishna-Lippan-Art.png',
        durationMinutes: 150,
        price: '1500.00',
        status: 'open',
      },
      {
        title: 'Traditional Warli Painting',
        description: 'Explore the folk art of Warli painting using natural pigments, geometric shapes, and storytelling motifs.',
        category: 'Traditional Art',
        audience: 'all',
        imageUrl: 'https://images.unsplash.com/photo-1578926288207-a90a5366759d',
        durationMinutes: 90,
        price: null,
        status: 'draft',
      },
      {
        title: "Kids' Pottery & Clay Play",
        description: 'A playful, mess-friendly session where kids shape their own clay creations on the wheel and by hand.',
        category: 'Pottery',
        audience: 'kids',
        imageUrl: 'https://pub-d1d0da1ae55b4045b3f32642cd647129.r2.dev/pottery-clay-play.jpg',
        durationMinutes: 75,
        price: '900.00',
        status: 'closed',
      },
    ])
    .returning()

  await db.insert(workshopSlots).values([
    {
      workshopId: acrylic.id,
      startTime: new Date('2026-08-23T10:00:00+05:30'),
      endTime: new Date('2026-08-23T12:00:00+05:30'),
      capacity: 12,
      seatsBooked: 4,
      location: 'Studio A',
    },
    {
      workshopId: acrylic.id,
      startTime: new Date('2026-08-30T15:00:00+05:30'),
      endTime: new Date('2026-08-30T17:00:00+05:30'),
      capacity: 12,
      seatsBooked: 0,
      location: 'Studio A',
    },
    {
      workshopId: lippan.id,
      startTime: new Date('2026-08-24T11:00:00+05:30'),
      endTime: new Date('2026-08-24T13:30:00+05:30'),
      capacity: 10,
      seatsBooked: 7,
      location: 'Studio B',
    },
    {
      workshopId: traditional.id,
      startTime: new Date('2026-09-06T10:00:00+05:30'),
      endTime: new Date('2026-09-06T11:30:00+05:30'),
      capacity: 15,
      seatsBooked: 0,
      location: 'Studio A',
    },
    {
      workshopId: pottery.id,
      startTime: new Date('2026-08-22T16:00:00+05:30'),
      endTime: new Date('2026-08-22T17:15:00+05:30'),
      capacity: 8,
      seatsBooked: 8,
      location: 'Studio C',
    },
    {
      workshopId: pottery.id,
      startTime: new Date('2026-08-29T16:00:00+05:30'),
      endTime: new Date('2026-08-29T17:15:00+05:30'),
      capacity: 8,
      seatsBooked: 2,
      location: 'Studio C',
    },
  ])

  console.log('Seeded 4 workshops with 6 slots.')
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
