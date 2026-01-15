export type UserRole = 'server' | 'chef' | 'admin';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  name: string;
}

export interface MenuItem {
  id: string;
  name: string;
  category: 'Starter' | 'Main' | 'Dessert' | 'Beverage';
  price: number;
  image: string;
  description: string;
  available: boolean;
}

export type OrderStatus = 'pending' | 'cooking' | 'ready' | 'served' | 'cancelled';

export interface OrderItem {
  id: string;
  menuItemId: string;
  name: string; // Denormalized for easier display
  price: number;
  quantity: number;
  notes?: string;
  status: 'pending' | 'cooking' | 'ready'; // Item level status for granularity
}

export interface Order {
  id: string;
  tableNumber: string;
  serverName: string;
  serverEmail?: string;
  items: OrderItem[];
  status: OrderStatus;
  createdAt: string; // ISO string
  updatedAt: string;
  totalAmount: number;
}

export interface DailySalesSummary {
  date: string;
  totalOrders: number;
  totalRevenue: number;
  popularItems: { name: string; count: number }[];
  aiAnalysis?: string;
}