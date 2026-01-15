import { MenuItem } from './types';

export const MENU_ITEMS: MenuItem[] = [
  {
    id: 'm1',
    name: 'Chicken Fried Rice',
    category: 'Main',
    price: 180,
    image: 'https://picsum.photos/id/493/200/200',
    description: 'Classic wok-tossed rice with tender chicken chunks and veggies.',
    available: true
  },
  {
    id: 'm2',
    name: 'Veg Noodles',
    category: 'Main',
    price: 150,
    image: 'https://picsum.photos/id/292/200/200',
    description: 'Hakka style noodles with fresh julienned vegetables.',
    available: true
  },
  {
    id: 'm3',
    name: 'Medu Vada (2 pcs)',
    category: 'Starter',
    price: 60,
    image: 'https://picsum.photos/id/835/200/200',
    description: 'Crispy lentil donuts served with chutney and sambar.',
    available: true
  },
  {
    id: 'm4',
    name: 'Chicken 65',
    category: 'Starter',
    price: 220,
    image: 'https://picsum.photos/id/312/200/200',
    description: 'Spicy, deep-fried chicken starter originating from Chennai.',
    available: true
  },
  {
    id: 'm5',
    name: 'Masala Dosa',
    category: 'Main',
    price: 90,
    image: 'https://picsum.photos/id/1080/200/200',
    description: 'Fermented crepe made from rice batter and black lentils.',
    available: true
  },
  {
    id: 'm6',
    name: 'Filter Coffee',
    category: 'Beverage',
    price: 40,
    image: 'https://picsum.photos/id/425/200/200',
    description: 'Strong south Indian coffee brewed with a metal filter.',
    available: true
  },
  {
    id: 'm7',
    name: 'Gulab Jamun',
    category: 'Dessert',
    price: 50,
    image: 'https://picsum.photos/id/1062/200/200',
    description: 'Soft milk solids balls soaked in rose flavored sugar syrup.',
    available: true
  }
];

export const TABLES = Array.from({ length: 15 }, (_, i) => ({
  id: `t${i + 1}`,
  name: `Table ${i + 1}`
}));

export const APP_NAME = "Annapoorna Restaurant";