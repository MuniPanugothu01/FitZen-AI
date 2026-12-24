export type TrainerCategory =
  'Yoga' | 'HIIT' | 'Strength' | 'Boxing' | 'Pilates' | 'Running';

export type Trainer = {
  id: string;
  name: string;
  badge: string;
  rating: number;
  reviews: number;
  specialties: string[];
  categories: TrainerCategory[];
  pricePerHour: number;
  image: number;
  /** Dominant photo color used for the Explore Trainers header wash. */
  tone: string;
};

export type NearbyTrainer = {
  id: string;
  name: string;
  rating: number;
  reviews: number;
  specialty: string;
  categories: TrainerCategory[];
  distance: string;
  pricePerHour: number;
  verified: boolean;
  image: number;
};

export const NEARBY_TRAINERS: NearbyTrainer[] = [
  {
    id: 'lara',
    name: 'Lara Jenkins',
    rating: 4.8,
    reviews: 200,
    specialty: 'Kick Boxing & Calisthenics',
    categories: ['Boxing', 'HIIT'],
    distance: '500m',
    pricePerHour: 85,
    verified: true,
    image: require('../../../../assets/images/coach/nearby-lara.jpg'),
  },
  {
    id: 'alex',
    name: 'Alex Johnson',
    rating: 5.0,
    reviews: 250,
    specialty: 'High-intensity functional training',
    categories: ['HIIT', 'Strength'],
    distance: '1km',
    pricePerHour: 60,
    verified: true,
    image: require('../../../../assets/images/coach/nearby-alex.jpg'),
  },
  {
    id: 'maya',
    name: 'Maya Brooks',
    rating: 4.9,
    reviews: 180,
    specialty: 'Yoga, Breathwork & Mobility',
    categories: ['Yoga', 'Pilates'],
    distance: '1.4km',
    pricePerHour: 55,
    verified: true,
    image: require('../../../../assets/images/coach/nearby-maya.jpg'),
  },
  {
    id: 'ryan',
    name: 'Ryan Carter',
    rating: 4.7,
    reviews: 320,
    specialty: 'Powerlifting & Strength',
    categories: ['Strength'],
    distance: '2km',
    pricePerHour: 70,
    verified: true,
    image: require('../../../../assets/images/coach/nearby-ryan.jpg'),
  },
];

export const TRAINER_FILTERS: ('All' | TrainerCategory)[] = [
  'All',
  'Yoga',
  'HIIT',
  'Strength',
  'Boxing',
  'Pilates',
  'Running',
];

export const TRAINERS: Trainer[] = [
  {
    id: 'sofia',
    name: 'Sofia Ramirez',
    badge: 'Elite Coach',
    rating: 4.8,
    reviews: 63,
    specialties: ['Yoga', 'Flexibility', 'Mindfulness'],
    categories: ['Yoga'],
    pricePerHour: 39,
    image: require('../../../../assets/images/coach/trainer-sofia.jpg'),
    tone: '#8A5368',
  },
  {
    id: 'marcus',
    name: 'Marcus Chen',
    badge: 'Top Rated',
    rating: 4.9,
    reviews: 128,
    specialties: ['Strength', 'Hypertrophy'],
    categories: ['Strength'],
    pricePerHour: 49,
    image: require('../../../../assets/images/coach/trainer-marcus.jpg'),
    tone: '#2A2A2E',
  },
  {
    id: 'aisha',
    name: 'Aisha Patel',
    badge: 'Trending',
    rating: 4.7,
    reviews: 91,
    specialties: ['HIIT', 'Fat Burn', 'Conditioning'],
    categories: ['HIIT'],
    pricePerHour: 35,
    image: require('../../../../assets/images/coach/trainer-aisha.jpg'),
    tone: '#3A2416',
  },
  {
    id: 'david',
    name: 'David Okafor',
    badge: 'Pro Fighter',
    rating: 4.9,
    reviews: 74,
    specialties: ['Boxing', 'Agility', 'Cardio'],
    categories: ['Boxing', 'HIIT'],
    pricePerHour: 45,
    image: require('../../../../assets/images/coach/trainer-david.jpg'),
    tone: '#1B3348',
  },
  {
    id: 'emma',
    name: 'Emma Laurent',
    badge: 'Certified',
    rating: 4.8,
    reviews: 56,
    specialties: ['Pilates', 'Core', 'Posture'],
    categories: ['Pilates', 'Yoga'],
    pricePerHour: 42,
    image: require('../../../../assets/images/coach/trainer-emma.jpg'),
    tone: '#CDBBA8',
  },
  {
    id: 'kenji',
    name: 'Kenji Tanaka',
    badge: 'Elite Coach',
    rating: 4.9,
    reviews: 142,
    specialties: ['Strength', 'CrossFit', 'Olympic Lifts'],
    categories: ['Strength', 'HIIT'],
    pricePerHour: 55,
    image: require('../../../../assets/images/coach/trainer-kenji.jpg'),
    tone: '#1C1C1C',
  },
  {
    id: 'lena',
    name: 'Lena Novak',
    badge: 'New',
    rating: 4.6,
    reviews: 38,
    specialties: ['Running', 'Endurance', 'Speed'],
    categories: ['Running', 'HIIT'],
    pricePerHour: 32,
    image: require('../../../../assets/images/coach/trainer-lena.jpg'),
    tone: '#D4923A',
  },
];
