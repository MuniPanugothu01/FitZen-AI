import { NEARBY_TRAINERS, TRAINERS } from '@/src/features/coach/data/trainers';

export type TrainerLocation = {
  name: string;
  address: string;
  lat: number;
  lng: number;
};

export type TrainerProfile = {
  id: string;
  name: string;
  title: string;
  rating: number;
  reviews: number;
  experienceYears: number;
  clients: string;
  about: string;
  specialties: string[];
  pricePerHour: number;
  image: number;
  /** Round profile photo; falls back to `image`. */
  avatar: number;
  location: TrainerLocation;
};

const AVATARS: Record<string, number> = {
  sofia: require('../../../../assets/images/coach/coach-avatar-sofia.jpg'),
};

type ProfileExtras = Pick<
  TrainerProfile,
  'title' | 'experienceYears' | 'clients' | 'about' | 'location'
>;

const EXTRAS: Record<string, ProfileExtras> = {
  sofia: {
    title: 'Elite Yoga Coach',
    experienceYears: 6,
    clients: '90+',
    about:
      'I guide mindful vinyasa and yin flows that build flexibility, balance and calm. Every session adapts to your body, your breath and your goals.',
    location: {
      name: 'Zen Flow Studio',
      address: '12th Main, Indiranagar, Bengaluru',
      lat: 12.9719,
      lng: 77.6412,
    },
  },
  marcus: {
    title: 'Elite Strength Coach',
    experienceYears: 9,
    clients: '200+',
    about:
      'I specialize in hypertrophy and progressive strength programs. Expect smart programming, perfect form and measurable gains week after week.',
    location: {
      name: 'Iron Works Gym',
      address: '80 Feet Rd, Koramangala, Bengaluru',
      lat: 12.9352,
      lng: 77.6245,
    },
  },
  aisha: {
    title: 'HIIT & Conditioning Coach',
    experienceYears: 5,
    clients: '150+',
    about:
      'High-energy interval sessions designed to torch fat and boost endurance. Short, intense and always fun — no two workouts are the same.',
    location: {
      name: 'Pulse Fitness Hub',
      address: 'CMH Road, Indiranagar, Bengaluru',
      lat: 12.9784,
      lng: 77.6408,
    },
  },
  david: {
    title: 'Pro Boxing Coach',
    experienceYears: 11,
    clients: '130+',
    about:
      'Former pro fighter teaching technique, footwork and fight conditioning. Learn to box with confidence while getting in the best shape of your life.',
    location: {
      name: 'Knockout Boxing Club',
      address: 'HSR Layout Sector 2, Bengaluru',
      lat: 12.9116,
      lng: 77.6474,
    },
  },
  emma: {
    title: 'Certified Pilates Coach',
    experienceYears: 7,
    clients: '110+',
    about:
      'Reformer and mat Pilates focused on core strength, posture and injury prevention. Ideal for beginners and athletes who want to move better.',
    location: {
      name: 'Core Studio',
      address: 'Lavelle Road, Bengaluru',
      lat: 12.9698,
      lng: 77.5986,
    },
  },
  kenji: {
    title: 'Elite CrossFit Coach',
    experienceYears: 10,
    clients: '250+',
    about:
      'Olympic lifting and CrossFit programming for serious results. I combine strength, gymnastics and conditioning to make you fitter in every way.',
    location: {
      name: 'Forge CrossFit',
      address: 'Whitefield Main Rd, Bengaluru',
      lat: 12.9698,
      lng: 77.7499,
    },
  },
  lena: {
    title: 'Running & Endurance Coach',
    experienceYears: 4,
    clients: '80+',
    about:
      'From your first 5K to a full marathon — structured run plans, pacing strategy and strength work that keeps you injury free.',
    location: {
      name: 'Cubbon Park Track',
      address: 'Kasturba Road, Bengaluru',
      lat: 12.9763,
      lng: 77.5929,
    },
  },
  lara: {
    title: 'Elite Kickboxing Coach',
    experienceYears: 8,
    clients: '160+',
    about:
      'I blend kickboxing and calisthenics into powerful full-body sessions. Build real strength, sharp reflexes and unstoppable confidence.',
    location: {
      name: 'Strike Zone Fitness',
      address: '100 Feet Rd, Indiranagar, Bengaluru',
      lat: 12.9784,
      lng: 77.6408,
    },
  },
  alex: {
    title: 'Elite Strength Coach',
    experienceYears: 7,
    clients: '120+',
    about:
      'I specialize in functional movement and sustainable weight loss tailored to your lifestyle. Together we build habits, strength and results that last.',
    location: {
      name: 'Urban Strength Lab',
      address: 'MG Road, Bengaluru',
      lat: 12.9756,
      lng: 77.6066,
    },
  },
  maya: {
    title: 'Yoga & Mobility Coach',
    experienceYears: 6,
    clients: '140+',
    about:
      'Gentle yet powerful yoga, breathwork and mobility sessions to relieve stress, improve flexibility and help you feel at home in your body.',
    location: {
      name: 'Prana Yoga Shala',
      address: 'Jayanagar 4th Block, Bengaluru',
      lat: 12.925,
      lng: 77.5938,
    },
  },
  ryan: {
    title: 'Powerlifting Coach',
    experienceYears: 12,
    clients: '300+',
    about:
      'Squat, bench and deadlift coaching with competition-level attention to detail. Get stronger safely with periodized programming built for you.',
    location: {
      name: 'Barbell Republic',
      address: 'Old Airport Rd, Bengaluru',
      lat: 12.9601,
      lng: 77.6474,
    },
  },
};

const FALLBACK: ProfileExtras = {
  title: 'Certified Coach',
  experienceYears: 5,
  clients: '100+',
  about: 'Personalized training sessions designed around your goals.',
  location: {
    name: 'FitZen Partner Gym',
    address: 'Bengaluru',
    lat: 12.9716,
    lng: 77.5946,
  },
};

export function getTrainerProfile(id: string): TrainerProfile | null {
  const extras = EXTRAS[id] ?? FALLBACK;

  const featured = TRAINERS.find((t) => t.id === id);
  if (featured) {
    return {
      id,
      name: featured.name,
      rating: featured.rating,
      reviews: featured.reviews,
      specialties: featured.specialties,
      pricePerHour: featured.pricePerHour,
      image: featured.image,
      avatar: AVATARS[id] ?? featured.image,
      ...extras,
    };
  }

  const nearby = NEARBY_TRAINERS.find((t) => t.id === id);
  if (nearby) {
    return {
      id,
      name: nearby.name,
      rating: nearby.rating,
      reviews: nearby.reviews,
      specialties: nearby.specialty
        .split(/,|&/)
        .map((s) => s.trim())
        .filter(Boolean),
      pricePerHour: nearby.pricePerHour,
      image: nearby.image,
      avatar: AVATARS[id] ?? nearby.image,
      ...extras,
    };
  }

  return null;
}
